import { lookup } from "node:dns/promises";
import { createServer, request, type ClientRequest, type IncomingHttpHeaders } from "node:http";
import { connect } from "node:net";
import type { Duplex } from "node:stream";
import ipaddr from "ipaddr.js";
import { isWebUrl } from "./capture-options";

export async function publicAddress(hostname: string) {
  const host = hostname.replace(/^\[|\]$/g, "").replace(/\.$/, "");
  if (!host.includes(".") && !host.includes(":")) throw new Error("Private host");
  const addresses = await lookup(host, { all: true });
  const publicAddresses = addresses.filter(({ address }) => {
    const ip = ipaddr.process(address);
    return ip.range() === "unicast" &&
      (ip instanceof ipaddr.IPv4 || ip.match(ipaddr.IPv6.parse("2000::"), 3));
  });
  if (!publicAddresses.length || publicAddresses.length !== addresses.length) throw new Error("Private host");
  return (publicAddresses.find(({ family }) => family === 4) ?? publicAddresses[0]).address;
}

export async function startCaptureProxy() {
  const sockets = new Set<Duplex>();
  const requests = new Set<ClientRequest>();
  const server = createServer(async (incoming, outgoing) => {
    try {
      const url = new URL(incoming.url ?? "");
      if (!isWebUrl(url) || url.protocol !== "http:" || !["GET", "HEAD", "OPTIONS"].includes(incoming.method ?? "")) {
        outgoing.writeHead(403).end();
        return;
      }
      const address = await publicAddress(url.hostname);
      if (outgoing.destroyed) return;
      const headers: IncomingHttpHeaders = { ...incoming.headers, host: url.host };
      delete headers["proxy-authorization"];
      delete headers["proxy-connection"];
      const upstream = request({ hostname: address, path: url.pathname + url.search, method: incoming.method, headers, agent: false }, (response) => {
        outgoing.writeHead(response.statusCode ?? 502, response.headers);
        response.pipe(outgoing);
      });
      requests.add(upstream);
      upstream.once("close", () => requests.delete(upstream));
      upstream.on("error", () => {
        if (outgoing.headersSent) outgoing.destroy();
        else outgoing.writeHead(502).end();
      });
      outgoing.once("close", () => upstream.destroy());
      upstream.setTimeout(12_000, () => upstream.destroy());
      upstream.end();
    } catch {
      outgoing.writeHead(403).end();
    }
  });

  server.on("connection", (socket) => {
    sockets.add(socket);
    socket.once("close", () => sockets.delete(socket));
    socket.on("error", () => socket.destroy());
  });
  server.on("connect", async (incoming, client, head) => {
    try {
      const authority = incoming.url ?? "";
      const url = new URL(`https://${authority}`);
      if (!isWebUrl(url) || authority !== `${url.hostname}:443`) throw new Error("Invalid tunnel");
      const address = await publicAddress(url.hostname);
      if (client.destroyed) return;
      const upstream = connect({ host: address, port: 443 });
      sockets.add(upstream);
      upstream.once("close", () => {
        sockets.delete(upstream);
        client.destroy();
      });
      client.once("close", () => upstream.destroy());
      upstream.on("error", () => client.destroy());
      upstream.setTimeout(15_000, () => upstream.destroy());
      upstream.once("connect", () => {
        client.write("HTTP/1.1 200 Connection Established\r\n\r\n");
        if (head.length) upstream.write(head);
        client.pipe(upstream).pipe(client);
      });
    } catch {
      client.end("HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n");
    }
  });

  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("Proxy unavailable");
  return {
    url: `http://127.0.0.1:${address.port}`,
    close() {
      server.close();
      for (const socket of sockets) socket.destroy();
      for (const upstream of requests) upstream.destroy();
    },
  };
}

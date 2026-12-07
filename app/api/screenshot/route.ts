import { existsSync } from "node:fs";
import { chromium, errors } from "playwright-core";
import { captureThemes, isWebUrl, viewports, websiteUrl, type CaptureTheme, type Viewport } from "@/lib/capture-options";
import { dismissCapturePopups } from "@/lib/capture-popups";
import { publicAddress, startCaptureProxy } from "@/lib/capture-proxy";
import { checkCaptureRateLimit } from "@/lib/capture-rate-limit";
import { maxCaptureHeight, openCapturePage, prepareScreenshot, waitForCaptureReady } from "@/lib/prepare-screenshot";

export const maxDuration = 60;

let activeCaptures = 0;
let vercelExecutable: Promise<string> | undefined;

function launchCaptureBrowser(proxyUrl: string) {
  const onVercel = process.platform === "linux" && process.env.VERCEL === "1";
  const configuredPath = process.env.SCREENSHOT_CHROMIUM_PATH;
  const args = ["--disable-quic", "--force-webrtc-ip-handling-policy=disable_non_proxied_udp"];

  if (onVercel) {
    // Concurrent cold requests must not extract the same browser into /tmp at once.
    vercelExecutable ??= import("@sparticuz/chromium")
      .then(({ default: serverlessChromium }) => serverlessChromium.executablePath())
      .catch((error) => {
        vercelExecutable = undefined;
        throw error;
      });

    return vercelExecutable.then((executablePath) => chromium.launch({
      executablePath,
      timeout: 8_000,
      proxy: { server: proxyUrl, bypass: "<-loopback>" },
      args: [...args, "--no-zygote"],
    }));
  }

  return chromium.launch({
    executablePath: configuredPath,
    channel: !configuredPath && !existsSync(chromium.executablePath()) ? "chrome" : "chromium",
    timeout: 8_000,
    chromiumSandbox: true,
    proxy: { server: proxyUrl, bypass: "<-loopback>" },
    args,
  });
}

class CaptureError extends Error {
  constructor(message: string, readonly status = 422) {
    super(message);
  }
}

function navigationError(error: unknown) {
  if (error instanceof errors.TimeoutError) {
    return new CaptureError("The website took too long to respond. Try again shortly.", 504);
  }

  const message = error instanceof Error ? error.message : "";
  const code = message.match(/net::(ERR_[A-Z0-9_]+)/)?.[1] ?? "";
  if (code.startsWith("ERR_CERT_") || code.startsWith("ERR_SSL_")) {
    return new CaptureError("The website’s HTTPS certificate or connection could not be verified.");
  }
  if (code === "ERR_TOO_MANY_REDIRECTS") return new CaptureError("The website redirected too many times. Try its final page URL.");
  if (code === "ERR_NAME_NOT_RESOLVED") return new CaptureError("The browser could not resolve the website’s address. Check the URL.");
  if (code === "ERR_HTTP_RESPONSE_CODE_FAILURE") return new CaptureError("The website returned an HTTP error before a page could open.");
  if (message.includes("Download is starting") || code === "ERR_ABORTED") {
    return new CaptureError("The browser did not reach a page. Check whether the URL redirects or starts a file download.");
  }
  return new CaptureError("The capture browser could not connect to the website. Check the URL or try again shortly.");
}

async function capture(url: URL, size: Viewport, fullPage: boolean, theme: CaptureTheme) {
  const proxy = await startCaptureProxy();
  let browser;
  let deadline: ReturnType<typeof setTimeout> | undefined;
  try {
    browser = await launchCaptureBrowser(proxy.url).catch((error) => {
      console.error("Screenshot browser startup failed", error);
      throw new CaptureError("The capture browser could not start. Check the server logs for browser setup details.", 503);
    });
    const { width, height, device } = viewports[size];
    const context = await browser.newContext({
      viewport: { width, height },
      colorScheme: theme === "default" ? undefined : theme,
      reducedMotion: "reduce",
      isMobile: device === "mobile",
      hasTouch: device !== "desktop",
      serviceWorkers: "block",
      acceptDownloads: false,
    });
    await context.route("**/*", (route) => {
      const request = route.request();
      if (!isWebUrl(new URL(request.url())) || !["GET", "HEAD", "OPTIONS"].includes(request.method())) return route.abort();
      return route.continue();
    });
    await context.routeWebSocket("**/*", (socket) => socket.close());
    const page = await context.newPage();

    async function renderImage() {
      await waitForCaptureReady(page);
      await dismissCapturePopups(page);
      let [pageWidth, pageHeight] = await prepareScreenshot(page, fullPage);
      if (await dismissCapturePopups(page)) {
        [pageWidth, pageHeight] = await prepareScreenshot(page, fullPage);
        if (await dismissCapturePopups(page)) {
          [pageWidth, pageHeight] = await page.evaluate(() => {
            window.scrollTo({ top: 0, behavior: "instant" });
            return [document.documentElement.scrollWidth, document.documentElement.scrollHeight];
          });
        }
      }
      if (fullPage && (pageHeight > maxCaptureHeight || pageWidth > 4096 || pageWidth * pageHeight > 24_000_000)) {
        throw new CaptureError("This page is too large to capture as one image. Turn off Full page to capture the visible area.");
      }
      return page.screenshot({ fullPage, type: "png", scale: "css", timeout: 8_000 });
    }

    async function render() {
      const response = await openCapturePage(page, url.href).catch((error) => {
        throw navigationError(error);
      });
      const status = response?.status();
      if (status === 401 || status === 403) {
        throw new CaptureError(`The website denied access to the capture browser (HTTP ${status}). Try a public page that opens without signing in.`);
      }
      if (status === 429) throw new CaptureError("The website is limiting requests (HTTP 429). Wait a moment before trying again.", 429);
      if (!response?.ok()) throw new CaptureError(status ? `The website returned HTTP ${status}. Check the URL and try again.` : "The browser did not receive a page to capture.");

      try {
        return await renderImage().catch((error) => {
          if (!(error instanceof Error) || !/Execution context was destroyed|Cannot find context with specified id/.test(error.message)) throw error;
          // An early client-side redirect can replace the document while the capture is preparing.
          return renderImage();
        });
      } catch (error) {
        if (error instanceof CaptureError) throw error;
        const nextStep = fullPage ? "Try turning off Full page to capture the visible area." : "Try again in a moment.";
        if (error instanceof errors.TimeoutError) {
          throw new CaptureError(`The website opened, but the screenshot took too long. ${nextStep}`, 504);
        }
        throw new CaptureError(`The website opened, but the capture browser could not render the screenshot. ${nextStep}`);
      }
    }

    return await Promise.race([
      render(),
      new Promise<never>((_, reject) => {
        deadline = setTimeout(() => reject(new CaptureError("The website took too long to capture. Try again.", 504)), 31_000);
      }),
    ]);
  } finally {
    clearTimeout(deadline);
    proxy.close();
    await browser?.close().catch(() => {});
  }
}

export async function POST(request: Request) {
  if (request.headers.get("sec-fetch-site") === "cross-site") {
    return Response.json({ error: "Open Screenshot It to make a capture." }, { status: 403 });
  }

  const input = await request.json().catch(() => null);
  if (typeof input?.url !== "string" || typeof input.viewport !== "string" || !Object.hasOwn(viewports, input.viewport)) {
    return Response.json({ error: "Enter a website URL and choose a screen size." }, { status: 400 });
  }
  if (input.fullPage !== undefined && typeof input.fullPage !== "boolean") {
    return Response.json({ error: "Choose full-page or viewport capture." }, { status: 400 });
  }
  const theme = input.theme === undefined ? "default" : input.theme;
  if (typeof theme !== "string" || !Object.hasOwn(captureThemes, theme)) {
    return Response.json({ error: "Choose Default, Light, or Dark for the website theme." }, { status: 400 });
  }

  let url: URL;
  try {
    url = websiteUrl(input.url);
  } catch {
    return Response.json({ error: "Enter a valid public HTTP or HTTPS website URL." }, { status: 400 });
  }

  try {
    const { success, reset } = await checkCaptureRateLimit(request);
    if (!success) {
      const retryAfter = Math.max(1, Math.ceil((reset - Date.now()) / 1_000));
      return Response.json({ error: `Too many capture requests. Try again in ${retryAfter}s.` }, {
        status: 429,
        headers: { "Retry-After": String(retryAfter), "Cache-Control": "no-store" },
      });
    }
  } catch {
    return Response.json({ error: "Capture rate limiting is temporarily unavailable. Try again shortly." }, {
      status: 503,
      headers: { "Cache-Control": "no-store" },
    });
  }

  if (activeCaptures >= 2) return Response.json({ error: "The capture browser is busy. Try again shortly." }, { status: 429 });
  activeCaptures++;
  try {
    let dnsDeadline: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([
        publicAddress(url.hostname),
        new Promise<never>((_, reject) => { dnsDeadline = setTimeout(reject, 3_000); }),
      ]);
    } catch {
      throw new CaptureError("This address could not be resolved as a public website. Check the URL and try again.");
    } finally {
      clearTimeout(dnsDeadline);
    }
    const image = Uint8Array.from(await capture(url, input.viewport as Viewport, input.fullPage ?? true, theme as CaptureTheme));
    let offset = 0;
    const body = new ReadableStream({
      pull(controller) {
        const end = Math.min(offset + 64 * 1024, image.byteLength);
        controller.enqueue(image.subarray(offset, end));
        offset = end;
        if (offset === image.byteLength) controller.close();
      },
    });
    return new Response(body, {
      headers: { "Content-Type": "image/png", "Cache-Control": "no-store" },
    });
  } catch (error) {
    const failure = error instanceof CaptureError ? error : new CaptureError("The capture service couldn’t finish this request. Try again shortly.", 500);
    return Response.json({ error: failure.message }, { status: failure.status });
  } finally {
    activeCaptures--;
  }
}

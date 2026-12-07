import { createHash } from "node:crypto";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import ipaddr from "ipaddr.js";

const maxRequests = 5;
const windowSeconds = 60;
const windowMs = windowSeconds * 1_000;
let sharedLimiter: Ratelimit | undefined;

// shortcut: counters are per process without Redis, configure Redis to share them across instances.
const localCounts = new Map<string, number>();
let localReset = 0;

export async function checkCaptureRateLimit(request: Request) {
  // Vercel supplies this header. A standalone Next.js server cannot trust it.
  const ip = process.env.VERCEL === "1" ? request.headers.get("x-forwarded-for") : null;
  const key = ip && ipaddr.isValid(ip)
    ? createHash("sha256").update(ipaddr.process(ip).toString()).digest("hex")
    : "unknown";

  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (url || token) {
    if (!url || !token) throw new Error("Both Upstash Redis credentials are required.");
    sharedLimiter ??= new Ratelimit({
      redis: new Redis({ url, token, signal: () => AbortSignal.timeout(2_000), retry: false, enableTelemetry: false }),
      limiter: Ratelimit.fixedWindow(maxRequests, `${windowSeconds} s`),
      prefix: `screenshot-it:${process.env.VERCEL_ENV ?? "local"}:capture`,
      ephemeralCache: false,
      enableTelemetry: false,
      timeout: 0,
    });
    return sharedLimiter.limit(key);
  }

  const now = Date.now();
  if (now >= localReset) {
    localCounts.clear();
    localReset = now - (now % windowMs) + windowMs;
  }
  const count = localCounts.get(key) ?? 0;
  if (count >= maxRequests) return { success: false, reset: localReset };

  localCounts.set(key, count + 1);
  return { success: true, reset: localReset };
}

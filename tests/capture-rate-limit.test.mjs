import assert from "node:assert/strict";
import test from "node:test";
import { checkCaptureRateLimit } from "../lib/capture-rate-limit.ts";

const request = (ip) => new Request("https://example.test/api/screenshot", {
  headers: { "x-forwarded-for": ip },
});

function setEnv(t, name, value) {
  const original = process.env[name];
  if (value === undefined) delete process.env[name];
  else process.env[name] = value;
  t.after(() => {
    if (original === undefined) delete process.env[name];
    else process.env[name] = original;
  });
}

test("limits each Vercel client separately and resets at the next minute", async (t) => {
  setEnv(t, "VERCEL", "1");
  setEnv(t, "UPSTASH_REDIS_REST_URL");
  setEnv(t, "UPSTASH_REDIS_REST_TOKEN");
  t.mock.timers.enable({ apis: ["Date"], now: 12_000 });
  const client = request("192.0.2.11");

  const attempts = await Promise.all(Array.from({ length: 5 }, () => checkCaptureRateLimit(client)));
  assert.ok(attempts.every(({ success }) => success));
  assert.deepEqual(await checkCaptureRateLimit(request("::ffff:192.0.2.11")), { success: false, reset: 60_000 });
  assert.equal((await checkCaptureRateLimit(request("192.0.2.12"))).success, true);

  t.mock.timers.setTime(60_000);
  assert.deepEqual(await checkCaptureRateLimit(client), { success: true, reset: 120_000 });
});

test("ignores arbitrary forwarded addresses on a standalone server", async (t) => {
  setEnv(t, "VERCEL");
  setEnv(t, "UPSTASH_REDIS_REST_URL");
  setEnv(t, "UPSTASH_REDIS_REST_TOKEN");
  t.mock.timers.enable({ apis: ["Date"], now: 120_000 });

  for (let i = 1; i <= 5; i++) {
    assert.equal((await checkCaptureRateLimit(request(`192.0.2.${i}`))).success, true);
  }
  assert.equal((await checkCaptureRateLimit(request("192.0.2.6"))).success, false);
});

test("uses the Redis result and propagates storage failures", async (t) => {
  setEnv(t, "UPSTASH_REDIS_REST_URL", "https://redis.example.test");
  setEnv(t, "UPSTASH_REDIS_REST_TOKEN");
  await assert.rejects(checkCaptureRateLimit(request("192.0.2.11")), /credentials are required/);

  process.env.UPSTASH_REDIS_REST_TOKEN = "test-token";
  const fetchMock = t.mock.method(globalThis, "fetch", async () => Response.json([{ result: [6, 5] }]));
  assert.equal((await checkCaptureRateLimit(request("192.0.2.11"))).success, false);
  assert.equal(fetchMock.mock.callCount(), 1);

  fetchMock.mock.mockImplementation(async () => { throw new Error("Redis is unreachable"); });
  await assert.rejects(checkCaptureRateLimit(request("192.0.2.11")), /Redis is unreachable/);
});

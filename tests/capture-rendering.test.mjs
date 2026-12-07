import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import test from "node:test";
import { chromium, errors } from "playwright-core";
import { dismissCapturePopups } from "../lib/capture-popups.ts";
import { openCapturePage, prepareScreenshot, waitForCaptureReady } from "../lib/prepare-screenshot.ts";

const fixture = `
<style>
  body { margin: 0; min-height: 1400px; background: white; }
  @media (prefers-color-scheme: dark) { body { background: #101010; } }
  #reveal, #hidden { position: absolute; left: 0; width: 160px; height: 100px; opacity: 0; }
  #reveal { top: 760px; background: #f03020; transition: opacity 180ms; }
  #reveal.visible { opacity: 1; }
  #hidden { top: 1000px; background: lime; }
</style>
<section id="reveal">Scroll-reveal content</section>
<section id="hidden">Intentionally hidden content</section>
<script>
  const reveal = document.querySelector('#reveal');
  let pending;
  new IntersectionObserver(([entry]) => {
    clearTimeout(pending);
    pending = setTimeout(() => reveal.classList.toggle('visible', entry.isIntersecting), 120);
  }, { threshold: 0.6 }).observe(reveal);
</script>`;

function launchBrowser() {
  const executablePath = process.env.SCREENSHOT_CHROMIUM_PATH;
  return chromium.launch({
    executablePath,
    channel: !executablePath && !existsSync(chromium.executablePath()) ? "chrome" : "chromium",
  });
}

test("full-page captures preserve revealed pixels and follow the website color preference", async () => {
  const browser = await launchBrowser();
  try {
    for (const colorScheme of ["light", "dark"]) {
      const page = await browser.newPage({ viewport: { width: 480, height: 320 }, colorScheme, reducedMotion: "reduce" });
      await page.setContent(fixture);
      await prepareScreenshot(page, false);
      assert.equal(await page.locator("#reveal").evaluate((element) => getComputedStyle(element).opacity), "0");

      await prepareScreenshot(page, true);
      const png = await page.screenshot({ fullPage: true });
      const pixels = await page.evaluate(async (source) => {
        const image = new Image();
        image.src = source;
        await image.decode();
        const canvas = document.createElement("canvas");
        canvas.width = image.width;
        canvas.height = image.height;
        const context = canvas.getContext("2d");
        context.drawImage(image, 0, 0);
        return [20, 800, 1040].map((y) => [...context.getImageData(25, y, 1, 1).data]);
      }, `data:image/png;base64,${png.toString("base64")}`);
      const background = colorScheme === "dark" ? [16, 16, 16, 255] : [255, 255, 255, 255];
      assert.deepEqual(pixels, [background, [240, 48, 32, 255], background]);
      await page.close();
    }
  } finally {
    await browser.close();
  }
});

test("capture proceeds when a parser-blocking script stalls after visible content", async () => {
  const browser = await launchBrowser();
  try {
    const page = await browser.newPage();
    await page.route("https://capture-fixture.invalid/", (route) => route.fulfill({
      contentType: "text/html",
      body: '<h1>Page content</h1><script src="/stalled.js"></script>',
    }));
    await page.route("https://capture-fixture.invalid/stalled.js", () => {});

    const response = await openCapturePage(page, "https://capture-fixture.invalid/");
    assert(response.ok());
    await assert.rejects(page.waitForLoadState("domcontentloaded", { timeout: 250 }), errors.TimeoutError);
    await waitForCaptureReady(page);
    await prepareScreenshot(page, false);
    assert.equal(await page.getByRole("heading", { name: "Page content" }).isVisible(), true);
    const image = await page.screenshot({ timeout: 3_000 });
    assert.equal(image.toString("hex", 0, 8), "89504e470d0a1a0a");
  } finally {
    await browser.close();
  }
});

test("capture navigation preserves HTTP errors with empty responses", async () => {
  const browser = await launchBrowser();
  try {
    const page = await browser.newPage();
    for (const status of [403, 429]) {
      const url = `https://capture-fixture.invalid/${status}`;
      await page.route(url, (route) => route.fulfill({ status, body: "" }));
      assert.equal((await openCapturePage(page, url))?.status(), status);
    }
  } finally {
    await browser.close();
  }
});

test("capture declines optional cookies and closes optional sign-in dialogs", async () => {
  const browser = await launchBrowser();
  try {
    const page = await browser.newPage();
    await page.setContent(`
      <div role="dialog" id="consent">
        Cookie consent
        <button onclick="document.body.dataset.consent = 'accepted'; this.parentElement.remove()">Accept all</button>
        <button onclick="document.body.dataset.consent = 'rejected'; this.parentElement.remove()">Reject all</button>
      </div>
      <div role="dialog" id="optional">Sign in for updates <button onclick="this.parentElement.remove()">Not now</button></div>
      <dialog open id="newsletter">Weekly updates <button onclick="this.parentElement.close()">Dismiss notification</button></dialog>
      <div class="modal" id="promo">Today's offer <button class="modal-close" onclick="this.parentElement.remove()"><svg width="12" height="12"></svg></button></div>
      <div class="toast fade show" id="toast">Sign up for updates <button onclick="this.parentElement.remove()">No Thanks</button></div>
      <div role="dialog" id="required">Sign in to continue <button onclick="this.parentElement.remove()">Close</button></div>
      <div role="dialog" id="verification">18+ · Sign up <button onclick="this.parentElement.remove()">Close</button></div>
      <button id="outside" onclick="this.remove()">Close</button>
    `);
    await dismissCapturePopups(page);
    await dismissCapturePopups(page);
    assert.equal(await page.locator("body").getAttribute("data-consent"), "rejected");
    assert.equal(await page.locator("#optional").count(), 0);
    assert.equal(await page.locator("#newsletter").isVisible(), false);
    assert.equal(await page.locator("#promo").count(), 0);
    assert.equal(await page.locator("#toast").count(), 0);
    for (const selector of ["#required", "#verification", "#outside"]) assert.equal(await page.locator(selector).isVisible(), true);
  } finally {
    await browser.close();
  }
});

test("a dialog triggered by scrolling is dismissed before taking the PNG", async () => {
  const browser = await launchBrowser();
  try {
    const page = await browser.newPage({ viewport: { width: 480, height: 320 } });
    await page.setContent(`
      <style>body { margin: 0; height: 1000px; background: rgb(36,90,120); }
      dialog { position: fixed; inset: 0; margin: 0; background: red; }</style>
      <dialog id="promo">Special offer <button onclick="this.parentElement.close()" aria-label="Close this dialog">×</button></dialog>
      <script>addEventListener('scroll', () => document.querySelector('#promo').showModal(), { once: true });</script>
    `);
    assert.equal(await dismissCapturePopups(page), false);
    await prepareScreenshot(page, true);
    assert.equal(await page.locator("#promo").isVisible(), true);
    assert.equal(await dismissCapturePopups(page), true);
    const image = await page.screenshot({ fullPage: true });
    const pixel = await page.evaluate(async (src) => {
      const img = new Image();
      img.src = src;
      await img.decode();
      const canvas = document.createElement("canvas");
      const context = canvas.getContext("2d");
      context.drawImage(img, 0, 0);
      return Array.from(context.getImageData(5, 5, 1, 1).data);
    }, `data:image/png;base64,${image.toString("base64")}`);
    assert.deepEqual(pixel, [36, 90, 120, 255]);
  } finally {
    await browser.close();
  }
});

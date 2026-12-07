import { errors, type Page, type Response } from "playwright-core";

export const maxCaptureHeight = 16_000;

export async function openCapturePage(page: Page, url: string) {
  let httpError: Response | undefined;
  const observeResponse = (response: Response) => {
    if (response.status() >= 400 && response.request().isNavigationRequest() && response.frame() === page.mainFrame()) {
      httpError = response;
    }
  };

  page.on("response", observeResponse);
  try {
    return await page.goto(url, { waitUntil: "commit", timeout: 16_000 });
  } catch (error) {
    // Chromium can report a failed navigation for an HTTP error with an empty body.
    if (httpError && error instanceof Error && error.message.includes("net::ERR_HTTP_RESPONSE_CODE_FAILURE")) return httpError;
    throw error;
  } finally {
    page.off("response", observeResponse);
  }
}

export async function waitForCaptureReady(page: Page) {
  try {
    await page.waitForLoadState("load", { timeout: 6_000 });
  } catch (error) {
    if (!(error instanceof errors.TimeoutError)) throw error;

    // A stalled resource can keep the load event pending after the page has rendered.
    await page.locator("body").waitFor({ state: "attached", timeout: 3_000 });
    await page.evaluate(() => window.stop());
  }
}

export function prepareScreenshot(page: Page, fullPage: boolean) {
  return page.evaluate(async ({ fullPage, maxHeight }) => {
    const delay = (milliseconds: number) => new Promise<void>((resolve) => setTimeout(resolve, milliseconds));
    const inViewport = (element: Element) => {
      const bounds = element.getBoundingClientRect();
      return bounds.width > 0 && bounds.height > 0 && bounds.top < innerHeight && bounds.bottom > 0 &&
        bounds.left < innerWidth && bounds.right > 0;
    };
    const properties = ["opacity", "visibility", "transform", "translate", "scale", "rotate", "clip-path", "filter"];
    const candidates = new Map<HTMLElement | SVGElement, { opacity: number; values: string[] } | null>();

    for (const element of document.querySelectorAll<HTMLElement | SVGElement>("body *")) {
      if (!element.style || !(fullPage ? element.getClientRects().length : inViewport(element))) continue;
      const style = getComputedStyle(element);
      if ((Number(style.opacity) > 0.05 && style.visibility !== "hidden") ||
          style.position === "fixed" || style.position === "sticky" ||
          element.closest('[hidden], [aria-hidden="true"], dialog, [role="dialog"]')) continue;
      candidates.set(element, null);
    }

    const settleViewport = async () => {
      await delay(150);
      const inView = [...candidates.keys()].filter(inViewport);
      const stopWaiting = performance.now() + 320;
      let revealing: boolean;
      do {
        revealing = false;
        for (const element of inView) {
          const style = getComputedStyle(element);
          const opacity = style.visibility === "visible" ? Number(style.opacity) : 0;
          if (opacity < 1 || element.getAnimations().some((animation) => animation.playState === "running" &&
              animation.timeline === document.timeline && Number.isFinite(animation.effect?.getComputedTiming().endTime))) {
            revealing = true;
          }
          if (opacity > 0.1 && opacity >= (candidates.get(element)?.opacity ?? 0)) {
            candidates.set(element, { opacity, values: properties.map((property) => style.getPropertyValue(property)) });
          }
        }
        if (revealing && performance.now() < stopWaiting) await delay(70);
      } while (revealing && performance.now() < stopWaiting);
    };

    window.scrollTo({ top: 0, behavior: "instant" });
    await settleViewport();
    if (fullPage) {
      const scrollDeadline = performance.now() + 9_000;
      let top = 0;
      while (performance.now() < scrollDeadline) {
        const end = Math.max(0, Math.min(document.documentElement.scrollHeight, maxHeight) - innerHeight);
        if (top >= end) break;
        top = Math.min(top + Math.max(1, Math.floor(innerHeight * 0.65)), end);
        window.scrollTo({ top, behavior: "instant" });
        await settleViewport();
      }
      window.scrollTo({ top: 0, behavior: "instant" });
      await settleViewport();
    }

    // Preserve only elements observed revealing, including ones the site hides again on exit.
    for (const [element, revealed] of candidates) {
      if (!revealed || !element.isConnected) continue;
      element.style.setProperty("transition", "none", "important");
      element.style.setProperty("animation", "none", "important");
      properties.forEach((property, index) => element.style.setProperty(property, revealed.values[index], "important"));
    }

    const images = Array.from(document.images).filter((image) => fullPage || inViewport(image));
    await Promise.race([
      Promise.allSettled([document.fonts.ready, ...images.map((image) => image.decode())]),
      delay(1_000),
    ]);
    return [document.documentElement.scrollWidth, document.documentElement.scrollHeight] as const;
  }, { fullPage, maxHeight: maxCaptureHeight });
}

import type { Page } from "playwright-core";

const popupSelector = [
  "dialog[open]", '[role="dialog"]', '[role="alertdialog"]', '[aria-modal="true"]',
  ".modal", ".popup", ".modal-overlay", ".popup-overlay", ".lightbox", ".swal2-popup", ".toast.show", "[data-sonner-toast]",
  "#onetrust-banner-sdk", "#CybotCookiebotDialog", ".iubenda-cs-container", ".didomi-popup-container", ".cc-window",
  '[id*="cookie-banner" i]', '[class*="cookie-banner" i]', '[id*="cookie-consent" i]', '[class*="cookie-consent" i]', '[id*="cookieconsent" i]',
  '[id*="login-modal" i]', '[class*="login-modal" i]', '[id*="signin-modal" i]', '[class*="sign-in-modal" i]',
].join(", ");

const declineCookies = /^(?:(?:reject|decline|deny)(?: all| optional| non-essential)?(?: cookies)?|(?:(?:allow|accept) )?(?:necessary|essential|required)(?: cookies)? only|(?:only|allow only|accept only) (?:necessary|essential|required)(?: cookies)?|continue without (?:accepting|consent)|do not consent)$/i;
const dismiss = /^(?:(?:close|dismiss)(?: (?:this )?(?:dialog|modal|popup|window|banner|notice|notification|cookie (?:banner|notice|preferences)|sign[- ]?in|log[- ]?in))?|not now|maybe later|no[, ]+thanks|skip for now|continue as (?:a )?guest|[x×✕✖])$/i;
const requiredPrompt = /\b(?:18|21)\s*\+|\b(?:age (?:verification|restricted)|(?:verify|confirm) (?:your )?age|(?:18|21)\s*(?:years old|or older)|are you (?:at least )?(?:18|21)|(?:sign[- ]?in|log[- ]?in|subscribe) to (?:continue|watch|view|access|read)|(?:log[- ]?in|account|subscription|sign[- ]?in) (?:is )?required|(?:browser|security) check|verify (?:you are|that you are) human|captcha)\b/i;
const closeControl = '.close, .btn-close, .modal-close, .dialog-close, .popup-close, .close-button, [data-dismiss="modal"], [data-bs-dismiss="modal"], [data-action="close"], [data-modal-close]';
const actionSelector = `button, a, [role="button"], [role="link"], input[type="button"], ${closeControl}`;

export async function dismissCapturePopups(page: Page) {
  let dismissed = false;
  const deadline = Date.now() + 1_500;
  for (let pass = 0; pass < 4 && Date.now() < deadline; pass++) {
    let closed = false;
    for (const frame of page.frames().slice(0, 12)) {
      const popups = await frame.locator(`:is(${popupSelector}):visible`).all().catch(() => []);
      for (const popup of popups.slice(-12).reverse()) {
        if (Date.now() >= deadline) return dismissed;
        const panel = await popup.elementHandle({ timeout: 250 }).catch(() => null);
        if (!panel) continue;
        try {
          const action = await panel.evaluateHandle((element, selectors) => {
            const label = (node: Element) => {
              const labelledBy = node.getAttribute("aria-labelledby")?.split(/\s+/)
                .map((id) => node.ownerDocument.getElementById(id)?.textContent).join(" ").trim();
              const text = node instanceof HTMLInputElement ? node.value : node instanceof HTMLElement ? node.innerText : node.textContent;
              return (node.getAttribute("aria-label") || labelledBy || node.getAttribute("title") || text || "").replace(/\s+/g, " ").trim();
            };
            const text = element instanceof HTMLElement ? element.innerText : element.textContent;
            const copy = `${label(element).slice(0, 2000)} ${text?.slice(0, 2000) ?? ""}`.replace(/\s+/g, " ");
            if (selectors.requiredPrompt.test(copy)) return null;

            const controls = Array.from(element.querySelectorAll(selectors.actionSelector)).filter((node) => {
              const bounds = node.getBoundingClientRect();
              return bounds.width > 0 && bounds.height > 0 && getComputedStyle(node).visibility === "visible" && !node.matches(':disabled, [aria-disabled="true"]');
            });
            if (/\bcookies?\b/i.test(copy)) {
              const reject = controls.find((node) => selectors.declineCookies.test(label(node)));
              if (reject) return reject;
            }
            return controls.find((node) => selectors.dismiss.test(label(node))) ??
              controls.find((node) => !label(node) && node.matches(selectors.closeControl)) ?? null;
          }, { actionSelector, closeControl, declineCookies, dismiss, requiredPrompt }).catch(() => null);
          if (!action) continue;
          try {
            const control = action.asElement();
            if (!control) continue;
            await control.click({ timeout: 350 });
            await panel.waitForElementState("hidden", { timeout: 400 });
            dismissed = closed = true;
            break;
          } catch {
            // The page can replace a popup, or another overlay can block the control.
          } finally {
            await action.dispose().catch(() => {});
          }
        } finally {
          await panel.dispose().catch(() => {});
        }
      }
      if (closed) break;
    }
    if (!closed) break;
  }
  return dismissed;
}

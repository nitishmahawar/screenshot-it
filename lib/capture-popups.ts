import type { Page } from "playwright-core";

const popupSelector = [
  "dialog[open]", '[role="dialog"]', '[role="alertdialog"]', '[aria-modal="true"]',
  ".modal.show", "#onetrust-banner-sdk", "#CybotCookiebotDialog", ".iubenda-cs-container", ".didomi-popup-container", ".cc-window",
  '[id*="cookie-banner" i]', '[class*="cookie-banner" i]', '[id*="cookie-consent" i]', '[class*="cookie-consent" i]', '[id*="cookieconsent" i]',
  '[id*="login-modal" i]', '[class*="login-modal" i]', '[id*="signin-modal" i]', '[class*="sign-in-modal" i]',
].join(", ");

const declineCookies = /^(?:(?:reject|decline|deny)(?: all| optional| non-essential)?(?: cookies)?|(?:(?:allow|accept) )?(?:necessary|essential|required)(?: cookies)? only|(?:only|allow only|accept only) (?:necessary|essential|required)(?: cookies)?|continue without (?:accepting|consent)|do not consent)$/i;
const dismiss = /^(?:(?:close|dismiss)(?: (?:dialog|modal|popup|banner|notice|cookie (?:banner|notice|preferences)|sign[- ]?in|log[- ]?in))?|not now|maybe later|no thanks|skip for now|continue as (?:a )?guest|[×✕✖])$/i;

export async function dismissCapturePopups(page: Page) {
  let dismissed = false;
  for (const frame of page.frames().slice(0, 12)) {
    const popups = await frame.locator(`:is(${popupSelector}):visible`).all().catch(() => []);
    for (const popup of popups.slice(0, 12)) {
      const kind = await popup.evaluate((element) => {
        const text = element instanceof HTMLElement ? element.innerText : element.textContent;
        const copy = [element.getAttribute("aria-label"), text?.slice(0, 2000)].join(" ");
        if (/\b(?:18|21)\s*\+|\b(?:age verification|verify (?:your )?age|(?:18|21)\s*(?:years old|or older)|(?:sign in|log in|subscribe) to (?:continue|watch|view|access|read)|(?:login|account|subscription|sign[- ]?in) (?:is )?required)\b/i.test(copy)) return null;
        if (/\bcookies?\b/i.test(copy) && /\b(?:consent|privacy|reject|accept|tracking|preferences)\b/i.test(copy)) return "cookies";
        if (/\b(?:sign[- ]?(?:in|up)|log[- ]?in|register|create an account|join now)\b/i.test(copy)) return "account";
        return null;
      }, undefined, { timeout: 300 }).catch(() => null);
      if (!kind) continue;

      for (const name of kind === "cookies" ? [declineCookies, dismiss] : [dismiss]) {
        const control = popup.getByRole("button", { name }).or(popup.getByRole("link", { name })).filter({ visible: true }).first();
        if (!await control.isVisible().catch(() => false)) continue;
        const clicked = await control.click({ timeout: 450 }).then(() => true, () => false);
        if (clicked) {
          dismissed = true;
          break;
        }
      }
    }
  }
  return dismissed;
}

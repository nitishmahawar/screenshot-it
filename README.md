# Screenshot It

Screenshot It turns a public web page into a PNG. Capture the entire scrollable page or its visible area at a preset screen size, then enlarge, crop, or download the result.

## Features

- Six viewport presets from compact mobile to wide desktop.
- Full-page and viewport captures, with a separate light or dark preference for websites that support it.
- Reduced motion and a scroll pass to help lazy-loaded images and scroll-reveal content render before capture.
- Automatic dismissal of recognized optional cookie banners, sign-in prompts, and other dialogs with a reject or close control.
- A scrollable, enlarged preview and in-browser cropping by drag selection or exact pixel bounds. Restore the original or download either version as a PNG.
- A light and dark editor theme that follows the system preference until you choose one.

## Run locally

Use Node.js 22.18 or later and pnpm 12.26.0, the version declared in [`package.json`](package.json). Chrome or Chromium must be available on the machine running the app.

```bash
pnpm install
pnpm dev
```

Open the local URL printed in the terminal, typically [localhost:3000](http://localhost:3000).

If Chrome is unavailable, install the Playwright Chromium build with `pnpm exec playwright-core install chromium`. On Linux, use `pnpm exec playwright-core install --with-deps chromium` to install the browser and its system dependencies together. Run the app as a user that can launch sandboxed Chromium.

To use a specific Chrome or Chromium binary, set `SCREENSHOT_CHROMIUM_PATH` to its absolute path in the runtime environment. This setting is optional.

## Capture a page

1. Paste a public URL and choose a screen size.
2. Set **Website theme** to **Default**, **Light**, or **Dark**. This sets the browser preference for the capture. The website decides how to respond to it.
3. Enable **Full page** for the entire scrollable document or turn it off for the visible viewport. Select **Capture screenshot**.
4. Click the image to enlarge it. To crop, select **Crop**, drag a selection or enter pixel bounds, and apply it. Select **Download** to save the result.

| Preset | API value | Viewport |
| --- | --- | --- |
| Wide desktop | `wide` | 1920 × 1080 |
| Desktop | `desktop` | 1440 × 900 |
| Laptop | `laptop` | 1280 × 800 |
| Tablet | `tablet` | 768 × 1024 |
| Mobile | `mobile` | 390 × 844 |
| Compact mobile | `compact` | 360 × 800 |

## Capture API

`POST /api/screenshot` accepts JSON. `url` and `viewport` are required. `fullPage` defaults to `true` and `theme` defaults to `default`. The endpoint returns `image/png` on success and a JSON object with an `error` message on failure.

```bash
curl --fail-with-body http://localhost:3000/api/screenshot \
  -H 'Content-Type: application/json' \
  -d '{"url":"https://example.com/","viewport":"desktop","fullPage":true,"theme":"default"}' \
  --output screenshot.png
```

## How it works

The app uses Next.js, React, and shadcn/ui. The server validates the URL and uses Playwright to open it in a fresh Chromium session through a proxy that restricts requests to public addresses. The route returns the PNG with `Cache-Control: no-store`. The editor previews and crops the image in the browser.

- [`app/page.tsx`](app/page.tsx) contains the capture form, preview, and crop editor.
- [`app/api/screenshot/route.ts`](app/api/screenshot/route.ts) handles capture requests and errors.
- [`lib/capture-options.ts`](lib/capture-options.ts) defines the viewport and theme options.
- [`lib/capture-proxy.ts`](lib/capture-proxy.ts) validates public network destinations.
- [`lib/prepare-screenshot.ts`](lib/prepare-screenshot.ts) handles navigation and gives the page time to render.
- [`lib/capture-popups.ts`](lib/capture-popups.ts) dismisses supported banners and dialogs.

## Tests and production

```bash
pnpm lint
node --test tests/capture-rendering.test.mjs tests/capture-rate-limit.test.mjs
pnpm build
pnpm start
```

The rendering tests use Chrome or Chromium and cover scroll reveals, website theme preferences, stalled scripts, HTTP errors, and popup dismissal. The production app needs a Node.js host with outbound access to the websites being captured.

## Deploy to Vercel

Deploy with the Next.js preset and Node.js 22.x or 24.x. Enable **Access to System Environment Variables** in the Vercel project's environment settings so the capture route can detect `VERCEL=1`. The route uses the packaged serverless Chromium binary on Vercel and streams PNG responses. The project includes the browser binary and Playwright metadata in the screenshot function's build trace.

To share rate limits across Vercel instances, create an [Upstash Redis database](https://upstash.com/docs/redis/overall/getstarted), add `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` to the Vercel project's environment variables, then redeploy. When neither variable is set, each instance tracks its own limit in memory. If Redis is configured but unavailable, the capture API returns HTTP `503`.

The canonical URL, sitemap, and social previews use Vercel’s production domain by default. Set `SITE_URL` to your preferred production origin, including `https://`, to override it or when self-hosting. Set it before building. Vercel preview pages emit `noindex`.

## Capture limits and troubleshooting

The screenshot API accepts five requests that pass input validation per fixed one-minute window, based on Vercel's client IP header. Outside Vercel, all callers share a single quota. Requests over the limit receive HTTP `429` with a `Retry-After` header. Requests that fail during capture still count toward the quota.

Each URL captures one document. Full-page captures support up to 4,096 pixels wide, 16,000 pixels high, and 24 megapixels. For oversized pages, turn off **Full page** to capture the selected viewport.

If a URL times out, check whether the machine running the app can reach it. A site can deny access or rate-limit requests from the capture browser. Error messages distinguish these cases from browser startup and rendering failures.

## Credits

The sample screenshot shows the [Arches National Park website](https://www.nps.gov/arch/index.htm) from the U.S. National Park Service.

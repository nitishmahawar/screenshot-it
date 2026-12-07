export const viewports = {
  wide: { label: "Wide desktop", width: 1920, height: 1080, device: "desktop" },
  desktop: { label: "Desktop", width: 1440, height: 900, device: "desktop" },
  laptop: { label: "Laptop", width: 1280, height: 800, device: "desktop" },
  tablet: { label: "Tablet", width: 768, height: 1024, device: "tablet" },
  mobile: { label: "Mobile", width: 390, height: 844, device: "mobile" },
  compact: { label: "Compact mobile", width: 360, height: 800, device: "mobile" },
} as const;

export type Viewport = keyof typeof viewports;

export const captureThemes = { default: "Default", light: "Light", dark: "Dark" } as const;
export type CaptureTheme = keyof typeof captureThemes;

export function websiteUrl(value: string) {
  const input = value.trim();
  if (!input || input.length > 2048) throw new Error("Enter a valid website URL.");

  const url = new URL(/^[a-z][\w+.-]*:\/\//i.test(input) ? input : `https://${input}`);
  if (!isWebUrl(url)) throw new Error("Enter a public HTTP or HTTPS website URL.");
  return url;
}

export function isWebUrl(url: URL) {
  return (url.protocol === "https:" || url.protocol === "http:") &&
    !url.username && !url.password && !url.port;
}

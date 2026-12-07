export const siteName = "Screenshot It";
export const siteTitle = "Screenshot It | Full-Page Website Screenshots";
export const siteDescription = "Capture full-page or viewport screenshots at six desktop, tablet, and mobile sizes. Choose a light or dark theme, crop the image, and download it as a PNG.";

const vercelDomain = process.env.VERCEL_PROJECT_PRODUCTION_URL;
const configuredUrl = process.env.SITE_URL?.trim() || (vercelDomain ? `https://${vercelDomain}` : undefined);

export const siteUrl = configuredUrl ? new URL("/", configuredUrl) : undefined;
export const indexable = Boolean(siteUrl) && (!process.env.VERCEL_ENV || process.env.VERCEL_ENV === "production");

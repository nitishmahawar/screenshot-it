import type { Metadata } from "next";
import { indexable, siteDescription, siteName, siteTitle, siteUrl } from "@/lib/site";
import ScreenshotTool from "./screenshot-tool";

export const metadata: Metadata = {
  title: { absolute: siteTitle },
  description: siteDescription,
  alternates: siteUrl ? { canonical: siteUrl } : undefined,
  robots: indexable ? undefined : { index: false },
  openGraph: {
    type: "website",
    siteName,
    title: siteTitle,
    description: siteDescription,
    url: siteUrl,
  },
  twitter: {
    card: "summary_large_image",
    title: siteTitle,
    description: siteDescription,
    images: siteUrl ? [{ url: new URL("/opengraph-image", siteUrl), alt: siteName }] : undefined,
  },
};

const structuredData = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: siteName,
  url: siteUrl?.href,
  description: siteDescription,
  applicationCategory: "MultimediaApplication",
  operatingSystem: "Any",
};

export default function Home() {
  return (
    <>
      {siteUrl && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }}
        />
      )}
      <ScreenshotTool />
    </>
  );
}

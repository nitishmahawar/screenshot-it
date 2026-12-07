import type { Metadata } from "next";
import { ThemeProvider } from "next-themes";
import "@fontsource-variable/geist";
import "@fontsource/instrument-serif/latin-400-italic.css";
import "./globals.css";
import { siteName, siteUrl } from "@/lib/site";

export const metadata: Metadata = {
  metadataBase: siteUrl,
  title: { default: siteName, template: `%s | ${siteName}` },
  other: { "page-type": "software", "site-kind": "software" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-type="software" suppressHydrationWarning>
      <body><ThemeProvider attribute="class">{children}</ThemeProvider></body>
    </html>
  );
}

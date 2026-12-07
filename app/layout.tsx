import type { Metadata } from "next";
import { ThemeProvider } from "next-themes";
import "@fontsource-variable/geist";
import "@fontsource/instrument-serif/latin-400-italic.css";
import "./globals.css";

const title = "Screenshot It — Website screenshots";
const description = "Capture a website at six screen sizes. Take a full-page or viewport screenshot, crop it, and download as PNG.";

export const metadata: Metadata = {
  title,
  description,
  openGraph: { title, description, type: "website" },
  other: { "page-type": "software", "site-kind": "software" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-type="software" suppressHydrationWarning>
      <body><ThemeProvider attribute="class">{children}</ThemeProvider></body>
    </html>
  );
}

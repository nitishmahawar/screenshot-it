import type { Metadata } from "next";
import { ThemeProvider } from "next-themes";
import { fontVariables } from "./fonts";
import "./globals.css";
import { siteName, siteUrl } from "@/lib/site";

export const metadata: Metadata = {
  metadataBase: siteUrl,
  title: { default: siteName, template: `%s | ${siteName}` },
  other: { "page-type": "software", "site-kind": "software" },
};

const RootLayout = ({ children }: LayoutProps<"/">) => (
  <html lang="en" data-type="software" className={fontVariables} suppressHydrationWarning>
    <body>
      <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false}>
        {children}
      </ThemeProvider>
    </body>
  </html>
);

export default RootLayout;

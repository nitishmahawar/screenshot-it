"use client";

import { ThemeProvider } from "next-themes";
import { StatusPage } from "@/components/status-page";
import { Button, buttonVariants } from "@/components/ui/button";
import { fontVariables } from "./fonts";
import "./globals.css";

interface GlobalErrorProps {
  retry: () => void;
}

const GlobalError = ({ retry }: GlobalErrorProps) => (
  <html lang="en" className={fontVariables} suppressHydrationWarning>
    <body>
      <title>Something went wrong | Screenshot It</title>
      <meta name="robots" content="noindex" />
      <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false}>
        <StatusPage
          title="Something went wrong"
          description="Screenshot It couldn’t load. Try again or return to the home page."
        >
          <Button className="min-h-11" onClick={retry}>
            Try again
          </Button>
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- Recover with a fresh document if the router failed. */}
          <a href="/" className={buttonVariants({ variant: "outline", className: "min-h-11" })}>
            Go home
          </a>
        </StatusPage>
      </ThemeProvider>
    </body>
  </html>
);

export default GlobalError;

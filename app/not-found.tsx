import type { Metadata } from "next";
import Link from "next/link";
import { StatusPage } from "@/components/status-page";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <StatusPage title="Page not found" description="This address doesn’t match a page on Screenshot It.">
      <Link href="/" className={buttonVariants({ className: "min-h-11" })}>
        Back to Screenshot It
      </Link>
    </StatusPage>
  );
}

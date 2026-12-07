import type { ReactNode } from "react";
import { ScanLine } from "lucide-react";

export function StatusPage({ title, description, children }: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <main className="grid min-h-dvh place-items-center px-6 py-16">
      <div className="flex max-w-sm flex-col items-center text-center">
        <span className="mb-6 grid size-10 place-items-center rounded-lg bg-primary text-primary-foreground">
          <ScanLine aria-hidden="true" className="size-6" />
        </span>
        <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
        <p className="mt-3 text-pretty text-sm leading-relaxed text-muted-foreground">{description}</p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">{children}</div>
      </div>
    </main>
  );
}

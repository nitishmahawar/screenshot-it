import type { ReactNode } from "react";
import { RiScan2Line } from "@remixicon/react";

interface StatusPageProps {
  title: string;
  description: string;
  children: ReactNode;
}

export const StatusPage = ({ title, description, children }: StatusPageProps) => (
  <main className="grid min-h-dvh place-items-center bg-background px-6 py-16 text-foreground">
    <div className="flex max-w-md flex-col items-center text-center">
      <span className="mb-6 grid size-10 place-items-center rounded-lg bg-primary text-primary-foreground">
        <RiScan2Line aria-hidden="true" className="size-5" />
      </span>
      <h1 className="type-closing text-foreground">{title}</h1>
      <p className="mt-3 text-pretty text-sm leading-relaxed text-muted-foreground">
        {description}
      </p>
      <div className="mt-7 flex flex-wrap justify-center gap-3">{children}</div>
    </div>
  </main>
);

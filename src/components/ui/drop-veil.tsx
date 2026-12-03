"use client";

import { BookOpen } from "lucide-react";
import { cn } from "@/lib/utils";

export interface DropVeilProps {
  active: boolean;
  label?: string;
  hint?: string;
  className?: string;
}

export function DropVeil({
  active,
  label = "Drop an EPUB to add it",
  hint = "Files stay on this device until synced.",
  className,
}: DropVeilProps) {
  return (
    <div
      aria-hidden={!active}
      role={active ? "status" : undefined}
      aria-live={active ? "polite" : undefined}
      aria-atomic={active ? "true" : undefined}
      style={{
        paddingTop: "max(1rem, env(safe-area-inset-top, 0px))",
        paddingBottom: "max(1rem, env(safe-area-inset-bottom, 0px))",
        paddingLeft: "max(1rem, env(safe-area-inset-left, 0px))",
        paddingRight: "max(1rem, env(safe-area-inset-right, 0px))",
      }}
      className={cn(
        "fixed inset-0 z-50 h-dvh w-full pointer-events-none",
        "bg-[color-mix(in_oklab,var(--paper)_90%,transparent)] forced-colors:bg-[Canvas]",
        "motion-safe:transition-opacity motion-safe:duration-[var(--dur-2)] motion-safe:ease-[var(--ease-paper)] motion-reduce:transition-none",
        active ? "opacity-100" : "opacity-0",
        className
      )}
    >
      <div className="h-full w-full rounded-[var(--r-3)] border border-dashed border-[var(--accent)] bg-[color-mix(in_oklab,var(--surface)_92%,transparent)] forced-colors:border-[Highlight] forced-colors:bg-[Canvas] flex flex-col items-center justify-center gap-2.5 px-6 text-center">
        <BookOpen
          aria-hidden="true"
          className="w-6 h-6 text-[var(--accent)] forced-colors:text-[Highlight]"
        />
        <p className="font-editorial text-[var(--step-2)] leading-snug text-[var(--ink-1)] max-w-[30ch] text-balance">
          {label}
        </p>
        {hint && (
          <p className="text-[var(--step--1)] text-[var(--ink-2)] max-w-[40ch] text-pretty">
            {hint}
          </p>
        )}
      </div>
    </div>
  );
}

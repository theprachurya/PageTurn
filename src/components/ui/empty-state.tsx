import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface EmptyStateProps {
  sentence: string;
  action: ReactNode;
  align?: "center" | "start";
  className?: string;
}

export function EmptyState({
  sentence,
  action,
  align = "center",
  className,
}: EmptyStateProps) {
  const isCentered = align === "center";

  return (
    <div
      className={cn(
        "py-12 px-4 flex flex-col gap-3",
        isCentered ? "items-center text-center" : "items-start text-left",
        className
      )}
    >
      <p className="font-editorial text-[var(--step-2)] leading-snug text-[var(--ink-1)] max-w-[38ch] text-balance">
        {sentence}
      </p>

      <div className="mt-2">{action}</div>
    </div>
  );
}

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface EmptyStateProps {
  sentence?: string;
  action?: ReactNode;
  align?: "center" | "start";
  className?: string;
  eyebrow?: string;
  title?: string;
  description?: string;
  icon?: ReactNode;
  secondaryAction?: ReactNode;
  variant?: "plain" | "surface";
}

export function EmptyState({
  sentence,
  action,
  align = "center",
  className,
  eyebrow,
  title,
  description,
  icon,
  secondaryAction,
  variant = "plain",
}: EmptyStateProps) {
  const isCentered = align === "center";
  const isSurface = variant === "surface";

  return (
    <div
      className={cn(
        "flex flex-col gap-3",
        isSurface
          ? "rounded-[var(--r-3)] border border-[var(--border-subtle,var(--hairline))] bg-[var(--bg-surface,var(--surface))] px-6 py-12 sm:px-8 shadow-[0_12px_32px_-22px_var(--shadow-color)] forced-colors:border-[ButtonBorder] forced-colors:shadow-none"
          : "py-12 px-4",
        isCentered ? "items-center text-center" : "items-start text-left",
        className
      )}
    >
      {icon ? (
        <div
          aria-hidden="true"
          className="inline-flex size-12 items-center justify-center rounded-[var(--r-2)] border border-[var(--border-subtle,var(--hairline))] bg-[var(--bg-subtle,var(--surface-raised))] text-[var(--accent-primary,var(--accent))] [&>svg]:size-5 forced-colors:border-[ButtonBorder] forced-colors:text-[Highlight]"
        >
          {icon}
        </div>
      ) : null}

      {eyebrow ? (
        <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[var(--ink-3)]">
          {eyebrow}
        </p>
      ) : null}

      {title ? (
        <>
          <h2 className="font-editorial text-[length:var(--step-2)] font-medium leading-snug text-[var(--text-primary,var(--ink-1))] max-w-[34ch] text-balance">
            {title}
          </h2>
          {sentence ? (
            <p className="text-[length:var(--step-0)] leading-relaxed text-[var(--text-primary,var(--ink-1))] max-w-[44ch] text-pretty">
              {sentence}
            </p>
          ) : null}
        </>
      ) : sentence ? (
        <p className="font-editorial text-[length:var(--step-2)] leading-snug text-[var(--text-primary,var(--ink-1))] max-w-[38ch] text-balance">
          {sentence}
        </p>
      ) : null}

      {description ? (
        <p className="text-[length:var(--step--1)] sm:text-[length:var(--step-0)] leading-relaxed text-[var(--text-secondary,var(--ink-2))] max-w-[46ch] text-pretty">
          {description}
        </p>
      ) : null}

      {action || secondaryAction ? (
        <div
          className={cn(
            "mt-2 flex flex-wrap items-center gap-3",
            isCentered ? "justify-center" : "justify-start"
          )}
        >
          {action}
          {secondaryAction}
        </div>
      ) : null}
    </div>
  );
}

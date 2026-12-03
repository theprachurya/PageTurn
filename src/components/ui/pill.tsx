"use client";

import type { MouseEventHandler, ReactNode } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

export interface PillProps {
  children: ReactNode;
  active?: boolean;
  disabled?: boolean;
  onClick?: MouseEventHandler<HTMLButtonElement>;
  onRemove?: () => void;
  removeLabel?: string;
  icon?: ReactNode;
  className?: string;
}

export function Pill({
  children,
  active = false,
  disabled = false,
  onClick,
  onRemove,
  removeLabel,
  icon,
  className,
}: PillProps) {
  const baseVisual = cn(
    "inline-flex items-center gap-1.5 rounded-[var(--r-full,9999px)] border text-[length:var(--step--1)] leading-tight",
    "transition-[background-color,border-color,color] duration-[var(--dur-1)] [transition-timing-function:var(--ease-paper)]",
    "motion-reduce:transition-none",
    active
      ? "border-[var(--accent)] bg-[var(--accent-soft)] font-medium text-[var(--ink-1)] forced-colors:border-[Highlight] forced-colors:bg-[Highlight] forced-colors:text-[HighlightText]"
      : "border-[var(--hairline-strong)] bg-[var(--surface)] text-[var(--ink-2)] forced-colors:border-[ButtonBorder]"
  );

  const labelFallback = typeof children === "string" ? children : "tag";
  const resolvedRemoveLabel = removeLabel ?? `Remove ${labelFallback}`;

  if (onClick && !onRemove) {
    return (
      <button
        type="button"
        disabled={disabled}
        aria-pressed={active}
        onClick={onClick}
        className={cn(
          baseVisual,
          "min-h-8 px-3 py-1 cursor-pointer select-none",
          "[@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:px-4",
          !active && "hover:bg-[var(--surface-raised)] hover:text-[var(--ink-1)]",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]",
          "forced-colors:focus-visible:outline-2 forced-colors:focus-visible:outline-[Highlight]",
          "disabled:pointer-events-none disabled:opacity-50",
          className
        )}
      >
        {icon ? (
          <span className="inline-flex shrink-0 items-center [&>svg]:size-3.5" aria-hidden="true">
            {icon}
          </span>
        ) : null}
        <span>{children}</span>
      </button>
    );
  }

  if (onRemove) {
    return (
      <span
        className={cn(
          baseVisual,
          "min-h-8 pl-3 pr-1 py-0.5",
          "[@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:pl-4",
          disabled && "opacity-50",
          className
        )}
      >
        {onClick ? (
          <button
            type="button"
            disabled={disabled}
            aria-pressed={active}
            onClick={onClick}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-[var(--r-full,9999px)] py-0.5 cursor-pointer",
              "min-h-11",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]",
              "forced-colors:focus-visible:outline-2 forced-colors:focus-visible:outline-[Highlight]",
              "disabled:pointer-events-none"
            )}
          >
            {icon ? (
              <span className="inline-flex shrink-0 items-center [&>svg]:size-3.5" aria-hidden="true">
                {icon}
              </span>
            ) : null}
            <span>{children}</span>
          </button>
        ) : (
          <span className="inline-flex items-center gap-1.5">
            {icon ? (
              <span className="inline-flex shrink-0 items-center [&>svg]:size-3.5" aria-hidden="true">
                {icon}
              </span>
            ) : null}
            <span>{children}</span>
          </span>
        )}
        <button
          type="button"
          disabled={disabled}
          aria-label={resolvedRemoveLabel}
          onClick={onRemove}
          className={cn(
            "relative inline-flex size-6 shrink-0 items-center justify-center rounded-full text-[var(--ink-2)] cursor-pointer",
            "hover:bg-[var(--surface-raised)] hover:text-[var(--ink-1)]",
            "[@media(pointer:coarse)]:size-10",
            "after:absolute after:-inset-2 after:content-[''] [@media(pointer:coarse)]:after:-inset-1",
            "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent)]",
            "disabled:pointer-events-none"
          )}
        >
          <X className="size-3.5" aria-hidden="true" />
        </button>
      </span>
    );
  }

  return (
    <span className={cn(baseVisual, "min-h-7 px-2.5 py-0.5", className)}>
      {icon ? (
        <span className="inline-flex shrink-0 items-center [&>svg]:size-3.5" aria-hidden="true">
          {icon}
        </span>
      ) : null}
      <span>{children}</span>
    </span>
  );
}

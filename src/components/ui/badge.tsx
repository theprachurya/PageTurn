import type { HTMLAttributes, ReactNode, Ref } from "react";
import { cn } from "@/lib/utils";

export type BadgeTone =
  | "neutral"
  | "accent"
  | "sage"
  | "ochre"
  | "danger"
  | "outline";

export type BadgeSize = "sm" | "md";

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
  size?: BadgeSize;
  icon?: ReactNode;
  dot?: boolean;
  ref?: Ref<HTMLSpanElement>;
}

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral:
    "border-[var(--border-subtle,var(--hairline))] bg-[var(--bg-subtle,var(--surface-raised))] text-[var(--text-secondary,var(--ink-2))]",
  accent:
    "border-[color-mix(in_oklab,var(--accent-primary,var(--accent))_32%,transparent)] bg-[color-mix(in_oklab,var(--accent-primary,var(--accent))_10%,var(--bg-surface,var(--surface)))] text-[var(--accent-primary,var(--accent))]",
  sage:
    "border-[color-mix(in_oklab,var(--accent-sage,var(--sage))_30%,transparent)] bg-[color-mix(in_oklab,var(--accent-sage,var(--sage))_10%,var(--bg-surface,var(--surface)))] text-[var(--accent-sage,var(--sage))]",
  ochre:
    "border-[color-mix(in_oklab,var(--ochre)_32%,transparent)] bg-[color-mix(in_oklab,var(--ochre)_10%,var(--bg-surface,var(--surface)))] text-[var(--ochre)]",
  danger:
    "border-[color-mix(in_oklab,var(--danger)_32%,transparent)] bg-[color-mix(in_oklab,var(--danger)_10%,var(--bg-surface,var(--surface)))] text-[var(--danger)]",
  outline:
    "border-[var(--hairline-strong)] bg-transparent text-[var(--text-secondary,var(--ink-2))]",
};

const SIZE_CLASSES: Record<BadgeSize, string> = {
  sm: "min-h-5 px-2 py-0.5 text-[11px] gap-1",
  md: "min-h-6 px-2.5 py-0.5 text-[length:var(--step--1)] gap-1.5",
};

export function Badge({
  tone = "neutral",
  size = "sm",
  icon,
  dot = false,
  className,
  children,
  ref,
  ...props
}: BadgeProps) {
  return (
    <span
      ref={ref}
      className={cn(
        "inline-flex items-center rounded-full border font-mono font-medium leading-none tracking-[0.02em] whitespace-nowrap tabular-nums",
        "forced-colors:border-[ButtonBorder] forced-colors:text-[CanvasText]",
        TONE_CLASSES[tone],
        SIZE_CLASSES[size],
        className
      )}
      {...props}
    >
      {dot ? (
        <span
          aria-hidden="true"
          className="size-1.5 shrink-0 rounded-full bg-current"
        />
      ) : null}
      {icon ? (
        <span
          aria-hidden="true"
          className="inline-flex shrink-0 items-center [&>svg]:size-3"
        >
          {icon}
        </span>
      ) : null}
      <span>{children}</span>
    </span>
  );
}

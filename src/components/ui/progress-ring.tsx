"use client";

import { cn } from "@/lib/utils";

export type ProgressRingTone = "accent" | "sage";

export interface ProgressRingProps {
  value?: number;
  percentage?: number;
  size?: number;
  strokeWidth?: number;
  tone?: ProgressRingTone;
  variant?: ProgressRingTone;
  showValue?: boolean;
  showLabel?: boolean;
  label?: string;
  ariaLabel?: string;
  className?: string;
}

export function ProgressRing({
  value,
  percentage,
  size = 44,
  strokeWidth = 3.5,
  tone,
  variant,
  showValue,
  showLabel,
  label,
  ariaLabel,
  className,
}: ProgressRingProps) {
  const raw = percentage ?? value ?? 0;
  const clamped = Math.max(0, Math.min(100, Number.isFinite(raw) ? raw : 0));
  const rounded = Math.round(clamped);

  const safeSize = Math.max(16, size);
  const safeStroke = Math.min(strokeWidth, safeSize / 2 - 1);
  const radius = Math.max(1, (safeSize - safeStroke) / 2);
  const circumference = radius * 2 * Math.PI;
  const strokeDashoffset = circumference - (clamped / 100) * circumference;

  const resolvedTone = tone ?? variant ?? "accent";
  const shouldShowValue = showValue ?? showLabel ?? true;
  const resolvedAriaLabel = ariaLabel ?? label ?? `${rounded}% progress`;

  const strokeColor =
    resolvedTone === "sage"
      ? "var(--accent-sage, var(--sage))"
      : "var(--accent-primary, var(--accent))";

  const labelSizeClass =
    safeSize >= 88
      ? "text-[length:var(--step-1)]"
      : safeSize >= 56
        ? "text-[length:var(--step--1)]"
        : "text-[10px]";

  return (
    <div
      role="progressbar"
      aria-valuenow={rounded}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={resolvedAriaLabel}
      className={cn("relative inline-flex shrink-0 items-center justify-center", className)}
      style={{ width: safeSize, height: safeSize }}
    >
      <svg
        width={safeSize}
        height={safeSize}
        viewBox={`0 0 ${safeSize} ${safeSize}`}
        aria-hidden="true"
        className="-rotate-90"
      >
        <circle
          cx={safeSize / 2}
          cy={safeSize / 2}
          r={radius}
          stroke="var(--border-subtle, var(--hairline))"
          strokeWidth={safeStroke}
          fill="none"
          className="forced-colors:stroke-[ButtonBorder]"
        />
        <circle
          cx={safeSize / 2}
          cy={safeSize / 2}
          r={radius}
          stroke={strokeColor}
          strokeWidth={safeStroke}
          fill="none"
          strokeLinecap="round"
          className="transition-[stroke-dashoffset] duration-[var(--dur-3)] [transition-timing-function:var(--ease-paper)] motion-reduce:transition-none forced-colors:stroke-[Highlight]"
          style={{
            strokeDasharray: circumference,
            strokeDashoffset,
          }}
        />
      </svg>
      {shouldShowValue ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-center"
        >
          <span
            className={cn(
              "font-mono font-semibold leading-none text-[var(--text-primary,var(--ink-1))] tabular-nums",
              labelSizeClass
            )}
          >
            {rounded}%
          </span>
        </div>
      ) : null}
    </div>
  );
}

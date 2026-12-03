"use client";

import type { ButtonHTMLAttributes, ReactNode, Ref } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export type ButtonVariant = "quiet" | "standard" | "strong" | "danger";
export type ButtonSize = "sm" | "md";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: ReactNode;
  ref?: Ref<HTMLButtonElement>;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  quiet:
    "border border-transparent bg-transparent text-[var(--ink-1)] hover:bg-[var(--surface-raised)] active:bg-[var(--surface-sunken)] forced-colors:border-transparent forced-colors:hover:border-[Highlight]",
  standard:
    "border border-[var(--hairline-strong)] bg-[var(--surface)] text-[var(--ink-1)] hover:bg-[var(--surface-raised)] hover:border-[var(--ink-3)] active:bg-[var(--surface-sunken)] forced-colors:border-[ButtonBorder]",
  strong:
    "border border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)] hover:border-[var(--accent-hover)] hover:bg-[var(--accent-hover)] forced-colors:border-[ButtonBorder] forced-colors:bg-[Highlight] forced-colors:text-[HighlightText]",
  danger:
    "border border-[var(--danger)] bg-[var(--danger)] text-[var(--accent-ink)] hover:opacity-90 forced-colors:border-[ButtonBorder] forced-colors:bg-[Highlight] forced-colors:text-[HighlightText]",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "min-h-8 px-3 py-1.5 text-[length:var(--step--1)] gap-1.5 rounded-[var(--r-1)] [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:px-3.5",
  md: "min-h-10 px-4 py-2 text-[length:var(--step-0)] gap-2 rounded-[var(--r-2)] [@media(pointer:coarse)]:min-h-11",
};

export function Button({
  variant = "standard",
  size = "md",
  loading = false,
  icon,
  type = "button",
  disabled,
  className,
  children,
  ref,
  ...props
}: ButtonProps) {
  const isDisabled = Boolean(disabled || loading);

  return (
    <button
      ref={ref}
      type={type}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      className={cn(
        "inline-flex items-center justify-center font-medium leading-tight whitespace-nowrap select-none cursor-pointer",
        "transition-[background-color,border-color,color,opacity,transform] duration-[var(--dur-1)] [transition-timing-function:var(--ease-paper)]",
        "active:scale-[0.99] motion-reduce:transition-none motion-reduce:active:scale-100",
        "focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-[var(--accent)]",
        "forced-colors:focus-visible:outline-2 forced-colors:focus-visible:outline-[Highlight]",
        "disabled:pointer-events-none disabled:opacity-50",
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        className
      )}
      {...props}
    >
      {loading ? (
        <Loader2
          className="size-4 shrink-0 animate-spin motion-reduce:animate-none"
          aria-hidden="true"
        />
      ) : icon ? (
        <span
          className="inline-flex shrink-0 items-center justify-center [&>svg]:size-4"
          aria-hidden="true"
        >
          {icon}
        </span>
      ) : null}
      {children}
    </button>
  );
}

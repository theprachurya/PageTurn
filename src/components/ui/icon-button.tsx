"use client";

import type { ButtonHTMLAttributes, ReactNode, Ref } from "react";
import { cn } from "@/lib/utils";

export type IconButtonVariant = "quiet" | "standard" | "strong";

export interface IconButtonProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "aria-label"> {
  label: string;
  title?: string;
  variant?: IconButtonVariant;
  icon?: ReactNode;
  pressed?: boolean;
  ref?: Ref<HTMLButtonElement>;
}

const VARIANT_CLASSES: Record<IconButtonVariant, string> = {
  quiet:
    "border border-transparent bg-transparent text-[var(--ink-2)] hover:text-[var(--ink-1)] hover:bg-[var(--surface-raised)] active:bg-[var(--surface-sunken)] forced-colors:border-transparent forced-colors:hover:border-[Highlight]",
  standard:
    "border border-[var(--hairline-strong)] bg-[var(--surface)] text-[var(--ink-1)] hover:bg-[var(--surface-raised)] hover:border-[var(--ink-3)] active:bg-[var(--surface-sunken)] forced-colors:border-[ButtonBorder]",
  strong:
    "border border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)] hover:border-[var(--accent-hover)] hover:bg-[var(--accent-hover)] forced-colors:border-[ButtonBorder] forced-colors:bg-[Highlight] forced-colors:text-[HighlightText]",
};

export function IconButton({
  label,
  title,
  variant = "quiet",
  icon,
  pressed,
  type = "button",
  className,
  children,
  ref,
  ...props
}: IconButtonProps) {
  return (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      title={title}
      aria-pressed={pressed}
      className={cn(
        "inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-[var(--r-2)] cursor-pointer select-none",
        "transition-[background-color,border-color,color,transform] duration-[var(--dur-1)] [transition-timing-function:var(--ease-paper)]",
        "active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100",
        "focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-[var(--accent)]",
        "forced-colors:focus-visible:outline-2 forced-colors:focus-visible:outline-[Highlight]",
        "disabled:pointer-events-none disabled:opacity-50",
        VARIANT_CLASSES[variant],
        className
      )}
      {...props}
    >
      <span
        className="inline-flex items-center justify-center [&>svg]:size-5"
        aria-hidden="true"
      >
        {icon ?? children}
      </span>
    </button>
  );
}

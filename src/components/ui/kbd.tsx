import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface KbdProps extends HTMLAttributes<HTMLElement> {
  children: ReactNode;
}

export function Kbd({ children, className, ...props }: KbdProps) {
  return (
    <kbd
      {...props}
      className={cn(
        "inline-flex min-h-6 items-center justify-center rounded-[var(--r-1)] border border-[var(--hairline-strong)] bg-[var(--surface-raised)] px-1.5 py-0.5 font-mono text-[length:var(--step--1)] leading-none tabular-nums text-[var(--ink-2)]",
        "forced-colors:border-[ButtonBorder] forced-colors:bg-[Canvas] forced-colors:text-[CanvasText]",
        "[@media(pointer:coarse)]:hidden",
        className
      )}
    >
      {children}
    </kbd>
  );
}

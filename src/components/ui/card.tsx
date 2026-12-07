import type { HTMLAttributes, Ref } from "react";
import { cn } from "@/lib/utils";

export type CardVariant = "surface" | "subtle" | "elevated";
export type CardPadding = "none" | "sm" | "md" | "lg";

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  variant?: CardVariant;
  padding?: CardPadding;
  interactive?: boolean;
  ref?: Ref<HTMLDivElement>;
}

const VARIANT_CLASSES: Record<CardVariant, string> = {
  surface:
    "border border-[var(--border-subtle,var(--hairline))] bg-[var(--bg-surface,var(--surface))]",
  subtle:
    "border border-[var(--border-subtle,var(--hairline))] bg-[var(--bg-subtle,var(--surface-raised))]",
  elevated:
    "border border-[var(--border-subtle,var(--hairline))] bg-[var(--bg-surface,var(--surface))] shadow-[0_12px_32px_-22px_var(--shadow-color)]",
};

const PADDING_CLASSES: Record<CardPadding, string> = {
  none: "",
  sm: "p-4",
  md: "p-5",
  lg: "p-6 sm:p-8",
};

export function Card({
  variant = "surface",
  padding = "none",
  interactive = false,
  className,
  children,
  ref,
  ...props
}: CardProps) {
  return (
    <div
      ref={ref}
      className={cn(
        "rounded-[var(--r-3)] text-[var(--text-primary,var(--ink-1))]",
        "forced-colors:border-[ButtonBorder] forced-colors:shadow-none",
        VARIANT_CLASSES[variant],
        PADDING_CLASSES[padding],
        interactive &&
          "transition-[transform,border-color,box-shadow,background-color] duration-[var(--dur-2)] [transition-timing-function:var(--ease-paper)] hover:-translate-y-0.5 hover:border-[var(--hairline-strong)] hover:shadow-[0_16px_36px_-22px_var(--shadow-color)] motion-reduce:transition-none motion-reduce:hover:translate-y-0",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export interface CardHeaderProps extends HTMLAttributes<HTMLDivElement> {
  ref?: Ref<HTMLDivElement>;
}

export function CardHeader({
  className,
  children,
  ref,
  ...props
}: CardHeaderProps) {
  return (
    <div
      ref={ref}
      data-slot="card-header"
      className={cn("flex flex-col gap-1.5 px-5 pt-5 pb-3", className)}
      {...props}
    >
      {children}
    </div>
  );
}

export interface CardTitleProps extends HTMLAttributes<HTMLHeadingElement> {
  as?: "h1" | "h2" | "h3" | "h4" | "p" | "div";
  ref?: Ref<HTMLHeadingElement>;
}

export function CardTitle({
  as: Component = "h3",
  className,
  children,
  ref,
  ...props
}: CardTitleProps) {
  return (
    <Component
      ref={ref as Ref<never>}
      className={cn(
        "font-editorial text-[length:var(--step-1)] font-medium leading-snug tracking-tight text-[var(--text-primary,var(--ink-1))]",
        className
      )}
      {...props}
    >
      {children}
    </Component>
  );
}

export interface CardDescriptionProps extends HTMLAttributes<HTMLParagraphElement> {
  ref?: Ref<HTMLParagraphElement>;
}

export function CardDescription({
  className,
  children,
  ref,
  ...props
}: CardDescriptionProps) {
  return (
    <p
      ref={ref}
      className={cn(
        "text-[length:var(--step--1)] leading-relaxed text-[var(--text-secondary,var(--ink-2))]",
        className
      )}
      {...props}
    >
      {children}
    </p>
  );
}

export interface CardContentProps extends HTMLAttributes<HTMLDivElement> {
  ref?: Ref<HTMLDivElement>;
}

export function CardContent({
  className,
  children,
  ref,
  ...props
}: CardContentProps) {
  return (
    <div
      ref={ref}
      data-slot="card-content"
      className={cn("px-5 pb-5 pt-0 first:pt-5", className)}
      {...props}
    >
      {children}
    </div>
  );
}

export interface CardFooterProps extends HTMLAttributes<HTMLDivElement> {
  ref?: Ref<HTMLDivElement>;
}

export function CardFooter({
  className,
  children,
  ref,
  ...props
}: CardFooterProps) {
  return (
    <div
      ref={ref}
      data-slot="card-footer"
      className={cn(
        "flex flex-wrap items-center gap-3 px-5 pb-5 pt-0 first:pt-5",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

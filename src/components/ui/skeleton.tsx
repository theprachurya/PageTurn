import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

const SKELETON_ROUNDED_CLASSES = {
  none: "rounded-none",
  sm: "rounded-[var(--r-1)]",
  md: "rounded-[var(--r-2)]",
  lg: "rounded-[var(--r-3)]",
  full: "rounded-full",
} as const;

export type SkeletonRounded = keyof typeof SKELETON_ROUNDED_CLASSES;

export interface SkeletonProps extends HTMLAttributes<HTMLDivElement> {
  rounded?: SkeletonRounded | boolean;
}

export function Skeleton({
  rounded = "md",
  className,
  ...props
}: SkeletonProps) {
  const roundedKey: SkeletonRounded =
    rounded === true ? "full" : rounded === false ? "none" : rounded;

  return (
    <div
      aria-hidden="true"
      className={cn(
        "border border-[var(--border-subtle,var(--hairline))] bg-[color-mix(in_oklab,var(--text-primary,var(--ink-1))_8%,var(--bg-surface,var(--surface)))] motion-safe:animate-pulse motion-reduce:animate-none forced-colors:border-[ButtonBorder] forced-colors:bg-[GrayText]",
        SKELETON_ROUNDED_CLASSES[roundedKey],
        className
      )}
      {...props}
    />
  );
}

const LINE_WIDTH_CLASSES = {
  full: "w-full",
  "3/4": "w-3/4",
  "2/3": "w-2/3",
  "1/2": "w-1/2",
  "1/3": "w-1/3",
  "1/4": "w-1/4",
} as const;

const LINE_HEIGHT_CLASSES = {
  sm: "h-3",
  md: "h-4",
  lg: "h-5",
} as const;

export interface SkeletonLineProps {
  width?: keyof typeof LINE_WIDTH_CLASSES;
  height?: keyof typeof LINE_HEIGHT_CLASSES;
  className?: string;
}

export function SkeletonLine({
  width = "full",
  height = "md",
  className,
}: SkeletonLineProps) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "rounded-[var(--r-1)] bg-[color-mix(in_oklab,var(--ink-1)_8%,var(--surface))] border border-[var(--hairline)] motion-safe:animate-pulse motion-reduce:animate-none forced-colors:border-[ButtonBorder] forced-colors:bg-[GrayText]",
        LINE_WIDTH_CLASSES[width],
        LINE_HEIGHT_CLASSES[height],
        className
      )}
    />
  );
}

export interface SkeletonBlockProps {
  lines?: number;
  className?: string;
}

export function SkeletonBlock({ lines, className }: SkeletonBlockProps) {
  if (lines && lines > 0) {
    const widths: Array<keyof typeof LINE_WIDTH_CLASSES> = [
      "full",
      "3/4",
      "2/3",
      "1/2",
    ];
    return (
      <div
        aria-hidden="true"
        className={cn(
          "rounded-[var(--r-2)] border border-[var(--hairline)] bg-[var(--surface)] p-4 flex flex-col gap-2.5",
        "forced-colors:border-[ButtonBorder] forced-colors:bg-[Canvas]",
          className
        )}
      >
        {Array.from({ length: lines }).map((_, idx) => (
          <SkeletonLine
            key={idx}
            width={idx === lines - 1 ? widths[Math.min(idx, widths.length - 1)] : "full"}
          />
        ))}
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className={cn(
        "rounded-[var(--r-2)] border border-[var(--hairline)] bg-[color-mix(in_oklab,var(--ink-1)_7%,var(--surface))] motion-safe:animate-pulse motion-reduce:animate-none forced-colors:border-[ButtonBorder] forced-colors:bg-[GrayText]",
        className
      )}
    />
  );
}

const COVER_SIZE_CLASSES = {
  sm: "w-24",
  md: "w-36",
  lg: "w-48",
  full: "w-full",
} as const;

export interface SkeletonCoverProps {
  size?: keyof typeof COVER_SIZE_CLASSES;
  aspect?: "2/3" | "3/4";
  className?: string;
}

export function SkeletonCover({
  size = "md",
  aspect = "2/3",
  className,
}: SkeletonCoverProps) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "relative overflow-hidden rounded-[var(--r-2)] border border-[var(--hairline)] border-l-2 border-l-[var(--hairline-strong)] bg-[color-mix(in_oklab,var(--ink-1)_8%,var(--surface))] motion-safe:animate-pulse motion-reduce:animate-none forced-colors:border-[ButtonBorder] forced-colors:border-l-[ButtonBorder] forced-colors:bg-[Canvas]",
        aspect === "3/4" ? "aspect-[3/4]" : "aspect-[2/3]",
        COVER_SIZE_CLASSES[size],
        className
      )}
    >
      <div className="absolute inset-x-3 top-4 flex flex-col gap-2">
        <div className="h-2.5 w-3/4 rounded-[var(--r-1)] bg-[var(--hairline)] forced-colors:bg-[GrayText]" />
        <div className="h-2 w-1/2 rounded-[var(--r-1)] bg-[var(--hairline)] forced-colors:bg-[GrayText]" />
      </div>
    </div>
  );
}

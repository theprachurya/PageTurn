"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

const CLOTH_PALETTES = [
  { bg: "#274137", ink: "#f2ede3", accent: "#d8a45c", band: "rgba(255,255,255,0.12)" },
  { bg: "#6f3324", ink: "#f7f1e7", accent: "#e8c488", band: "rgba(255,255,255,0.14)" },
  { bg: "#243547", ink: "#f0ede6", accent: "#c79a63", band: "rgba(255,255,255,0.12)" },
  { bg: "#5c4928", ink: "#f6f0e4", accent: "#e4be7a", band: "rgba(255,255,255,0.14)" },
  { bg: "#3f2c3f", ink: "#f5efe6", accent: "#d99d7e", band: "rgba(255,255,255,0.12)" },
  { bg: "#262320", ink: "#efeae1", accent: "#e47d5d", band: "rgba(255,255,255,0.12)" },
] as const;

function hashTitle(title: string): number {
  let hash = 2166136261;
  for (let i = 0; i < title.length; i += 1) {
    hash ^= title.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) % CLOTH_PALETTES.length;
}

export interface BookCoverProps {
  title: string;
  author?: string | null;
  coverUrl?: string | null;
  showRibbon?: boolean;
  size?: "sm" | "md" | "lg";
  interactive?: boolean;
  viewTransitionName?: string;
  className?: string;
}

export function BookCover({
  title,
  author,
  coverUrl,
  showRibbon = false,
  size = "md",
  interactive = false,
  viewTransitionName,
  className,
}: BookCoverProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const palette = CLOTH_PALETTES[hashTitle(title || "PageTurn")];
  const hasValidCover = Boolean(coverUrl && failedUrl !== coverUrl);

  return (
    <div
      style={viewTransitionName ? { viewTransitionName } : undefined}
      className={cn(
        "relative aspect-[2/3] w-full overflow-hidden rounded-r-[10px] rounded-l-[3px] bg-[var(--bg-subtle,var(--surface-sunken))] select-none",
        interactive &&
          "transition-transform duration-[var(--dur-2)] [transition-timing-function:var(--ease-paper)] hover:-translate-y-1 group-hover:-translate-y-1 motion-reduce:transition-none motion-reduce:transform-none motion-reduce:hover:translate-y-0 motion-reduce:group-hover:translate-y-0",
        className
      )}
    >
      {/* Tactile spine groove & highlight */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 z-20 w-3.5 bg-gradient-to-r from-black/45 via-white/15 to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-[5px] z-20 w-px bg-white/20"
      />

      {/* Layered cream paper fore-edge */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-[3px] right-0 z-20 w-[4px] rounded-r-sm bg-gradient-to-l from-[#e9e0cf]/80 via-[#d8ccb8]/50 to-transparent"
      />

      {/* Bookmark ribbon for active reading */}
      {showRibbon && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 right-4 z-30 h-9 w-3 bg-[var(--accent-primary,var(--accent))] shadow-sm transition-transform duration-300 group-hover:translate-y-0.5 motion-reduce:transition-none motion-reduce:group-hover:translate-y-0"
        >
          <div className="absolute inset-x-0 bottom-0 h-2 bg-black/25 clip-ribbon-tip" />
        </div>
      )}

      {hasValidCover && coverUrl ? (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src={coverUrl}
          alt={title}
          loading="lazy"
          decoding="async"
          onError={() => setFailedUrl(coverUrl)}
          className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
        />
      ) : (
        <div
          className={cn(
            "relative flex h-full w-full flex-col justify-between",
            size === "sm" ? "p-2.5" : "p-4"
          )}
          style={{ backgroundColor: palette.bg, color: palette.ink }}
        >
          {/* Archival cloth weave & circular embossing */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-20"
            style={{
              backgroundImage:
                "repeating-linear-gradient(45deg, transparent, transparent 2px, rgba(255,255,255,0.06) 2px, rgba(255,255,255,0.06) 4px)",
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-8 bottom-8 h-32 w-32 rounded-full border opacity-35"
            style={{ borderColor: palette.accent }}
          />

          <div className="relative z-10 flex items-center justify-between pl-2">
            <span
              className="font-mono text-[9px] uppercase tracking-[0.16em] opacity-90"
              style={{ color: palette.ink }}
            >
              Edition
            </span>
            <span className="ml-2 h-px flex-1" style={{ backgroundColor: palette.band }} />
          </div>

          <div className="relative z-10 my-auto pl-2">
            <p
              className={cn(
                "font-editorial font-medium leading-[1.08] tracking-tight line-clamp-4",
                size === "lg"
                  ? "text-xl sm:text-2xl"
                  : size === "sm"
                    ? "text-xs"
                    : "text-sm sm:text-base"
              )}
            >
              {title}
            </p>
            <span
              className="mt-2.5 block h-0.5 w-7 rounded-full"
              style={{ backgroundColor: palette.accent }}
            />
          </div>

          <div className="relative z-10 pl-2">
            <p className="truncate font-mono text-[10px] tracking-wide opacity-95">
              {author || "Unattributed"}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

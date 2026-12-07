"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Search, Upload, User } from "lucide-react";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { appEvents } from "@/lib/app-events";
import { cn } from "@/lib/utils";

export interface TopHeaderProps {
  userInitial?: string | null;
  userLabel?: string | null;
  onOpenSearch?: () => void;
  onOpenUpload?: () => void;
}

export function TopHeader({
  userInitial = null,
  userLabel = null,
  onOpenSearch,
  onOpenUpload,
}: TopHeaderProps) {
  const pathname = usePathname();
  const isProfileActive = pathname === "/profile" || Boolean(pathname?.startsWith("/profile/"));

  return (
    <div
      role="banner"
      className={cn(
        "lg:hidden sticky top-0 z-30 w-full border-b border-[var(--border-subtle)]",
        "bg-[color-mix(in_oklab,var(--bg-surface)_95%,transparent)] backdrop-blur-md",
        "[@media(prefers-reduced-transparency:reduce)]:bg-[var(--bg-surface)]",
        "pt-[env(safe-area-inset-top,0px)]",
        "forced-colors:bg-[Canvas] forced-colors:border-[ButtonBorder]"
      )}
    >
      <div className="mx-auto flex h-14 w-full max-w-full items-center justify-between gap-2 px-3 sm:px-5">
        <Link
          href="/shelf"
          className="inline-flex min-h-11 min-w-0 items-center gap-2.5 rounded-[var(--r-2)] pr-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] forced-colors:focus-visible:outline-[Highlight]"
        >
          <span
            aria-hidden="true"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--r-2)] bg-[var(--accent-primary)] text-[var(--accent-ink)] font-editorial text-base font-semibold shadow-sm forced-colors:bg-[Highlight] forced-colors:text-[HighlightText]"
          >
            P
          </span>
          <span className="truncate font-editorial text-[length:var(--step-1)] font-medium tracking-tight text-[var(--text-primary)]">
            PageTurn
          </span>
        </Link>

        <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
          <button
            type="button"
            onClick={() => (onOpenSearch ? onOpenSearch() : appEvents.openCommandPalette())}
            aria-label="Search books and commands"
            title="Search (Cmd+K)"
            className={cn(
              "inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-[var(--r-2)] cursor-pointer select-none",
              "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]",
              "transition-colors duration-[var(--dur-1)] motion-reduce:transition-none",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] forced-colors:focus-visible:outline-[Highlight]"
            )}
          >
            <Search className="size-[18px]" aria-hidden="true" />
          </button>

          <ThemeToggle variant="compact" className="border-transparent bg-transparent" />

          <button
            type="button"
            onClick={() => (onOpenUpload ? onOpenUpload() : appEvents.openUploader())}
            aria-label="Import EPUB"
            title="Import EPUB (U)"
            className={cn(
              "inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-[var(--r-2)] cursor-pointer select-none",
              "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]",
              "transition-colors duration-[var(--dur-1)] motion-reduce:transition-none",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] forced-colors:focus-visible:outline-[Highlight]"
            )}
          >
            <Upload className="size-[18px]" aria-hidden="true" />
          </button>

          <Link
            href="/profile"
            aria-label="Profile"
            aria-current={isProfileActive ? "page" : undefined}
            title={userLabel ? `Profile (${userLabel})` : "Profile"}
            className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-[var(--r-2)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] forced-colors:focus-visible:outline-[Highlight]"
          >
            <span
              className={cn(
                "flex h-8 w-8 items-center justify-center rounded-full border font-editorial text-sm font-semibold",
                "transition-colors duration-[var(--dur-1)] motion-reduce:transition-none",
                isProfileActive
                  ? "border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-primary)] forced-colors:border-[Highlight] forced-colors:text-[Highlight]"
                  : "border-[var(--hairline-strong)] bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:border-[var(--accent-primary)]"
              )}
            >
              {userInitial ? (
                <span aria-hidden="true">{userInitial}</span>
              ) : (
                <User className="size-4" aria-hidden="true" />
              )}
            </span>
          </Link>
        </div>
      </div>
    </div>
  );
}

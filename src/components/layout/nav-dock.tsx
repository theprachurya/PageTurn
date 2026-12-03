"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  Library,
  Highlighter,
  History,
  Activity,
  Settings,
  Search,
  Plus,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { appEvents } from "@/lib/app-events";

const NAV_ITEMS = [
  { href: "/shelf", label: "Shelf", icon: BookOpen },
  { href: "/library", label: "Library", icon: Library },
  { href: "/highlights", label: "Notes", icon: Highlighter },
  { href: "/history", label: "History", icon: History },
  { href: "/stats", label: "Stats", icon: Activity },
] as const;

export function NavDock() {
  const pathname = usePathname();
  const [mobileHidden, setMobileHidden] = useState(false);

  // Reliable directional scroll auto-hide across all browsers (enhances scroll-state container queries)
  useEffect(() => {
    if (typeof window === "undefined") return;

    let lastY = window.scrollY;
    const handleScroll = () => {
      const maxY = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      const y = Math.max(0, Math.min(window.scrollY, maxY));
      if (Math.abs(y - lastY) < 4) return;
      setMobileHidden(y > lastY && y > 72);
      lastY = y;
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <>
      {/* Desktop: Floating Edge Command Rail (no top header, no footer) */}
      <aside
        aria-label="Workspace navigation"
        className="hidden md:flex fixed left-4 top-1/2 -translate-y-1/2 z-40 flex-col items-center gap-1.5 p-2 rounded-[26px] pt-glass"
      >
        <Link
          href="/shelf"
          aria-label="PageTurn Shelf"
          className="group relative flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--pt-accent)] text-[var(--pt-accent-ink)] font-editorial text-lg font-semibold shadow-sm transition-transform hover:scale-105"
        >
          <span>P</span>
          <span className="pointer-events-none absolute left-14 whitespace-nowrap rounded-lg pt-glass px-2.5 py-1 text-xs font-medium text-[var(--pt-ink)] opacity-0 translate-x-1 transition-all group-hover:opacity-100 group-hover:translate-x-0">
            PageTurn
          </span>
        </Link>

        <div className="my-1 h-px w-6 bg-[var(--pt-border)]" />

        <nav aria-label="Primary sections" className="flex flex-col items-center gap-1">
          {NAV_ITEMS.map((item) => {
            const isActive = pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-label={item.label}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "group relative flex h-10 w-10 items-center justify-center rounded-2xl transition-all cursor-pointer",
                  isActive
                    ? "bg-[var(--pt-accent-soft)] text-[var(--pt-accent)]"
                    : "text-[var(--pt-ink-muted)] hover:bg-[var(--pt-surface-raised)] hover:text-[var(--pt-ink)]"
                )}
              >
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute -left-2 h-5 w-1 rounded-r-full bg-[var(--pt-accent)]"
                  />
                )}
                <Icon className="h-[18px] w-[18px]" />
                <span className="pointer-events-none absolute left-14 whitespace-nowrap rounded-lg pt-glass px-2.5 py-1 text-xs font-medium text-[var(--pt-ink)] opacity-0 translate-x-1 transition-all group-hover:opacity-100 group-hover:translate-x-0 group-focus-visible:opacity-100 group-focus-visible:translate-x-0">
                  {item.label}
                </span>
              </Link>
            );
          })}
        </nav>

        <div className="my-1 h-px w-6 bg-[var(--pt-border)]" />

        <button
          type="button"
          onClick={() => appEvents.openCommandPalette()}
          aria-label="Search and commands"
          className="group relative flex h-10 w-10 items-center justify-center rounded-2xl text-[var(--pt-ink-muted)] hover:bg-[var(--pt-surface-raised)] hover:text-[var(--pt-ink)] transition-colors cursor-pointer"
        >
          <Search className="h-[18px] w-[18px]" />
          <span className="pointer-events-none absolute left-14 flex items-center gap-2 whitespace-nowrap rounded-lg pt-glass px-2.5 py-1 text-xs font-medium text-[var(--pt-ink)] opacity-0 translate-x-1 transition-all group-hover:opacity-100 group-hover:translate-x-0">
            <span>Search</span>
            <kbd className="font-mono text-[10px] text-[var(--pt-ink-subtle)]">Cmd+K</kbd>
          </span>
        </button>

        <button
          type="button"
          onClick={() => appEvents.openUploader()}
          aria-label="Import EPUB"
          className="group relative flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--pt-surface-raised)] text-[var(--pt-ink)] hover:bg-[var(--pt-accent)] hover:text-[var(--pt-accent-ink)] transition-colors cursor-pointer"
        >
          <Plus className="h-[18px] w-[18px]" />
          <span className="pointer-events-none absolute left-14 flex items-center gap-2 whitespace-nowrap rounded-lg pt-glass px-2.5 py-1 text-xs font-medium text-[var(--pt-ink)] opacity-0 translate-x-1 transition-all group-hover:opacity-100 group-hover:translate-x-0">
            <span>Import EPUB</span>
            <kbd className="font-mono text-[10px] text-[var(--pt-ink-subtle)]">U</kbd>
          </span>
        </button>

        <Link
          href="/settings"
          aria-label="Settings"
          aria-current={pathname.startsWith("/settings") ? "page" : undefined}
          className={cn(
            "group relative flex h-10 w-10 items-center justify-center rounded-2xl transition-colors cursor-pointer",
            pathname.startsWith("/settings")
              ? "bg-[var(--pt-accent-soft)] text-[var(--pt-accent)]"
              : "text-[var(--pt-ink-muted)] hover:bg-[var(--pt-surface-raised)] hover:text-[var(--pt-ink)]"
          )}
        >
          <Settings className="h-[18px] w-[18px]" />
          <span className="pointer-events-none absolute left-14 whitespace-nowrap rounded-lg pt-glass px-2.5 py-1 text-xs font-medium text-[var(--pt-ink)] opacity-0 translate-x-1 transition-all group-hover:opacity-100 group-hover:translate-x-0">
            Settings
          </span>
        </Link>
      </aside>

      {/* Mobile: Auto-hiding Floating Bottom Capsule */}
      <nav
        aria-label="Mobile navigation"
        className={cn(
          "pt-mobile-dock md:hidden fixed bottom-3 inset-x-2 z-40 mx-auto max-w-lg rounded-full pt-glass px-1.5 py-1.5",
          mobileHidden && "is-hidden"
        )}
      >
        <div className="flex items-center justify-between gap-0.5">
          {[...NAV_ITEMS, { href: "/settings", label: "Prefs", icon: Settings }].map((item) => {
            const isActive = pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-label={item.href === "/settings" ? "Settings" : item.label}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "flex flex-1 min-w-0 flex-col items-center justify-center gap-0.5 min-h-[44px] rounded-full px-1 py-1 transition-colors",
                  isActive
                    ? "bg-[var(--pt-accent-soft)] text-[var(--pt-accent)] font-semibold"
                    : "text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="text-[9px] sm:text-[10px] leading-none truncate max-w-full">
                  {item.label}
                </span>
              </Link>
            );
          })}

          <button
            type="button"
            onClick={() => appEvents.openUploader()}
            aria-label="Import EPUB"
            className="flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-full bg-[var(--pt-accent)] text-[var(--pt-accent-ink)] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => appEvents.openCommandPalette()}
            aria-label="Search"
            className="flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-full text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)] cursor-pointer"
          >
            <Search className="h-4 w-4" />
          </button>
        </div>
      </nav>
    </>
  );
}

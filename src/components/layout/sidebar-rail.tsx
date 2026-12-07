"use client";

import { useCallback, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  BookOpen,
  Highlighter,
  Home,
  Library,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  Timer,
  Upload,
  User,
  Users,
} from "lucide-react";
import { BookCover } from "@/components/books/book-cover";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { Kbd } from "@/components/ui/kbd";
import { appEvents } from "@/lib/app-events";
import { cn } from "@/lib/utils";

export const RAIL_COLLAPSED_STORAGE_KEY = "pageturn-rail-collapsed";
const RAIL_COLLAPSED_EVENT = "pageturn:rail-collapsed";

export function getStoredRailCollapsed(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return localStorage.getItem(RAIL_COLLAPSED_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

export function setStoredRailCollapsed(collapsed: boolean): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(RAIL_COLLAPSED_STORAGE_KEY, collapsed ? "true" : "false");
  } catch {
    // Ignore storage errors when blocked
  }
  window.dispatchEvent(new CustomEvent(RAIL_COLLAPSED_EVENT, { detail: collapsed }));
}

function subscribeRailCollapsed(onStoreChange: () => void): () => void {
  if (typeof window === "undefined") return () => {};

  const handleStorage = (event: StorageEvent) => {
    if (event.key === RAIL_COLLAPSED_STORAGE_KEY || event.key === null) {
      onStoreChange();
    }
  };

  const handleCustom = () => {
    onStoreChange();
  };

  window.addEventListener("storage", handleStorage);
  window.addEventListener(RAIL_COLLAPSED_EVENT, handleCustom);
  return () => {
    window.removeEventListener("storage", handleStorage);
    window.removeEventListener(RAIL_COLLAPSED_EVENT, handleCustom);
  };
}

const getServerRailCollapsed = (): boolean => false;

export function useRailCollapsed() {
  const collapsed = useSyncExternalStore(
    subscribeRailCollapsed,
    getStoredRailCollapsed,
    getServerRailCollapsed
  );

  const setCollapsed = useCallback((next: boolean) => {
    setStoredRailCollapsed(next);
  }, []);

  const toggleCollapsed = useCallback(() => {
    setStoredRailCollapsed(!getStoredRailCollapsed());
  }, []);

  return { collapsed, setCollapsed, toggleCollapsed };
}

export interface SidebarActiveBook {
  book_id: string;
  title: string;
  author?: string | null;
  cover_url?: string | null;
  progress_percentage?: number;
  current_cfi?: string | null;
  status?: string | null;
}

export interface SidebarRailProps {
  activeBook?: SidebarActiveBook | null;
  booksLoading?: boolean;
  userInitial?: string | null;
  userLabel?: string | null;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  onOpenSearch?: () => void;
  onOpenUpload?: () => void;
}

interface NavItemConfig {
  href: string;
  label: string;
  icon: typeof Home;
  matchPrefixes: readonly string[];
}

const PRIMARY_NAV_ITEMS: readonly NavItemConfig[] = [
  { href: "/shelf", label: "Home", icon: Home, matchPrefixes: ["/shelf", "/home"] },
  { href: "/library", label: "Vault", icon: Library, matchPrefixes: ["/library"] },
  { href: "/studio", label: "Studio", icon: Timer, matchPrefixes: ["/studio"] },
  {
    href: "/chronicle",
    label: "Chronicle",
    icon: BarChart3,
    matchPrefixes: ["/chronicle", "/history", "/stats"],
  },
  { href: "/clubs", label: "Clubs", icon: Users, matchPrefixes: ["/clubs"] },
  { href: "/highlights", label: "Marginalia", icon: Highlighter, matchPrefixes: ["/highlights"] },
];

function isRouteActive(pathname: string | null, prefixes: readonly string[]): boolean {
  if (!pathname) return false;
  return prefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

export function SidebarRail({
  activeBook = null,
  booksLoading = false,
  userInitial = null,
  userLabel = null,
  collapsed,
  onToggleCollapse,
  onOpenSearch,
  onOpenUpload,
}: SidebarRailProps) {
  const pathname = usePathname();
  const internalRail = useRailCollapsed();
  const isCollapsed = collapsed ?? internalRail.collapsed;
  const handleToggleCollapse = onToggleCollapse ?? internalRail.toggleCollapsed;

  const isProfileActive = isRouteActive(pathname, ["/profile"]);
  const isSettingsActive = isRouteActive(pathname, ["/settings"]);
  const clampedProgress = activeBook
    ? Math.max(0, Math.min(100, Math.round(activeBook.progress_percentage ?? 0)))
    : 0;

  return (
    <aside
      aria-label="Primary sidebar"
      className={cn(
        "hidden lg:flex fixed inset-y-0 left-0 z-40 flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] overflow-x-hidden",
        "transition-[width] duration-[var(--dur-2)] [transition-timing-function:var(--ease-paper)] motion-reduce:transition-none",
        "forced-colors:bg-[Canvas] forced-colors:border-[ButtonBorder]",
        isCollapsed ? "w-[4.5rem]" : "w-60"
      )}
    >
      {/* Top brand and collapse toggle */}
      <div
        className={cn(
          "shrink-0 border-b border-[var(--border-subtle)]",
          isCollapsed
            ? "flex flex-col items-center gap-2 px-2 py-3"
            : "flex items-center justify-between gap-2 px-3 py-3"
        )}
      >
        <Link
          href="/shelf"
          aria-label={isCollapsed ? "PageTurn Home" : undefined}
          title={isCollapsed ? "PageTurn Home" : undefined}
          className={cn(
            "inline-flex min-h-11 items-center rounded-[var(--r-2)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] forced-colors:focus-visible:outline-[Highlight]",
            isCollapsed ? "min-w-11 justify-center" : "min-w-0 gap-2.5 px-1"
          )}
        >
          <span
            aria-hidden="true"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--r-2)] bg-[var(--accent-primary)] text-[var(--accent-ink)] font-editorial text-lg font-semibold shadow-sm forced-colors:bg-[Highlight] forced-colors:text-[HighlightText]"
          >
            P
          </span>
          {!isCollapsed && (
            <span className="truncate font-editorial text-[length:var(--step-1)] font-medium tracking-tight text-[var(--text-primary)]">
              PageTurn
            </span>
          )}
        </Link>

        <button
          type="button"
          onClick={handleToggleCollapse}
          aria-expanded={!isCollapsed}
          aria-controls="workspace-navigation"
          aria-label={isCollapsed ? "Expand navigation rail" : "Collapse navigation rail"}
          title={isCollapsed ? "Expand navigation rail" : "Collapse navigation rail"}
          className={cn(
            "inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-[var(--r-2)] cursor-pointer select-none",
            "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]",
            "transition-colors duration-[var(--dur-1)] motion-reduce:transition-none",
            "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] forced-colors:focus-visible:outline-[Highlight]"
          )}
        >
          {isCollapsed ? (
            <PanelLeftOpen className="size-4" aria-hidden="true" />
          ) : (
            <PanelLeftClose className="size-4" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Navigation and utilities */}
      <div className="flex-1 min-h-0 overflow-y-auto px-2.5 py-3 space-y-3">
        <nav
          id="workspace-navigation"
          aria-label="Workspace navigation"
          className="space-y-1"
        >
          {PRIMARY_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = isRouteActive(pathname, item.matchPrefixes);

            return (
              <Link
                key={item.href}
                href={item.href}
                aria-label={isCollapsed ? item.label : undefined}
                title={isCollapsed ? item.label : undefined}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "relative flex min-h-11 items-center rounded-[var(--r-2)] text-[length:var(--step--1)] select-none",
                  "transition-colors duration-[var(--dur-1)] [transition-timing-function:var(--ease-paper)] motion-reduce:transition-none",
                  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] forced-colors:focus-visible:outline-[Highlight]",
                  isCollapsed ? "justify-center px-0" : "gap-3 px-3 py-2",
                  isActive
                    ? "bg-[var(--accent-soft)] text-[var(--accent-primary)] font-semibold forced-colors:border forced-colors:border-[Highlight] forced-colors:text-[Highlight]"
                    : "text-[var(--text-secondary)] font-medium hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                )}
              >
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 top-1/2 -translate-y-1/2 h-5 w-1 rounded-r-full bg-[var(--accent-primary)] forced-colors:bg-[Highlight]"
                  />
                )}
                <Icon
                  className="size-[18px] shrink-0"
                  strokeWidth={isActive ? 2.2 : 1.75}
                  aria-hidden="true"
                />
                {!isCollapsed && <span className="truncate">{item.label}</span>}
              </Link>
            );
          })}
        </nav>

        <div className="mx-1 h-px bg-[var(--border-subtle)]" role="separator" />

        <div className="space-y-1" role="region" aria-label="Workspace tools">
          <button
            type="button"
            onClick={() => (onOpenSearch ? onOpenSearch() : appEvents.openCommandPalette())}
            aria-label="Search books and commands"
            title={isCollapsed ? "Search (Cmd+K)" : undefined}
            className={cn(
              "flex w-full min-h-11 items-center rounded-[var(--r-2)] text-[length:var(--step--1)] font-medium cursor-pointer select-none",
              "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]",
              "transition-colors duration-[var(--dur-1)] motion-reduce:transition-none",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] forced-colors:focus-visible:outline-[Highlight]",
              isCollapsed ? "justify-center px-0" : "gap-3 px-3 py-2"
            )}
          >
            <Search className="size-[18px] shrink-0" aria-hidden="true" />
            {!isCollapsed && (
              <>
                <span className="flex-1 text-left truncate">Search</span>
                <Kbd>Cmd+K</Kbd>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => (onOpenUpload ? onOpenUpload() : appEvents.openUploader())}
            aria-label="Import EPUB"
            title={isCollapsed ? "Import EPUB (U)" : undefined}
            className={cn(
              "flex w-full min-h-11 items-center rounded-[var(--r-2)] text-[length:var(--step--1)] font-medium cursor-pointer select-none",
              "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]",
              "transition-colors duration-[var(--dur-1)] motion-reduce:transition-none",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] forced-colors:focus-visible:outline-[Highlight]",
              isCollapsed ? "justify-center px-0" : "gap-3 px-3 py-2"
            )}
          >
            <Upload className="size-[18px] shrink-0" aria-hidden="true" />
            {!isCollapsed && (
              <>
                <span className="flex-1 text-left truncate">Import EPUB</span>
                <Kbd>U</Kbd>
              </>
            )}
          </button>

          <Link
            href="/profile"
            aria-label={isCollapsed ? (userLabel ? `Profile (${userLabel})` : "Profile") : undefined}
            title={isCollapsed ? (userLabel ? `Profile (${userLabel})` : "Profile") : undefined}
            aria-current={isProfileActive ? "page" : undefined}
            className={cn(
              "relative flex min-h-11 items-center rounded-[var(--r-2)] text-[length:var(--step--1)] select-none",
              "transition-colors duration-[var(--dur-1)] motion-reduce:transition-none",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] forced-colors:focus-visible:outline-[Highlight]",
              isCollapsed ? "justify-center px-0" : "gap-3 px-3 py-2",
              isProfileActive
                ? "bg-[var(--accent-soft)] text-[var(--accent-primary)] font-semibold forced-colors:border forced-colors:border-[Highlight] forced-colors:text-[Highlight]"
                : "text-[var(--text-secondary)] font-medium hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
            )}
          >
            {isProfileActive && (
              <span
                aria-hidden="true"
                className="absolute left-0 top-1/2 -translate-y-1/2 h-5 w-1 rounded-r-full bg-[var(--accent-primary)] forced-colors:bg-[Highlight]"
              />
            )}
            <span
              aria-hidden="true"
              className={cn(
                "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border font-editorial text-[11px] font-semibold",
                isProfileActive
                  ? "border-[var(--accent-primary)] bg-[var(--bg-surface)] text-[var(--accent-primary)]"
                  : "border-[var(--hairline-strong)] bg-[var(--bg-subtle)] text-[var(--text-primary)]"
              )}
            >
              {userInitial ? userInitial : <User className="size-3.5" aria-hidden="true" />}
            </span>
            {!isCollapsed && <span className="truncate">Profile</span>}
          </Link>

          <Link
            href="/settings"
            aria-label={isCollapsed ? "Settings" : undefined}
            title={isCollapsed ? "Settings" : undefined}
            aria-current={isSettingsActive ? "page" : undefined}
            className={cn(
              "relative flex min-h-11 items-center rounded-[var(--r-2)] text-[length:var(--step--1)] select-none",
              "transition-colors duration-[var(--dur-1)] motion-reduce:transition-none",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] forced-colors:focus-visible:outline-[Highlight]",
              isCollapsed ? "justify-center px-0" : "gap-3 px-3 py-2",
              isSettingsActive
                ? "bg-[var(--accent-soft)] text-[var(--accent-primary)] font-semibold forced-colors:border forced-colors:border-[Highlight] forced-colors:text-[Highlight]"
                : "text-[var(--text-secondary)] font-medium hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
            )}
          >
            {isSettingsActive && (
              <span
                aria-hidden="true"
                className="absolute left-0 top-1/2 -translate-y-1/2 h-5 w-1 rounded-r-full bg-[var(--accent-primary)] forced-colors:bg-[Highlight]"
              />
            )}
            <Settings
              className="size-[18px] shrink-0"
              strokeWidth={isSettingsActive ? 2.2 : 1.75}
              aria-hidden="true"
            />
            {!isCollapsed && <span className="truncate">Settings</span>}
          </Link>

          <div
            className={cn(
              "flex items-center pt-1",
              isCollapsed ? "justify-center" : "justify-between gap-2 px-3 py-1"
            )}
          >
            {!isCollapsed && (
              <span className="text-[length:var(--step--1)] font-medium text-[var(--text-secondary)]">
                Appearance
              </span>
            )}
            <ThemeToggle variant="compact" />
          </div>
        </div>
      </div>

      {/* Active Reading Mini-Widget */}
      <div className="shrink-0 border-t border-[var(--border-subtle)] p-2.5">
        {activeBook ? (
          isCollapsed ? (
            <Link
              href={`/read/${activeBook.book_id}`}
              title={`Continue "${activeBook.title}" (${clampedProgress}%)`}
              aria-label={`Continue reading ${activeBook.title}, ${clampedProgress}% complete`}
              className="group flex flex-col items-center gap-1.5 rounded-[var(--r-2)] p-1.5 min-h-11 hover:bg-[var(--bg-subtle)] transition-colors motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] forced-colors:focus-visible:outline-[Highlight]"
            >
              <BookCover
                title={activeBook.title}
                author={activeBook.author}
                coverUrl={activeBook.cover_url}
                size="sm"
                className="w-9 shadow-sm"
              />
              <span
                aria-hidden="true"
                className="h-1 w-9 overflow-hidden rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)]"
              >
                <span
                  className="block h-full rounded-full bg-[var(--accent-sage)]"
                  style={{ width: `${clampedProgress}%` }}
                />
              </span>
            </Link>
          ) : (
            <div className="rounded-[var(--r-2)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/70 p-2.5 transition-colors hover:border-[var(--hairline-strong)] motion-reduce:transition-none forced-colors:border-[ButtonBorder]">
              <Link
                href={`/read/${activeBook.book_id}`}
                className="group flex items-center gap-2.5 rounded-[var(--r-1)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] forced-colors:focus-visible:outline-[Highlight]"
              >
                <BookCover
                  title={activeBook.title}
                  author={activeBook.author}
                  coverUrl={activeBook.cover_url}
                  size="sm"
                  className="w-9 shrink-0 shadow-sm"
                />
                <div className="min-w-0 flex-1">
                  <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--text-secondary)] leading-none">
                    {activeBook.status === "completed" ? "Completed" : "Active book"}
                  </p>
                  <p className="mt-1 truncate font-editorial text-[length:var(--step--1)] font-medium text-[var(--text-primary)] group-hover:text-[var(--accent-primary)] transition-colors motion-reduce:transition-none">
                    {activeBook.title}
                  </p>
                  <div className="mt-1.5 flex items-center gap-2">
                    <div
                      aria-hidden="true"
                      className="h-1.5 flex-1 overflow-hidden rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
                    >
                      <div
                        className="h-full rounded-full bg-[var(--accent-sage)] transition-[width] duration-[var(--dur-2)] motion-reduce:transition-none forced-colors:bg-[Highlight]"
                        style={{ width: `${clampedProgress}%` }}
                      />
                    </div>
                    <span className="font-mono text-[11px] leading-none tabular-nums text-[var(--text-secondary)]">
                      {clampedProgress}%
                    </span>
                  </div>
                </div>
              </Link>

              <div className="mt-2 flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-1.5 text-[11px]">
                <Link
                  href={`/read/${activeBook.book_id}`}
                  className="font-medium text-[var(--accent-primary)] hover:text-[var(--accent-hover)] transition-colors motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
                >
                  Resume reading
                </Link>
                <Link
                  href={`/book/${activeBook.book_id}`}
                  aria-label={`View details for ${activeBook.title}`}
                  className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
                >
                  Dossier
                </Link>
              </div>
            </div>
          )
        ) : booksLoading ? (
          isCollapsed ? (
            <div className="flex justify-center p-1.5" aria-hidden="true">
              <div className="h-12 w-9 rounded-[var(--r-1)] bg-[var(--bg-subtle)] animate-pulse motion-reduce:animate-none" />
            </div>
          ) : (
            <div
              aria-hidden="true"
              className="rounded-[var(--r-2)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50 p-2.5 flex items-center gap-2.5"
            >
              <div className="h-12 w-9 shrink-0 rounded-[var(--r-1)] bg-[var(--bg-subtle)] animate-pulse motion-reduce:animate-none" />
              <div className="flex-1 space-y-2">
                <div className="h-2.5 w-16 rounded bg-[var(--bg-subtle)] animate-pulse motion-reduce:animate-none" />
                <div className="h-3.5 w-full rounded bg-[var(--bg-subtle)] animate-pulse motion-reduce:animate-none" />
              </div>
            </div>
          )
        ) : isCollapsed ? (
          <Link
            href="/library"
            aria-label="Open Vault"
            title="Open Vault"
            className="flex min-h-11 min-w-11 items-center justify-center rounded-[var(--r-2)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/65 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--hairline-strong)] transition-colors motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
          >
            <BookOpen className="size-4" aria-hidden="true" />
          </Link>
        ) : (
          <div className="rounded-[var(--r-2)] border border-dashed border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50 p-3 space-y-2.5">
            <p className="font-editorial text-[length:var(--step--1)] leading-snug text-[var(--text-primary)]">
              Open a volume or bring an EPUB to your desk.
            </p>
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium">
              <Link
                href="/library"
                className="inline-flex min-h-8 items-center rounded-[var(--r-1)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-[var(--text-primary)] hover:border-[var(--hairline-strong)] transition-colors motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
              >
                Open Vault
              </Link>
              <button
                type="button"
                onClick={() => (onOpenUpload ? onOpenUpload() : appEvents.openUploader())}
                className="inline-flex min-h-8 items-center rounded-[var(--r-1)] bg-[var(--accent-primary)] px-2.5 py-1 text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
              >
                Import EPUB
              </button>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}

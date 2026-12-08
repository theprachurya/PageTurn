"use client";

import { Fragment, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Type,
  Plus,
  Minus,
  X,
  Menu,
  Bookmark,
  Highlighter,
  Search,
  List,
  MessageSquare,
  Volume2,
  Square,
  Trash2,
  Maximize2,
  Minimize2,
  Sliders,
  Download,
  Columns2,
  ScanLine,
  Expand,
  Shrink,
  Pause,
  Play,
} from "lucide-react";
import type { ReaderSettings } from "@/lib/reader-settings";
import { cn } from "@/lib/utils";
import { HIGHLIGHT_COLORS, type HighlightColor } from "./highlight-popover";

export interface NavItem {
  id: string;
  href: string;
  label: string;
  subitems?: NavItem[];
}

export interface BookmarkData {
  id: string;
  cfi: string;
  label: string;
  created_at: string;
}

export interface HighlightData {
  id: string;
  cfi_range: string;
  color: string;
  note?: string | null;
  text?: string;
  created_at: string;
}

export interface SearchResultItem {
  cfi: string;
  excerpt: string;
  query?: string;
}

interface ReaderToolbarProps {
  visible: boolean;
  bookTitle?: string;
  settings: ReaderSettings;
  onSettingsChange: (settings: Partial<ReaderSettings>) => void;
  chapter: string;
  progress: number;
  chapterProgress?: number;
  toc: NavItem[];
  bookmarks?: BookmarkData[];
  highlights?: HighlightData[];
  estimatedTimeRemaining?: number | null;
  isBookmarked: boolean;
  distractionFree?: boolean;
  onToggleDistractionFree?: () => void;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
  sessionSeconds?: number;
  isTimerPaused?: boolean;
  onToggleTimerPaused?: () => void;
  onOpenQuickCapture?: () => void;
  onNavigate: (cfi: string) => void;
  onNextChapter?: () => void;
  onPrevChapter?: () => void;
  onToggleBookmark: () => void;
  onDeleteBookmark: (bookmarkId: string) => void;
  onExportBookNotes?: () => void;
  onToggleTTS: () => void;
  isReadingAloud: boolean;
  onSearch?: (query: string) => void;
  onClearSearch?: () => void;
  searchResults?: SearchResultItem[];
  isSearching?: boolean;
  sidebarOpen?: boolean;
  onSidebarOpenChange?: (open: boolean) => void;
  onClose: () => void;
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function HighlightedExcerpt({ excerpt, query }: { excerpt: string; query?: string }) {
  const cleanQuery = query?.trim();
  if (!cleanQuery) return <>{excerpt}</>;

  const parts = excerpt.split(new RegExp(`(${escapeRegExp(cleanQuery)})`, "gi"));
  const lowerQuery = cleanQuery.toLowerCase();

  return (
    <>
      {parts.map((part, idx) =>
        part.toLowerCase() === lowerQuery ? (
          <strong key={idx} className="text-[var(--pt-accent)] font-semibold">
            {part}
          </strong>
        ) : (
          <Fragment key={idx}>{part}</Fragment>
        )
      )}
    </>
  );
}

function formatSessionClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

const EDITORIAL_MARK_BORDER: Record<string, string> = {
  ochre: "var(--mark-ochre-stroke, #9a6922)",
  sage: "var(--mark-sage-stroke, #2b6750)",
  rose: "var(--mark-rose-stroke, #8a2f25)",
  slate: "var(--mark-slate-stroke, #415a77)",
};

const SURFACE_OPTIONS = [
  {
    value: "light" as const,
    label: "Light",
    swatchBg: "#ffffff",
    swatchInk: "#18181b",
    swatchBorder: "#d4d4d8",
  },
  {
    value: "sepia" as const,
    label: "Paper",
    swatchBg: "#F4ECD8",
    swatchInk: "#3B2D22",
    swatchBorder: "#DDD0B6",
  },
  {
    value: "dark" as const,
    label: "Midnight",
    swatchBg: "#121110",
    swatchInk: "#F4F1EA",
    swatchBorder: "#2E2A26",
  },
  {
    value: "eink" as const,
    label: "E-Ink",
    swatchBg: "#f7f7f5",
    swatchInk: "#09090b",
    swatchBorder: "#a1a1aa",
  },
];

export function ReaderToolbar({
  visible,
  bookTitle,
  settings,
  onSettingsChange,
  chapter,
  progress,
  chapterProgress = 0,
  toc,
  bookmarks = [],
  highlights = [],
  estimatedTimeRemaining,
  isBookmarked,
  distractionFree = false,
  onToggleDistractionFree,
  isFullscreen = false,
  onToggleFullscreen,
  sessionSeconds,
  isTimerPaused = false,
  onToggleTimerPaused,
  onOpenQuickCapture,
  onNavigate,
  onNextChapter,
  onPrevChapter,
  onToggleBookmark,
  onDeleteBookmark,
  onExportBookNotes,
  onToggleTTS,
  isReadingAloud,
  onSearch,
  onClearSearch,
  searchResults = [],
  isSearching = false,
  sidebarOpen,
  onSidebarOpenChange,
  onClose,
}: ReaderToolbarProps) {
  const router = useRouter();
  const [internalSidebar, setInternalSidebar] = useState(false);
  const showSidebar = sidebarOpen !== undefined ? sidebarOpen : internalSidebar;
  const setShowSidebar = (next: boolean) => {
    setInternalSidebar(next);
    onSidebarOpenChange?.(next);
  };
  const [showTypographyDrawer, setShowTypographyDrawer] = useState(false);
  const [activeTab, setActiveTab] = useState<"toc" | "bookmarks" | "highlights" | "search">("toc");
  const [searchQuery, setSearchQuery] = useState("");

  if (!visible) return null;

  return (
    <div className="fixed inset-0 z-50 pointer-events-none text-[var(--pt-ink)] font-sans">
      {/* Floating Top Instrument Capsule (no heavy full-width header) */}
      <div className="pointer-events-auto absolute top-3 sm:top-4 inset-x-2.5 sm:inset-x-6 flex justify-center">
        <div className="pt-glass w-full max-w-4xl rounded-full px-2 sm:px-4 py-1.5 sm:py-2 flex items-center justify-between gap-1 sm:gap-2">
          <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
            <button
              type="button"
              onClick={() => router.push("/shelf")}
              className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full text-[var(--pt-ink-muted)] hover:bg-[var(--pt-surface-raised)] hover:text-[var(--pt-ink)] transition-colors cursor-pointer"
              title="Back to Salon"
              aria-label="Back to Salon"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setShowSidebar(!showSidebar);
                if (!showSidebar) setActiveTab("toc");
              }}
              className={cn(
                "flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full transition-colors cursor-pointer",
                showSidebar
                  ? "bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]"
                  : "text-[var(--pt-ink-muted)] hover:bg-[var(--pt-surface-raised)] hover:text-[var(--pt-ink)]"
              )}
              title="Table of contents, notes, and search"
              aria-label="Open book index"
            >
              <Menu className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 min-w-0 text-center px-1">
            <p className="font-editorial text-sm sm:text-base font-medium text-[var(--pt-ink)] truncate">
              {bookTitle || chapter || "Reading"}
            </p>
            <div className="flex items-center justify-center gap-1.5 text-[11px] font-mono text-[var(--pt-ink-muted)]">
              {onPrevChapter && (
                <button
                  type="button"
                  onClick={onPrevChapter}
                  className="p-0.5 rounded text-[var(--pt-ink-subtle)] hover:text-[var(--pt-accent)] cursor-pointer"
                  title="Previous Chapter"
                  aria-label="Previous Chapter"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
              )}
              <span className="truncate max-w-[140px] sm:max-w-[240px]">
                {chapter || "Section"}
              </span>
              <span className="font-semibold text-[var(--pt-accent)] tabular-nums">
                {Math.round(progress)}%
              </span>
              {estimatedTimeRemaining !== undefined &&
                estimatedTimeRemaining !== null &&
                estimatedTimeRemaining > 0 && (
                  <span className="hidden sm:inline text-[var(--pt-ink-subtle)] tabular-nums">
                    ({estimatedTimeRemaining}m left)
                  </span>
                )}
              {chapterProgress > 0 && (
                <span className="hidden md:inline text-[var(--pt-ink-subtle)] tabular-nums">
                  {Math.round(chapterProgress)}% ch
                </span>
              )}
              {onNextChapter && (
                <button
                  type="button"
                  onClick={onNextChapter}
                  className="p-0.5 rounded text-[var(--pt-ink-subtle)] hover:text-[var(--pt-accent)] cursor-pointer"
                  title="Next Chapter"
                  aria-label="Next Chapter"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
            {sessionSeconds !== undefined && (
              <div className="hidden md:inline-flex items-center gap-1 rounded-full border border-[var(--pt-border)] bg-[var(--pt-bg)] px-2.5 py-1 text-[11px] font-mono text-[var(--pt-ink)] mr-0.5">
                <span
                  aria-hidden="true"
                  className={cn(
                    "size-1.5 rounded-full shrink-0",
                    isTimerPaused ? "bg-[var(--pt-ink-subtle)]" : "bg-[var(--pt-sage)]"
                  )}
                />
                <span className="tabular-nums">{formatSessionClock(sessionSeconds)}</span>
                {onToggleTimerPaused && (
                  <button
                    type="button"
                    onClick={onToggleTimerPaused}
                    className="p-0.5 rounded-full text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)] transition-colors cursor-pointer"
                    title={isTimerPaused ? "Resume reading timer" : "Pause reading timer"}
                    aria-label={isTimerPaused ? "Resume reading timer" : "Pause reading timer"}
                  >
                    {isTimerPaused ? (
                      <Play className="w-3 h-3" />
                    ) : (
                      <Pause className="w-3 h-3" />
                    )}
                  </button>
                )}
                {onOpenQuickCapture && (
                  <button
                    type="button"
                    onClick={onOpenQuickCapture}
                    className="p-0.5 rounded-full text-[var(--pt-ink-muted)] hover:text-[var(--pt-accent)] transition-colors cursor-pointer"
                    title="Quick quote capture"
                    aria-label="Quick quote capture"
                  >
                    <Highlighter className="w-3 h-3" />
                  </button>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={onToggleBookmark}
              className={cn(
                "flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full transition-colors cursor-pointer",
                isBookmarked
                  ? "bg-[var(--pt-accent-soft)] text-[var(--pt-accent)]"
                  : "text-[var(--pt-ink-muted)] hover:bg-[var(--pt-surface-raised)] hover:text-[var(--pt-ink)]"
              )}
              title={isBookmarked ? "Remove Bookmark" : "Add Bookmark"}
              aria-label="Bookmark this page"
            >
              <Bookmark className={cn("w-4 h-4", isBookmarked && "fill-current")} />
            </button>

            <button
              type="button"
              onClick={onToggleTTS}
              className={cn(
                "flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full transition-colors cursor-pointer",
                isReadingAloud
                  ? "bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]"
                  : "text-[var(--pt-ink-muted)] hover:bg-[var(--pt-surface-raised)] hover:text-[var(--pt-ink)]"
              )}
              title={isReadingAloud ? "Stop Read Aloud" : "Read Aloud"}
              aria-label="Read aloud"
            >
              {isReadingAloud ? <Square className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => setShowTypographyDrawer(!showTypographyDrawer)}
              className={cn(
                "flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full transition-colors cursor-pointer",
                showTypographyDrawer
                  ? "bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]"
                  : "text-[var(--pt-ink-muted)] hover:bg-[var(--pt-surface-raised)] hover:text-[var(--pt-ink)]"
              )}
              title="Typography & Canvas"
              aria-label="Typography settings"
            >
              <Sliders className="w-4 h-4" />
            </button>

            {onToggleDistractionFree && (
              <button
                type="button"
                onClick={onToggleDistractionFree}
                className={cn(
                  "hidden sm:flex h-9 w-9 items-center justify-center rounded-full transition-colors cursor-pointer",
                  distractionFree
                    ? "bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]"
                    : "text-[var(--pt-ink-muted)] hover:bg-[var(--pt-surface-raised)] hover:text-[var(--pt-ink)]"
                )}
                title="Zen Mode (F)"
                aria-label="Toggle Zen Mode"
              >
                {distractionFree ? (
                  <Minimize2 className="w-4 h-4" />
                ) : (
                  <Maximize2 className="w-4 h-4" />
                )}
              </button>
            )}

            {onToggleFullscreen && (
              <button
                type="button"
                onClick={onToggleFullscreen}
                className={cn(
                  "hidden sm:flex h-9 w-9 items-center justify-center rounded-full transition-colors cursor-pointer",
                  isFullscreen
                    ? "bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]"
                    : "text-[var(--pt-ink-muted)] hover:bg-[var(--pt-surface-raised)] hover:text-[var(--pt-ink)]"
                )}
                title={isFullscreen ? "Exit Fullscreen" : "Enter Fullscreen"}
                aria-label={isFullscreen ? "Exit Fullscreen" : "Enter Fullscreen"}
              >
                {isFullscreen ? (
                  <Shrink className="w-4 h-4" />
                ) : (
                  <Expand className="w-4 h-4" />
                )}
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full text-[var(--pt-ink-muted)] hover:bg-[var(--pt-surface-raised)] hover:text-[var(--pt-ink)] transition-colors cursor-pointer"
              title="Hide controls"
              aria-label="Hide controls"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Slide-over Index & Marginalia Sheet */}
      {showSidebar && (
        <aside
          aria-label="Book index and annotations"
          className="pointer-events-auto absolute inset-y-3 inset-x-3 sm:inset-x-auto sm:left-3 sm:w-[min(90vw,370px)] pt-glass rounded-3xl z-50 flex flex-col overflow-hidden"
        >
          <div className="p-4 border-b border-[var(--pt-border)] space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-editorial text-lg font-medium truncate pr-2">
                {bookTitle || "Book Index"}
              </h2>
              <button
                type="button"
                onClick={() => setShowSidebar(false)}
                className="p-1.5 hover:bg-[var(--pt-surface-raised)] text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)] rounded-full cursor-pointer"
                aria-label="Close book index"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-4 gap-1 bg-[var(--pt-bg)] border border-[var(--pt-border)] p-1 rounded-full">
              {[
                { id: "toc" as const, icon: List, label: "Chapters" },
                { id: "bookmarks" as const, icon: Bookmark, label: "Marks" },
                { id: "highlights" as const, icon: Highlighter, label: "Notes" },
                { id: "search" as const, icon: Search, label: "Search" },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={cn(
                    "py-1.5 flex items-center justify-center gap-1 rounded-full text-[11px] font-medium transition-colors cursor-pointer",
                    activeTab === t.id
                      ? "bg-[var(--pt-accent)] text-[var(--pt-accent-ink)] font-semibold"
                      : "text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]"
                  )}
                  title={t.label}
                >
                  <t.icon className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{t.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-3.5 space-y-1.5">
            {activeTab === "toc" &&
              (toc.length > 0 ? (
                toc.map((item, idx) => (
                  <button
                    key={item.id || idx}
                    type="button"
                    onClick={() => {
                      onNavigate(item.href);
                      setShowSidebar(false);
                      onClose();
                    }}
                    className="w-full text-left px-3.5 py-2.5 rounded-xl hover:bg-[var(--pt-surface-raised)] transition-colors text-xs sm:text-sm text-[var(--pt-ink)] hover:text-[var(--pt-accent)] cursor-pointer"
                  >
                    {item.label}
                  </button>
                ))
              ) : (
                <p className="text-[var(--pt-ink-subtle)] text-xs text-center mt-10">
                  No chapters listed
                </p>
              ))}

            {activeTab === "bookmarks" &&
              (bookmarks.length > 0 ? (
                bookmarks.map((bm) => (
                  <div
                    key={bm.id}
                    className="group flex items-center justify-between rounded-2xl bg-[var(--pt-bg)] border border-[var(--pt-border)] hover:border-[var(--pt-accent)] p-3 transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onNavigate(bm.cfi);
                        setShowSidebar(false);
                        onClose();
                      }}
                      className="min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <p className="text-xs font-medium text-[var(--pt-ink)] truncate">
                        {bm.label || "Bookmark"}
                      </p>
                      <p className="text-[11px] text-[var(--pt-ink-subtle)] font-mono mt-0.5">
                        {new Date(bm.created_at).toLocaleDateString()}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteBookmark(bm.id)}
                      className="p-1.5 rounded-lg text-[var(--pt-ink-subtle)] hover:text-red-500 transition-colors cursor-pointer"
                      aria-label="Delete bookmark"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              ) : (
                <p className="text-[var(--pt-ink-subtle)] text-xs text-center mt-10">
                  No bookmarks saved
                </p>
              ))}

            {activeTab === "highlights" && (
              <div className="space-y-3">
                {onExportBookNotes && (highlights.length > 0 || bookmarks.length > 0) && (
                  <button
                    type="button"
                    onClick={onExportBookNotes}
                    className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-full bg-[var(--pt-accent-soft)] text-xs font-medium text-[var(--pt-accent)] hover:opacity-85 transition-opacity cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export Book Notes (.md)</span>
                  </button>
                )}
                {highlights.length > 0 ? (
                  highlights.map((hl) => (
                    <button
                      key={hl.id}
                      type="button"
                      onClick={() => {
                        onNavigate(hl.cfi_range);
                        setShowSidebar(false);
                        onClose();
                      }}
                      className="w-full text-left p-3.5 rounded-2xl bg-[var(--pt-bg)] hover:bg-[var(--pt-surface-raised)] border border-[var(--pt-border)] transition-colors text-xs cursor-pointer space-y-2"
                      style={{
                        borderLeftWidth: "3px",
                        borderLeftColor:
                          HIGHLIGHT_COLORS[hl.color as HighlightColor] ||
                          EDITORIAL_MARK_BORDER[hl.color] ||
                          hl.color ||
                          "#b24327",
                      }}
                    >
                      {hl.text && (
                        <p className="font-editorial italic text-sm text-[var(--pt-ink)] line-clamp-3">
                          &ldquo;{hl.text}&rdquo;
                        </p>
                      )}
                      {hl.note && (
                        <div className="flex items-start gap-1.5 bg-[var(--pt-surface)] p-2 rounded-xl border border-[var(--pt-border)]">
                          <MessageSquare className="w-3 h-3 text-[var(--pt-accent)] mt-0.5 shrink-0" />
                          <p className="text-[11px] text-[var(--pt-ink-muted)]">{hl.note}</p>
                        </div>
                      )}
                      <p className="text-[10px] text-[var(--pt-ink-subtle)] font-mono">
                        {new Date(hl.created_at).toLocaleDateString()}
                      </p>
                    </button>
                  ))
                ) : (
                  <p className="text-[var(--pt-ink-subtle)] text-xs text-center mt-10">
                    No highlights yet
                  </p>
                )}
              </div>
            )}

            {activeTab === "search" && (
              <div className="space-y-4">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (onSearch && searchQuery.trim()) onSearch(searchQuery);
                  }}
                  className="flex gap-2"
                >
                  <div className="relative flex-1">
                    <input
                      type="text"
                      placeholder="Search inside book..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full bg-[var(--pt-bg)] border border-[var(--pt-border)] rounded-full pl-3.5 pr-8 py-2 text-xs text-[var(--pt-ink)] placeholder:text-[var(--pt-ink-subtle)] focus:outline-none focus:border-[var(--pt-accent)]"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery("");
                          onClearSearch?.();
                        }}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[var(--pt-ink-subtle)] hover:text-[var(--pt-ink)] cursor-pointer"
                        aria-label="Clear book search"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                  <button
                    type="submit"
                    className="bg-[var(--pt-accent)] hover:bg-[var(--pt-accent-hover)] text-[var(--pt-accent-ink)] px-3.5 rounded-full cursor-pointer transition-colors"
                    aria-label="Search in book"
                  >
                    <Search className="w-3.5 h-3.5" />
                  </button>
                </form>

                {!isSearching && searchResults.length > 0 && (
                  <p className="text-[11px] font-mono text-[var(--pt-ink-subtle)]">
                    {searchResults.length}
                    {searchResults.length >= 50 ? "+" : ""} matches
                  </p>
                )}

                <div className="space-y-2">
                  {isSearching ? (
                    <p className="text-[var(--pt-ink-subtle)] text-xs text-center mt-10">
                      Searching book...
                    </p>
                  ) : searchResults.length > 0 ? (
                    searchResults.map((res, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          onNavigate(res.cfi);
                          setShowSidebar(false);
                          onClose();
                        }}
                        className="w-full text-left p-3 rounded-2xl bg-[var(--pt-bg)] border border-[var(--pt-border)] hover:border-[var(--pt-accent)] transition-colors text-xs cursor-pointer"
                      >
                        <p className="text-[var(--pt-ink)] leading-relaxed">
                          <HighlightedExcerpt excerpt={res.excerpt} query={res.query ?? searchQuery} />
                        </p>
                      </button>
                    ))
                  ) : searchQuery ? (
                    <p className="text-[var(--pt-ink-subtle)] text-xs text-center mt-10">
                      No matches found
                    </p>
                  ) : null}
                </div>
              </div>
            )}
          </div>
        </aside>
      )}

      {/* Floating Bottom Typography & Surface Instrument */}
      {showTypographyDrawer && (
        <div className="pointer-events-auto absolute bottom-3 sm:bottom-4 left-1/2 -translate-x-1/2 z-50 w-full max-w-xl px-3 sm:px-4">
          <div className="pt-glass rounded-3xl p-4 sm:p-5 space-y-4 max-h-[calc(100dvh-5.5rem)] overflow-y-auto overscroll-contain">
            <div className="flex items-center justify-between pb-2.5 border-b border-[var(--pt-border)]">
              <span className="font-editorial text-base font-medium">Typography & Surface</span>
              <button
                type="button"
                onClick={() => setShowTypographyDrawer(false)}
                className="p-1.5 text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)] rounded-full cursor-pointer"
                aria-label="Close typography settings"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* 4 Surface Swatches */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {SURFACE_OPTIONS.map((theme) => {
                const active = settings.theme === theme.value;
                return (
                  <button
                    key={theme.value}
                    type="button"
                    onClick={() => onSettingsChange({ theme: theme.value })}
                    className={cn(
                      "flex flex-col items-center gap-1.5 rounded-2xl p-2.5 border transition-all cursor-pointer",
                      active
                        ? "border-[var(--pt-accent)] ring-1 ring-[var(--pt-accent)] bg-[var(--pt-surface-raised)]"
                        : "border-[var(--pt-border)] bg-[var(--pt-bg)] hover:border-[var(--pt-border-strong)]"
                    )}
                  >
                    <span
                      className="flex h-6 w-10 items-center justify-center rounded-md border text-[11px] font-editorial font-medium"
                      style={{
                        backgroundColor: theme.swatchBg,
                        color: theme.swatchInk,
                        borderColor: theme.swatchBorder,
                      }}
                    >
                      Aa
                    </span>
                    <span className="text-[11px] font-medium text-[var(--pt-ink)]">
                      {theme.label}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Layout & Spread */}
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-xs text-[var(--pt-ink-muted)]">Flow</span>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { value: "scrolled" as const, label: "Scrolled" },
                  { value: "paginated" as const, label: "Paginated" },
                ].map((mode) => (
                  <button
                    key={mode.value}
                    type="button"
                    onClick={() => onSettingsChange({ readingMode: mode.value })}
                    className={cn(
                      "px-3 py-1 rounded-full text-xs border transition-colors cursor-pointer",
                      settings.readingMode === mode.value
                        ? "bg-[var(--pt-accent)] border-transparent text-[var(--pt-accent-ink)] font-semibold"
                        : "bg-[var(--pt-bg)] border-[var(--pt-border)] text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]"
                    )}
                  >
                    {mode.label}
                  </button>
                ))}
                {settings.readingMode === "paginated" && (
                  <button
                    type="button"
                    onClick={() =>
                      onSettingsChange({
                        spreadMode: settings.spreadMode === "spread" ? "single" : "spread",
                      })
                    }
                    className={cn(
                      "hidden md:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs border transition-colors cursor-pointer",
                      settings.spreadMode === "spread"
                        ? "bg-[var(--pt-accent)] border-transparent text-[var(--pt-accent-ink)] font-semibold"
                        : "bg-[var(--pt-bg)] border-[var(--pt-border)] text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]"
                    )}
                  >
                    <Columns2 className="w-3.5 h-3.5" />
                    <span>2-Page Spread</span>
                  </button>
                )}
              </div>
            </div>

            {/* Measure & Focus Ruler */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-[var(--pt-ink-muted)]">Measure</span>
                <div className="flex gap-1">
                  {(
                    [
                      { value: "narrow", label: "Compact" },
                      { value: "balanced", label: "Medium" },
                      { value: "wide", label: "Wide" },
                    ] as const
                  ).map((w) => (
                    <button
                      key={w.value}
                      type="button"
                      onClick={() => onSettingsChange({ pageWidth: w.value })}
                      className={cn(
                        "px-2.5 py-1 rounded-full text-[11px] border transition-colors cursor-pointer",
                        settings.pageWidth === w.value
                          ? "bg-[var(--pt-accent)] border-transparent text-[var(--pt-accent-ink)] font-semibold"
                          : "bg-[var(--pt-bg)] border-[var(--pt-border)] text-[var(--pt-ink-muted)]"
                      )}
                    >
                      {w.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-[var(--pt-ink-muted)]">Focus Ruler (R)</span>
                <button
                  type="button"
                  onClick={() => onSettingsChange({ readingRuler: !settings.readingRuler })}
                  className={cn(
                    "inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] border transition-colors cursor-pointer",
                    settings.readingRuler
                      ? "bg-[var(--pt-accent)] border-transparent text-[var(--pt-accent-ink)] font-semibold"
                      : "bg-[var(--pt-bg)] border-[var(--pt-border)] text-[var(--pt-ink-muted)]"
                  )}
                >
                  <ScanLine className="w-3 h-3" />
                  <span>{settings.readingRuler ? "Active" : "Off"}</span>
                </button>
              </div>
            </div>

            {/* Type Scale, Line Height, TTS Rate */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex items-center justify-between">
                <span className="text-xs text-[var(--pt-ink-muted)]">Size</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onSettingsChange({ fontSize: Math.max(60, settings.fontSize - 10) })
                    }
                    className="p-1.5 rounded-full bg-[var(--pt-bg)] border border-[var(--pt-border)] text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)] cursor-pointer"
                    aria-label="Decrease font size"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="text-xs w-11 text-center font-mono font-semibold text-[var(--pt-ink)] tabular-nums">
                    {settings.fontSize}%
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onSettingsChange({ fontSize: Math.min(200, settings.fontSize + 10) })
                    }
                    className="p-1.5 rounded-full bg-[var(--pt-bg)] border border-[var(--pt-border)] text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)] cursor-pointer"
                    aria-label="Increase font size"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-[var(--pt-ink-muted)]">Line Height</span>
                <div className="flex gap-1">
                  {[1.4, 1.65, 1.9].map((lh) => (
                    <button
                      key={lh}
                      type="button"
                      onClick={() => onSettingsChange({ lineHeight: lh })}
                      className={cn(
                        "px-2.5 py-1 rounded-full text-[11px] font-mono border transition-colors cursor-pointer",
                        settings.lineHeight === lh
                          ? "bg-[var(--pt-accent)] border-transparent text-[var(--pt-accent-ink)] font-semibold"
                          : "bg-[var(--pt-bg)] border-[var(--pt-border)] text-[var(--pt-ink-muted)]"
                      )}
                    >
                      {lh}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Typeface & TTS Rate */}
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-xs text-[var(--pt-ink-muted)]">Typeface</span>
              <div className="flex gap-1.5">
                {[
                  { value: "serif" as const, label: "Serif" },
                  { value: "sans-serif" as const, label: "Sans" },
                  { value: "dyslexic" as const, label: "OpenDyslexic" },
                ].map((font) => (
                  <button
                    key={font.value}
                    type="button"
                    onClick={() => onSettingsChange({ fontFamily: font.value })}
                    className={cn(
                      "inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs border transition-colors cursor-pointer",
                      settings.fontFamily === font.value
                        ? "bg-[var(--pt-accent)] border-transparent text-[var(--pt-accent-ink)] font-semibold"
                        : "bg-[var(--pt-bg)] border-[var(--pt-border)] text-[var(--pt-ink-muted)]"
                    )}
                  >
                    <Type className="w-3 h-3" />
                    <span>{font.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 flex-wrap pt-1 border-t border-[var(--pt-border)]">
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-[var(--pt-ink-muted)] mr-1">TTS</span>
                {[0.85, 1.0, 1.25, 1.5].map((rate) => (
                  <button
                    key={rate}
                    type="button"
                    onClick={() => onSettingsChange({ ttsRate: rate })}
                    className={cn(
                      "px-2 py-0.5 rounded-full text-[11px] font-mono border transition-colors cursor-pointer",
                      settings.ttsRate === rate
                        ? "bg-[var(--pt-accent)] border-transparent text-[var(--pt-accent-ink)] font-semibold"
                        : "bg-[var(--pt-bg)] border-[var(--pt-border)] text-[var(--pt-ink-muted)]"
                    )}
                  >
                    {rate}x
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() =>
                  onSettingsChange({ disablePublisherCSS: !settings.disablePublisherCSS })
                }
                className={cn(
                  "px-3 py-1 rounded-full text-[11px] border transition-colors cursor-pointer",
                  settings.disablePublisherCSS
                    ? "bg-[var(--pt-accent)] border-transparent text-[var(--pt-accent-ink)] font-semibold"
                    : "bg-[var(--pt-bg)] border-[var(--pt-border)] text-[var(--pt-ink-muted)]"
                )}
              >
                CSS: {settings.disablePublisherCSS ? "Unified" : "Original"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

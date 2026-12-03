"use client";

import { useEffect, useState, useMemo, useRef } from "react";
import { useRouter, usePathname } from "next/navigation";
import {
  Command,
  BookOpen,
  Library,
  History,
  Activity,
  Settings,
  Sun,
  Moon,
  Volume2,
  Bookmark,
  Menu,
  X,
  Search,
  Upload,
  ArrowRight,
  Highlighter,
  Eye,
  ScanLine,
} from "lucide-react";
import { ModalDialog } from "./modal-dialog";
import { cn } from "@/lib/utils";
import type { ReaderTheme } from "@/lib/reader-settings";

export interface CommandAction {
  id: string;
  title: string;
  subtitle?: string;
  icon: typeof Command;
  category: "Navigation" | "Reader" | "Books" | "Preferences";
  perform: () => void;
  shortcut?: string;
}

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  readerActions?: {
    onToggleTheme?: (theme: ReaderTheme) => void;
    onToggleTTS?: () => void;
    onToggleBookmark?: () => void;
    onToggleSidebar?: () => void;
    onToggleDistractionFree?: () => void;
    onToggleReadingRuler?: () => void;
    toc?: Array<{ id: string; label: string; href: string }>;
    onNavigateChapter?: (href: string) => void;
  };
  books?: Array<{ book_id: string; title: string; author?: string | null }>;
  onOpenUpload?: () => void;
}

export function CommandPalette({
  isOpen,
  onClose,
  readerActions,
  books = [],
  onOpenUpload,
}: CommandPaletteProps) {
  const router = useRouter();
  const pathname = usePathname();
  const isReader = pathname?.startsWith("/read/");
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [prevIsOpen, setPrevIsOpen] = useState(isOpen);
  const inputRef = useRef<HTMLInputElement>(null);

  if (isOpen !== prevIsOpen) {
    setPrevIsOpen(isOpen);
    if (isOpen) {
      setQuery("");
      setSelectedIndex(0);
    }
  }

  useEffect(() => {
    if (isOpen) {
      const timer = setTimeout(() => inputRef.current?.focus(), 40);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  const allActions = useMemo<CommandAction[]>(() => {
    const list: CommandAction[] = [
      {
        id: "nav-shelf",
        title: "Go to Shelf",
        subtitle: "Continue reading and view book carousels",
        icon: BookOpen,
        category: "Navigation",
        shortcut: "G S",
        perform: () => {
          router.push("/shelf");
          onClose();
        },
      },
      {
        id: "nav-library",
        title: "Go to Library",
        subtitle: "Browse all volumes, tags, and collections",
        icon: Library,
        category: "Navigation",
        shortcut: "G L",
        perform: () => {
          router.push("/library");
          onClose();
        },
      },
      {
        id: "nav-highlights",
        title: "Go to Highlights & Notes",
        subtitle: "Search marginalia across books and export Markdown",
        icon: Highlighter,
        category: "Navigation",
        shortcut: "G N",
        perform: () => {
          router.push("/highlights");
          onClose();
        },
      },
      {
        id: "nav-history",
        title: "Go to Reading History",
        subtitle: "Sessions, daily goal ring, and streak calendar",
        icon: History,
        category: "Navigation",
        shortcut: "G H",
        perform: () => {
          router.push("/history");
          onClose();
        },
      },
      {
        id: "nav-stats",
        title: "Go to Reading Stats",
        subtitle: "Reading pace, hours, and goal compliance",
        icon: Activity,
        category: "Navigation",
        shortcut: "G T",
        perform: () => {
          router.push("/stats");
          onClose();
        },
      },
      {
        id: "nav-settings",
        title: "Go to Settings",
        subtitle: "Appearance, daily goal, offline vault, and backups",
        icon: Settings,
        category: "Navigation",
        shortcut: "G ,",
        perform: () => {
          router.push("/settings");
          onClose();
        },
      },
    ];

    if (onOpenUpload) {
      list.push({
        id: "action-upload",
        title: "Import EPUB",
        subtitle: "Add a local DRM-free EPUB to your library",
        icon: Upload,
        category: "Navigation",
        shortcut: "U",
        perform: () => {
          onClose();
          onOpenUpload();
        },
      });
    }

    if (isReader && readerActions) {
      if (readerActions.onToggleTheme) {
        list.push(
          {
            id: "reader-theme-light",
            title: "Reader Canvas: Daylight",
            subtitle: "Crisp white paper canvas",
            icon: Sun,
            category: "Reader",
            perform: () => {
              readerActions.onToggleTheme?.("light");
              onClose();
            },
          },
          {
            id: "reader-theme-sepia",
            title: "Reader Canvas: Warm Paper",
            subtitle: "Tinted archival sepia surface",
            icon: BookOpen,
            category: "Reader",
            perform: () => {
              readerActions.onToggleTheme?.("sepia");
              onClose();
            },
          },
          {
            id: "reader-theme-dark",
            title: "Reader Canvas: Nocturnal Dark",
            subtitle: "Low-glare charcoal surface",
            icon: Moon,
            category: "Reader",
            perform: () => {
              readerActions.onToggleTheme?.("dark");
              onClose();
            },
          },
          {
            id: "reader-theme-eink",
            title: "Reader Canvas: E-Ink Contrast",
            subtitle: "Matte monochrome high-contrast surface",
            icon: Eye,
            category: "Reader",
            perform: () => {
              readerActions.onToggleTheme?.("eink");
              onClose();
            },
          }
        );
      }

      if (readerActions.onToggleReadingRuler) {
        list.push({
          id: "reader-ruler",
          title: "Toggle Focus Reading Ruler",
          subtitle: "Highlight active reading line band",
          icon: ScanLine,
          category: "Reader",
          shortcut: "R",
          perform: () => {
            readerActions.onToggleReadingRuler?.();
            onClose();
          },
        });
      }

      if (readerActions.onToggleTTS) {
        list.push({
          id: "reader-tts",
          title: "Toggle Read Aloud",
          subtitle: "Listen to the current section",
          icon: Volume2,
          category: "Reader",
          shortcut: "T",
          perform: () => {
            readerActions.onToggleTTS?.();
            onClose();
          },
        });
      }

      if (readerActions.onToggleBookmark) {
        list.push({
          id: "reader-bookmark",
          title: "Bookmark Current Location",
          subtitle: "Add or remove a bookmark at this position",
          icon: Bookmark,
          category: "Reader",
          shortcut: "B",
          perform: () => {
            readerActions.onToggleBookmark?.();
            onClose();
          },
        });
      }

      if (readerActions.onToggleSidebar) {
        list.push({
          id: "reader-toc",
          title: "Toggle Table of Contents",
          subtitle: "Open chapters, bookmarks, notes, and search",
          icon: Menu,
          category: "Reader",
          shortcut: "M",
          perform: () => {
            readerActions.onToggleSidebar?.();
            onClose();
          },
        });
      }

      if (readerActions.onToggleDistractionFree) {
        list.push({
          id: "reader-distraction-free",
          title: "Toggle Zen Mode",
          subtitle: "Hide all controls while reading",
          icon: Command,
          category: "Reader",
          shortcut: "F",
          perform: () => {
            readerActions.onToggleDistractionFree?.();
            onClose();
          },
        });
      }

      if (readerActions.toc && readerActions.onNavigateChapter) {
        readerActions.toc.forEach((chapter, idx) => {
          const label = chapter.label?.trim();
          if (!label) return;
          list.push({
            id: `reader-chapter-${chapter.id || idx}`,
            title: `Chapter: ${label}`,
            subtitle: "Jump to chapter",
            icon: BookOpen,
            category: "Reader",
            perform: () => {
              readerActions.onNavigateChapter?.(chapter.href);
              onClose();
            },
          });
        });
      }
    }

    books.forEach((b) => {
      list.push({
        id: `book-${b.book_id}`,
        title: `Open "${b.title}"`,
        subtitle: b.author ? `by ${b.author}` : "Book in your library",
        icon: BookOpen,
        category: "Books",
        perform: () => {
          router.push(`/read/${b.book_id}`);
          onClose();
        },
      });
    });

    return list;
  }, [router, onClose, onOpenUpload, isReader, readerActions, books]);

  const filteredActions = useMemo(() => {
    if (!query.trim()) return allActions;
    const q = query.toLowerCase();
    return allActions.filter(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        (a.subtitle && a.subtitle.toLowerCase().includes(q)) ||
        a.category.toLowerCase().includes(q)
    );
  }, [allActions, query]);

  const activeIndex = selectedIndex >= filteredActions.length ? 0 : selectedIndex;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % Math.max(1, filteredActions.length));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex((prev) =>
        prev <= 0 ? Math.max(0, filteredActions.length - 1) : prev - 1
      );
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (filteredActions[activeIndex]) {
        filteredActions[activeIndex].perform();
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      onClose();
    }
  };

  return (
    <ModalDialog
      open={isOpen}
      onClose={onClose}
      ariaLabel="Command Palette"
      className="max-w-xl overflow-hidden"
    >
      <div className="flex flex-col bg-[var(--pt-surface)] text-[var(--pt-ink)]">
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[var(--pt-border)] bg-[var(--pt-surface-raised)]/45">
          <Search className="w-4 h-4 text-[var(--pt-ink-muted)] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            onKeyDown={handleKeyDown}
            placeholder={
              isReader
                ? "Jump to chapter, adjust canvas, or open a book..."
                : "Search commands, views, or your books..."
            }
            className="w-full bg-transparent text-sm text-[var(--pt-ink)] placeholder:text-[var(--pt-ink-subtle)] outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command palette"
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[var(--pt-ink-muted)] hover:bg-[var(--pt-surface-raised)] hover:text-[var(--pt-ink)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto p-2 space-y-1">
          {filteredActions.length === 0 ? (
            <div className="py-10 text-center text-sm text-[var(--pt-ink-muted)]">
              No matching commands or books found.
            </div>
          ) : (
            filteredActions.map((action, idx) => {
              const isSelected = idx === activeIndex;
              const Icon = action.icon;
              return (
                <button
                  key={action.id}
                  type="button"
                  onClick={() => action.perform()}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  className={cn(
                    "w-full text-left flex items-center justify-between px-3 py-2.5 rounded-xl text-sm transition-colors cursor-pointer",
                    isSelected
                      ? "bg-[var(--pt-accent-soft)] text-[var(--pt-ink)]"
                      : "text-[var(--pt-ink-muted)] hover:bg-[var(--pt-surface-raised)]"
                  )}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={cn(
                        "w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border transition-colors",
                        isSelected
                          ? "bg-[var(--pt-accent)] text-[var(--pt-accent-ink)] border-transparent"
                          : "bg-[var(--pt-bg)] text-[var(--pt-ink-muted)] border-[var(--pt-border)]"
                      )}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-medium text-[var(--pt-ink)] truncate">{action.title}</p>
                      {action.subtitle && (
                        <p className="text-xs text-[var(--pt-ink-subtle)] truncate">
                          {action.subtitle}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 ml-3">
                    {action.shortcut && (
                      <kbd className="font-mono text-[10px] text-[var(--pt-ink-subtle)] px-1.5 py-0.5 rounded bg-[var(--pt-bg)] border border-[var(--pt-border)]">
                        {action.shortcut}
                      </kbd>
                    )}
                    {isSelected && <ArrowRight className="w-3.5 h-3.5 text-[var(--pt-accent)]" />}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </ModalDialog>
  );
}

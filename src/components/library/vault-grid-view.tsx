"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import Link from "next/link";
import {
  BookOpen,
  CheckCircle2,
  Clock,
  Folder,
  MoreVertical,
  PauseCircle,
  Pencil,
  Star,
  Trash2,
} from "lucide-react";
import type { BookStatus } from "@/app/actions/library.actions";
import type { BookShelf, BookTag } from "@/types/library";
import { BookCover } from "@/components/books/book-cover";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import type { ExtendedBookStatus } from "@/lib/book-dossier";
import { calculateAnchorPosition, type AnchorPosition } from "@/lib/ui/anchor";
import { cn } from "@/lib/utils";

export interface VaultBookItem {
  id: string;
  book_id: string;
  title: string;
  author: string | null;
  description: string | null;
  cover_url: string | null;
  progress_percentage: number;
  current_cfi: string | null;
  last_read_at: string | null;
  status: BookStatus | string;
  effectiveStatus: ExtendedBookStatus;
  rating: number;
  pagesTotal: number;
  currentPage: number;
  genre: string | null;
  tags: BookTag[];
  shelves: BookShelf[];
}

export interface VaultStatusMeta {
  label: string;
  tone: BadgeTone;
}

export function getVaultStatusMeta(status: ExtendedBookStatus): VaultStatusMeta {
  switch (status) {
    case "reading":
      return { label: "Reading", tone: "accent" };
    case "plan_to_read":
      return { label: "Want to Read", tone: "neutral" };
    case "completed":
      return { label: "Finished", tone: "sage" };
    case "dnf":
      return { label: "DNF", tone: "ochre" };
    default:
      return { label: "Reading", tone: "accent" };
  }
}

export interface VaultGridViewProps {
  books: VaultBookItem[];
  onUpdateStatus: (bookId: string, status: ExtendedBookStatus) => void;
  onEditDetails: (book: VaultBookItem) => void;
  onManageCollections: (book: VaultBookItem) => void;
  onDeleteBook: (book: VaultBookItem) => void;
}

const STATUS_MENU_OPTIONS: ReadonlyArray<{
  status: ExtendedBookStatus;
  label: string;
  icon: typeof BookOpen;
}> = [
  { status: "reading", label: "Currently Reading", icon: BookOpen },
  { status: "plan_to_read", label: "Want to Read", icon: Clock },
  { status: "completed", label: "Finished", icon: CheckCircle2 },
  { status: "dnf", label: "Did Not Finish", icon: PauseCircle },
];

interface VaultBookCardProps {
  book: VaultBookItem;
  onUpdateStatus: (bookId: string, status: ExtendedBookStatus) => void;
  onEditDetails: (book: VaultBookItem) => void;
  onManageCollections: (book: VaultBookItem) => void;
  onDeleteBook: (book: VaultBookItem) => void;
}

function VaultBookCard({
  book,
  onUpdateStatus,
  onEditDetails,
  onManageCollections,
  onDeleteBook,
}: VaultBookCardProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuPosition, setMenuPosition] = useState<AnchorPosition | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const openedByKeyboardRef = useRef(false);
  const triggerId = useId();
  const menuId = useId();

  const statusMeta = getVaultStatusMeta(book.effectiveStatus);
  const pct = Math.max(0, Math.min(100, Math.round(book.progress_percentage || 0)));

  const computeMenuPosition = () => {
    const trigger = triggerRef.current;
    if (!trigger || typeof window === "undefined") return;
    const rect = trigger.getBoundingClientRect();
    const pos = calculateAnchorPosition(
      {
        top: rect.top,
        right: rect.right,
        bottom: rect.bottom,
        left: rect.left,
        width: rect.width,
        height: rect.height,
      },
      { width: 208, height: 296 },
      { width: window.innerWidth, height: window.innerHeight },
      { placement: "bottom", gap: 6, padding: 12 }
    );
    setMenuPosition(pos);
  };

  const closeMenu = (restoreFocus: boolean) => {
    setMenuOpen(false);
    if (restoreFocus) {
      window.requestAnimationFrame(() => {
        triggerRef.current?.focus();
      });
    }
  };

  const openMenu = (viaKeyboard: boolean) => {
    openedByKeyboardRef.current = viaKeyboard;
    computeMenuPosition();
    setMenuOpen(true);
  };

  useEffect(() => {
    if (!menuOpen) return;

    if (openedByKeyboardRef.current) {
      window.requestAnimationFrame(() => {
        const firstItem = menuRef.current?.querySelector<HTMLButtonElement>('[role="menuitem"]');
        firstItem?.focus();
      });
    }

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (menuRef.current?.contains(target) || triggerRef.current?.contains(target)) {
        return;
      }
      setMenuOpen(false);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeMenu(true);
      }
    };

    const handleScrollOrResize = () => {
      setMenuOpen(false);
    };

    document.addEventListener("pointerdown", handlePointerDown, true);
    document.addEventListener("keydown", handleKeyDown, true);
    window.addEventListener("scroll", handleScrollOrResize, { capture: true, passive: true });
    window.addEventListener("resize", handleScrollOrResize, { passive: true });

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown, true);
      document.removeEventListener("keydown", handleKeyDown, true);
      window.removeEventListener("scroll", handleScrollOrResize, true);
      window.removeEventListener("resize", handleScrollOrResize);
    };
  }, [menuOpen]);

  const handleTriggerKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "ArrowDown" || event.key === "Enter" || event.key === " ") {
      if (!menuOpen) {
        event.preventDefault();
        openMenu(true);
      } else if (event.key === "ArrowDown") {
        event.preventDefault();
        const firstItem = menuRef.current?.querySelector<HTMLButtonElement>('[role="menuitem"]');
        firstItem?.focus();
      }
    }
  };

  const handleMenuKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const items = Array.from(
      menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? []
    );
    if (items.length === 0) return;

    const currentIndex = items.indexOf(document.activeElement as HTMLButtonElement);
    let nextIndex = -1;

    if (event.key === "ArrowDown") {
      event.preventDefault();
      nextIndex = currentIndex < 0 ? 0 : (currentIndex + 1) % items.length;
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      nextIndex = currentIndex <= 0 ? items.length - 1 : currentIndex - 1;
    } else if (event.key === "Home") {
      event.preventDefault();
      nextIndex = 0;
    } else if (event.key === "End") {
      event.preventDefault();
      nextIndex = items.length - 1;
    } else if (event.key === "Tab") {
      setMenuOpen(false);
      return;
    }

    if (nextIndex >= 0) {
      items[nextIndex]?.focus();
    }
  };

  const floatingStyle: CSSProperties | undefined = menuPosition
    ? {
        left: menuPosition.left,
        top: menuPosition.top,
        maxWidth: menuPosition.maxWidth,
        maxHeight: menuPosition.maxHeight,
      }
    : undefined;

  return (
    <Card
      variant="surface"
      className={cn(
        "pt-book-card-container group relative flex flex-row min-[480px]:flex-col gap-3.5 min-[480px]:gap-0 overflow-hidden p-3 min-[480px]:p-3.5",
        "transition-[border-color,box-shadow,transform] duration-[var(--dur-2)] [transition-timing-function:var(--ease-paper)]",
        "hover:border-[var(--hairline-strong)] hover:shadow-[0_18px_36px_-22px_var(--shadow-color)]",
        "motion-reduce:transition-none"
      )}
    >
      <div className="relative w-24 shrink-0 min-[480px]:w-full">
        <Link
          href={`/book/${book.book_id}`}
          aria-label={`Open dossier for ${book.title}`}
          className="block rounded-[var(--r-2)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] forced-colors:focus-visible:outline-[Highlight]"
        >
          <div className="relative overflow-hidden rounded-r-[10px] rounded-l-[3px] shadow-[0_14px_26px_-14px_var(--shadow-color)]">
            <BookCover
              title={book.title}
              author={book.author}
              coverUrl={book.cover_url}
              showRibbon={book.effectiveStatus === "reading"}
              interactive
            />
          </div>
        </Link>
      </div>

      <button
        ref={triggerRef}
        id={triggerId}
        type="button"
        aria-label={`Options for ${book.title}`}
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        aria-controls={menuOpen ? menuId : undefined}
        onClick={() => {
          if (menuOpen) closeMenu(false);
          else openMenu(false);
        }}
        onKeyDown={handleTriggerKeyDown}
        className={cn(
          "absolute top-2.5 right-2.5 min-[480px]:top-5 min-[480px]:right-5 z-30 inline-flex h-8 w-8 items-center justify-center rounded-full",
          "[@media(pointer:coarse)]:h-10 [@media(pointer:coarse)]:w-10",
          "border border-[var(--border-subtle)] bg-[color-mix(in_oklab,var(--bg-surface)_92%,transparent)]",
          "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]",
          "shadow-xs backdrop-blur-sm transition-opacity cursor-pointer",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]",
          "forced-colors:bg-[Canvas] forced-colors:border-[ButtonBorder] forced-colors:focus-visible:outline-[Highlight]",
          menuOpen
            ? "opacity-100"
            : "opacity-95 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 focus-visible:opacity-100"
        )}
      >
        <MoreVertical className="size-4" aria-hidden="true" />
      </button>

      {menuOpen && (
        <div
          ref={menuRef}
          id={menuId}
          role="menu"
          aria-labelledby={triggerId}
          onKeyDown={handleMenuKeyDown}
          style={floatingStyle}
          className={cn(
            "fixed z-[80] w-52 overflow-y-auto overscroll-contain rounded-[var(--r-2)]",
            "border border-[var(--hairline-strong)] bg-[var(--bg-surface)] py-1.5 text-[var(--text-primary)]",
            "shadow-[0_18px_40px_-18px_var(--shadow-color)]",
            "forced-colors:border-[ButtonBorder] forced-colors:bg-[Canvas]"
          )}
        >
          <div className="px-3 py-1 font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--ink-3)] border-b border-[var(--border-subtle)] mb-1">
            Reading Status
          </div>
          {STATUS_MENU_OPTIONS.map((item) => {
            const Icon = item.icon;
            const isActive = book.effectiveStatus === item.status;
            return (
              <button
                key={item.status}
                type="button"
                role="menuitem"
                onClick={() => {
                  closeMenu(true);
                  onUpdateStatus(book.book_id, item.status);
                }}
                className={cn(
                  "flex w-full items-center gap-2 px-3 py-2 text-left text-xs [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:text-sm transition-colors cursor-pointer",
                  "focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--accent-primary)]",
                  isActive
                    ? "bg-[var(--accent-soft)] font-semibold text-[var(--accent-primary)]"
                    : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                )}
              >
                <Icon className="size-3.5 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}

          <hr aria-hidden="true" className="my-1 border-[var(--border-subtle)]" />

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              closeMenu(false);
              onEditDetails(book);
            }}
            className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:text-sm text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--accent-primary)] transition-colors cursor-pointer"
          >
            <Pencil className="size-3.5 shrink-0" aria-hidden="true" />
            <span>Edit Details</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              closeMenu(false);
              onManageCollections(book);
            }}
            className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:text-sm text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--accent-primary)] transition-colors cursor-pointer"
          >
            <Folder className="size-3.5 shrink-0" aria-hidden="true" />
            <span>Tags &amp; Shelves</span>
          </button>

          <hr aria-hidden="true" className="my-1 border-[var(--border-subtle)]" />

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              closeMenu(false);
              onDeleteBook(book);
            }}
            className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:text-sm text-[var(--danger)] hover:bg-[color-mix(in_oklab,var(--danger)_10%,transparent)] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--danger)] transition-colors cursor-pointer"
          >
            <Trash2 className="size-3.5 shrink-0" aria-hidden="true" />
            <span>Remove Book</span>
          </button>
        </div>
      )}

      <div className="min-w-0 flex-1 min-[480px]:mt-3 flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-1.5 pr-11 min-[480px]:pr-0">
          <Badge tone={statusMeta.tone} size="sm">
            {statusMeta.label}
          </Badge>

          <div
            className="inline-flex items-center gap-0.5"
            aria-label={book.rating > 0 ? `Rated ${book.rating} out of 5 stars` : "Not rated"}
          >
            {[1, 2, 3, 4, 5].map((starIndex) => {
              const filled = starIndex <= book.rating;
              return (
                <Star
                  key={starIndex}
                  aria-hidden="true"
                  className={cn(
                    "size-3",
                    filled
                      ? "fill-[var(--ochre)] text-[var(--ochre)]"
                      : "text-[var(--border-subtle)]"
                  )}
                />
              );
            })}
          </div>
        </div>

        <div className="min-w-0">
          <Link
            href={`/book/${book.book_id}`}
            className="block rounded-[var(--r-1)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
          >
            <h2 className="font-editorial text-[length:var(--step-0)] font-medium leading-snug text-[var(--text-primary)] group-hover:text-[var(--accent-primary)] transition-colors line-clamp-2">
              {book.title}
            </h2>
          </Link>
          <p className="mt-0.5 truncate text-[12px] text-[var(--text-secondary)]">
            {book.author || "Author unknown"}
          </p>
        </div>

        {(book.genre || book.tags.length > 0) && (
          <div className="flex flex-wrap items-center gap-1">
            {book.genre && (
              <span className="inline-flex items-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2 py-0.5 font-mono text-[10px] text-[var(--text-secondary)]">
                {book.genre}
              </span>
            )}
            {book.tags.slice(0, 2).map((tag) => (
              <span
                key={tag.id}
                className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-0.5 font-mono text-[10px] text-[var(--text-secondary)]"
              >
                <span
                  aria-hidden="true"
                  className="size-1.5 rounded-full"
                  style={{ backgroundColor: tag.color || "var(--accent-primary)" }}
                />
                <span className="max-w-[7rem] truncate">{tag.name}</span>
              </span>
            ))}
            {book.tags.length > 2 && (
              <span className="px-1 font-mono text-[10px] text-[var(--ink-3)]">
                +{book.tags.length - 2}
              </span>
            )}
          </div>
        )}

        <div className="mt-auto space-y-2.5 pt-2 border-t border-[var(--border-subtle)]">
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-[var(--text-secondary)] tabular-nums">
              <span>{pct}%</span>
              <span className="hidden @[12.5rem]:inline text-[var(--ink-3)]">
                p. {book.currentPage}/{book.pagesTotal}
              </span>
            </div>
            <div
              role="progressbar"
              aria-valuenow={pct}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={`Reading progress for ${book.title}`}
              className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]"
            >
              <div
                className={cn(
                  "h-full rounded-full transition-[width] duration-[var(--dur-3)] [transition-timing-function:var(--ease-paper)] motion-reduce:transition-none",
                  book.effectiveStatus === "completed"
                    ? "bg-[var(--accent-sage)]"
                    : "bg-[var(--accent-primary)]"
                )}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <Link
              href={`/book/${book.book_id}`}
              className={cn(
                "inline-flex min-h-9 items-center justify-center rounded-[var(--r-2)] border border-[var(--hairline-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5",
                "[@media(pointer:coarse)]:min-h-11",
                "text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors",
                "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]",
                "forced-colors:border-[ButtonBorder]"
              )}
            >
              Dossier
            </Link>
            <Link
              href={`/read/${book.book_id}`}
              className={cn(
                "inline-flex min-h-9 items-center justify-center gap-1 rounded-[var(--r-2)] border border-[var(--accent-primary)] bg-[var(--accent-primary)] px-2.5 py-1.5",
                "[@media(pointer:coarse)]:min-h-11",
                "text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] hover:border-[var(--accent-hover)] transition-colors",
                "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]",
                "forced-colors:border-[ButtonBorder] forced-colors:bg-[Highlight] forced-colors:text-[HighlightText]"
              )}
            >
              Read
            </Link>
          </div>
        </div>
      </div>
    </Card>
  );
}

export function VaultGridView({
  books,
  onUpdateStatus,
  onEditDetails,
  onManageCollections,
  onDeleteBook,
}: VaultGridViewProps) {
  return (
    <div className="grid grid-cols-1 min-[480px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3.5 sm:gap-5">
      {books.map((book) => (
        <VaultBookCard
          key={book.id}
          book={book}
          onUpdateStatus={onUpdateStatus}
          onEditDetails={onEditDetails}
          onManageCollections={onManageCollections}
          onDeleteBook={onDeleteBook}
        />
      ))}
    </div>
  );
}

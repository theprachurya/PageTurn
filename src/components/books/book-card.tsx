"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  MoreVertical,
  Trash2,
  CheckCircle,
  BookOpen,
  Clock,
  Folder,
  Pencil,
  ArrowUpRight,
  type LucideIcon,
} from "lucide-react";
import { BookCover } from "./book-cover";
import { ProgressRing } from "./progress-ring";
import { cn } from "@/lib/utils";
import type { BookStatus } from "@/app/actions/library.actions";

export interface BookTag {
  id: string;
  name: string;
  color: string;
}

export interface BookShelf {
  id: string;
  name: string;
}

export interface BookData {
  id: string;
  title: string;
  author: string | null;
  description: string | null;
  cover_url: string | null;
  progress_percentage: number;
  current_cfi: string | null;
  last_read_at: string | null;
  book_id: string;
  status: BookStatus | string;
  tags?: BookTag[];
  shelves?: BookShelf[];
}

interface BookCardProps {
  book: BookData;
  variant?: "grid" | "list" | "carousel";
  onDelete?: (bookId: string) => void;
  onUpdateStatus?: (bookId: string, status: BookStatus) => void;
  onEditMetadata?: (bookId: string) => void;
  onManageTags?: (bookId: string) => void;
}

const STATUS_CONFIG: Record<string, { label: string; icon: LucideIcon; badgeClass: string }> = {
  plan_to_read: {
    label: "Queued",
    icon: Clock,
    badgeClass:
      "bg-[var(--pt-surface-raised)] text-[var(--pt-ink-muted)] border-[var(--pt-border-strong)]",
  },
  reading: {
    label: "Reading",
    icon: BookOpen,
    badgeClass:
      "bg-[var(--pt-accent-soft)] text-[var(--pt-accent)] border-[color-mix(in_srgb,var(--pt-accent)_35%,transparent)]",
  },
  completed: {
    label: "Finished",
    icon: CheckCircle,
    badgeClass:
      "bg-[color-mix(in_srgb,var(--pt-sage)_14%,transparent)] text-[var(--pt-sage)] border-[color-mix(in_srgb,var(--pt-sage)_35%,transparent)]",
  },
};

export function BookCard({
  book,
  variant = "grid",
  onDelete,
  onUpdateStatus,
  onEditMetadata,
  onManageTags,
}: BookCardProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const cardRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (cardRef.current && !cardRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [menuOpen]);

  const handleCardPointerMove = (event: React.PointerEvent<HTMLElement>) => {
    if (
      event.pointerType !== "mouse" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    const bounds = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / Math.max(1, bounds.width);
    const y = (event.clientY - bounds.top) / Math.max(1, bounds.height);
    event.currentTarget.style.setProperty("--card-pointer-x", `${(x * 100).toFixed(1)}%`);
    event.currentTarget.style.setProperty("--card-pointer-y", `${(y * 100).toFixed(1)}%`);
    event.currentTarget.style.setProperty("--card-tilt-x", `${((0.5 - y) * 3.5).toFixed(2)}deg`);
    event.currentTarget.style.setProperty("--card-tilt-y", `${((x - 0.5) * 4.5).toFixed(2)}deg`);
  };

  const handleCardPointerLeave = (event: React.PointerEvent<HTMLElement>) => {
    event.currentTarget.style.setProperty("--card-pointer-x", "50%");
    event.currentTarget.style.setProperty("--card-pointer-y", "32%");
    event.currentTarget.style.setProperty("--card-tilt-x", "0deg");
    event.currentTarget.style.setProperty("--card-tilt-y", "0deg");
  };

  const statusConfig = STATUS_CONFIG[book.status] || STATUS_CONFIG.reading;
  const StatusIcon = statusConfig.icon;
  const pct = Math.max(0, Math.min(100, Math.round(Number(book.progress_percentage) || 0)));

  const menu = menuOpen ? (
    <div
      role="menu"
      className="pt-glass pointer-events-auto absolute top-11 right-2 z-50 w-44 max-w-[calc(100vw-2.5rem)] rounded-xl py-1.5 text-[var(--pt-ink)]"
    >
      <div className="px-3 py-1 text-[10px] font-mono uppercase tracking-[0.12em] text-[var(--pt-ink-subtle)] border-b border-[var(--pt-border)] mb-1">
        Reading State
      </div>
      {(
        [
          { status: "reading" as BookStatus, label: "Currently Reading", icon: BookOpen },
          { status: "plan_to_read" as BookStatus, label: "Want to Read", icon: Clock },
          { status: "completed" as BookStatus, label: "Finished", icon: CheckCircle },
        ] as const
      ).map((item) => {
        const ItemIcon = item.icon;
        const active = book.status === item.status;
        return (
          <button
            key={item.status}
            type="button"
            role="menuitem"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setMenuOpen(false);
              onUpdateStatus?.(book.book_id, item.status);
            }}
            className={cn(
              "w-full text-left px-3 py-1.5 text-xs flex items-center gap-2 transition-colors cursor-pointer",
              active
                ? "text-[var(--pt-accent)] font-semibold bg-[var(--pt-accent-soft)]"
                : "text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)] hover:bg-[var(--pt-surface-raised)]"
            )}
          >
            <ItemIcon className="w-3.5 h-3.5 shrink-0" />
            <span>{item.label}</span>
          </button>
        );
      })}
      <div className="my-1 h-px bg-[var(--pt-border)]" />
      <button
        type="button"
        role="menuitem"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setMenuOpen(false);
          onEditMetadata?.(book.book_id);
        }}
        className="w-full text-left px-3 py-1.5 text-xs text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)] hover:bg-[var(--pt-surface-raised)] transition-colors cursor-pointer flex items-center gap-2"
      >
        <Pencil className="w-3.5 h-3.5 shrink-0" />
        <span>Edit Details</span>
      </button>
      <button
        type="button"
        role="menuitem"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setMenuOpen(false);
          onManageTags?.(book.book_id);
        }}
        className="w-full text-left px-3 py-1.5 text-xs text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)] hover:bg-[var(--pt-surface-raised)] transition-colors cursor-pointer flex items-center gap-2"
      >
        <Folder className="w-3.5 h-3.5 shrink-0" />
        <span>Tags & Shelves</span>
      </button>
      <div className="my-1 h-px bg-[var(--pt-border)]" />
      <button
        type="button"
        role="menuitem"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setMenuOpen(false);
          onDelete?.(book.book_id);
        }}
        className="w-full text-left px-3 py-1.5 text-xs text-[var(--pt-danger)] hover:bg-red-500/10 transition-colors cursor-pointer flex items-center gap-2"
      >
        <Trash2 className="w-3.5 h-3.5 shrink-0" />
        <span>Remove Book</span>
      </button>
    </div>
  ) : null;

  const menuTrigger = (
    <div className="pointer-events-auto">
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setMenuOpen((prev) => !prev);
        }}
        aria-label={`Options for ${book.title}`}
        aria-expanded={menuOpen}
        className={cn(
          "book-card-options absolute top-2 right-2 z-30 flex h-8 w-8 items-center justify-center rounded-full pt-glass text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)] transition-opacity cursor-pointer",
          menuOpen ? "opacity-100" : "opacity-90 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100"
        )}
      >
        <MoreVertical className="w-3.5 h-3.5" />
      </button>
      {menu}
    </div>
  );

  if (variant === "list") {
    return (
      <article
        ref={cardRef}
        onPointerMove={handleCardPointerMove}
        onPointerLeave={handleCardPointerLeave}
        className={cn(
          "pt-book-card pt-surface group relative flex items-center gap-4 rounded-2xl p-3.5 sm:p-4",
          menuOpen && "z-50"
        )}
      >
        <Link
          href={`/read/${book.book_id}`}
          className="absolute inset-0 z-0 rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pt-accent)]"
          aria-label={`Open ${book.title}`}
        />

        <div className="relative z-10 w-14 sm:w-16 shrink-0 pointer-events-none shadow-md">
          <BookCover
            title={book.title}
            author={book.author}
            coverUrl={book.cover_url}
            showRibbon={book.status === "reading"}
            size="sm"
          />
        </div>

        <div className="relative z-10 flex-1 min-w-0 pr-10 pointer-events-none">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-editorial text-base sm:text-lg font-medium text-[var(--pt-ink)] group-hover:text-[var(--pt-accent)] transition-colors truncate">
              {book.title}
            </h3>
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-mono",
                statusConfig.badgeClass
              )}
            >
              <StatusIcon className="w-2.5 h-2.5" />
              {statusConfig.label}
            </span>
          </div>
          <p className="text-xs text-[var(--pt-ink-muted)] truncate mt-0.5">
            {book.author || "Author unknown"}
          </p>

          <div className="mt-2.5 flex flex-wrap items-center gap-3">
            {book.status !== "completed" && (
              <div className="flex items-center gap-2.5 flex-1 min-w-[140px] max-w-xs">
                <div className="h-1.5 flex-1 rounded-full bg-[var(--pt-surface-raised)] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[var(--pt-accent)] transition-all duration-500"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <span className="font-mono text-[11px] font-medium text-[var(--pt-ink-muted)] tabular-nums">
                  {pct}%
                </span>
              </div>
            )}

            {book.tags && book.tags.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {book.tags.slice(0, 3).map((tag) => (
                  <span
                    key={tag.id}
                    className="inline-flex items-center gap-1 rounded-full border border-[var(--pt-border)] bg-[var(--pt-bg)] px-2 py-0.5 text-[10px] font-mono text-[var(--pt-ink-muted)]"
                  >
                    <span
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ backgroundColor: tag.color }}
                    />
                    {tag.name}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="relative z-20 flex items-center gap-1">
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setMenuOpen((prev) => !prev);
            }}
            aria-label={`Options for ${book.title}`}
            aria-expanded={menuOpen}
            className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-[var(--pt-surface-raised)] text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)] transition-colors cursor-pointer"
          >
            <MoreVertical className="w-4 h-4" />
          </button>
          {menu}
        </div>
      </article>
    );
  }

  if (variant === "carousel") {
    return (
      <article
        ref={cardRef}
        data-snap-highlight="true"
        onPointerMove={handleCardPointerMove}
        onPointerLeave={handleCardPointerLeave}
        className={cn(
          "pt-book-card pt-surface group relative flex flex-col rounded-2xl p-3.5 transition-all",
          menuOpen && "z-50"
        )}
      >
        <Link
          href={`/read/${book.book_id}`}
          className="absolute inset-0 z-0 rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pt-accent)]"
          aria-label={`Read ${book.title}`}
        />

        <div className="relative z-20 pointer-events-none">
          <div className="relative overflow-hidden rounded-r-[10px] rounded-l-[3px] shadow-[0_16px_28px_-14px_rgba(0,0,0,0.45)]">
            <BookCover
              title={book.title}
              author={book.author}
              coverUrl={book.cover_url}
              showRibbon={book.status === "reading"}
            />
            <div className="pt-book-card-sheen pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
            {book.status !== "completed" && pct > 0 && (
              <div className="absolute bottom-2.5 right-2.5 z-20 rounded-full pt-glass p-0.5">
                <ProgressRing percentage={pct} size={34} strokeWidth={3} />
              </div>
            )}
          </div>
          {menuTrigger}
        </div>

        <div className="relative z-10 mt-3.5 flex flex-1 flex-col pointer-events-none">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-editorial text-base font-medium leading-snug text-[var(--pt-ink)] group-hover:text-[var(--pt-accent)] transition-colors line-clamp-2">
              {book.title}
            </h3>
            <ArrowUpRight className="w-3.5 h-3.5 shrink-0 mt-1 text-[var(--pt-ink-subtle)] opacity-0 -translate-x-1 translate-y-1 transition-all duration-300 group-hover:opacity-100 group-hover:translate-x-0 group-hover:translate-y-0 group-hover:text-[var(--pt-accent)]" />
          </div>
          <p className="text-xs text-[var(--pt-ink-muted)] truncate mt-0.5">
            {book.author || "Author unknown"}
          </p>

          <div className="mt-3 pt-2.5 border-t border-[var(--pt-border)] flex items-center justify-between gap-2">
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-mono",
                statusConfig.badgeClass
              )}
            >
              <StatusIcon className="w-2.5 h-2.5" />
              {statusConfig.label}
            </span>
            <span className="font-mono text-[11px] text-[var(--pt-ink-subtle)] tabular-nums">
              {book.status === "completed" ? "100%" : `${pct}%`}
            </span>
          </div>
        </div>
      </article>
    );
  }

  // Grid Variant (container-aware)
  return (
    <div className={cn("pt-book-card-container", menuOpen && "z-50")}>
      <article
        ref={cardRef}
        onPointerMove={handleCardPointerMove}
        onPointerLeave={handleCardPointerLeave}
        className={cn("pt-book-card pt-surface group relative flex flex-col rounded-2xl p-3", menuOpen && "z-50")}
      >
        <Link
          href={`/read/${book.book_id}`}
          className="absolute inset-0 z-0 rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pt-accent)]"
          aria-label={`Read ${book.title}`}
        />

        <div className="relative z-20 pointer-events-none">
          <div className="relative overflow-hidden rounded-r-[10px] rounded-l-[3px] shadow-[0_14px_26px_-14px_rgba(0,0,0,0.4)]">
            <BookCover
              title={book.title}
              author={book.author}
              coverUrl={book.cover_url}
              showRibbon={book.status === "reading"}
            />
            <div className="pt-book-card-sheen pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
            {book.status !== "reading" && (
              <div className="absolute top-2.5 left-2.5 z-20">
                <span
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-mono backdrop-blur-md",
                    statusConfig.badgeClass
                  )}
                >
                  <StatusIcon className="w-2.5 h-2.5" />
                  {statusConfig.label}
                </span>
              </div>
            )}
            {book.status !== "completed" && pct > 0 && (
              <div className="absolute bottom-2 right-2 z-20 opacity-0 group-hover:opacity-100 transition-opacity duration-200 rounded-full pt-glass p-0.5">
                <ProgressRing percentage={pct} size={34} strokeWidth={3} />
              </div>
            )}
          </div>
          {menuTrigger}
        </div>

        <div className="relative z-10 mt-3 flex flex-1 flex-col pointer-events-none">
          <h3 className="font-editorial text-[15px] font-medium leading-snug text-[var(--pt-ink)] group-hover:text-[var(--pt-accent)] transition-colors line-clamp-2">
            {book.title}
          </h3>
          <p className="text-xs text-[var(--pt-ink-muted)] truncate mt-0.5">
            {book.author || "Author unknown"}
          </p>

          {book.tags && book.tags.length > 0 && (
            <div className="flex flex-wrap gap-1 mt-2">
              {book.tags.slice(0, 2).map((tag) => (
                <span
                  key={tag.id}
                  className="inline-flex items-center gap-1 rounded-full border border-[var(--pt-border)] bg-[var(--pt-bg)] px-1.5 py-0.5 text-[9px] font-mono text-[var(--pt-ink-muted)]"
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: tag.color }}
                  />
                  {tag.name}
                </span>
              ))}
              {book.tags.length > 2 && (
                <span className="font-mono text-[9px] text-[var(--pt-ink-subtle)] px-1 py-0.5">
                  +{book.tags.length - 2}
                </span>
              )}
            </div>
          )}

          {book.status !== "completed" && (
            <div className="mt-3 flex items-center gap-2 pt-2 border-t border-[var(--pt-border)]">
              <div className="h-1 flex-1 rounded-full bg-[var(--pt-surface-raised)] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[var(--pt-accent)] transition-all duration-500"
                  style={{ width: `${pct}%` }}
                />
              </div>
              <span className="font-mono text-[10px] text-[var(--pt-ink-subtle)] tabular-nums">
                {pct}%
              </span>
            </div>
          )}
        </div>
      </article>
    </div>
  );
}

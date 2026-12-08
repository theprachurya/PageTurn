"use client";

import { useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import Link from "next/link";
import {
  BookOpen,
  Clock,
  Download,
  Folder,
  HardDrive,
  Pencil,
  Plus,
  Star,
  Tags,
  Trash2,
} from "lucide-react";
import type { BookStatus } from "@/app/actions/library.actions";
import type { BookShelf, BookTag } from "@/types/library";
import { BookCover } from "@/components/books/book-cover";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Select } from "@/components/ui/input";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { ProgressRing } from "@/components/ui/progress-ring";
import {
  bumpProgressByPages,
  computeCurrentPage,
  estimateMinutesRemaining,
  formatEstimatedRemaining,
  resolveTotalPages,
  type BookDossierRecord,
  type ExtendedBookStatus,
} from "@/lib/book-dossier";
import { cn } from "@/lib/utils";

export interface DossierBookData {
  id: string;
  book_id: string;
  title: string;
  author: string | null;
  description: string | null;
  cover_url: string | null;
  status: BookStatus;
  current_cfi: string | null;
  progress_percentage: number;
  last_read_at: string | null;
  completed_at: string | null;
  created_at: string | null;
  tags: BookTag[];
  shelves: BookShelf[];
}

export interface StarRatingProps {
  value: number;
  onChange: (nextRating: number) => void;
  label?: string;
  allowClear?: boolean;
  size?: "sm" | "md";
  disabled?: boolean;
}

const STARS = [1, 2, 3, 4, 5] as const;

export function StarRating({
  value,
  onChange,
  label = "Book rating",
  allowClear = true,
  size = "md",
  disabled = false,
}: StarRatingProps) {
  const [hoveredStar, setHoveredStar] = useState<number | null>(null);
  const starRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const displayValue = hoveredStar ?? value;

  const focusStar = (starNumber: number) => {
    const idx = Math.max(0, Math.min(4, starNumber - 1));
    starRefs.current[idx]?.focus();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, currentStar: number) => {
    if (disabled) return;

    if (event.key === "ArrowRight" || event.key === "ArrowUp") {
      event.preventDefault();
      const next = currentStar >= 5 ? 1 : currentStar + 1;
      onChange(next);
      focusStar(next);
      return;
    }

    if (event.key === "ArrowLeft" || event.key === "ArrowDown") {
      event.preventDefault();
      const prev = currentStar <= 1 ? 5 : currentStar - 1;
      onChange(prev);
      focusStar(prev);
      return;
    }

    if (event.key === "Home") {
      event.preventDefault();
      onChange(1);
      focusStar(1);
      return;
    }

    if (event.key === "End") {
      event.preventDefault();
      onChange(5);
      focusStar(5);
      return;
    }

    if (allowClear && (event.key === "Backspace" || event.key === "Delete" || event.key === "0")) {
      event.preventDefault();
      onChange(0);
    }
  };

  const tabbableStar = value >= 1 && value <= 5 ? value : 1;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div
        role="radiogroup"
        aria-label={label}
        onMouseLeave={() => setHoveredStar(null)}
        className="inline-flex items-center gap-0.5 rounded-[var(--r-2)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-1"
      >
        {STARS.map((star, index) => {
          const isSelected = value === star;
          const isFilled = star <= displayValue;
          return (
            <button
              key={star}
              ref={(el) => {
                starRefs.current[index] = el;
              }}
              type="button"
              role="radio"
              aria-checked={isSelected}
              aria-label={
                allowClear && isSelected
                  ? `${star} of 5 stars, click to clear rating`
                  : `${star} of 5 stars`
              }
              tabIndex={star === tabbableStar ? 0 : -1}
              disabled={disabled}
              onMouseEnter={() => setHoveredStar(star)}
              onClick={() => {
                if (allowClear && value === star) {
                  onChange(0);
                } else {
                  onChange(star);
                }
              }}
              onKeyDown={(event) => handleKeyDown(event, star)}
              className={cn(
                "inline-flex items-center justify-center rounded-[var(--r-1)] cursor-pointer select-none",
                "transition-transform duration-[var(--dur-1)] [transition-timing-function:var(--ease-paper)]",
                "hover:scale-105 active:scale-95 motion-reduce:transition-none motion-reduce:hover:scale-100",
                "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]",
                "forced-colors:focus-visible:outline-[Highlight]",
                "disabled:pointer-events-none disabled:opacity-50",
                size === "sm"
                  ? "min-h-8 min-w-8 [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:min-w-11"
                  : "min-h-9 min-w-9 [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:min-w-11"
              )}
            >
              <Star
                aria-hidden="true"
                className={cn(
                  size === "sm" ? "size-4" : "size-[18px]",
                  isFilled
                    ? "fill-[var(--ochre)] text-[var(--ochre)] forced-colors:fill-[Highlight] forced-colors:text-[Highlight]"
                    : "fill-transparent text-[var(--ink-3)]"
                )}
              />
            </button>
          );
        })}
      </div>

      <span className="font-mono text-[length:var(--step--1)] text-[var(--text-secondary)] tabular-nums">
        {value > 0 ? `${value} / 5` : "Unrated"}
      </span>

      {allowClear && value > 0 ? (
        <button
          type="button"
          onClick={() => onChange(0)}
          disabled={disabled}
          className="min-h-8 px-2 text-[length:var(--step--1)] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] underline underline-offset-4 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] rounded-[var(--r-1)]"
        >
          Clear
        </button>
      ) : null}
    </div>
  );
}

const STATUS_OPTIONS = [
  { value: "reading", label: "Currently Reading" },
  { value: "plan_to_read", label: "Want to Read" },
  { value: "completed", label: "Finished" },
  { value: "dnf", label: "Did Not Finish (DNF)" },
] as const;

export interface BookDossierHeroProps {
  book: DossierBookData;
  dossier: BookDossierRecord;
  effectiveStatus: ExtendedBookStatus;
  isCachedOffline: boolean;
  updatingStatus?: boolean;
  savingProgress?: boolean;
  removingCache?: boolean;
  deletingBook?: boolean;
  onStatusChange: (status: ExtendedBookStatus) => Promise<void> | void;
  onRatingChange: (rating: number) => void;
  onProgressSave: (nextProgressPct: number, nextPage: number) => Promise<void> | void;
  onOpenEditMetadata: () => void;
  onOpenManageCollections: () => void;
  onExportNotes: () => void;
  onRemoveOfflineCache: () => Promise<void> | void;
  onDeleteBook: () => Promise<void> | void;
}

export function BookDossierHero({
  book,
  dossier,
  effectiveStatus,
  isCachedOffline,
  updatingStatus = false,
  savingProgress = false,
  removingCache = false,
  deletingBook = false,
  onStatusChange,
  onRatingChange,
  onProgressSave,
  onOpenEditMetadata,
  onOpenManageCollections,
  onExportNotes,
  onRemoveOfflineCache,
  onDeleteBook,
}: BookDossierHeroProps) {
  const [progressUnit, setProgressUnit] = useState<"page" | "percent">("page");
  const [draftInput, setDraftInput] = useState<string | null>(null);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);

  const totalPages = resolveTotalPages(dossier);
  const progressPct = Math.max(0, Math.min(100, Number(book.progress_percentage) || 0));
  const currentPage = computeCurrentPage(progressPct, totalPages);
  const minutesRemaining = estimateMinutesRemaining(progressPct, totalPages);
  const remainingText = formatEstimatedRemaining(minutesRemaining);
  const rating = dossier.rating ?? 0;

  const displayedInputValue =
    draftInput ?? (progressUnit === "page" ? String(currentPage) : String(Math.round(progressPct)));

  const handleBumpTenPages = async () => {
    const { nextPage, nextProgressPct } = bumpProgressByPages(progressPct, 10, totalPages);
    setDraftInput(null);
    await onProgressSave(nextProgressPct, nextPage);
  };

  const handleProgressSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const raw = Number(displayedInputValue);
    if (!Number.isFinite(raw)) {
      setDraftInput(null);
      return;
    }

    if (progressUnit === "page") {
      const clampedPage = Math.max(0, Math.min(totalPages, Math.round(raw)));
      const nextPct = Math.min(100, Math.round((clampedPage / totalPages) * 100));
      setDraftInput(null);
      await onProgressSave(nextPct, clampedPage);
    } else {
      const clampedPct = Math.max(0, Math.min(100, Math.round(raw)));
      const nextPage = computeCurrentPage(clampedPct, totalPages);
      setDraftInput(null);
      await onProgressSave(clampedPct, nextPage);
    }
  };

  return (
    <aside className="lg:col-span-4 lg:sticky lg:top-8 space-y-5">
      <Card variant="surface" padding="md" className="space-y-6">
        {/* Book Cover & Identity */}
        <div className="flex flex-col sm:flex-row lg:flex-col gap-5 sm:items-start lg:items-stretch">
          <div className="mx-auto sm:mx-0 lg:mx-auto w-44 sm:w-40 lg:w-52 shrink-0 rounded-r-[10px] rounded-l-[3px] shadow-[0_22px_40px_-16px_var(--shadow-color)]">
            <BookCover
              title={book.title}
              author={book.author}
              coverUrl={book.cover_url}
              size="lg"
              viewTransitionName={`cover-${book.book_id}`}
              showRibbon={effectiveStatus === "reading"}
            />
          </div>

          <div className="min-w-0 flex-1 space-y-3 text-center sm:text-left lg:text-left">
            <div className="space-y-1.5">
              <p className="pt-small-caps text-[length:var(--step--1)] font-medium text-[var(--ink-3)]">
                Edition Dossier
              </p>
              <h1 className="font-editorial text-[length:var(--step-3)] font-medium leading-[1.12] tracking-tight text-[var(--text-primary)] break-words">
                {book.title}
              </h1>
              <p className="text-[length:var(--step-0)] text-[var(--text-secondary)]">
                {book.author ? `by ${book.author}` : "Author unknown"}
              </p>
            </div>

            {book.tags.length > 0 || book.shelves.length > 0 ? (
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-1.5 pt-1">
                {book.shelves.map((shelf) => (
                  <Badge
                    key={shelf.id}
                    tone="neutral"
                    size="sm"
                    icon={<Folder className="size-3" />}
                  >
                    {shelf.name}
                  </Badge>
                ))}
                {book.tags.map((tag) => (
                  <Badge key={tag.id} tone="outline" size="sm">
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        aria-hidden="true"
                        className="size-2 rounded-full shrink-0"
                        style={{ backgroundColor: tag.color || "var(--accent-primary)" }}
                      />
                      <span>{tag.name}</span>
                    </span>
                  </Badge>
                ))}
              </div>
            ) : null}
          </div>
        </div>

        {/* Primary Reading & Studio CTAs */}
        <div className="grid gap-2.5">
          <Link
            href={`/read/${book.book_id}`}
            className={cn(
              "inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-[var(--r-2)] px-5 py-2.5",
              "border border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-ink)]",
              "text-[length:var(--step-0)] font-medium leading-tight",
              "hover:border-[var(--accent-hover)] hover:bg-[var(--accent-hover)]",
              "transition-[background-color,border-color,transform] duration-[var(--dur-1)] [transition-timing-function:var(--ease-paper)] active:scale-[0.99] motion-reduce:transition-none motion-reduce:active:scale-100",
              "focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-[var(--accent-primary)]",
              "forced-colors:border-[ButtonBorder] forced-colors:bg-[Highlight] forced-colors:text-[HighlightText]"
            )}
          >
            <BookOpen className="size-4 shrink-0" aria-hidden="true" />
            <span>Start Reading Session</span>
          </Link>

          <Link
            href={`/studio?book=${book.book_id}`}
            className={cn(
              "inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-[var(--r-2)] px-4 py-2",
              "border border-[var(--hairline-strong)] bg-[var(--bg-subtle)] text-[var(--text-primary)]",
              "text-[length:var(--step-0)] font-medium leading-tight",
              "hover:bg-[var(--surface-sunken)] hover:border-[var(--ink-3)]",
              "transition-[background-color,border-color,transform] duration-[var(--dur-1)] [transition-timing-function:var(--ease-paper)] active:scale-[0.99] motion-reduce:transition-none motion-reduce:active:scale-100",
              "focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-[var(--accent-primary)]",
              "forced-colors:border-[ButtonBorder]"
            )}
          >
            <Clock className="size-4 shrink-0" aria-hidden="true" />
            <span>Open in Focus Studio</span>
          </Link>
        </div>

        {/* Status & Rating */}
        <div className="space-y-4 border-t border-[var(--border-subtle)] pt-5">
          <Select
            label="Reading status"
            value={effectiveStatus}
            disabled={updatingStatus}
            options={STATUS_OPTIONS}
            onChange={(event) => void onStatusChange(event.target.value as ExtendedBookStatus)}
          />

          <div className="space-y-1.5">
            <span className="block text-[length:var(--step--1)] font-medium text-[var(--text-primary)]">
              Personal rating
            </span>
            <StarRating value={rating} onChange={onRatingChange} />
          </div>
        </div>

        {/* Progress Tracker */}
        <div className="space-y-4 border-t border-[var(--border-subtle)] pt-5">
          <div className="flex items-center gap-3.5">
            <ProgressRing
              value={progressPct}
              size={56}
              strokeWidth={4}
              tone={effectiveStatus === "completed" ? "sage" : "accent"}
              ariaLabel={`Reading progress ${Math.round(progressPct)} percent`}
            />
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="font-mono text-[length:var(--step--1)] font-medium text-[var(--text-primary)] tabular-nums">
                  Page {currentPage} of {totalPages}
                </span>
                <span className="font-mono text-[length:var(--step--1)] text-[var(--text-secondary)] tabular-nums">
                  {remainingText}
                </span>
              </div>
              <div
                aria-hidden="true"
                className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]"
              >
                <div
                  className={cn(
                    "h-full rounded-full transition-[width] duration-[var(--dur-3)] [transition-timing-function:var(--ease-paper)] motion-reduce:transition-none",
                    effectiveStatus === "completed"
                      ? "bg-[var(--accent-sage)]"
                      : "bg-[var(--accent-primary)]"
                  )}
                  style={{ width: `${Math.max(0, Math.min(100, progressPct))}%` }}
                />
              </div>
            </div>
          </div>

          <form onSubmit={handleProgressSubmit} className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <div
                role="group"
                aria-label="Progress unit"
                className="inline-flex rounded-[var(--r-1)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-0.5"
              >
                <button
                  type="button"
                  aria-pressed={progressUnit === "page"}
                  onClick={() => {
                    setProgressUnit("page");
                    setDraftInput(null);
                  }}
                  className={cn(
                    "min-h-8 px-2.5 text-[11px] font-mono font-medium rounded-[calc(var(--r-1)-1px)] cursor-pointer transition-colors motion-reduce:transition-none",
                    progressUnit === "page"
                      ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  )}
                >
                  Page
                </button>
                <button
                  type="button"
                  aria-pressed={progressUnit === "percent"}
                  onClick={() => {
                    setProgressUnit("percent");
                    setDraftInput(null);
                  }}
                  className={cn(
                    "min-h-8 px-2.5 text-[11px] font-mono font-medium rounded-[calc(var(--r-1)-1px)] cursor-pointer transition-colors motion-reduce:transition-none",
                    progressUnit === "percent"
                      ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  )}
                >
                  %
                </button>
              </div>

              <input
                type="number"
                inputMode="numeric"
                min={0}
                max={progressUnit === "page" ? totalPages : 100}
                value={displayedInputValue}
                onChange={(event) => setDraftInput(event.target.value)}
                aria-label={progressUnit === "page" ? "Set current page" : "Set progress percentage"}
                className={cn(
                  "min-h-10 min-w-0 w-20 sm:w-24 flex-1 rounded-[var(--r-1)] border border-[var(--hairline-strong)] bg-[var(--bg-surface)] px-3 py-1.5",
                  "font-mono text-[length:var(--step--1)] text-[var(--text-primary)] tabular-nums",
                  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] focus-visible:border-[var(--accent-primary)]"
                )}
              />

              <Button
                type="submit"
                variant="standard"
                size="sm"
                loading={savingProgress}
                disabled={savingProgress}
              >
                Save
              </Button>
            </div>

            <Button
              type="button"
              variant="standard"
              size="sm"
              className="w-full"
              icon={<Plus className="size-3.5" />}
              disabled={savingProgress || progressPct >= 100}
              onClick={() => void handleBumpTenPages()}
            >
              +10 pages
            </Button>
          </form>
        </div>

        {/* Secondary Actions & Offline Status */}
        <div className="space-y-3 border-t border-[var(--border-subtle)] pt-5">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--r-2)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2.5">
            <div className="flex items-center gap-2">
              <HardDrive className="size-4 text-[var(--text-secondary)]" aria-hidden="true" />
              <Badge tone={isCachedOffline ? "sage" : "neutral"} dot>
                {isCachedOffline ? "Saved Offline" : "Cloud Only"}
              </Badge>
            </div>

            {isCachedOffline ? (
              <Button
                variant="quiet"
                size="sm"
                loading={removingCache}
                onClick={() => void onRemoveOfflineCache()}
              >
                Remove from Device
              </Button>
            ) : null}
          </div>

          <div className="grid grid-cols-1 gap-2">
            <Button
              variant="standard"
              size="sm"
              className="justify-start"
              icon={<Pencil className="size-3.5" />}
              onClick={onOpenEditMetadata}
            >
              Edit Book Details
            </Button>
            <Button
              variant="standard"
              size="sm"
              className="justify-start"
              icon={<Tags className="size-3.5" />}
              onClick={onOpenManageCollections}
            >
              Tags &amp; Shelves
            </Button>
            <Button
              variant="standard"
              size="sm"
              className="justify-start"
              icon={<Download className="size-3.5" />}
              onClick={onExportNotes}
            >
              Export Book Notes
            </Button>
            <Button
              variant="quiet"
              size="sm"
              className="justify-start text-[var(--danger)] hover:bg-[color-mix(in_oklab,var(--danger)_10%,transparent)]"
              icon={<Trash2 className="size-3.5" />}
              onClick={() => setDeleteConfirmOpen(true)}
            >
              Delete Book
            </Button>
          </div>
        </div>
      </Card>

      <ModalDialog
        open={deleteConfirmOpen}
        onClose={() => setDeleteConfirmOpen(false)}
        title="Remove Book from Vault"
        description="This permanently removes the book file, cover, highlights, bookmarks, and reading sessions."
        size="sm"
        preventClose={deletingBook}
      >
        <CardContent className="px-0 pb-0 space-y-5">
          <p className="text-[length:var(--step-0)] leading-relaxed text-[var(--text-secondary)]">
            Are you sure you want to delete{" "}
            <span className="font-medium text-[var(--text-primary)]">{book.title}</span>? This
            action cannot be undone.
          </p>
          <div className="flex flex-wrap items-center justify-end gap-2.5">
            <Button
              variant="standard"
              size="md"
              autoFocus
              disabled={deletingBook}
              onClick={() => setDeleteConfirmOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              size="md"
              loading={deletingBook}
              onClick={() => void onDeleteBook()}
            >
              Delete Book
            </Button>
          </div>
        </CardContent>
      </ModalDialog>
    </aside>
  );
}

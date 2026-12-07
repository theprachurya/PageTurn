"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  Compass,
  Plus,
  SlidersHorizontal,
  Upload,
} from "lucide-react";
import { updateReadingStatus, type BookStatus } from "@/app/actions/library.actions";
import type { BookTag } from "@/components/books/book-card";
import { BookCover } from "@/components/books/book-cover";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { ProgressRing } from "@/components/ui/progress-ring";
import { appEvents } from "@/lib/app-events";
import {
  bumpProgressByPages,
  computeCurrentPage,
  estimateMinutesRemaining,
  formatEstimatedRemaining,
  updateBookDossier,
  type ExtendedBookStatus,
} from "@/lib/book-dossier";
import { enqueue } from "@/lib/offline-queue";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

export interface SalonBook {
  id: string;
  book_id: string;
  title: string;
  author: string | null;
  description: string | null;
  cover_url: string | null;
  status: BookStatus | string;
  effectiveStatus: ExtendedBookStatus;
  progress_percentage: number;
  current_cfi: string | null;
  last_read_at: string | null;
  tags: BookTag[];
  rating: number;
  pagesTotal: number;
  currentPage: number;
  genre: string | null;
}

export interface CurrentlyReadingHeroProps {
  books: SalonBook[];
  onBookUpdated: (bookId: string, patch: Partial<SalonBook>) => void;
  onBeforeProgressBroadcast?: () => void;
}

function formatRelativeLastRead(dateStr: string | null): string {
  if (!dateStr) return "Opened recently";
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return "Opened recently";

  const diffMs = Date.now() - date.getTime();
  const diffMin = Math.floor(diffMs / 60_000);
  const diffHours = Math.floor(diffMin / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffMin < 2) return "Just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function CurrentlyReadingHero({
  books,
  onBookUpdated,
  onBeforeProgressBroadcast,
}: CurrentlyReadingHeroProps) {
  const [busyBookId, setBusyBookId] = useState<string | null>(null);
  const [editingBook, setEditingBook] = useState<SalonBook | null>(null);
  const [progressUnit, setProgressUnit] = useState<"page" | "percent">("page");
  const [draftValue, setDraftValue] = useState("");
  const [modalBusy, setModalBusy] = useState(false);

  const activeReadingBooks = books
    .filter((book) => book.effectiveStatus === "reading")
    .slice(0, 3);

  const primaryBook = activeReadingBooks[0] ?? null;
  const secondaryBooks = activeReadingBooks.slice(1, 3);

  const broadcastProgress = () => {
    onBeforeProgressBroadcast?.();
    appEvents.notifyProgressUpdated();
  };

  const handleQuickBump = async (book: SalonBook) => {
    const { nextPage, nextProgressPct } = bumpProgressByPages(
      book.progress_percentage,
      10,
      book.pagesTotal
    );
    const nowIso = new Date().toISOString();

    onBookUpdated(book.book_id, {
      progress_percentage: nextProgressPct,
      currentPage: nextPage,
      last_read_at: nowIso,
    });
    updateBookDossier(book.book_id, { currentPage: nextPage });

    setBusyBookId(book.book_id);
    try {
      await enqueue({
        type: "syncProgress",
        args: {
          bookId: book.book_id,
          cfi: book.current_cfi || "",
          progressPercentage: nextProgressPct,
          clientUpdatedAt: nowIso,
        },
      });
      broadcastProgress();
      toast.success(
        `Logged +10 pages for "${book.title}" (Page ${nextPage} of ${book.pagesTotal})`
      );
    } catch (err) {
      console.error("Failed to sync quick progress:", err);
      toast.error("Could not sync progress right now");
    } finally {
      setBusyBookId(null);
    }
  };

  const openProgressDialog = (book: SalonBook) => {
    setEditingBook(book);
    setProgressUnit("page");
    setDraftValue(String(computeCurrentPage(book.progress_percentage, book.pagesTotal)));
  };

  const handleUnitSwitch = (nextUnit: "page" | "percent") => {
    if (!editingBook || nextUnit === progressUnit) return;
    const numeric = Number(draftValue);
    if (Number.isFinite(numeric)) {
      if (nextUnit === "percent") {
        const clampedPage = Math.max(0, Math.min(editingBook.pagesTotal, Math.round(numeric)));
        const pct = Math.min(100, Math.round((clampedPage / editingBook.pagesTotal) * 100));
        setDraftValue(String(pct));
      } else {
        const clampedPct = Math.max(0, Math.min(100, Math.round(numeric)));
        setDraftValue(String(computeCurrentPage(clampedPct, editingBook.pagesTotal)));
      }
    } else {
      setDraftValue(
        nextUnit === "page"
          ? String(computeCurrentPage(editingBook.progress_percentage, editingBook.pagesTotal))
          : String(Math.round(editingBook.progress_percentage))
      );
    }
    setProgressUnit(nextUnit);
  };

  const handleSaveModalProgress = async (event: FormEvent) => {
    event.preventDefault();
    if (!editingBook) return;

    if (!draftValue.trim()) {
      toast.error("Enter a valid number");
      return;
    }

    const raw = Number(draftValue);
    if (!Number.isFinite(raw)) {
      toast.error("Enter a valid number");
      return;
    }

    const nextPage =
      progressUnit === "page"
        ? Math.max(0, Math.min(editingBook.pagesTotal, Math.round(raw)))
        : computeCurrentPage(Math.max(0, Math.min(100, Math.round(raw))), editingBook.pagesTotal);
    const nextPct =
      progressUnit === "page"
        ? Math.min(100, Math.round((nextPage / editingBook.pagesTotal) * 100))
        : Math.max(0, Math.min(100, Math.round(raw)));

    const nowIso = new Date().toISOString();
    onBookUpdated(editingBook.book_id, {
      progress_percentage: nextPct,
      currentPage: nextPage,
      last_read_at: nowIso,
    });
    updateBookDossier(editingBook.book_id, { currentPage: nextPage });

    setModalBusy(true);
    try {
      await enqueue({
        type: "syncProgress",
        args: {
          bookId: editingBook.book_id,
          cfi: editingBook.current_cfi || "",
          progressPercentage: nextPct,
          clientUpdatedAt: nowIso,
        },
      });
      broadcastProgress();
      toast.success(
        `Updated "${editingBook.title}" to Page ${nextPage} of ${editingBook.pagesTotal} (${nextPct}%)`
      );
      setEditingBook(null);
    } catch (err) {
      console.error("Failed to save progress:", err);
      toast.error("Could not save progress update");
    } finally {
      setModalBusy(false);
    }
  };

  const handleMarkFinished = async () => {
    if (!editingBook) return;
    setModalBusy(true);
    try {
      await updateReadingStatus(editingBook.book_id, "completed");
      const nowIso = new Date().toISOString();
      updateBookDossier(editingBook.book_id, {
        currentPage: editingBook.pagesTotal,
        dnf: false,
      });
      onBookUpdated(editingBook.book_id, {
        status: "completed",
        effectiveStatus: "completed",
        progress_percentage: 100,
        currentPage: editingBook.pagesTotal,
        last_read_at: nowIso,
      });
      broadcastProgress();
      toast.success(`Marked "${editingBook.title}" as Finished`);
      setEditingBook(null);
    } catch (err) {
      console.error("Failed to mark book finished:", err);
      toast.error("Could not mark as finished while offline");
    } finally {
      setModalBusy(false);
    }
  };

  if (!primaryBook) {
    return (
      <section aria-labelledby="currently-reading-heading">
        <Card
          variant="subtle"
          padding="lg"
          className="relative overflow-hidden border-dashed"
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2 max-w-xl">
              <p className="pt-small-caps text-[length:var(--step--1)] font-medium text-[var(--text-secondary)]">
                Active Desk
              </p>
              <h2
                id="currently-reading-heading"
                className="font-editorial text-[length:var(--step-2)] sm:text-[length:var(--step-3)] font-medium leading-tight text-[var(--text-primary)]"
              >
                No volume open on your reading desk
              </h2>
              <p className="text-[length:var(--step-0)] leading-relaxed text-[var(--text-secondary)]">
                Select a queued edition from The Vault to begin reading, or import a new EPUB file.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Link
                href="/library"
                className={cn(
                  "inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--r-2)] px-4 py-2",
                  "border border-[var(--hairline-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)]",
                  "text-[length:var(--step-0)] font-medium leading-tight",
                  "hover:bg-[var(--bg-subtle)] hover:border-[var(--ink-3)] transition-colors motion-reduce:transition-none",
                  "focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-[var(--accent-primary)]",
                  "forced-colors:border-[ButtonBorder]"
                )}
              >
                <Compass className="size-4 shrink-0" aria-hidden="true" />
                <span>Browse The Vault</span>
              </Link>
              <Button
                variant="strong"
                size="lg"
                icon={<Upload className="size-4" />}
                onClick={() => appEvents.openUploader()}
              >
                Import EPUB
              </Button>
            </div>
          </div>
        </Card>
      </section>
    );
  }

  const primaryPct = Math.max(
    0,
    Math.min(100, Math.round(Number(primaryBook.progress_percentage) || 0))
  );
  const primaryPage = computeCurrentPage(primaryPct, primaryBook.pagesTotal);
  const primaryMinutesLeft = estimateMinutesRemaining(primaryPct, primaryBook.pagesTotal);
  const primaryRemainingLabel = formatEstimatedRemaining(primaryMinutesLeft);
  const isPrimaryBusy = busyBookId === primaryBook.book_id;

  const modalPreviewRaw = Number(draftValue);
  const modalPreviewPage = editingBook
    ? Number.isFinite(modalPreviewRaw)
      ? progressUnit === "page"
        ? Math.max(0, Math.min(editingBook.pagesTotal, Math.round(modalPreviewRaw)))
        : computeCurrentPage(
            Math.max(0, Math.min(100, Math.round(modalPreviewRaw))),
            editingBook.pagesTotal
          )
      : editingBook.currentPage
    : 0;
  const modalPreviewPct = editingBook
    ? Number.isFinite(modalPreviewRaw)
      ? progressUnit === "page"
        ? Math.min(100, Math.round((modalPreviewPage / editingBook.pagesTotal) * 100))
        : Math.max(0, Math.min(100, Math.round(modalPreviewRaw)))
      : Math.round(editingBook.progress_percentage)
    : 0;

  return (
    <section aria-labelledby="currently-reading-heading" className="space-y-5">
      <div
        className={cn(
          "grid gap-5 items-stretch",
          secondaryBooks.length > 0 ? "xl:grid-cols-12" : "grid-cols-1"
        )}
      >
        {/* Featured Primary Active Volume */}
        <Card
          variant="elevated"
          className={cn(
            "relative overflow-hidden p-5 sm:p-7 lg:p-8",
            secondaryBooks.length > 0 ? "xl:col-span-8" : "col-span-1"
          )}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -right-24 size-72 rounded-full opacity-55 blur-3xl"
            style={{
              background:
                "radial-gradient(circle, color-mix(in oklab, var(--accent-primary) 12%, transparent), transparent 72%)",
            }}
          />

          <div className="relative z-10 flex flex-col sm:flex-row gap-6 sm:gap-7 items-center sm:items-start">
            <Link
              href={`/book/${primaryBook.book_id}`}
              aria-label={`Open dossier for ${primaryBook.title}`}
              className="group block w-40 sm:w-44 md:w-48 shrink-0 rounded-r-[10px] rounded-l-[3px] shadow-[0_22px_40px_-16px_var(--shadow-color)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent-primary)]"
            >
              <BookCover
                title={primaryBook.title}
                author={primaryBook.author}
                coverUrl={primaryBook.cover_url}
                showRibbon={true}
                size="lg"
                interactive
                viewTransitionName={`cover-${primaryBook.book_id}`}
              />
            </Link>

            <div className="flex-1 min-w-0 w-full flex flex-col justify-between space-y-5 text-center sm:text-left">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-center sm:justify-between gap-2">
                  <Badge tone="accent" dot>
                    Currently Reading
                  </Badge>
                  <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[var(--text-secondary)]">
                    <Clock className="size-3.5 shrink-0" aria-hidden="true" />
                    <span>{formatRelativeLastRead(primaryBook.last_read_at)}</span>
                  </span>
                </div>

                <div>
                  <h2
                    id="currently-reading-heading"
                    className="font-editorial text-[length:var(--step-3)] sm:text-[length:var(--step-4)] font-medium leading-[1.08] tracking-tight text-[var(--text-primary)] line-clamp-2"
                  >
                    <Link
                      href={`/book/${primaryBook.book_id}`}
                      className="rounded-[var(--r-1)] hover:text-[var(--accent-primary)] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
                    >
                      {primaryBook.title}
                    </Link>
                  </h2>
                  <p className="mt-1.5 text-[length:var(--step-0)] text-[var(--text-secondary)]">
                    {primaryBook.author ? `by ${primaryBook.author}` : "Author unknown"}
                  </p>
                </div>

                {primaryBook.description ? (
                  <p className="mx-auto sm:mx-0 max-w-[var(--measure-page)] text-[length:var(--step--1)] leading-relaxed text-[var(--text-secondary)] line-clamp-2">
                    {primaryBook.description}
                  </p>
                ) : null}
              </div>

              {/* Reading Progress Strip */}
              <div className="rounded-[var(--r-2)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/75 p-3.5 sm:p-4">
                <div className="flex items-center gap-3.5">
                  <ProgressRing
                    value={primaryPct}
                    size={52}
                    strokeWidth={4}
                    tone={primaryPct >= 100 ? "sage" : "accent"}
                    ariaLabel={`${primaryPct} percent of ${primaryBook.title} completed`}
                  />

                  <div className="min-w-0 flex-1 space-y-2 text-left">
                    <div className="flex flex-wrap items-baseline justify-between gap-2 font-mono text-[length:var(--step--1)] tabular-nums">
                      <span className="font-medium text-[var(--text-primary)]">
                        Page {primaryPage} of {primaryBook.pagesTotal}
                      </span>
                      <span className="text-[var(--text-secondary)]">
                        {primaryRemainingLabel}
                      </span>
                    </div>

                    <div
                      role="progressbar"
                      aria-valuenow={primaryPct}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label={`Progress for ${primaryBook.title}`}
                      className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-surface)] border border-[var(--border-subtle)]"
                    >
                      <div
                        className={cn(
                          "h-full rounded-full transition-[width] duration-[var(--dur-3)] [transition-timing-function:var(--ease-paper)] motion-reduce:transition-none forced-colors:bg-[Highlight]",
                          primaryPct >= 100
                            ? "bg-[var(--accent-sage)]"
                            : "bg-[var(--accent-primary)]"
                        )}
                        style={{ width: `${Math.max(0, Math.min(100, primaryPct))}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Primary + Quick Actions */}
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5">
                <Link
                  href={`/read/${primaryBook.book_id}`}
                  className={cn(
                    "inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--r-2)] px-5 py-2.5",
                    "border border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-ink)]",
                    "text-[length:var(--step-0)] font-semibold leading-tight",
                    "hover:border-[var(--accent-hover)] hover:bg-[var(--accent-hover)]",
                    "transition-[background-color,border-color,transform] duration-[var(--dur-1)] [transition-timing-function:var(--ease-paper)] active:scale-[0.99] motion-reduce:transition-none motion-reduce:active:scale-100",
                    "focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-[var(--accent-primary)]",
                    "forced-colors:border-[ButtonBorder] forced-colors:bg-[Highlight] forced-colors:text-[HighlightText]"
                  )}
                >
                  <BookOpen className="size-4 shrink-0" aria-hidden="true" />
                  <span>Continue Reading</span>
                  <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
                </Link>

                <Link
                  href={`/book/${primaryBook.book_id}`}
                  className={cn(
                    "inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--r-2)] px-4 py-2",
                    "border border-[var(--hairline-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)]",
                    "text-[length:var(--step-0)] font-medium leading-tight",
                    "hover:bg-[var(--bg-subtle)] hover:border-[var(--ink-3)] transition-colors motion-reduce:transition-none",
                    "focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-[var(--accent-primary)]",
                    "forced-colors:border-[ButtonBorder]"
                  )}
                >
                  <span>Open Dossier</span>
                </Link>

                <Button
                  variant="standard"
                  size="md"
                  loading={isPrimaryBusy}
                  disabled={isPrimaryBusy || primaryPct >= 100}
                  icon={<Plus className="size-4" />}
                  onClick={() => void handleQuickBump(primaryBook)}
                  className="min-h-11"
                >
                  +10 pages
                </Button>

                <Button
                  variant="quiet"
                  size="md"
                  icon={<SlidersHorizontal className="size-4" />}
                  onClick={() => openProgressDialog(primaryBook)}
                  className="min-h-11 border border-[var(--border-subtle)]"
                >
                  Update Progress
                </Button>
              </div>
            </div>
          </div>
        </Card>

        {/* Secondary Active Volumes (2nd & 3rd) */}
        {secondaryBooks.length > 0 ? (
          <div
            className={cn(
              "grid gap-4",
              secondaryBooks.length > 1
                ? "grid-cols-1 md:grid-cols-2 xl:col-span-4 xl:grid-cols-1"
                : "grid-cols-1 xl:col-span-4"
            )}
          >
            {secondaryBooks.map((book) => {
              const pct = Math.max(
                0,
                Math.min(100, Math.round(Number(book.progress_percentage) || 0))
              );
              const page = computeCurrentPage(pct, book.pagesTotal);
              const remaining = formatEstimatedRemaining(
                estimateMinutesRemaining(pct, book.pagesTotal)
              );
              const isBusy = busyBookId === book.book_id;

              return (
                <Card
                  key={book.id}
                  variant="surface"
                  interactive
                  padding="sm"
                  className="flex flex-col justify-between gap-3.5"
                >
                  <div className="flex items-start gap-3.5">
                    <Link
                      href={`/book/${book.book_id}`}
                      aria-label={`Open dossier for ${book.title}`}
                      className="group w-16 shrink-0 rounded-r-[8px] rounded-l-[3px] shadow-[0_12px_22px_-12px_var(--shadow-color)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
                    >
                      <BookCover
                        title={book.title}
                        author={book.author}
                        coverUrl={book.cover_url}
                        showRibbon
                        size="sm"
                        interactive
                        viewTransitionName={`cover-${book.book_id}`}
                      />
                    </Link>

                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="pt-small-caps text-[11px] font-medium text-[var(--text-secondary)]">
                          In Progress
                        </span>
                        <span className="font-mono text-[11px] text-[var(--text-secondary)] tabular-nums">
                          {remaining}
                        </span>
                      </div>

                      <h3 className="font-editorial text-[length:var(--step-1)] font-medium leading-snug text-[var(--text-primary)] line-clamp-1">
                        <Link
                          href={`/book/${book.book_id}`}
                          className="rounded-[var(--r-1)] hover:text-[var(--accent-primary)] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
                        >
                          {book.title}
                        </Link>
                      </h3>

                      <p className="truncate text-xs text-[var(--text-secondary)]">
                        {book.author || "Author unknown"}
                      </p>

                      <div className="space-y-1 pt-1">
                        <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-[var(--text-secondary)] tabular-nums">
                          <span>
                            Page {page} of {book.pagesTotal}
                          </span>
                          <span className="font-semibold text-[var(--text-primary)]">
                            {pct}%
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
                              "h-full rounded-full transition-[width] duration-[var(--dur-3)] [transition-timing-function:var(--ease-paper)] motion-reduce:transition-none forced-colors:bg-[Highlight]",
                              pct >= 100
                                ? "bg-[var(--accent-sage)]"
                                : "bg-[var(--accent-primary)]"
                            )}
                            style={{ width: `${Math.max(0, Math.min(100, pct))}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border-subtle)] pt-3">
                    <Button
                      variant="standard"
                      size="sm"
                      loading={isBusy}
                      disabled={isBusy || pct >= 100}
                      icon={<Plus className="size-3.5" />}
                      onClick={() => void handleQuickBump(book)}
                    >
                      +10 pages
                    </Button>

                    <Link
                      href={`/read/${book.book_id}`}
                      className={cn(
                        "inline-flex min-h-8 [@media(pointer:coarse)]:min-h-11 items-center justify-center gap-1.5 rounded-[var(--r-1)] px-3 py-1.5",
                        "border border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-ink)]",
                        "text-[length:var(--step--1)] font-semibold leading-tight",
                        "hover:bg-[var(--accent-hover)] hover:border-[var(--accent-hover)] transition-colors motion-reduce:transition-none",
                        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]",
                        "forced-colors:border-[ButtonBorder] forced-colors:bg-[Highlight] forced-colors:text-[HighlightText]"
                      )}
                    >
                      <span>Read</span>
                    </Link>

                    <Link
                      href={`/book/${book.book_id}`}
                      className={cn(
                        "inline-flex min-h-8 [@media(pointer:coarse)]:min-h-11 items-center justify-center rounded-[var(--r-1)] px-2.5 py-1.5 ml-auto",
                        "text-[length:var(--step--1)] font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] transition-colors motion-reduce:transition-none",
                        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
                      )}
                    >
                      Dossier
                    </Link>
                  </div>
                </Card>
              );
            })}
          </div>
        ) : null}
      </div>

      {/* Update Progress Dialog */}
      <ModalDialog
        open={Boolean(editingBook)}
        onClose={() => {
          if (!modalBusy) setEditingBook(null);
        }}
        title="Update Reading Progress"
        description={editingBook ? editingBook.title : undefined}
        size="sm"
        preventClose={modalBusy}
      >
        {editingBook ? (
          <form onSubmit={(e) => void handleSaveModalProgress(e)} className="space-y-5">
            <div className="flex items-center justify-between gap-3">
              <div
                role="group"
                aria-label="Progress unit"
                className="inline-flex rounded-[var(--r-2)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-1"
              >
                <button
                  type="button"
                  aria-pressed={progressUnit === "page"}
                  onClick={() => handleUnitSwitch("page")}
                  className={cn(
                    "min-h-9 [@media(pointer:coarse)]:min-h-11 px-3 rounded-[calc(var(--r-2)-2px)] font-mono text-xs font-medium cursor-pointer transition-colors motion-reduce:transition-none",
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
                  onClick={() => handleUnitSwitch("percent")}
                  className={cn(
                    "min-h-9 [@media(pointer:coarse)]:min-h-11 px-3 rounded-[calc(var(--r-2)-2px)] font-mono text-xs font-medium cursor-pointer transition-colors motion-reduce:transition-none",
                    progressUnit === "percent"
                      ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  )}
                >
                  Percent %
                </button>
              </div>

              <span className="font-mono text-xs text-[var(--text-secondary)] tabular-nums">
                Page {modalPreviewPage} / {editingBook.pagesTotal} ({modalPreviewPct}%)
              </span>
            </div>

            <Input
              label={
                progressUnit === "page"
                  ? `Current page (0 to ${editingBook.pagesTotal})`
                  : "Completion percentage (0 to 100)"
              }
              type="number"
              inputMode="numeric"
              min={0}
              max={progressUnit === "page" ? editingBook.pagesTotal : 100}
              value={draftValue}
              onChange={(event) => setDraftValue(event.target.value)}
              autoFocus
              disabled={modalBusy}
            />

            <div className="flex flex-wrap items-center gap-2">
              {[5, 10, 25].map((delta) => (
                <Button
                  key={delta}
                  type="button"
                  variant="standard"
                  size="sm"
                  disabled={modalBusy}
                  onClick={() => {
                    const basePage =
                      progressUnit === "page"
                        ? Number(draftValue) || 0
                        : computeCurrentPage(Number(draftValue) || 0, editingBook.pagesTotal);
                    const nextPage = Math.max(
                      0,
                      Math.min(editingBook.pagesTotal, Math.round(basePage) + delta)
                    );
                    setProgressUnit("page");
                    setDraftValue(String(nextPage));
                  }}
                >
                  +{delta} pages
                </Button>
              ))}
            </div>

            <div className="flex flex-col gap-2.5 border-t border-[var(--border-subtle)] pt-4">
              <div className="flex flex-wrap items-center justify-end gap-2">
                <Button
                  type="button"
                  variant="quiet"
                  size="md"
                  disabled={modalBusy}
                  onClick={() => setEditingBook(null)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="strong"
                  size="md"
                  loading={modalBusy}
                  disabled={modalBusy}
                >
                  Save Progress
                </Button>
              </div>

              <Button
                type="button"
                variant="sage"
                size="md"
                icon={<CheckCircle2 className="size-4" />}
                disabled={modalBusy}
                onClick={() => void handleMarkFinished()}
                className="w-full"
              >
                Mark as Finished
              </Button>
            </div>
          </form>
        ) : null}
      </ModalDialog>
    </section>
  );
}

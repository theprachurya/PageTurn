"use client";

import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { BookOpen, FileText, RefreshCw, Upload } from "lucide-react";
import type { BookStatus } from "@/app/actions/library.actions";
import { BookCover } from "@/components/books/book-cover";
import { FocusTimer } from "@/components/studio/focus-timer";
import { QuickQuoteCapture } from "@/components/studio/quick-quote-capture";
import {
  SessionLogModal,
  type StudioBook,
} from "@/components/studio/session-log-modal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Select } from "@/components/ui/field";
import { ProgressRing } from "@/components/ui/progress-ring";
import {
  SkeletonBlock,
  SkeletonCover,
  SkeletonLine,
} from "@/components/ui/skeleton";
import { appEvents } from "@/lib/app-events";
import {
  computeCurrentPage,
  getAllBookDossiers,
  resolveEffectiveStatus,
  resolveTotalPages,
  subscribeBookDossiers,
  type BookDossierRecord,
  type ExtendedBookStatus,
} from "@/lib/book-dossier";
import { getQueue } from "@/lib/offline-queue";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

interface UserBookQueryRow {
  id: string;
  book_id: string;
  status: BookStatus | string | null;
  current_cfi: string | null;
  progress_percentage: number | string | null;
  last_read_at: string | null;
  books:
    | {
        id: string;
        title?: string | null;
        author?: string | null;
        cover_url?: string | null;
      }
    | Array<{
        id: string;
        title?: string | null;
        author?: string | null;
        cover_url?: string | null;
      }>
    | null;
}

interface RawStudioBook {
  id: string;
  book_id: string;
  title: string;
  author: string | null;
  cover_url: string | null;
  status: string;
  progress_percentage: number;
  current_cfi: string | null;
  last_read_at: string | null;
}

function unwrapSingle<T>(value: T | T[] | null | undefined): T | null {
  if (!value) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

function statusBadgeProps(status: ExtendedBookStatus): {
  label: string;
  tone: "accent" | "sage" | "neutral" | "outline";
} {
  switch (status) {
    case "reading":
      return { label: "Reading", tone: "accent" };
    case "completed":
      return { label: "Finished", tone: "sage" };
    case "dnf":
      return { label: "DNF", tone: "outline" };
    case "plan_to_read":
    default:
      return { label: "Want to Read", tone: "neutral" };
  }
}

function StudioSkeleton() {
  return (
    <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 lg:py-10 space-y-8">
      <div className="space-y-2">
        <SkeletonLine width="1/4" height="sm" />
        <SkeletonLine width="1/3" height="lg" />
      </div>

      <Card variant="surface" padding="md">
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
          <SkeletonCover size="sm" className="w-16 shrink-0" />
          <div className="flex-1 space-y-2.5 w-full">
            <SkeletonLine width="1/2" height="lg" />
            <SkeletonLine width="1/3" height="sm" />
          </div>
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-12 items-start">
        <div className="lg:col-span-7">
          <SkeletonBlock lines={8} className="min-h-[24rem]" />
        </div>
        <div className="lg:col-span-5">
          <SkeletonBlock lines={7} className="min-h-[24rem]" />
        </div>
      </div>
    </div>
  );
}

function StudioWorkspace() {
  const searchParams = useSearchParams();
  const requestedBookId = searchParams.get("book") ?? searchParams.get("bookId");

  const [rawBooks, setRawBooks] = useState<RawStudioBook[]>([]);
  const [dossiers, setDossiers] = useState<Record<string, BookDossierRecord>>({});
  const [loading, setLoading] = useState(true);
  const [connectionWarning, setConnectionWarning] = useState<string | null>(null);
  const [manualSelectedBookId, setManualSelectedBookId] = useState<string | null>(null);

  const [logModalOpen, setLogModalOpen] = useState(false);
  const [logDefaultMinutes, setLogDefaultMinutes] = useState(25);
  const [logSessionStart, setLogSessionStart] = useState<Date | null>(null);
  const [timerResetToken, setTimerResetToken] = useState(0);

  const suppressSelfProgressRefreshRef = useRef(false);

  const fetchStudioBooks = useCallback(async () => {
    try {
      const supabase = createClient();
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        setRawBooks([]);
        setDossiers(getAllBookDossiers());
        setConnectionWarning(null);
        return;
      }

      const [ubResult, pendingQueue] = await Promise.all([
        supabase
          .from("user_books")
          .select(
            "id, book_id, status, current_cfi, progress_percentage, last_read_at, books(id, title, author, cover_url)"
          )
          .eq("user_id", user.id)
          .order("last_read_at", { ascending: false }),
        getQueue().catch(() => []),
      ]);

      if (ubResult.error) {
        setConnectionWarning(
          "Could not reach your cloud shelf right now. Offline queue actions will sync once connected."
        );
      } else {
        setConnectionWarning(null);
      }

      const pendingProgressByBook = new Map<
        string,
        { progressPercentage: number; cfi: string; clientUpdatedAt?: string }
      >();
      for (const entry of pendingQueue) {
        if (entry.action.type === "syncProgress") {
          pendingProgressByBook.set(entry.action.args.bookId, {
            progressPercentage: entry.action.args.progressPercentage,
            cfi: entry.action.args.cfi,
            clientUpdatedAt: entry.action.args.clientUpdatedAt,
          });
        }
      }

      if (ubResult.data) {
        const mapped: RawStudioBook[] = (
          ubResult.data as unknown as UserBookQueryRow[]
        ).map((row) => {
          const book = unwrapSingle(row.books);
          const pending = pendingProgressByBook.get(row.book_id);
          const remoteProgress = Number(row.progress_percentage) || 0;
          const progressPct = pending ? pending.progressPercentage : remoteProgress;

          return {
            id: row.id,
            book_id: row.book_id,
            title: book?.title || "Untitled Edition",
            author: book?.author || null,
            cover_url: book?.cover_url || null,
            status: row.status || "reading",
            progress_percentage: Math.max(0, Math.min(100, progressPct)),
            current_cfi: pending?.cfi || row.current_cfi || null,
            last_read_at: pending?.clientUpdatedAt || row.last_read_at || null,
          };
        });
        setRawBooks(mapped);
      }

      setDossiers(getAllBookDossiers());
    } catch (err) {
      console.error("Failed to fetch studio books:", err);
      setConnectionWarning("Could not load your Focus Studio volumes right now.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let ignore = false;
    async function init() {
      if (!ignore) {
        await fetchStudioBooks();
      }
    }
    void init();

    const unsubDossiers = subscribeBookDossiers(() => {
      setDossiers(getAllBookDossiers());
    });
    const unsubUploaded = appEvents.onBookUploaded(() => {
      void fetchStudioBooks();
    });
    const unsubProgress = appEvents.onProgressUpdated(() => {
      if (suppressSelfProgressRefreshRef.current) {
        suppressSelfProgressRefreshRef.current = false;
        setDossiers(getAllBookDossiers());
        return;
      }
      void fetchStudioBooks();
    });

    return () => {
      ignore = true;
      unsubDossiers();
      unsubUploaded();
      unsubProgress();
    };
  }, [fetchStudioBooks]);

  const books = useMemo<StudioBook[]>(() => {
    return rawBooks.map((item) => {
      const dossier = dossiers[item.book_id];
      const effectiveStatus = resolveEffectiveStatus(item.status, dossier);
      const pagesTotal = resolveTotalPages(dossier);
      const currentPage = computeCurrentPage(item.progress_percentage, pagesTotal);

      return {
        ...item,
        effectiveStatus,
        pagesTotal,
        currentPage,
      };
    });
  }, [dossiers, rawBooks]);

  const selectedBook = useMemo<StudioBook | null>(() => {
    if (books.length === 0) return null;
    if (manualSelectedBookId) {
      const manualMatch = books.find((b) => b.book_id === manualSelectedBookId);
      if (manualMatch) return manualMatch;
    }
    if (requestedBookId) {
      const paramMatch = books.find((b) => b.book_id === requestedBookId);
      if (paramMatch) return paramMatch;
    }
    return (
      books.find((b) => b.effectiveStatus === "reading") ??
      books[0] ??
      null
    );
  }, [books, manualSelectedBookId, requestedBookId]);

  const bookSelectOptions = useMemo(() => {
    return books.map((book) => ({
      value: book.book_id,
      label: book.author ? `${book.title} - ${book.author}` : book.title,
    }));
  }, [books]);

  const handleRequestLogSession = useCallback(
    (payload: { suggestedMinutes: number; sessionStartedAt: Date | null }) => {
      suppressSelfProgressRefreshRef.current = true;
      setLogDefaultMinutes(payload.suggestedMinutes);
      setLogSessionStart(payload.sessionStartedAt);
      setLogModalOpen(true);
    },
    []
  );

  const handleSessionLogged = useCallback(
    (result: {
      bookId: string;
      minutesRead: number;
      pagesRead: number;
      nextPage: number;
      nextProgressPct: number;
    }) => {
      const nowIso = new Date().toISOString();
      setRawBooks((prev) =>
        prev.map((item) =>
          item.book_id === result.bookId
            ? {
                ...item,
                progress_percentage:
                  result.pagesRead > 0 ? result.nextProgressPct : item.progress_percentage,
                last_read_at: nowIso,
              }
            : item
        )
      );
      setDossiers(getAllBookDossiers());
      setTimerResetToken((prev) => prev + 1);
    },
    []
  );

  if (loading) {
    return <StudioSkeleton />;
  }

  return (
    <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 lg:py-10 space-y-8">
      {/* Masthead */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="pt-small-caps text-[length:var(--step--1)] font-medium text-[var(--text-secondary)]">
            Reading Companion
          </p>
          <h1 className="font-editorial text-[length:var(--step-3)] sm:text-[length:var(--step-4)] font-medium leading-[1.08] tracking-tight text-[var(--text-primary)]">
            Focus Studio
          </h1>
          <p className="text-[length:var(--step--1)] text-[var(--text-secondary)] max-w-[54ch]">
            Time deep reading sessions for physical or digital books, log your pages, and capture marginalia on the fly.
          </p>
        </div>

        {books.length > 0 ? (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 font-mono text-[length:var(--step--1)] text-[var(--text-secondary)] tabular-nums">
            <span>{books.length} {books.length === 1 ? "volume" : "volumes"} ready</span>
            <span aria-hidden="true">/</span>
            <Link
              href="/chronicle"
              className="font-sans font-medium text-[var(--accent-primary)] hover:text-[var(--accent-hover)] transition-colors rounded-[var(--r-1)]"
            >
              View Chronicle
            </Link>
          </div>
        ) : null}
      </div>

      {connectionWarning ? (
        <Card
          variant="subtle"
          padding="sm"
          role="status"
          className="flex flex-wrap items-center justify-between gap-3"
        >
          <p className="text-[length:var(--step--1)] text-[var(--text-secondary)]">
            {connectionWarning}
          </p>
          <Button
            variant="standard"
            size="sm"
            icon={<RefreshCw className="size-3.5" />}
            onClick={() => void fetchStudioBooks()}
          >
            Retry
          </Button>
        </Card>
      ) : null}

      {books.length === 0 || !selectedBook ? (
        <Card variant="surface" padding="lg">
          <EmptyState
            sentence="Your study desk is ready. Import an EPUB to pair a volume with your focus timer and quote notebook."
            action={
              <Button
                variant="strong"
                size="lg"
                icon={<Upload className="size-4" />}
                onClick={() => appEvents.openUploader()}
              >
                Import EPUB
              </Button>
            }
          />
        </Card>
      ) : (
        <>
          {/* Active Book Selector & Quick Links Strip */}
          <Card variant="surface" padding="md">
            <div className="grid gap-5 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-5 flex items-center gap-4 min-w-0">
                <div className="w-16 sm:w-20 shrink-0">
                  <BookCover
                    title={selectedBook.title}
                    author={selectedBook.author}
                    coverUrl={selectedBook.cover_url}
                    showRibbon={selectedBook.effectiveStatus === "reading"}
                    size="sm"
                  />
                </div>

                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge
                      tone={statusBadgeProps(selectedBook.effectiveStatus).tone}
                      size="sm"
                      dot
                    >
                      {statusBadgeProps(selectedBook.effectiveStatus).label}
                    </Badge>
                    <span className="font-mono text-[11px] text-[var(--text-secondary)] tabular-nums">
                      Page {selectedBook.currentPage} of {selectedBook.pagesTotal}
                    </span>
                  </div>

                  <h2 className="font-editorial text-[length:var(--step-2)] font-medium leading-tight text-[var(--text-primary)] truncate">
                    {selectedBook.title}
                  </h2>

                  <p className="text-[length:var(--step--1)] text-[var(--text-secondary)] truncate">
                    {selectedBook.author || "Unattributed"}
                  </p>
                </div>

                <div className="hidden sm:block shrink-0">
                  <ProgressRing
                    value={selectedBook.progress_percentage}
                    size={54}
                    strokeWidth={4}
                    tone={selectedBook.effectiveStatus === "completed" ? "sage" : "accent"}
                    ariaLabel={`${Math.round(selectedBook.progress_percentage)}% read`}
                  />
                </div>
              </div>

              <div className="lg:col-span-7 flex flex-col sm:flex-row sm:items-end justify-end gap-3">
                <Select
                  label="Active volume"
                  options={bookSelectOptions}
                  value={selectedBook.book_id}
                  onChange={(event) => setManualSelectedBookId(event.target.value)}
                  containerClassName="flex-1 min-w-0 sm:max-w-xs"
                />

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <Link
                    href={`/read/${selectedBook.book_id}`}
                    className={cn(
                      "inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--r-2)] px-4 py-2",
                      "border border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-ink)]",
                      "text-[length:var(--step--1)] font-medium whitespace-nowrap",
                      "hover:border-[var(--accent-hover)] hover:bg-[var(--accent-hover)] transition-colors",
                      "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
                    )}
                  >
                    <BookOpen className="size-4 shrink-0" aria-hidden="true" />
                    <span>Open EPUB Reader</span>
                  </Link>

                  <Link
                    href={`/book/${selectedBook.book_id}`}
                    className={cn(
                      "inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--r-2)] px-4 py-2",
                      "border border-[var(--hairline-strong)] bg-[var(--bg-subtle)] text-[var(--text-primary)]",
                      "text-[length:var(--step--1)] font-medium whitespace-nowrap",
                      "hover:bg-[var(--surface-sunken)] hover:border-[var(--ink-3)] transition-colors",
                      "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
                    )}
                  >
                    <FileText className="size-4 shrink-0" aria-hidden="true" />
                    <span>Open Dossier</span>
                  </Link>
                </div>
              </div>
            </div>
          </Card>

          {/* Two-Column Studio Desk */}
          <div className="grid gap-6 lg:grid-cols-12 items-start">
            <div className="lg:col-span-7">
              <FocusTimer
                key={timerResetToken}
                book={selectedBook}
                onRequestLogSession={handleRequestLogSession}
              />
            </div>

            <div className="lg:col-span-5">
              <QuickQuoteCapture book={selectedBook} />
            </div>
          </div>

          <SessionLogModal
            open={logModalOpen}
            onClose={() => setLogModalOpen(false)}
            book={selectedBook}
            defaultMinutes={logDefaultMinutes}
            sessionStartedAt={logSessionStart}
            onSessionLogged={handleSessionLogged}
          />
        </>
      )}
    </div>
  );
}

export default function StudioPage() {
  return (
    <Suspense fallback={<StudioSkeleton />}>
      <StudioWorkspace />
    </Suspense>
  );
}

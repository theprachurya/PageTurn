"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { RefreshCw, Timer, Upload } from "lucide-react";
import type { BookStatus } from "@/app/actions/library.actions";
import type { BookTag } from "@/types/library";
import {
  CurrentlyReadingHero,
  type SalonBook,
} from "@/components/home/currently-reading-hero";
import {
  LiterarySparkCard,
  type SalonHighlightItem,
} from "@/components/home/literary-spark-card";
import { MoodCuratedShelves } from "@/components/home/mood-curated-shelves";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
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
        description?: string | null;
        cover_url?: string | null;
      }
    | Array<{
        id: string;
        title?: string | null;
        author?: string | null;
        description?: string | null;
        cover_url?: string | null;
      }>
    | null;
}

interface BookTagQueryRow {
  book_id: string;
  tags: BookTag | BookTag[] | null;
}

interface HighlightQueryRow {
  id: string;
  book_id: string;
  text: string | null;
  note: string | null;
  created_at: string;
  books:
    | { title?: string | null; author?: string | null }
    | Array<{ title?: string | null; author?: string | null }>
    | null;
}

interface RawUserBook {
  id: string;
  book_id: string;
  title: string;
  author: string | null;
  description: string | null;
  cover_url: string | null;
  status: BookStatus | string;
  progress_percentage: number;
  current_cfi: string | null;
  last_read_at: string | null;
  tags: BookTag[];
}

function unwrapSingle<T>(value: T | T[] | null | undefined): T | null {
  if (!value) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

export default function ShelfPage() {
  const [rawBooks, setRawBooks] = useState<RawUserBook[]>([]);
  const [highlights, setHighlights] = useState<SalonHighlightItem[]>([]);
  const [dossiers, setDossiers] = useState<Record<string, BookDossierRecord>>({});
  const [loading, setLoading] = useState(true);
  const [connectionWarning, setConnectionWarning] = useState<string | null>(null);
  const suppressSelfProgressRefreshRef = useRef(false);

  const fetchSalonData = useCallback(async () => {
    try {
      const supabase = createClient();
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        setRawBooks([]);
        setHighlights([]);
        setDossiers(getAllBookDossiers());
        setConnectionWarning(null);
        return;
      }

      const [ubResult, tagsResult, highlightsResult, pendingQueue] = await Promise.all([
        supabase
          .from("user_books")
          .select(
            "id, book_id, status, current_cfi, progress_percentage, last_read_at, books(id, title, author, description, cover_url)"
          )
          .eq("user_id", user.id)
          .order("last_read_at", { ascending: false }),
        supabase
          .from("book_tags")
          .select("book_id, tags(id, name, color)")
          .eq("user_id", user.id),
        supabase
          .from("highlights")
          .select("id, book_id, text, note, created_at, books(title, author)")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false })
          .limit(24),
        getQueue().catch(() => []),
      ]);

      if (ubResult.error) {
        setConnectionWarning(
          "Could not reach your cloud shelf right now. Refresh once you are back online."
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

      const tagsByBook = new Map<string, BookTag[]>();
      if (tagsResult.data) {
        for (const row of tagsResult.data as unknown as BookTagQueryRow[]) {
          const tag = unwrapSingle(row.tags);
          if (!tag) continue;
          const existing = tagsByBook.get(row.book_id);
          if (existing) existing.push(tag);
          else tagsByBook.set(row.book_id, [tag]);
        }
      }

      if (ubResult.data) {
        const mappedBooks: RawUserBook[] = (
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
            description: book?.description || null,
            cover_url: book?.cover_url || null,
            status: row.status || "reading",
            progress_percentage: Math.max(0, Math.min(100, progressPct)),
            current_cfi: pending?.cfi || row.current_cfi || null,
            last_read_at: pending?.clientUpdatedAt || row.last_read_at || null,
            tags: tagsByBook.get(row.book_id) || [],
          };
        });
        setRawBooks(mappedBooks);
      }

      if (highlightsResult.data) {
        const mappedHighlights: SalonHighlightItem[] = (
          highlightsResult.data as unknown as HighlightQueryRow[]
        )
          .filter((row) => Boolean(row.text && row.text.trim().length > 0))
          .map((row) => {
            const book = unwrapSingle(row.books);
            return {
              id: row.id,
              book_id: row.book_id,
              text: row.text?.trim() || "",
              note: row.note || null,
              created_at: row.created_at,
              bookTitle: book?.title || null,
              bookAuthor: book?.author || null,
            };
          });
        setHighlights(mappedHighlights);
      }

      setDossiers(getAllBookDossiers());
    } catch (err) {
      console.error("Failed to load Literary Salon data:", err);
      setConnectionWarning(
        "Unable to refresh your reading salon. Check your connection and try again."
      );
      setDossiers(getAllBookDossiers());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let ignore = false;
    async function init() {
      if (!ignore) {
        await fetchSalonData();
      }
    }
    void init();

    const unsubUpload = appEvents.onBookUploaded(() => {
      void fetchSalonData();
    });
    const unsubProgress = appEvents.onProgressUpdated(() => {
      if (suppressSelfProgressRefreshRef.current) {
        suppressSelfProgressRefreshRef.current = false;
        return;
      }
      void fetchSalonData();
    });
    const unsubDossiers = subscribeBookDossiers(() => {
      setDossiers(getAllBookDossiers());
    });

    return () => {
      ignore = true;
      unsubUpload();
      unsubProgress();
      unsubDossiers();
    };
  }, [fetchSalonData]);

  const books = useMemo<SalonBook[]>(() => {
    return rawBooks.map((item) => {
      const dossier = dossiers[item.book_id];
      const effectiveStatus = resolveEffectiveStatus(item.status, dossier);
      const pagesTotal = resolveTotalPages(dossier);
      const progressPct =
        effectiveStatus === "completed"
          ? 100
          : Math.max(0, Math.min(100, Number(item.progress_percentage) || 0));
      const currentPage = computeCurrentPage(progressPct, pagesTotal);

      return {
        ...item,
        effectiveStatus,
        progress_percentage: progressPct,
        pagesTotal,
        currentPage,
        rating: dossier?.rating ?? 0,
        genre: dossier?.genre ?? null,
      };
    });
  }, [dossiers, rawBooks]);

  const counts = useMemo(() => {
    let active = 0;
    let queued = 0;
    let finished = 0;
    for (const book of books) {
      if (book.effectiveStatus === "reading") active += 1;
      else if (book.effectiveStatus === "plan_to_read") queued += 1;
      else if (book.effectiveStatus === "completed") finished += 1;
    }
    return { active, queued, finished };
  }, [books]);

  const handleBookUpdated = useCallback((bookId: string, patch: Partial<SalonBook>) => {
    setRawBooks((prev) =>
      prev.map((book) =>
        book.book_id === bookId
          ? {
              ...book,
              ...(patch.status !== undefined ? { status: patch.status } : {}),
              ...(patch.progress_percentage !== undefined
                ? { progress_percentage: patch.progress_percentage }
                : {}),
              ...(patch.last_read_at !== undefined ? { last_read_at: patch.last_read_at } : {}),
            }
          : book
      )
    );
    setDossiers(getAllBookDossiers());
  }, []);

  const handleBeforeProgressBroadcast = useCallback(() => {
    suppressSelfProgressRefreshRef.current = true;
    queueMicrotask(() => {
      suppressSelfProgressRefreshRef.current = false;
    });
  }, []);

  if (loading) {
    return (
      <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 lg:py-10 space-y-8 sm:space-y-10">
        <div className="space-y-2">
          <SkeletonLine width="1/4" height="sm" />
          <SkeletonLine width="1/3" height="lg" />
        </div>

        <Card variant="surface" padding="lg">
          <div className="flex flex-col sm:flex-row gap-6 sm:gap-8 items-center sm:items-start">
            <SkeletonCover size="lg" className="shrink-0" />
            <div className="w-full flex-1 space-y-4">
              <SkeletonLine width="1/4" height="sm" />
              <SkeletonLine width="2/3" height="lg" />
              <SkeletonBlock lines={3} />
              <div className="flex flex-wrap gap-3">
                <SkeletonBlock className="h-11 w-40" />
                <SkeletonBlock className="h-11 w-32" />
                <SkeletonBlock className="h-11 w-28" />
              </div>
            </div>
          </div>
        </Card>

        <div className="space-y-4">
          <SkeletonLine width="1/4" height="md" />
          <div className="flex gap-5 overflow-hidden">
            {Array.from({ length: 5 }).map((_, index) => (
              <div key={index} className="w-40 sm:w-48 shrink-0 space-y-2.5">
                <SkeletonCover size="full" />
                <SkeletonLine width="3/4" height="sm" />
                <SkeletonLine width="1/2" height="sm" />
              </div>
            ))}
          </div>
        </div>

        <SkeletonBlock lines={4} />
      </div>
    );
  }

  return (
    <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 lg:py-10 space-y-8 sm:space-y-10">
      {/* Editorial Masthead */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="pt-small-caps text-[length:var(--step--1)] font-medium text-[var(--text-secondary)]">
            The Literary Salon
          </p>
          <h1 className="font-editorial text-[length:var(--step-3)] sm:text-[length:var(--step-4)] font-medium leading-[1.08] tracking-tight text-[var(--text-primary)]">
            Reading Desk
          </h1>
        </div>

        {books.length > 0 ? (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 font-mono text-[length:var(--step--1)] text-[var(--text-secondary)] tabular-nums">
            <span>{counts.active} active</span>
            <span aria-hidden="true">/</span>
            <span>{counts.queued} queued</span>
            <span aria-hidden="true">/</span>
            <span>{counts.finished} finished</span>
            <Link
              href="/library"
              className="ml-1 font-sans font-medium text-[var(--accent-primary)] hover:text-[var(--accent-hover)] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] rounded-[var(--r-1)]"
            >
              Open The Vault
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
            onClick={() => void fetchSalonData()}
          >
            Retry
          </Button>
        </Card>
      ) : null}

      {books.length === 0 ? (
        <>
          <Card variant="surface" padding="lg">
            <EmptyState
              sentence="Your literary desk is open. Import a DRM-free EPUB to begin reading or enter the Focus Studio."
              action={
                <div className="flex w-full sm:w-auto flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3">
                  <Button
                    variant="strong"
                    size="lg"
                    icon={<Upload className="size-4" />}
                    onClick={() => appEvents.openUploader()}
                    className="w-full sm:w-auto"
                  >
                    Import EPUB
                  </Button>
                  <Link
                    href="/studio"
                    className={cn(
                      "inline-flex w-full sm:w-auto min-h-11 items-center justify-center gap-2 rounded-[var(--r-2)] px-5 py-2.5",
                      "border border-[var(--hairline-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)]",
                      "text-[length:var(--step-0)] font-medium leading-tight",
                      "hover:bg-[var(--bg-subtle)] hover:border-[var(--ink-3)] transition-colors motion-reduce:transition-none",
                      "focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-[var(--accent-primary)]",
                      "forced-colors:border-[ButtonBorder]"
                    )}
                  >
                    <Timer className="size-4 shrink-0" aria-hidden="true" />
                    <span>Open Focus Studio</span>
                  </Link>
                </div>
              }
            />
          </Card>

          <LiterarySparkCard highlights={highlights} />
        </>
      ) : (
        <>
          <CurrentlyReadingHero
            books={books}
            onBookUpdated={handleBookUpdated}
            onBeforeProgressBroadcast={handleBeforeProgressBroadcast}
          />

          <MoodCuratedShelves books={books} />

          <LiterarySparkCard highlights={highlights} />
        </>
      )}
    </div>
  );
}

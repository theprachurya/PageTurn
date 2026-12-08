"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { BookOpen, Search, Star, X } from "lucide-react";
import type { SalonBook } from "@/components/home/currently-reading-hero";
import { BookCarousel, type CarouselSlideItem } from "@/components/books/book-carousel";
import { BookCover } from "@/components/books/book-cover";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Pill } from "@/components/ui/pill";
import { Button } from "@/components/ui/button";
import type { ExtendedBookStatus } from "@/lib/book-dossier";
import { cn } from "@/lib/utils";

export interface MoodCuratedShelvesProps {
  books: SalonBook[];
}

type ShelfKey = "all" | "atmospheric" | "weekend" | "classics" | "favorites";

interface CuratedShelfDefinition {
  id: Exclude<ShelfKey, "all">;
  title: string;
  subtitle: string;
  fallbackSubtitle: string;
  keywords: readonly string[];
}

const SHELF_DEFINITIONS: readonly CuratedShelfDefinition[] = [
  {
    id: "atmospheric",
    title: "Atmospheric & Slow",
    subtitle: "Literary classics, longer editions, and unhurried volumes.",
    fallbackSubtitle: "Longer and contemplative selections drawn from your library.",
    keywords: [
      "literary",
      "classic",
      "slow",
      "atmospheric",
      "gothic",
      "historical",
      "memoir",
      "poetry",
      "essay",
      "philosophy",
      "myth",
      "noir",
    ],
  },
  {
    id: "weekend",
    title: "Weekend Reads",
    subtitle: "Shorter volumes and queued editions ready to pick up.",
    fallbackSubtitle: "Approachable and queued selections from your shelves.",
    keywords: [
      "short",
      "novella",
      "weekend",
      "mystery",
      "thriller",
      "sci-fi",
      "fantasy",
      "stories",
      "essay",
      "travel",
    ],
  },
  {
    id: "classics",
    title: "Essays & Classics",
    subtitle: "Philosophy, enduring fiction, and historical works worth lingering over.",
    fallbackSubtitle: "Selected non-fiction and timeless volumes in your catalog.",
    keywords: ["classic", "essay", "philosophy", "history", "biography", "memoir", "poetry"],
  },
  {
    id: "favorites",
    title: "Personal Favorites",
    subtitle: "Highest-rated editions and finished volumes in your library.",
    fallbackSubtitle: "Notable editions and active favorites in your library.",
    keywords: ["favorite", "essential", "canon", "masterpiece", "re-read"],
  },
] as const;

const MOOD_PILLS: ReadonlyArray<{ id: ShelfKey; label: string }> = [
  { id: "all", label: "All Shelves" },
  { id: "atmospheric", label: "Atmospheric & Slow" },
  { id: "weekend", label: "Weekend Reads" },
  { id: "classics", label: "Essays & Classics" },
  { id: "favorites", label: "Personal Favorites" },
];

function getStatusBadgeMeta(status: ExtendedBookStatus): { label: string; tone: BadgeTone } {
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

function getBookSearchHaystack(book: SalonBook): string {
  return [
    book.title,
    book.author || "",
    book.description || "",
    book.genre || "",
    ...book.tags.map((t) => t.name),
  ]
    .join(" ")
    .toLowerCase();
}

function scoreBookForShelf(book: SalonBook, shelfId: Exclude<ShelfKey, "all">): number {
  const hay = getBookSearchHaystack(book);
  const def = SHELF_DEFINITIONS.find((s) => s.id === shelfId);
  const keywordHits = def
    ? def.keywords.reduce((acc, kw) => (hay.includes(kw) ? acc + 2 : acc), 0)
    : 0;

  if (shelfId === "atmospheric") {
    let score = keywordHits;
    if (book.pagesTotal >= 320) score += 3;
    if (book.effectiveStatus === "reading" && book.progress_percentage < 25) score += 2;
    if (book.effectiveStatus === "plan_to_read" && book.pagesTotal >= 280) score += 1;
    if (book.effectiveStatus === "dnf") score -= 5;
    return score;
  }

  if (shelfId === "weekend") {
    let score = keywordHits;
    if (book.effectiveStatus === "plan_to_read") score += 3;
    if (book.pagesTotal <= 260) score += 3;
    else if (book.pagesTotal <= 280 && book.effectiveStatus === "plan_to_read") score += 1;
    if (book.effectiveStatus === "dnf") score -= 5;
    return score;
  }

  if (shelfId === "classics") {
    let score = keywordHits * 2;
    if (book.genre && /classic|philosophy|essay|history|poetry|non-?fiction/i.test(book.genre)) {
      score += 3;
    }
    if (book.effectiveStatus === "dnf") score -= 5;
    return score;
  }

  // Personal Favorites
  let score = keywordHits;
  if (book.rating >= 4) score += 4 + (book.rating === 5 ? 1 : 0);
  if (book.effectiveStatus === "completed") score += 3;
  if (book.effectiveStatus === "reading" && book.progress_percentage >= 50) score += 1;
  if (book.effectiveStatus === "dnf") score -= 6;
  return score;
}

function curateShelfBooks(
  allBooks: SalonBook[],
  shelfId: Exclude<ShelfKey, "all">,
  shelfOffset: number,
  isSearchActive: boolean
): { books: SalonBook[]; usedFallback: boolean } {
  const nonDnf = allBooks.filter((b) => b.effectiveStatus !== "dnf");
  const pool = nonDnf.length > 0 ? nonDnf : allBooks;

  const scored = pool
    .map((book) => ({
      book,
      score: scoreBookForShelf(book, shelfId),
    }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score);

  const primary = scored.map((entry) => entry.book);

  if (isSearchActive) {
    return { books: primary.length > 0 ? primary : pool, usedFallback: false };
  }

  if (primary.length >= 3 || pool.length <= primary.length) {
    return { books: primary, usedFallback: false };
  }

  // Gracefully fall back across the user's library when a shelf has few matching volumes
  const existingIds = new Set(primary.map((b) => b.book_id));
  const rotatedPool =
    pool.length > 1
      ? [...pool.slice(shelfOffset % pool.length), ...pool.slice(0, shelfOffset % pool.length)]
      : pool;

  const targetCount = Math.min(pool.length, 4);
  const combined = [...primary];
  for (const candidate of rotatedPool) {
    if (combined.length >= targetCount) break;
    if (!existingIds.has(candidate.book_id)) {
      combined.push(candidate);
      existingIds.add(candidate.book_id);
    }
  }

  return {
    books: combined,
    usedFallback: combined.length > primary.length,
  };
}

function ShelfBookCard({ book }: { book: SalonBook }) {
  const statusMeta = getStatusBadgeMeta(book.effectiveStatus);
  const pct = Math.max(0, Math.min(100, Math.round(Number(book.progress_percentage) || 0)));

  return (
    <Card
      variant="surface"
      interactive
      className="flex h-full flex-col overflow-hidden p-3"
    >
      <Link
        href={`/book/${book.book_id}`}
        aria-label={`Open dossier for ${book.title}`}
        className="group block rounded-[var(--r-2)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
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

      <div className="mt-3 flex flex-1 flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <Badge tone={statusMeta.tone} size="sm">
            {statusMeta.label}
          </Badge>

          {book.rating > 0 ? (
            <span
              className="inline-flex items-center gap-0.5 font-mono text-[11px] text-[var(--ochre)] tabular-nums"
              aria-label={`Rated ${book.rating} out of 5`}
            >
              <Star className="size-3 fill-[var(--ochre)] text-[var(--ochre)]" aria-hidden="true" />
              <span>{book.rating}</span>
            </span>
          ) : (
            <span className="font-mono text-[10px] text-[var(--text-secondary)] tabular-nums">
              {book.pagesTotal}p
            </span>
          )}
        </div>

        <div className="min-w-0">
          <h3 className="font-editorial text-[length:var(--step-0)] font-medium leading-snug text-[var(--text-primary)] line-clamp-2">
            <Link
              href={`/book/${book.book_id}`}
              className="rounded-[var(--r-1)] hover:text-[var(--accent-primary)] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
            >
              {book.title}
            </Link>
          </h3>
          <p className="mt-0.5 truncate text-xs text-[var(--text-secondary)]">
            {book.author || "Author unknown"}
          </p>
        </div>

        {book.tags.length > 0 ? (
          <div className="flex flex-wrap gap-1">
            {book.tags.slice(0, 2).map((tag) => (
              <span
                key={tag.id}
                className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2 py-0.5 font-mono text-[10px] text-[var(--text-secondary)]"
              >
                <span
                  aria-hidden="true"
                  className="size-1.5 rounded-full shrink-0"
                  style={{ backgroundColor: tag.color || "var(--accent-primary)" }}
                />
                <span className="max-w-[6.5rem] truncate">{tag.name}</span>
              </span>
            ))}
          </div>
        ) : null}

        <div className="mt-auto space-y-2.5 pt-2.5 border-t border-[var(--border-subtle)]">
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-[var(--text-secondary)] tabular-nums">
              <span>{book.effectiveStatus === "completed" ? "Finished" : `${pct}%`}</span>
              <span>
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
                  "h-full rounded-full transition-[width] duration-[var(--dur-3)] [transition-timing-function:var(--ease-paper)] motion-reduce:transition-none forced-colors:bg-[Highlight]",
                  book.effectiveStatus === "completed"
                    ? "bg-[var(--accent-sage)]"
                    : "bg-[var(--accent-primary)]"
                )}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <Link
              href={`/book/${book.book_id}`}
              className={cn(
                "inline-flex flex-1 min-h-9 [@media(pointer:coarse)]:min-h-11 items-center justify-center rounded-[var(--r-1)] border border-[var(--hairline-strong)] bg-[var(--bg-surface)] px-2.5 py-1",
                "text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors motion-reduce:transition-none",
                "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]",
                "forced-colors:border-[ButtonBorder]"
              )}
            >
              Dossier
            </Link>
            <Link
              href={`/read/${book.book_id}`}
              className={cn(
                "inline-flex flex-1 min-h-9 [@media(pointer:coarse)]:min-h-11 items-center justify-center gap-1 rounded-[var(--r-1)] border border-[var(--accent-primary)] bg-[var(--accent-primary)] px-2.5 py-1",
                "text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] hover:border-[var(--accent-hover)] transition-colors motion-reduce:transition-none",
                "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]",
                "forced-colors:border-[ButtonBorder] forced-colors:bg-[Highlight] forced-colors:text-[HighlightText]"
              )}
            >
              <BookOpen className="size-3 shrink-0" aria-hidden="true" />
              <span>Read</span>
            </Link>
          </div>
        </div>
      </div>
    </Card>
  );
}

export function MoodCuratedShelves({ books }: MoodCuratedShelvesProps) {
  const [selectedMood, setSelectedMood] = useState<ShelfKey>("all");
  const [searchQuery, setSearchQuery] = useState("");

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const matchingPool = useMemo(() => {
    if (!normalizedQuery) return books;
    return books.filter((book) => {
      const hay = getBookSearchHaystack(book);
      if (hay.includes(normalizedQuery)) return true;

      for (const shelf of SHELF_DEFINITIONS) {
        const shelfLabelMatch = shelf.title.toLowerCase().includes(normalizedQuery);
        const keywordMatch = shelf.keywords.some((kw) => kw.includes(normalizedQuery));
        if ((shelfLabelMatch || keywordMatch) && scoreBookForShelf(book, shelf.id) >= 2) {
          return true;
        }
      }
      return false;
    });
  }, [books, normalizedQuery]);

  const curatedShelves = useMemo(() => {
    const visibleDefs =
      selectedMood === "all"
        ? SHELF_DEFINITIONS
        : SHELF_DEFINITIONS.filter((def) => def.id === selectedMood);

    return visibleDefs
      .map((def, index) => {
        const { books: shelfBooks, usedFallback } = curateShelfBooks(
          matchingPool,
          def.id,
          index,
          Boolean(normalizedQuery)
        );
        return {
          ...def,
          books: shelfBooks,
          usedFallback,
        };
      })
      .filter((shelf) => shelf.books.length > 0);
  }, [matchingPool, normalizedQuery, selectedMood]);

  if (books.length === 0) {
    return null;
  }

  return (
    <section aria-labelledby="curated-shelves-heading" className="space-y-6">
      {/* Filter Header */}
      <div className="flex flex-col gap-4 border-y border-[var(--border-subtle)] py-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2
              id="curated-shelves-heading"
              className="font-editorial text-[length:var(--step-2)] font-medium tracking-tight text-[var(--text-primary)]"
            >
              Mood &amp; Curated Shelves
            </h2>
            <p className="text-[length:var(--step--1)] text-[var(--text-secondary)]">
              Filter by reading temperament, pace, or saved tags.
            </p>
          </div>

          <div className="w-full lg:w-80">
            <Input
              type="search"
              aria-label="Filter curated shelves"
              placeholder="Filter title, author, tag, or mood..."
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              leadingIcon={<Search className="size-4" />}
              trailingElement={
                searchQuery ? (
                  <button
                    type="button"
                    aria-label="Clear shelf filter"
                    onClick={() => setSearchQuery("")}
                    className="inline-flex size-8 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
                  >
                    <X className="size-3.5" aria-hidden="true" />
                  </button>
                ) : null
              }
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Shelf moods">
          {MOOD_PILLS.map((pill) => (
            <Pill
              key={pill.id}
              active={selectedMood === pill.id}
              onClick={() => setSelectedMood(pill.id)}
            >
              {pill.label}
            </Pill>
          ))}
        </div>
      </div>

      {/* Shelves or Quiet Empty Prompt */}
      {curatedShelves.length === 0 ? (
        <Card variant="subtle" padding="lg" className="text-center space-y-3">
          <p className="font-editorial text-[length:var(--step-2)] text-[var(--text-primary)]">
            {normalizedQuery
              ? `No editions on this shelf match "${searchQuery.trim()}".`
              : "No matching editions found in this mood right now."}
          </p>
          <p className="text-[length:var(--step--1)] text-[var(--text-secondary)]">
            Try clearing your filter or explore your full collection in The Vault.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            {normalizedQuery || selectedMood !== "all" ? (
              <Button
                variant="standard"
                size="sm"
                onClick={() => {
                  setSearchQuery("");
                  setSelectedMood("all");
                }}
              >
                Reset filters
              </Button>
            ) : null}
            <Link
              href="/library"
              className="inline-flex min-h-8 items-center rounded-[var(--r-1)] px-3 py-1.5 text-[length:var(--step--1)] font-medium text-[var(--accent-primary)] hover:underline"
            >
              Open The Vault
            </Link>
          </div>
        </Card>
      ) : (
        <div className="space-y-9">
          {curatedShelves.map((shelf) => {
            const slideItems: CarouselSlideItem[] = shelf.books.map((book) => ({
              id: `${shelf.id}-${book.book_id}`,
              label: book.title,
              content: <ShelfBookCard book={book} />,
            }));

            return (
              <BookCarousel
                key={`${shelf.id}-${normalizedQuery}-${shelf.books.length}`}
                ariaLabel={shelf.title}
                title={shelf.title}
                subtitle={shelf.usedFallback ? shelf.fallbackSubtitle : shelf.subtitle}
                items={slideItems}
                variant="shelf"
                align="start"
                loop={false}
                headerRight={
                  <Badge tone="neutral" size="sm">
                    {shelf.books.length} {shelf.books.length === 1 ? "volume" : "volumes"}
                  </Badge>
                }
              />
            );
          })}
        </div>
      )}
    </section>
  );
}

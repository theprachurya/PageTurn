"use client";

import { Fragment, useMemo, useState } from "react";
import Link from "next/link";
import { BookOpen, Folder, Pencil, Star, X } from "lucide-react";
import { BookCover } from "@/components/books/book-cover";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { getVaultStatusMeta, type VaultBookItem } from "./vault-grid-view";

const SPINE_CLOTH_PALETTES = [
  { bg: "#274137", ink: "#F4EFE6", foil: "#D8A45C" },
  { bg: "#6F3324", ink: "#F7F1E7", foil: "#E8C488" },
  { bg: "#243547", ink: "#F0EDE6", foil: "#C79A63" },
  { bg: "#5C4928", ink: "#F6F0E4", foil: "#E4BE7A" },
  { bg: "#3F2C3F", ink: "#F5EFE6", foil: "#D99D7E" },
  { bg: "#262320", ink: "#EFEAE1", foil: "#E47D5D" },
  { bg: "#584222", ink: "#FAF3E3", foil: "#EBD197" },
  { bg: "#203E42", ink: "#F1EFEA", foil: "#C9B07A" },
] as const;

function hashString(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function getSpineDimensions(book: VaultBookItem) {
  const hash = hashString(book.title || book.book_id);
  const clampedPages = Math.max(80, Math.min(900, book.pagesTotal || 280));
  const normalized = (clampedPages - 80) / (900 - 80);

  // Height varies subtly between 212px and 264px; width between 46px and 68px (touch-safe).
  const heightVariance = hash % 12;
  const height = Math.round(212 + normalized * 42 + heightVariance);
  const width = Math.round(46 + normalized * 22);
  const palette = SPINE_CLOTH_PALETTES[hash % SPINE_CLOTH_PALETTES.length];

  return { height, width, palette };
}

export interface VaultSpineShelfProps {
  books: VaultBookItem[];
  onEditDetails?: (book: VaultBookItem) => void;
  onManageCollections?: (book: VaultBookItem) => void;
}

const VOLUMES_PER_SHELF = 12;

export function VaultSpineShelf({
  books,
  onEditDetails,
  onManageCollections,
}: VaultSpineShelfProps) {
  const [selectedBookId, setSelectedBookId] = useState<string | null>(null);

  const activeBook = useMemo(
    () => books.find((b) => b.book_id === selectedBookId) ?? null,
    [books, selectedBookId]
  );

  const shelfRows = useMemo(() => {
    const rows: VaultBookItem[][] = [];
    for (let i = 0; i < books.length; i += VOLUMES_PER_SHELF) {
      rows.push(books.slice(i, i + VOLUMES_PER_SHELF));
    }
    return rows;
  }, [books]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <p className="text-[length:var(--step--1)] text-[var(--text-secondary)]">
          Select any spine to pull that volume onto the reading desk.
        </p>
        {activeBook && (
          <button
            type="button"
            onClick={() => setSelectedBookId(null)}
            className="inline-flex items-center gap-1 font-mono text-xs text-[var(--accent-primary)] hover:underline cursor-pointer"
          >
            <X className="size-3.5" aria-hidden="true" />
            <span>Return volume to shelf</span>
          </button>
        )}
      </div>

      <div className="space-y-8">
        {shelfRows.map((row, rowIndex) => {
          const rowHasSelected = Boolean(
            activeBook && row.some((item) => item.book_id === activeBook.book_id)
          );

          return (
            <Fragment key={`shelf-row-${rowIndex}`}>
              <section
                aria-label={`Bookshelf tier ${rowIndex + 1}`}
                className="relative rounded-[var(--r-3)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] pt-6 px-3 sm:px-5 shadow-[0_12px_32px_-22px_var(--shadow-color)]"
              >
                <div className="overflow-x-auto pb-0.5">
                  <div className="flex min-w-max items-end gap-1.5 sm:gap-2 px-1 pt-4">
                    {row.map((book) => {
                      const { height, width, palette } = getSpineDimensions(book);
                      const isSelected = activeBook?.book_id === book.book_id;
                      const pct = Math.max(0, Math.min(100, Math.round(book.progress_percentage || 0)));

                      return (
                        <button
                          key={book.book_id}
                          type="button"
                          aria-pressed={isSelected}
                          aria-label={`${book.title}${book.author ? ` by ${book.author}` : ""}, ${pct}% read`}
                          onClick={() =>
                            setSelectedBookId((prev) =>
                              prev === book.book_id ? null : book.book_id
                            )
                          }
                          style={{
                            height: `${height}px`,
                            width: `${width}px`,
                            backgroundColor: palette.bg,
                            color: palette.ink,
                          }}
                          className={cn(
                            "group relative flex shrink-0 flex-col items-center justify-between overflow-hidden rounded-t-[4px] rounded-b-[2px] px-1 py-2.5 select-none cursor-pointer",
                            "border border-black/25 shadow-[2px_0_8px_-3px_rgba(0,0,0,0.35)]",
                            "transition-transform duration-[var(--dur-2)] [transition-timing-function:var(--ease-paper)]",
                            "hover:-translate-y-2 focus-visible:-translate-y-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]",
                            "motion-reduce:transition-none motion-reduce:transform-none motion-reduce:hover:translate-y-0",
                            isSelected &&
                              "-translate-y-3 ring-2 ring-[var(--accent-primary)] shadow-[0_16px_28px_-10px_var(--shadow-color)]"
                          )}
                        >
                          {/* Vertical spine bevel and cloth lighting */}
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0"
                            style={{
                              backgroundImage:
                                "linear-gradient(90deg, rgba(255,255,255,0.2) 0%, rgba(255,255,255,0.04) 22%, rgba(0,0,0,0.08) 72%, rgba(0,0,0,0.36) 100%)",
                            }}
                          />

                          {/* Bookmark ribbon indicator for active reading */}
                          {book.effectiveStatus === "reading" && (
                            <span
                              aria-hidden="true"
                              className="pointer-events-none absolute top-0 right-1.5 z-20 h-5 w-2 bg-[var(--accent-primary)] shadow-xs"
                            >
                              <span className="absolute inset-x-0 bottom-0 h-1.5 bg-black/25 clip-ribbon-tip" />
                            </span>
                          )}

                          {/* Thin progress indicator along left spine groove */}
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute bottom-0 left-0 z-20 w-[3px] bg-black/25 h-full"
                          >
                            <span
                              className="absolute bottom-0 inset-x-0"
                              style={{
                                height: `${pct}%`,
                                backgroundColor: palette.foil,
                              }}
                            />
                          </span>

                          {/* Top archival foil rule */}
                          <span
                            aria-hidden="true"
                            className="relative z-10 h-[2px] w-4/5 rounded-full opacity-80"
                            style={{ backgroundColor: palette.foil }}
                          />

                          {/* Vertical spine title & author */}
                          <span
                            className="relative z-10 my-2 flex min-h-0 flex-1 items-center justify-center overflow-hidden px-0.5"
                            style={{ writingMode: "vertical-rl" }}
                          >
                            <span className="flex max-h-full items-center gap-2 overflow-hidden rotate-180">
                              <span className="font-editorial text-[13px] font-medium leading-tight tracking-tight truncate max-h-[125px]">
                                {book.title}
                              </span>
                              {book.author && (
                                <span
                                  className="font-mono text-[9px] uppercase tracking-[0.08em] opacity-85 truncate max-h-[65px]"
                                  style={{ color: palette.foil }}
                                >
                                  {book.author}
                                </span>
                              )}
                            </span>
                          </span>

                          {/* Bottom archival foil rule */}
                          <span
                            aria-hidden="true"
                            className="relative z-10 h-[2px] w-4/5 rounded-full opacity-80"
                            style={{ backgroundColor: palette.foil }}
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Tactile shelf plank */}
                <div
                  aria-hidden="true"
                  className="-mx-3 sm:-mx-5 h-4 rounded-b-[var(--r-3)] border-t border-[var(--hairline-strong)] bg-gradient-to-b from-[var(--bg-subtle)] to-[var(--surface-sunken)] shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]"
                />
              </section>

              {rowHasSelected && activeBook && (
                <SelectedVolumeDeskCard
                  book={activeBook}
                  onClose={() => setSelectedBookId(null)}
                  onEditDetails={onEditDetails}
                  onManageCollections={onManageCollections}
                />
              )}
            </Fragment>
          );
        })}
      </div>
    </div>
  );
}

interface SelectedVolumeDeskCardProps {
  book: VaultBookItem;
  onClose: () => void;
  onEditDetails?: (book: VaultBookItem) => void;
  onManageCollections?: (book: VaultBookItem) => void;
}

function SelectedVolumeDeskCard({
  book,
  onClose,
  onEditDetails,
  onManageCollections,
}: SelectedVolumeDeskCardProps) {
  const statusMeta = getVaultStatusMeta(book.effectiveStatus);
  const pct = Math.max(0, Math.min(100, Math.round(book.progress_percentage || 0)));

  return (
    <Card
      variant="elevated"
      padding="md"
      role="region"
      aria-label={`Selected volume: ${book.title}`}
      className="pt-fade-up border-[var(--hairline-strong)]"
    >
      <div className="flex flex-col sm:flex-row gap-4 sm:gap-6 items-start">
        <Link
          href={`/book/${book.book_id}`}
          aria-label={`Open dossier for ${book.title}`}
          className="w-24 sm:w-32 shrink-0 rounded-[var(--r-2)] shadow-[0_16px_28px_-14px_var(--shadow-color)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
        >
          <BookCover
            title={book.title}
            author={book.author}
            coverUrl={book.cover_url}
            showRibbon={book.effectiveStatus === "reading"}
            size="md"
            interactive
          />
        </Link>

        <div className="min-w-0 flex-1 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={statusMeta.tone} size="sm">
                  {statusMeta.label}
                </Badge>
                <div
                  className="inline-flex items-center gap-0.5"
                  aria-label={book.rating > 0 ? `Rated ${book.rating} out of 5 stars` : "Not rated"}
                >
                  {[1, 2, 3, 4, 5].map((starIndex) => (
                    <Star
                      key={starIndex}
                      aria-hidden="true"
                      className={cn(
                        "size-3.5",
                        starIndex <= book.rating
                          ? "fill-[var(--ochre)] text-[var(--ochre)]"
                          : "text-[var(--border-subtle)]"
                      )}
                    />
                  ))}
                </div>
                {book.genre && (
                  <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-0.5 font-mono text-[11px] text-[var(--text-secondary)]">
                    {book.genre}
                  </span>
                )}
              </div>

              <h3 className="font-editorial text-[length:var(--step-2)] font-medium leading-tight text-[var(--text-primary)]">
                {book.title}
              </h3>
              <p className="text-sm text-[var(--text-secondary)]">
                {book.author || "Author unknown"}
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label={`Close desk card for ${book.title}`}
              className="inline-flex min-h-10 min-w-10 shrink-0 items-center justify-center rounded-[var(--r-2)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] cursor-pointer"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>

          <p className="text-[length:var(--step--1)] leading-relaxed text-[var(--text-secondary)] line-clamp-3">
            {book.description || "No synopsis recorded for this volume yet."}
          </p>

          <div className="max-w-md space-y-1.5">
            <div className="flex items-center justify-between gap-2 font-mono text-xs text-[var(--text-secondary)] tabular-nums">
              <span>
                Page {book.currentPage} of {book.pagesTotal}
              </span>
              <span className="font-semibold text-[var(--text-primary)]">{pct}%</span>
            </div>
            <div
              role="progressbar"
              aria-valuenow={pct}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={`Reading progress for ${book.title}`}
              className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]"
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

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 pt-1">
            <Link
              href={`/read/${book.book_id}`}
              className={cn(
                "inline-flex min-h-10 items-center justify-center gap-2 rounded-[var(--r-2)] border border-[var(--accent-primary)] bg-[var(--accent-primary)] px-3 sm:px-4 py-2",
                "[@media(pointer:coarse)]:min-h-11",
                "text-xs sm:text-sm font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] hover:border-[var(--accent-hover)] transition-colors",
                "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]",
                "forced-colors:border-[ButtonBorder] forced-colors:bg-[Highlight] forced-colors:text-[HighlightText]"
              )}
            >
              <BookOpen className="size-4 shrink-0" aria-hidden="true" />
              <span>Open Reader</span>
            </Link>

            <Link
              href={`/book/${book.book_id}`}
              className={cn(
                "inline-flex min-h-10 items-center justify-center rounded-[var(--r-2)] border border-[var(--hairline-strong)] bg-[var(--bg-surface)] px-3 sm:px-4 py-2",
                "[@media(pointer:coarse)]:min-h-11",
                "text-xs sm:text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors",
                "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]",
                "forced-colors:border-[ButtonBorder]"
              )}
            >
              Open Dossier
            </Link>

            {onEditDetails && (
              <Button
                variant="quiet"
                size="sm"
                icon={<Pencil />}
                onClick={() => onEditDetails(book)}
              >
                Edit Details
              </Button>
            )}

            {onManageCollections && (
              <Button
                variant="quiet"
                size="sm"
                icon={<Folder />}
                onClick={() => onManageCollections(book)}
              >
                Tags &amp; Shelves
              </Button>
            )}
          </div>
        </div>
      </div>
    </Card>
  );
}

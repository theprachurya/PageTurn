"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Check,
  Search,
  Sparkles,
  Star,
  X,
} from "lucide-react";
import { BookCover } from "@/components/books/book-cover";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { ModalDialog } from "@/components/ui/modal-dialog";
import type { BookDossierRecord } from "@/lib/book-dossier";
import {
  saveCloudTopFiveBooks,
} from "@/app/actions/profile.actions";
import {
  MAX_PINNED_BOOKS,
  movePinnedBook,
  setTopFiveBookIds,
  unpinBookFromTopFive,
} from "@/lib/profile-store";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

export interface ProfileVaultBook {
  bookId: string;
  title: string;
  author: string | null;
  coverUrl: string | null;
  status?: string | null;
  rating?: number | null;
}

export interface TopFiveBooksProps {
  pinnedBookIds: string[];
  books: ProfileVaultBook[];
  dossiers?: Record<string, BookDossierRecord>;
  className?: string;
}

function StarRatingDisplay({ rating }: { rating: number }) {
  const safeRating = Math.max(0, Math.min(5, Math.round(rating)));
  if (safeRating <= 0) return null;

  return (
    <div
      className="inline-flex items-center gap-0.5 text-[var(--ochre)]"
      aria-label={`Rated ${safeRating} out of 5 stars`}
    >
      {Array.from({ length: 5 }).map((_, index) => {
        const filled = index < safeRating;
        return (
          <Star
            key={index}
            aria-hidden="true"
            className={cn(
              "size-3",
              filled ? "fill-current text-[var(--ochre)]" : "text-[var(--ink-3)] opacity-45"
            )}
          />
        );
      })}
    </div>
  );
}

export function TopFiveBooks({
  pinnedBookIds,
  books,
  dossiers,
  className,
}: TopFiveBooksProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [curateOpen, setCurateOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [draftIds, setDraftIds] = useState<string[]>([]);

  const bookMap = useMemo(() => {
    const map = new Map<string, ProfileVaultBook>();
    for (const book of books) {
      map.set(book.bookId, book);
    }
    return map;
  }, [books]);

  const pinnedBooks = useMemo(() => {
    const resolved: ProfileVaultBook[] = [];
    for (const id of pinnedBookIds) {
      const match = bookMap.get(id);
      if (match) resolved.push(match);
    }
    return resolved.slice(0, MAX_PINNED_BOOKS);
  }, [pinnedBookIds, bookMap]);

  const filteredVaultBooks = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return books;
    return books.filter((book) => {
      const haystack = `${book.title} ${book.author ?? ""}`.toLowerCase();
      return haystack.includes(query);
    });
  }, [books, searchQuery]);

  const openCurateModal = () => {
    const validExisting = pinnedBookIds.filter((id) => bookMap.has(id)).slice(0, MAX_PINNED_BOOKS);
    setDraftIds(validExisting);
    setSearchQuery("");
    setCurateOpen(true);
  };

  const toggleDraftBook = (bookId: string) => {
    setDraftIds((prev) => {
      if (prev.includes(bookId)) {
        return prev.filter((id) => id !== bookId);
      }
      if (prev.length >= MAX_PINNED_BOOKS) {
        return prev;
      }
      return [...prev, bookId];
    });
  };

  const moveDraftBook = (bookId: string, direction: -1 | 1) => {
    setDraftIds((prev) => {
      const idx = prev.indexOf(bookId);
      if (idx === -1) return prev;
      const target = idx + direction;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return next;
    });
  };

  const handleSaveTopFive = () => {
    const updated = setTopFiveBookIds(draftIds);
    void saveCloudTopFiveBooks(updated.pinnedBookIds).catch(() => {});
    setCurateOpen(false);
    toast.success("All-Time Top 5 updated");
  };

  const handleUnpin = (book: ProfileVaultBook) => {
    const updated = unpinBookFromTopFive(book.bookId);
    void saveCloudTopFiveBooks(updated.pinnedBookIds).catch(() => {});
    toast.success(`Removed "${book.title}" from Top 5`);
  };

  const atLimit = draftIds.length >= MAX_PINNED_BOOKS;

  return (
    <section aria-labelledby="top-five-heading" className={cn("space-y-4", className)}>
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="space-y-1">
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[var(--accent-primary)]">
            Canonical Shelf
          </p>
          <h2
            id="top-five-heading"
            className="font-editorial text-[length:var(--step-2)] font-medium tracking-tight text-[var(--text-primary)]"
          >
            All-Time Top 5
          </h2>
          <p className="text-[length:var(--step--1)] text-[var(--text-secondary)]">
            Five defining volumes pinned from your Vault.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {pinnedBooks.length > 0 ? (
            <Button
              variant={isEditing ? "sage" : "standard"}
              size="sm"
              icon={isEditing ? <Check /> : <ArrowUpDown />}
              onClick={() => setIsEditing((prev) => !prev)}
            >
              {isEditing ? "Done" : "Reorder"}
            </Button>
          ) : null}
          <Button
            variant="strong"
            size="sm"
            icon={<Sparkles />}
            onClick={openCurateModal}
          >
            Curate Top 5
          </Button>
        </div>
      </div>

      {pinnedBooks.length === 0 ? (
        <Card variant="surface" padding="md">
          <EmptyState
            sentence="Your All-Time Top 5 shelf is ready for the five books that shaped your reading life."
            action={
              <Button variant="strong" icon={<Sparkles />} onClick={openCurateModal}>
                Curate Top 5
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 sm:gap-5">
          {pinnedBooks.map((book, index) => {
            const slotNumber = String(index + 1).padStart(2, "0");
            const dossierRating = dossiers?.[book.bookId]?.rating ?? book.rating ?? 0;

            return (
              <Card
                key={book.bookId}
                variant="surface"
                padding="sm"
                className="flex flex-col justify-between gap-3 transition-colors hover:border-[var(--hairline-strong)]"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold tracking-[0.14em] text-[var(--accent-primary)] tabular-nums">
                      {slotNumber}
                    </span>
                    <span className="h-px flex-1 bg-[var(--border-subtle)]" aria-hidden="true" />
                    {dossierRating > 0 ? (
                      <span className="font-mono text-[11px] text-[var(--text-secondary)] tabular-nums">
                        {dossierRating}/5
                      </span>
                    ) : null}
                  </div>

                  <Link
                    href={`/book/${book.bookId}`}
                    className="group block space-y-2.5 rounded-[var(--r-2)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent-primary)]"
                  >
                    <BookCover
                      title={book.title}
                      author={book.author}
                      coverUrl={book.coverUrl}
                      interactive
                      className="shadow-[0_14px_28px_-18px_var(--shadow-color)]"
                    />

                    <div className="space-y-1 min-w-0">
                      <h3 className="font-editorial text-[length:var(--step-0)] font-medium leading-snug text-[var(--text-primary)] line-clamp-2 group-hover:text-[var(--accent-primary)] transition-colors">
                        {book.title}
                      </h3>
                      <p className="text-xs text-[var(--text-secondary)] truncate">
                        {book.author || "Unknown Author"}
                      </p>
                      <StarRatingDisplay rating={dossierRating} />
                    </div>
                  </Link>
                </div>

                {isEditing ? (
                  <div className="flex items-center justify-between gap-1 border-t border-[var(--border-subtle)] pt-2.5">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={index === 0}
                        onClick={() => {
                          const updated = movePinnedBook(book.bookId, -1);
                          void saveCloudTopFiveBooks(updated.pinnedBookIds).catch(() => {});
                        }}
                        aria-label={`Move ${book.title} up to slot ${index}`}
                        title="Move earlier"
                        className="inline-flex min-h-8 min-w-8 items-center justify-center rounded-[var(--r-1)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--hairline-strong)] disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
                      >
                        <ArrowUp className="size-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        disabled={index === pinnedBooks.length - 1}
                        onClick={() => {
                          const updated = movePinnedBook(book.bookId, 1);
                          void saveCloudTopFiveBooks(updated.pinnedBookIds).catch(() => {});
                        }}
                        aria-label={`Move ${book.title} down to slot ${index + 2}`}
                        title="Move later"
                        className="inline-flex min-h-8 min-w-8 items-center justify-center rounded-[var(--r-1)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--hairline-strong)] disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
                      >
                        <ArrowDown className="size-3.5" aria-hidden="true" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleUnpin(book)}
                      aria-label={`Remove ${book.title} from Top 5`}
                      title="Remove from Top 5"
                      className="inline-flex min-h-8 min-w-8 items-center justify-center rounded-[var(--r-1)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--danger)] hover:border-[var(--danger)] cursor-pointer"
                    >
                      <X className="size-3.5" aria-hidden="true" />
                    </button>
                  </div>
                ) : null}
              </Card>
            );
          })}
        </div>
      )}

      <ModalDialog
        open={curateOpen}
        onClose={() => setCurateOpen(false)}
        title="Curate All-Time Top 5"
        description="Select up to five volumes from your Vault. Click selected books to reorder or remove them."
        size="md"
      >
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <Input
              leadingIcon={<Search />}
              placeholder="Search Vault by title or author..."
              aria-label="Search Vault books"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              containerClassName="flex-1"
            />
            <div className="flex items-center gap-2 shrink-0">
              <Badge
                tone={atLimit ? "sage" : "accent"}
                size="md"
                dot
              >
                {draftIds.length} / {MAX_PINNED_BOOKS} selected
              </Badge>
              {draftIds.length > 0 ? (
                <Button
                  variant="quiet"
                  size="sm"
                  onClick={() => setDraftIds([])}
                >
                  Clear
                </Button>
              ) : null}
            </div>
          </div>

          {draftIds.length > 0 ? (
            <div className="rounded-[var(--r-2)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3 space-y-2">
              <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--text-secondary)]">
                Selected Order
              </p>
              <div className="space-y-1.5">
                {draftIds.map((id, idx) => {
                  const selectedBook = bookMap.get(id);
                  if (!selectedBook) return null;
                  return (
                    <div
                      key={id}
                      className="flex items-center justify-between gap-2 rounded-[var(--r-1)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="font-mono text-xs font-semibold text-[var(--accent-primary)] tabular-nums shrink-0">
                          {String(idx + 1).padStart(2, "0")}
                        </span>
                        <span className="text-sm font-medium text-[var(--text-primary)] truncate">
                          {selectedBook.title}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveDraftBook(id, -1)}
                          aria-label={`Move ${selectedBook.title} up`}
                          className="inline-flex size-7 items-center justify-center rounded-[var(--r-1)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] disabled:opacity-35 disabled:pointer-events-none cursor-pointer"
                        >
                          <ArrowUp className="size-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === draftIds.length - 1}
                          onClick={() => moveDraftBook(id, 1)}
                          aria-label={`Move ${selectedBook.title} down`}
                          className="inline-flex size-7 items-center justify-center rounded-[var(--r-1)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] disabled:opacity-35 disabled:pointer-events-none cursor-pointer"
                        >
                          <ArrowDown className="size-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleDraftBook(id)}
                          aria-label={`Deselect ${selectedBook.title}`}
                          className="inline-flex size-7 items-center justify-center rounded-[var(--r-1)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--danger)] cursor-pointer"
                        >
                          <X className="size-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}

          {books.length === 0 ? (
            <div className="rounded-[var(--r-2)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-6 text-center space-y-2">
              <p className="font-editorial text-lg text-[var(--text-primary)]">
                Your Vault is currently empty.
              </p>
              <p className="text-xs text-[var(--text-secondary)]">
                Add EPUB volumes to your Vault first, then return here to curate your All-Time Top 5.
              </p>
            </div>
          ) : filteredVaultBooks.length === 0 ? (
            <div className="rounded-[var(--r-2)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-6 text-center">
              <p className="text-sm text-[var(--text-secondary)]">
                No books match &quot;{searchQuery.trim()}&quot;.
              </p>
            </div>
          ) : (
            <div
              role="listbox"
              aria-label="Available Vault volumes"
              aria-multiselectable="true"
              className="max-h-72 overflow-y-auto space-y-2 pr-1"
            >
              {filteredVaultBooks.map((book) => {
                const selectedIdx = draftIds.indexOf(book.bookId);
                const isSelected = selectedIdx !== -1;
                const isDisabled = !isSelected && atLimit;
                const rating = dossiers?.[book.bookId]?.rating ?? book.rating ?? 0;

                return (
                  <button
                    key={book.bookId}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    disabled={isDisabled}
                    onClick={() => toggleDraftBook(book.bookId)}
                    className={cn(
                      "w-full flex items-center justify-between gap-3 rounded-[var(--r-2)] border p-2.5 text-left transition-colors",
                      isSelected
                        ? "border-[var(--accent-primary)] bg-[var(--accent-soft)] cursor-pointer"
                        : isDisabled
                          ? "border-[var(--border-subtle)] bg-[var(--bg-subtle)] opacity-50 cursor-not-allowed"
                          : "border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--hairline-strong)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                    )}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 shrink-0">
                        <BookCover
                          title={book.title}
                          author={book.author}
                          coverUrl={book.coverUrl}
                          size="sm"
                        />
                      </div>
                      <div className="min-w-0 space-y-0.5">
                        <p className="font-editorial text-base font-medium text-[var(--text-primary)] truncate">
                          {book.title}
                        </p>
                        <p className="text-xs text-[var(--text-secondary)] truncate">
                          {book.author || "Unknown Author"}
                        </p>
                        {rating > 0 ? <StarRatingDisplay rating={rating} /> : null}
                      </div>
                    </div>

                    <div className="shrink-0">
                      {isSelected ? (
                        <Badge tone="accent" size="md">
                          #{String(selectedIdx + 1).padStart(2, "0")}
                        </Badge>
                      ) : (
                        <Badge tone="outline" size="sm">
                          {isDisabled ? "Full" : "Select"}
                        </Badge>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 border-t border-[var(--border-subtle)] pt-3">
            <Button variant="quiet" onClick={() => setCurateOpen(false)}>
              Cancel
            </Button>
            <Button variant="strong" onClick={handleSaveTopFive}>
              Save Top 5
            </Button>
          </div>
        </div>
      </ModalDialog>
    </section>
  );
}

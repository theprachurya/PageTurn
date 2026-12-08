"use client";

import { useId, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, ArrowUpDown, Star } from "lucide-react";
import { BookCover } from "@/components/books/book-cover";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { getVaultStatusMeta, type VaultBookItem } from "./vault-grid-view";

export type VaultSortColumn = "title" | "rating" | "pages" | "progress" | "date";
export type VaultSortDirection = "ascending" | "descending";

export interface VaultTableViewProps {
  books: VaultBookItem[];
}

const TITLE_COLLATOR = new Intl.Collator(undefined, {
  numeric: true,
  sensitivity: "base",
});

const COLUMN_LABELS: Record<VaultSortColumn, string> = {
  title: "Title",
  rating: "Rating",
  pages: "Pages",
  progress: "Progress",
  date: "Date",
};

function formatLastReadDate(dateStr: string | null): string {
  if (!dateStr) return "Unopened";
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return "Unopened";
  return parsed.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function getTimestamp(dateStr: string | null): number {
  if (!dateStr) return 0;
  const ms = new Date(dateStr).getTime();
  return Number.isFinite(ms) ? ms : 0;
}

export function VaultTableView({ books }: VaultTableViewProps) {
  const captionId = useId();
  const [sortColumn, setSortColumn] = useState<VaultSortColumn>("date");
  const [sortDirection, setSortDirection] = useState<VaultSortDirection>("descending");
  const [announcement, setAnnouncement] = useState("");

  const sortedBooks = useMemo(() => {
    const factor = sortDirection === "ascending" ? 1 : -1;
    return [...books].sort((a, b) => {
      if (sortColumn === "title") {
        return factor * TITLE_COLLATOR.compare(a.title, b.title);
      }
      if (sortColumn === "rating") {
        return factor * (a.rating - b.rating);
      }
      if (sortColumn === "pages") {
        return factor * (a.pagesTotal - b.pagesTotal);
      }
      if (sortColumn === "progress") {
        return factor * (a.progress_percentage - b.progress_percentage);
      }
      return factor * (getTimestamp(a.last_read_at) - getTimestamp(b.last_read_at));
    });
  }, [books, sortColumn, sortDirection]);

  const handleSort = (column: VaultSortColumn) => {
    const nextDirection: VaultSortDirection =
      sortColumn === column
        ? sortDirection === "ascending"
          ? "descending"
          : "ascending"
        : "ascending";
    setSortColumn(column);
    setSortDirection(nextDirection);
    setAnnouncement(
      `Sorted by ${COLUMN_LABELS[column]}, ${nextDirection}, ${books.length} ${books.length === 1 ? "volume" : "volumes"}`
    );
  };

  const renderSortHeader = (column: VaultSortColumn, label: string, alignRight = false) => {
    const isSorted = sortColumn === column;
    return (
      <th
        scope="col"
        aria-sort={isSorted ? sortDirection : undefined}
        className="border-b border-[var(--border-subtle)] p-0 font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-[var(--text-secondary)]"
      >
        <button
          type="button"
          onClick={() => handleSort(column)}
          className={cn(
            "flex min-h-11 w-full items-center gap-1.5 px-3.5 py-2.5 text-left transition-colors cursor-pointer select-none",
            "hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]",
            "focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--accent-primary)]",
            "forced-colors:focus-visible:outline-[Highlight]",
            alignRight && "justify-end text-right",
            isSorted && "text-[var(--text-primary)] font-semibold"
          )}
        >
          <span>{label}</span>
          <span className="sr-only"> (sortable)</span>
          {isSorted ? (
            sortDirection === "ascending" ? (
              <ArrowUp className="size-3.5 shrink-0 text-[var(--accent-primary)]" aria-hidden="true" />
            ) : (
              <ArrowDown className="size-3.5 shrink-0 text-[var(--accent-primary)]" aria-hidden="true" />
            )
          ) : (
            <ArrowUpDown className="size-3 shrink-0 opacity-50" aria-hidden="true" />
          )}
        </button>
      </th>
    );
  };

  return (
    <div className="space-y-3">
      <p role="status" aria-live="polite" className="sr-only">
        {announcement}
      </p>

      {/* Mobile Compact Sort Controls & Ledger Cards */}
      <div className="md:hidden space-y-3">
        <div className="flex items-center justify-between gap-2 rounded-[var(--r-2)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2">
          <div className="flex items-center gap-2 min-w-0">
            <label
              htmlFor={`${captionId}-mobile-sort`}
              className="font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--text-secondary)] shrink-0"
            >
              Sort
            </label>
            <select
              id={`${captionId}-mobile-sort`}
              value={sortColumn}
              onChange={(event) => handleSort(event.target.value as VaultSortColumn)}
              className="min-h-9 [@media(pointer:coarse)]:min-h-11 min-w-0 max-w-full rounded-[var(--r-1)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-1 text-[length:max(1rem,var(--step--1))] sm:text-xs font-medium text-[var(--text-primary)]"
            >
              <option value="date">Recent</option>
              <option value="title">Title</option>
              <option value="progress">Progress</option>
              <option value="rating">Rating</option>
              <option value="pages">Pages</option>
            </select>
          </div>
          <button
            type="button"
            onClick={() =>
              setSortDirection((prev) => (prev === "ascending" ? "descending" : "ascending"))
            }
            aria-label={`Sort direction: ${sortDirection}`}
            className="inline-flex min-h-9 [@media(pointer:coarse)]:min-h-11 shrink-0 items-center gap-1.5 rounded-[var(--r-1)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-1 font-mono text-[11px] text-[var(--text-primary)] cursor-pointer"
          >
            {sortDirection === "ascending" ? (
              <ArrowUp className="size-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
            ) : (
              <ArrowDown className="size-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
            )}
            <span>{sortDirection === "ascending" ? "Asc" : "Desc"}</span>
          </button>
        </div>

        <ul className="divide-y divide-[var(--border-subtle)] overflow-hidden rounded-[var(--r-3)] border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
          {sortedBooks.map((book) => {
            const statusMeta = getVaultStatusMeta(book.effectiveStatus);
            const pct = Math.max(0, Math.min(100, Math.round(book.progress_percentage || 0)));

            return (
              <li key={book.book_id} className="p-3.5 space-y-3">
                <div className="flex items-start gap-3">
                  <div className="w-11 shrink-0 shadow-xs">
                    <BookCover
                      title={book.title}
                      author={book.author}
                      coverUrl={book.cover_url}
                      size="sm"
                    />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <Badge tone={statusMeta.tone} size="sm">
                        {statusMeta.label}
                      </Badge>
                      <span className="font-mono text-[11px] text-[var(--text-secondary)] tabular-nums">
                        {book.last_read_at ? formatLastReadDate(book.last_read_at) : "Unopened"}
                      </span>
                    </div>
                    <Link
                      href={`/book/${book.book_id}`}
                      className="block font-editorial text-[length:var(--step-1)] font-medium leading-snug text-[var(--text-primary)] hover:text-[var(--accent-primary)]"
                    >
                      {book.title}
                    </Link>
                    <p className="truncate text-xs text-[var(--text-secondary)]">
                      {book.author || "Author unknown"}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 text-xs">
                  <div className="flex min-w-0 flex-1 items-center gap-2">
                    <div
                      aria-hidden="true"
                      className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--bg-subtle)]"
                    >
                      <div
                        className={cn(
                          "h-full rounded-full",
                          book.effectiveStatus === "completed"
                            ? "bg-[var(--accent-sage)]"
                            : "bg-[var(--accent-primary)]"
                        )}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="font-mono text-[11px] font-medium text-[var(--text-primary)] tabular-nums">
                      {pct}%
                    </span>
                  </div>
                  <span className="font-mono text-[11px] text-[var(--text-secondary)] tabular-nums shrink-0">
                    {book.pagesTotal} pp
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <Link
                    href={`/book/${book.book_id}`}
                    className="inline-flex min-h-10 items-center justify-center rounded-[var(--r-1)] border border-[var(--hairline-strong)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)]"
                  >
                    Dossier
                  </Link>
                  <Link
                    href={`/read/${book.book_id}`}
                    className="inline-flex min-h-10 items-center justify-center rounded-[var(--r-1)] border border-[var(--accent-primary)] bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-ink)]"
                  >
                    Read
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      {/* Desktop & Tablet Sortable Data Table */}
      <div
        tabIndex={0}
        role="region"
        aria-labelledby={captionId}
        className={cn(
          "hidden md:block overflow-x-auto rounded-[var(--r-3)] border border-[var(--border-subtle)] bg-[var(--bg-surface)]",
          "shadow-[0_12px_32px_-22px_var(--shadow-color)]",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]",
          "forced-colors:border-[ButtonBorder]"
        )}
      >
        <table className="w-full min-w-[48rem] border-collapse text-left">
          <caption id={captionId} className="sr-only">
            Personal Library Vault Catalog
          </caption>
          <thead className="bg-[var(--bg-subtle)]">
            <tr>
              {renderSortHeader("title", "Title")}
              <th
                scope="col"
                className="border-b border-[var(--border-subtle)] px-3.5 py-2.5 font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-[var(--text-secondary)]"
              >
                Status
              </th>
              {renderSortHeader("rating", "Rating")}
              {renderSortHeader("pages", "Pages", true)}
              {renderSortHeader("progress", "Progress", true)}
              {renderSortHeader("date", "Date", true)}
              <th
                scope="col"
                className="border-b border-[var(--border-subtle)] px-3.5 py-2.5 text-right font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-[var(--text-secondary)]"
              >
                Actions
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-[var(--border-subtle)]">
            {sortedBooks.map((book) => {
              const statusMeta = getVaultStatusMeta(book.effectiveStatus);
              const pct = Math.max(0, Math.min(100, Math.round(book.progress_percentage || 0)));

              return (
                <tr
                  key={book.book_id}
                  className="group transition-colors hover:bg-[color-mix(in_oklab,var(--bg-subtle)_60%,transparent)]"
                >
                  <th scope="row" className="px-3.5 py-3 font-normal align-middle">
                    <div className="flex items-center gap-3 min-w-[14rem] max-w-[24rem]">
                      <div className="w-8 shrink-0 shadow-xs">
                        <BookCover
                          title={book.title}
                          author={book.author}
                          coverUrl={book.cover_url}
                          size="sm"
                        />
                      </div>
                      <div className="min-w-0">
                        <Link
                          href={`/book/${book.book_id}`}
                          className="font-editorial text-[length:var(--step-0)] font-medium leading-snug text-[var(--text-primary)] hover:text-[var(--accent-primary)] transition-colors line-clamp-1 rounded-[var(--r-1)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
                        >
                          {book.title}
                        </Link>
                        <p className="truncate text-xs text-[var(--text-secondary)]">
                          {book.author || "Author unknown"}
                        </p>
                      </div>
                    </div>
                  </th>

                  <td className="px-3.5 py-3 align-middle whitespace-nowrap">
                    <Badge tone={statusMeta.tone} size="sm">
                      {statusMeta.label}
                    </Badge>
                  </td>

                  <td className="px-3.5 py-3 align-middle whitespace-nowrap">
                    <div
                      className="inline-flex items-center gap-0.5"
                      aria-label={book.rating > 0 ? `${book.rating} out of 5 stars` : "Not rated"}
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
                  </td>

                  <td className="px-3.5 py-3 align-middle text-right font-mono text-xs text-[var(--text-secondary)] tabular-nums whitespace-nowrap">
                    {book.pagesTotal}
                  </td>

                  <td className="px-3.5 py-3 align-middle text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-2 justify-end">
                      <div
                        aria-hidden="true"
                        className="h-1.5 w-14 overflow-hidden rounded-full bg-[var(--bg-subtle)]"
                      >
                        <div
                          className={cn(
                            "h-full rounded-full",
                            book.effectiveStatus === "completed"
                              ? "bg-[var(--accent-sage)]"
                              : "bg-[var(--accent-primary)]"
                          )}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="font-mono text-xs font-medium text-[var(--text-primary)] tabular-nums w-9 text-right">
                        {pct}%
                      </span>
                    </div>
                  </td>

                  <td className="px-3.5 py-3 align-middle text-right font-mono text-xs text-[var(--text-secondary)] whitespace-nowrap">
                    {book.last_read_at ? (
                      <time dateTime={book.last_read_at}>
                        {formatLastReadDate(book.last_read_at)}
                      </time>
                    ) : (
                      <span>Unopened</span>
                    )}
                  </td>

                  <td className="px-3.5 py-3 align-middle text-right whitespace-nowrap">
                    <div className="inline-flex items-center justify-end gap-2">
                      <Link
                        href={`/book/${book.book_id}`}
                        className="inline-flex min-h-8 items-center rounded-[var(--r-1)] border border-[var(--hairline-strong)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
                      >
                        Dossier
                      </Link>
                      <Link
                        href={`/read/${book.book_id}`}
                        className="inline-flex min-h-8 items-center rounded-[var(--r-1)] border border-[var(--accent-primary)] bg-[var(--accent-primary)] px-2.5 py-1 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
                      >
                        Read
                      </Link>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

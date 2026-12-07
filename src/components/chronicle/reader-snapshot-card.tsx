"use client";

import { useState } from "react";
import Link from "next/link";
import { BookOpenCheck, Check, Copy, Download, Sparkles } from "lucide-react";
import { BookCover } from "@/components/books/book-cover";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  buildReaderSnapshotSvg,
  formatHoursMinutes,
  formatReaderSnapshotText,
  type ReaderSnapshotSummary,
} from "@/lib/chronicle-helpers";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

export interface FeaturedSnapshotBook {
  book_id: string;
  title: string;
  author?: string | null;
  cover_url?: string | null;
}

export interface ReaderSnapshotCardProps {
  year: number;
  readerName?: string | null;
  booksCompleted: number;
  yearlyGoalBooks?: number | null;
  estimatedPages: number;
  totalMinutes: number;
  activeDays: number;
  currentStreak?: number;
  topGenre?: string | null;
  featuredBooks: FeaturedSnapshotBook[];
  className?: string;
}

export function ReaderSnapshotCard({
  year,
  readerName,
  booksCompleted,
  yearlyGoalBooks,
  estimatedPages,
  totalMinutes,
  activeDays,
  currentStreak = 0,
  topGenre,
  featuredBooks,
  className,
}: ReaderSnapshotCardProps) {
  const [copied, setCopied] = useState(false);

  const visibleFeatured = featuredBooks.slice(0, 3);

  const snapshotSummary: ReaderSnapshotSummary = {
    year,
    readerName,
    booksCompleted,
    yearlyGoalBooks,
    estimatedPages,
    totalMinutes,
    activeDays,
    currentStreak,
    topGenre,
    featuredBooks: visibleFeatured.map((b) => ({
      title: b.title,
      author: b.author,
    })),
  };

  const handleCopySnapshot = async () => {
    const formatted = formatReaderSnapshotText(snapshotSummary);
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(formatted);
      } else {
        throw new Error("Clipboard unavailable");
      }
      setCopied(true);
      toast.success("Reader snapshot copied to clipboard");
      setTimeout(() => setCopied(false), 2200);
    } catch {
      toast.error("Unable to copy snapshot automatically on this browser");
    }
  };

  const handleDownloadSvg = () => {
    try {
      const svgMarkup = buildReaderSnapshotSvg(snapshotSummary);
      const blob = new Blob([svgMarkup], { type: "image/svg+xml;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `pageturn-chronicle-${year}.svg`;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast.success(`Downloaded Chronicle ${year} SVG card`);
    } catch (err) {
      console.error("Failed to generate snapshot SVG:", err);
      toast.error("Could not generate snapshot card");
    }
  };

  return (
    <Card
      variant="elevated"
      className={cn(
        "overflow-hidden border-t-4 border-t-[var(--accent-primary)] pt-paper-grain",
        className
      )}
    >
      <CardHeader className="pb-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--accent-primary)]">
                <Sparkles className="size-3.5" aria-hidden="true" />
                {readerName ? `Edition for ${readerName}` : "Chronicle Edition"}
              </span>
              {topGenre ? (
                <Badge tone="sage" size="sm">
                  Top Focus: {topGenre}
                </Badge>
              ) : null}
            </div>
            <CardTitle as="h2" className="text-[length:var(--step-3)]">
              {year} Reader Snapshot
            </CardTitle>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              variant="standard"
              size="sm"
              icon={copied ? <Check /> : <Copy />}
              onClick={handleCopySnapshot}
            >
              {copied ? "Copied" : "Copy Snapshot"}
            </Button>
            <Button
              variant="strong"
              size="sm"
              icon={<Download />}
              onClick={handleDownloadSvg}
            >
              Download Card (SVG)
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-[var(--r-2)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4">
            <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--text-secondary)]">
              Books Finished
            </p>
            <p className="mt-1.5 font-editorial text-[length:var(--step-3)] font-medium text-[var(--accent-primary)] tabular-nums leading-none">
              {booksCompleted}
              {yearlyGoalBooks && yearlyGoalBooks > 0 ? (
                <span className="text-[length:var(--step-0)] font-mono text-[var(--text-secondary)]">
                  {" "}
                  / {yearlyGoalBooks}
                </span>
              ) : null}
            </p>
          </div>

          <div className="rounded-[var(--r-2)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4">
            <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--text-secondary)]">
              Est. Pages
            </p>
            <p className="mt-1.5 font-editorial text-[length:var(--step-3)] font-medium text-[var(--text-primary)] tabular-nums leading-none">
              {estimatedPages.toLocaleString()}
            </p>
          </div>

          <div className="rounded-[var(--r-2)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4">
            <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--text-secondary)]">
              Time Read
            </p>
            <p className="mt-1.5 font-editorial text-[length:var(--step-3)] font-medium text-[var(--text-primary)] tabular-nums leading-none">
              {formatHoursMinutes(totalMinutes)}
            </p>
          </div>

          <div className="rounded-[var(--r-2)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4">
            <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--text-secondary)]">
              Active Days
            </p>
            <p className="mt-1.5 font-editorial text-[length:var(--step-3)] font-medium text-[var(--accent-sage)] tabular-nums leading-none">
              {activeDays}
            </p>
          </div>
        </div>

        <div className="space-y-3 pt-1 border-t border-[var(--border-subtle)]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--text-secondary)]">
              Featured Finished Volumes
            </span>
            <span className="font-mono text-[11px] text-[var(--text-secondary)]">
              {visibleFeatured.length > 0
                ? `${visibleFeatured.length} highlighted from ${year}`
                : "Mark completed books to feature them here"}
            </span>
          </div>

          {visibleFeatured.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {visibleFeatured.map((book) => (
                <Link
                  key={book.book_id}
                  href={`/book/${book.book_id}`}
                  className="group flex items-center gap-3.5 rounded-[var(--r-2)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 transition-colors hover:border-[var(--hairline-strong)] hover:bg-[var(--bg-subtle)]"
                >
                  <div className="w-12 shrink-0">
                    <BookCover
                      title={book.title}
                      author={book.author}
                      coverUrl={book.cover_url}
                      size="sm"
                      interactive
                    />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="font-editorial text-base font-medium leading-snug text-[var(--text-primary)] line-clamp-2 group-hover:text-[var(--accent-primary)] transition-colors">
                      {book.title}
                    </p>
                    <p className="truncate text-xs text-[var(--text-secondary)]">
                      {book.author || "Unattributed"}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="rounded-[var(--r-2)] border border-dashed border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-4 py-5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <BookOpenCheck
                  className="size-5 text-[var(--accent-sage)] shrink-0"
                  aria-hidden="true"
                />
                <p className="text-sm text-[var(--text-secondary)]">
                  Finish a book on your shelf in {year} to showcase up to three volumes on your
                  shareable snapshot card.
                </p>
              </div>
              <Link href="/library">
                <Button variant="standard" size="sm">
                  View Shelf
                </Button>
              </Link>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

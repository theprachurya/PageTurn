"use client";

import { useId, useMemo, useState, type FormEvent } from "react";
import { Eye, EyeOff, MessageSquareQuote, Sparkles, Star, Trash2 } from "lucide-react";
import { StarRating } from "@/components/book/book-dossier-hero";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { Switch } from "@/components/ui/switch";
import { getSeededCommunityNotes, type BookReviewEntry } from "@/lib/book-dossier";
import { cn } from "@/lib/utils";

export interface BookReviewDraft {
  rating: number;
  body: string;
  hasSpoiler: boolean;
  chapterLabel?: string;
}

export interface BookReviewsSectionProps {
  bookTitle: string;
  reviews: BookReviewEntry[];
  defaultRating?: number;
  onSaveReview: (draft: BookReviewDraft) => Promise<void> | void;
  onDeleteReview: (reviewId: string) => Promise<void> | void;
}

const RATING_STARS = [1, 2, 3, 4, 5] as const;

function formatReviewDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Recently";
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function ReadOnlyStars({ rating }: { rating: number }) {
  const safeRating = Math.max(0, Math.min(5, Math.round(rating)));
  return (
    <div
      role="img"
      aria-label={`${safeRating} of 5 stars`}
      className="inline-flex items-center gap-0.5"
    >
      {RATING_STARS.map((star) => (
        <Star
          key={star}
          aria-hidden="true"
          className={cn(
            "size-3.5",
            star <= safeRating
              ? "fill-[var(--ochre)] text-[var(--ochre)] forced-colors:fill-[Highlight] forced-colors:text-[Highlight]"
              : "fill-transparent text-[var(--ink-3)]"
          )}
        />
      ))}
    </div>
  );
}

export function BookReviewsSection({
  bookTitle,
  reviews,
  defaultRating,
  onSaveReview,
  onDeleteReview,
}: BookReviewsSectionProps) {
  const headingId = useId();
  const formHeadingId = useId();

  const [draftRating, setDraftRating] = useState<number | null>(null);
  const [chapterLabel, setChapterLabel] = useState("");
  const [hasSpoiler, setHasSpoiler] = useState(false);
  const [body, setBody] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [revealedIds, setRevealedIds] = useState<Set<string>>(() => new Set());
  const [pendingDeleteReview, setPendingDeleteReview] = useState<BookReviewEntry | null>(null);
  const [deleting, setDeleting] = useState(false);

  const effectiveDraftRating = draftRating ?? (defaultRating && defaultRating > 0 ? defaultRating : 5);

  const communityNotes = useMemo(() => getSeededCommunityNotes(bookTitle), [bookTitle]);
  const communityIdSet = useMemo(
    () => new Set(communityNotes.map((entry) => entry.id)),
    [communityNotes]
  );

  const combinedReviews = useMemo(
    () => [...reviews, ...communityNotes],
    [communityNotes, reviews]
  );

  const toggleSpoiler = (reviewId: string) => {
    setRevealedIds((prev) => {
      const next = new Set(prev);
      if (next.has(reviewId)) next.delete(reviewId);
      else next.add(reviewId);
      return next;
    });
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const trimmedBody = body.trim();
    if (!trimmedBody) {
      setFormError("Write a short reflection before saving.");
      return;
    }

    setFormError(null);
    setSaving(true);
    try {
      await onSaveReview({
        rating: effectiveDraftRating > 0 ? effectiveDraftRating : 5,
        body: trimmedBody,
        hasSpoiler,
        chapterLabel: chapterLabel.trim() || undefined,
      });
      setBody("");
      setChapterLabel("");
      setHasSpoiler(false);
      setDraftRating(null);
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDeleteReview) return;
    setDeleting(true);
    try {
      await onDeleteReview(pendingDeleteReview.id);
      setPendingDeleteReview(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <section aria-labelledby={headingId}>
      <Card variant="surface">
        <CardHeader className="border-b border-[var(--border-subtle)] pb-4">
          <p className="pt-small-caps text-[length:var(--step--1)] font-medium text-[var(--ink-3)]">
            Critical Notes &amp; Salon Circle
          </p>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <CardTitle id={headingId} as="h2" className="text-[length:var(--step-2)]">
              Reflections &amp; Reviews
            </CardTitle>
            <span className="font-mono text-[length:var(--step--1)] text-[var(--text-secondary)] tabular-nums">
              {reviews.length} personal, {communityNotes.length} circle
            </span>
          </div>
          <CardDescription>
            Record your reading takeaways with optional spoiler protection alongside community notes.
          </CardDescription>
        </CardHeader>

        <CardContent className="pt-5 space-y-6">
          {/* Write a Reflection Form */}
          <form
            onSubmit={handleSubmit}
            aria-labelledby={formHeadingId}
            className="rounded-[var(--r-2)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4 sm:p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <MessageSquareQuote
                  className="size-4 text-[var(--accent-primary)]"
                  aria-hidden="true"
                />
                <h3
                  id={formHeadingId}
                  className="font-editorial text-[length:var(--step-1)] font-medium text-[var(--text-primary)]"
                >
                  Write a Reflection
                </h3>
              </div>
              <Badge tone="neutral" size="sm">
                Saved to Dossier
              </Badge>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
              <div className="space-y-1.5">
                <span className="block text-[length:var(--step--1)] font-medium text-[var(--text-primary)]">
                  Rating
                </span>
                <StarRating
                  value={effectiveDraftRating}
                  onChange={setDraftRating}
                  allowClear={false}
                  size="sm"
                  label="Reflection rating"
                  disabled={saving}
                />
              </div>

              <Input
                label="Chapter or section (optional)"
                value={chapterLabel}
                onChange={(event) => setChapterLabel(event.target.value)}
                placeholder="e.g. Chapter 4 or Epilogue"
                disabled={saving}
                surface="surface"
              />
            </div>

            <Textarea
              label="Your reflection"
              required
              value={body}
              onChange={(event) => {
                setBody(event.target.value);
                if (formError) setFormError(null);
              }}
              error={formError ?? undefined}
              placeholder="Share what lingered, how the pacing felt, or themes worth revisiting..."
              rows={3}
              disabled={saving}
              surface="surface"
            />

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
              <Switch
                checked={hasSpoiler}
                onCheckedChange={setHasSpoiler}
                disabled={saving}
                label="Spoiler protection"
                description="Blur this reflection until revealed."
                className="py-0"
              />

              <Button
                type="submit"
                variant="strong"
                size="md"
                loading={saving}
                disabled={saving || !body.trim()}
                className="shrink-0"
              >
                Save Reflection
              </Button>
            </div>
          </form>

          {/* Combined Reflections Feed */}
          <div className="space-y-3.5">
            {combinedReviews.map((review) => {
              const isOwn = Boolean(review.isOwn) || !communityIdSet.has(review.id);
              const isRevealed = revealedIds.has(review.id);
              const isBlurred = Boolean(review.hasSpoiler && !isRevealed);
              const bodyElementId = `reflection-body-${review.id}`;

              return (
                <article
                  key={review.id}
                  className="rounded-[var(--r-2)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium text-[length:var(--step-0)] text-[var(--text-primary)]">
                          {review.authorName}
                        </span>
                        <span className="font-mono text-[11px] text-[var(--ink-3)]">
                          {review.authorHandle}
                        </span>
                        {isOwn ? (
                          <Badge tone="accent" size="sm">
                            Your Reflection
                          </Badge>
                        ) : (
                          <Badge tone="sage" size="sm" icon={<Sparkles className="size-3" />}>
                            Reader Circle
                          </Badge>
                        )}
                        {review.chapterLabel ? (
                          <Badge tone="outline" size="sm">
                            {review.chapterLabel}
                          </Badge>
                        ) : null}
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5">
                        <ReadOnlyStars rating={review.rating} />
                        <span className="font-mono text-[11px] text-[var(--ink-3)] tabular-nums">
                          {formatReviewDate(review.createdAt)}
                        </span>
                      </div>
                    </div>

                    {isOwn ? (
                      <Button
                        type="button"
                        variant="quiet"
                        size="sm"
                        aria-label="Delete reflection"
                        className="text-[var(--text-secondary)] hover:text-[var(--danger)]"
                        icon={<Trash2 className="size-3.5" />}
                        onClick={() => setPendingDeleteReview(review)}
                      >
                        Delete
                      </Button>
                    ) : null}
                  </div>

                  {review.hasSpoiler ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--r-2)] border border-[color-mix(in_oklab,var(--ochre)_35%,transparent)] bg-[color-mix(in_oklab,var(--ochre)_10%,var(--bg-surface))] px-3 py-2">
                      <span className="text-[length:var(--step--1)] font-medium text-[var(--ochre)]">
                        {review.chapterLabel
                          ? `Spoiler alert (${review.chapterLabel})`
                          : "Spoiler alert"}
                      </span>
                      <Button
                        type="button"
                        variant="standard"
                        size="sm"
                        aria-expanded={isRevealed}
                        aria-controls={bodyElementId}
                        icon={
                          isRevealed ? (
                            <EyeOff className="size-3.5" />
                          ) : (
                            <Eye className="size-3.5" />
                          )
                        }
                        onClick={() => toggleSpoiler(review.id)}
                      >
                        {isRevealed
                          ? "Hide spoiler"
                          : "Contains spoilers - Reveal reflection"}
                      </Button>
                    </div>
                  ) : null}

                  <div
                    id={bodyElementId}
                    aria-hidden={isBlurred || undefined}
                    className={cn(
                      "transition-[filter,opacity] duration-[var(--dur-2)] [transition-timing-function:var(--ease-paper)] motion-reduce:transition-none",
                      isBlurred && "blur-sm select-none pointer-events-none opacity-65"
                    )}
                  >
                    <p className="text-[length:var(--step-0)] leading-relaxed text-[var(--text-primary)] whitespace-pre-line break-words">
                      {review.body}
                    </p>
                  </div>
                </article>
              );
            })}
          </div>
        </CardContent>
      </Card>

      <ModalDialog
        open={Boolean(pendingDeleteReview)}
        onClose={() => {
          if (!deleting) setPendingDeleteReview(null);
        }}
        title="Delete Reflection"
        description="Remove your personal reflection from this book dossier?"
        size="sm"
        preventClose={deleting}
      >
        <div className="space-y-5">
          {pendingDeleteReview ? (
            <p className="rounded-[var(--r-2)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3 text-[length:var(--step--1)] text-[var(--text-secondary)] line-clamp-3">
              {pendingDeleteReview.body}
            </p>
          ) : null}
          <div className="flex flex-wrap items-center justify-end gap-2.5">
            <Button
              variant="standard"
              size="md"
              autoFocus
              disabled={deleting}
              onClick={() => setPendingDeleteReview(null)}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              size="md"
              loading={deleting}
              onClick={() => void handleConfirmDelete()}
            >
              Delete Reflection
            </Button>
          </div>
        </div>
      </ModalDialog>
    </section>
  );
}

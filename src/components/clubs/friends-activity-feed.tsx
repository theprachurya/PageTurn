"use client";

import { useId, useMemo, useState } from "react";
import { Eye, EyeOff, Heart, ShieldAlert, Star } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Pill } from "@/components/ui/pill";
import type { FriendActivityItem } from "@/lib/clubs-store";
import { cn } from "@/lib/utils";

export type ActivityFilter = "all" | "finished" | "reviewed";

export interface FriendsActivityFeedProps {
  activities: FriendActivityItem[];
  onToggleLike: (activityId: string) => void;
}

const FILTER_OPTIONS: ReadonlyArray<{ value: ActivityFilter; label: string }> = [
  { value: "all", label: "All" },
  { value: "finished", label: "Finishes" },
  { value: "reviewed", label: "Reviews" },
];

const ACTION_VERBS: Record<FriendActivityItem["actionType"], string> = {
  finished: "finished reading",
  reviewed: "reviewed",
  milestone: "reached a milestone in",
  quoted: "saved a passage from",
};

const RATING_STARS = [1, 2, 3, 4, 5] as const;

function formatActivityDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Recently";
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

function ActivityStars({ rating }: { rating: number }) {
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

export function FriendsActivityFeed({
  activities,
  onToggleLike,
}: FriendsActivityFeedProps) {
  const baseId = useId();
  const [filter, setFilter] = useState<ActivityFilter>("all");
  const [revealedIds, setRevealedIds] = useState<Set<string>>(() => new Set());

  const filteredActivities = useMemo(() => {
    if (filter === "all") return activities;
    return activities.filter((item) => item.actionType === filter);
  }, [activities, filter]);

  const toggleSpoiler = (activityId: string) => {
    setRevealedIds((prev) => {
      const next = new Set(prev);
      if (next.has(activityId)) next.delete(activityId);
      else next.add(activityId);
      return next;
    });
  };

  return (
    <Card variant="surface">
      <CardHeader className="border-b border-[var(--border-subtle)] pb-4 space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="space-y-1">
            <p className="pt-small-caps text-[length:var(--step--1)] font-medium text-[var(--ink-3)]">
              Reading Circle
            </p>
            <CardTitle as="h2">Circle Activity</CardTitle>
          </div>
          <Badge tone="neutral" size="sm">
            {filteredActivities.length}
          </Badge>
        </div>

        <CardDescription>
          Recent finishes, club milestones, marginalia, and spoiler-guarded notes from your reading clubs.
        </CardDescription>

        <div className="flex flex-wrap items-center gap-2 pt-1" role="group" aria-label="Filter circle activity">
          {FILTER_OPTIONS.map((option) => (
            <Pill
              key={option.value}
              active={filter === option.value}
              onClick={() => setFilter(option.value)}
            >
              {option.label}
            </Pill>
          ))}
        </div>
      </CardHeader>

      <CardContent className="pt-4 space-y-3.5">
        {activities.length === 0 ? (
          <EmptyState
            sentence="No club or friend activity yet."
            description="Create a reading club or join with an invite code to share progress and notes."
          />
        ) : filteredActivities.length === 0 ? (
          <EmptyState
            sentence="No circle activity matches this filter right now."
            action={
              <Button
                type="button"
                variant="standard"
                size="sm"
                onClick={() => setFilter("all")}
              >
                Show All Activity
              </Button>
            }
          />
        ) : (
          filteredActivities.map((item) => {
            const isRevealed = revealedIds.has(item.id);
            const isBlurred = Boolean(item.hasSpoiler && !isRevealed);
            const excerptId = `${baseId}-excerpt-${item.id}`;
            const initial = item.friendName.trim().charAt(0).toUpperCase() || "R";

            return (
              <article
                key={item.id}
                className="rounded-[var(--r-2)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50 p-3.5 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-2.5">
                    <div
                      aria-hidden="true"
                      className="inline-flex size-8 shrink-0 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] font-editorial text-sm font-medium text-[var(--text-primary)]"
                    >
                      {initial}
                    </div>
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-[length:var(--step--1)] leading-snug text-[var(--text-primary)]">
                        <span className="font-medium">{item.friendName}</span>{" "}
                        <span className="text-[var(--text-secondary)]">
                          {ACTION_VERBS[item.actionType]}
                        </span>{" "}
                        <span className="font-editorial font-medium">
                          {item.bookTitle}
                        </span>
                      </p>
                      <p className="font-mono text-[11px] text-[var(--ink-3)]">
                        {item.friendHandle} - {item.bookAuthor} - {formatActivityDate(item.createdAt)}
                      </p>
                    </div>
                  </div>
                </div>

                {(item.rating !== undefined || item.chapterLabel) ? (
                  <div className="flex flex-wrap items-center gap-2 pl-10">
                    {item.rating !== undefined ? <ActivityStars rating={item.rating} /> : null}
                    {item.chapterLabel ? (
                      <Badge tone="outline" size="sm">
                        {item.chapterLabel}
                      </Badge>
                    ) : null}
                  </div>
                ) : null}

                {item.excerpt ? (
                  <div className="pl-10 space-y-2">
                    {item.hasSpoiler ? (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--r-1)] border border-[color-mix(in_oklab,var(--ochre)_35%,transparent)] bg-[color-mix(in_oklab,var(--ochre)_10%,var(--bg-surface))] px-2.5 py-1.5">
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--ochre)]">
                          <ShieldAlert className="size-3.5 shrink-0" aria-hidden="true" />
                          <span>Spoiler note</span>
                        </span>
                        <Button
                          type="button"
                          variant="standard"
                          size="sm"
                          aria-expanded={isRevealed}
                          aria-controls={excerptId}
                          icon={isRevealed ? <EyeOff /> : <Eye />}
                          onClick={() => toggleSpoiler(item.id)}
                        >
                          {isRevealed ? "Hide spoiler" : "Reveal"}
                        </Button>
                      </div>
                    ) : null}

                    <div
                      id={excerptId}
                      aria-hidden={isBlurred ? "true" : undefined}
                      className={cn(
                        "transition-[filter,opacity] duration-[var(--dur-2)] [transition-timing-function:var(--ease-paper)] motion-reduce:transition-none",
                        isBlurred && "blur-sm select-none pointer-events-none opacity-65"
                      )}
                    >
                      {item.actionType === "quoted" ? (
                        <blockquote className="border-l-2 border-[var(--accent-primary)] pl-3 font-editorial text-[length:var(--step-0)] italic leading-relaxed text-[var(--text-primary)]">
                          &ldquo;{item.excerpt}&rdquo;
                        </blockquote>
                      ) : (
                        <p className="text-[length:var(--step--1)] leading-relaxed text-[var(--text-secondary)]">
                          {item.excerpt}
                        </p>
                      )}
                    </div>
                  </div>
                ) : null}

                <div className="flex items-center justify-end pt-0.5">
                  <Button
                    type="button"
                    variant={item.likedByMe ? "secondary" : "quiet"}
                    size="sm"
                    aria-pressed={Boolean(item.likedByMe)}
                    icon={
                      <Heart
                        className={cn(
                          "size-3.5",
                          item.likedByMe &&
                            "fill-[var(--accent-primary)] text-[var(--accent-primary)]"
                        )}
                      />
                    }
                    onClick={() => onToggleLike(item.id)}
                  >
                    {item.likedByMe ? "Appreciated" : "Appreciate"}
                  </Button>
                </div>
              </article>
            );
          })
        )}
      </CardContent>
    </Card>
  );
}

"use client";

import { ArrowRight, Calendar, Check, Users } from "lucide-react";
import { BookCover } from "@/components/books/book-cover";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getClubMilestoneProgress, type BookClub } from "@/lib/clubs-store";
import { cn } from "@/lib/utils";

export interface ClubCardProps {
  club: BookClub;
  isSelected: boolean;
  onSelect: (clubId: string) => void;
  onToggleMembership: (clubId: string) => void;
}

export function ClubCard({
  club,
  isSelected,
  onSelect,
  onToggleMembership,
}: ClubCardProps) {
  const { completedCount, totalMilestones, percentage } = getClubMilestoneProgress(club);

  return (
    <Card
      variant={isSelected ? "elevated" : "surface"}
      padding="sm"
      interactive={!isSelected}
      className={cn(
        "group relative space-y-3.5 transition-colors",
        isSelected &&
          "border-[var(--accent-primary)] ring-1 ring-[var(--accent-primary)]/30 bg-[color-mix(in_oklab,var(--accent-primary)_4%,var(--bg-surface))]"
      )}
    >
      <div className="flex items-start gap-3.5">
        <button
          type="button"
          onClick={() => onSelect(club.id)}
          aria-label={`Open ${club.name} salon`}
          className="w-16 sm:w-[4.5rem] shrink-0 rounded-[var(--r-2)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] cursor-pointer text-left"
        >
          <BookCover
            title={club.bookTitle}
            author={club.bookAuthor}
            coverUrl={club.coverUrl}
            showRibbon={club.joined}
            size="sm"
            interactive
          />
        </button>

        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <h3 className="font-editorial text-[length:var(--step-1)] font-medium leading-snug text-[var(--text-primary)] line-clamp-1">
              {club.name}
            </h3>
            {club.joined ? (
              <Badge tone="sage" size="sm" dot>
                Joined
              </Badge>
            ) : null}
          </div>

          <p className="text-[length:var(--step--1)] font-medium text-[var(--text-secondary)] line-clamp-1">
            {club.bookTitle}{" "}
            <span className="font-normal text-[var(--ink-3)]">by {club.bookAuthor}</span>
          </p>

          <p className="text-[length:var(--step--1)] leading-relaxed text-[var(--ink-3)] line-clamp-2">
            {club.tagline}
          </p>

          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            <Badge tone="neutral" size="sm" icon={<Users />}>
              {club.memberCount} {club.memberCount === 1 ? "reader" : "readers"}
            </Badge>
            <Badge tone="outline" size="sm" icon={<Calendar />}>
              {club.nextMeetingLabel}
            </Badge>
          </div>
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2 text-[length:var(--step--1)]">
          <span className="text-[var(--text-secondary)]">Synchronized Milestones</span>
          <span className="font-mono text-xs text-[var(--text-primary)] tabular-nums">
            {completedCount} / {totalMilestones}
          </span>
        </div>
        <div
          role="progressbar"
          aria-label={`${club.name} milestone progress`}
          aria-valuenow={percentage}
          aria-valuemin={0}
          aria-valuemax={100}
          className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]"
        >
          <div
            className={cn(
              "h-full rounded-full transition-[width] duration-[var(--dur-2)] [transition-timing-function:var(--ease-paper)] motion-reduce:transition-none",
              completedCount > 0
                ? "bg-[var(--accent-sage)]"
                : "bg-[var(--border-subtle)]"
            )}
            style={{ width: `${percentage}%` }}
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
        <Button
          type="button"
          variant={club.joined ? "standard" : "sage"}
          size="sm"
          aria-pressed={club.joined}
          icon={club.joined ? <Check /> : undefined}
          onClick={() => onToggleMembership(club.id)}
        >
          {club.joined ? "Joined" : "Join Salon"}
        </Button>

        <Button
          type="button"
          variant={isSelected ? "strong" : "quiet"}
          size="sm"
          aria-pressed={isSelected}
          icon={<ArrowRight />}
          onClick={() => onSelect(club.id)}
        >
          {isSelected ? "Active Salon" : "Open Salon"}
        </Button>
      </div>
    </Card>
  );
}

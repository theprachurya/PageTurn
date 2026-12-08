"use client";

import { useState, type FormEvent } from "react";
import { BookCheck, Flame, SlidersHorizontal, Target } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { ProgressRing } from "@/components/ui/progress-ring";
import {
  type YearlyChallengeSummary,
} from "@/lib/chronicle-helpers";
import { saveCloudYearlyGoal } from "@/app/actions/profile.actions";
import {
  saveStoredYearlyGoal,
} from "@/lib/yearly-goal-store";
import { createClient } from "@/lib/supabase/client";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

export interface ReadingChallengeRingProps {
  year: number;
  challenge: YearlyChallengeSummary;
  todayMinutes: number;
  dailyGoalMinutes: number;
  currentStreak: number;
  longestStreak: number;
  activeDays: number;
  onGoalsUpdated: (next: { yearlyBookGoal: number; dailyGoalMinutes: number }) => void;
  className?: string;
}

const YEARLY_PRESETS = [12, 24, 36, 52] as const;
const DAILY_PRESETS = [15, 30, 45, 60, 90] as const;

export { getStoredYearlyGoal, saveStoredYearlyGoal } from "@/lib/yearly-goal-store";

export function ReadingChallengeRing({
  year,
  challenge,
  todayMinutes,
  dailyGoalMinutes,
  currentStreak,
  longestStreak,
  activeDays,
  onGoalsUpdated,
  className,
}: ReadingChallengeRingProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [draftYearlyGoal, setDraftYearlyGoal] = useState(String(challenge.goalBooks));
  const [draftDailyGoal, setDraftDailyGoal] = useState(String(dailyGoalMinutes));
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const safeDailyGoal = Math.max(1, dailyGoalMinutes || 60);
  const dailyPct = Math.min(100, Math.round((todayMinutes / safeDailyGoal) * 100));
  const dailyGoalMet = todayMinutes >= safeDailyGoal;
  const dailyRemaining = Math.max(0, safeDailyGoal - todayMinutes);
  const yearlyGoalMet = challenge.completedCount >= challenge.goalBooks;

  const openEditor = () => {
    setDraftYearlyGoal(String(challenge.goalBooks));
    setDraftDailyGoal(String(safeDailyGoal));
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    const parsedYearly = Number(draftYearlyGoal);
    const parsedDaily = Number(draftDailyGoal);

    if (!Number.isFinite(parsedYearly) || parsedYearly < 1 || parsedYearly > 365) {
      setFormError("Yearly book goal must be between 1 and 365 volumes.");
      return;
    }

    if (!Number.isFinite(parsedDaily) || parsedDaily < 5 || parsedDaily > 360) {
      setFormError("Daily reading goal must be between 5 and 360 minutes.");
      return;
    }

    const nextYearly = saveStoredYearlyGoal(parsedYearly);
    const nextDaily = Math.round(parsedDaily);

    setSaving(true);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        throw new Error("Sign in to sync your daily goal.");
      }

      const { error } = await supabase
        .from("profiles")
        .upsert({ id: user.id, daily_goal_minutes: nextDaily });

      if (error) throw error;
      void saveCloudYearlyGoal(nextYearly).catch(() => {});

      onGoalsUpdated({
        yearlyBookGoal: nextYearly,
        dailyGoalMinutes: nextDaily,
      });
      toast.success("Reading goals updated");
      setModalOpen(false);
    } catch (err) {
      console.error("Failed to update reading goals:", err);
      toast.error("Could not save daily goal to your profile");
      setFormError("Unable to sync your daily goal right now. Try again in a moment.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card variant="elevated" className={cn("h-full flex flex-col justify-between", className)}>
      <CardHeader className="pb-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--accent-primary)]">
                {year} Reading Challenge
              </span>
              {yearlyGoalMet ? (
                <Badge tone="sage" dot>
                  Goal Complete
                </Badge>
              ) : null}
            </div>
            <CardTitle as="h2" className="text-[length:var(--step-2)]">
              Annual Pace &amp; Daily Rhythm
            </CardTitle>
          </div>

          <Button
            variant="standard"
            size="sm"
            icon={<SlidersHorizontal />}
            onClick={openEditor}
          >
            Edit Goals
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        <div className="flex flex-col sm:flex-row items-center gap-6">
          <div className="relative inline-flex shrink-0 items-center justify-center">
            <ProgressRing
              size={136}
              strokeWidth={10}
              tone={yearlyGoalMet ? "sage" : "accent"}
              percentage={challenge.percentage}
              showValue={false}
              ariaLabel={`${challenge.completedCount} of ${challenge.goalBooks} books completed in ${year} (${challenge.percentage}%)`}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-3"
            >
              <span className="font-editorial text-2xl font-medium leading-none text-[var(--text-primary)] tabular-nums">
                {challenge.completedCount} / {challenge.goalBooks}
              </span>
              <span className="mt-1 font-mono text-[11px] uppercase tracking-[0.1em] text-[var(--text-secondary)]">
                books
              </span>
            </div>
          </div>

          <div className="flex-1 w-full min-w-0 space-y-3 text-center sm:text-left">
            <div className="space-y-1">
              <p className="font-editorial text-[length:var(--step-1)] font-medium text-[var(--text-primary)]">
                {yearlyGoalMet
                  ? `You passed your ${challenge.goalBooks}-book target for ${year}.`
                  : `${challenge.remaining} ${challenge.remaining === 1 ? "book" : "books"} remaining to reach your ${challenge.goalBooks}-book goal.`}
              </p>
              <p className="text-[length:var(--step--1)] text-[var(--text-secondary)]">
                {challenge.readingCount}{" "}
                {challenge.readingCount === 1 ? "volume" : "volumes"} currently in progress on your
                shelf.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
              <Badge tone="accent" size="md" icon={<Flame />}>
                {currentStreak}d streak
              </Badge>
              <Badge tone="neutral" size="md" icon={<BookCheck />}>
                Best {longestStreak}d
              </Badge>
              <Badge tone="sage" size="md">
                {activeDays} active {activeDays === 1 ? "day" : "days"}
              </Badge>
            </div>
          </div>
        </div>

        <div className="rounded-[var(--r-2)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Target className="size-4 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
              <span className="text-[length:var(--step--1)] font-medium text-[var(--text-primary)]">
                Today&apos;s Reading Goal
              </span>
            </div>
            <span className="font-mono text-xs font-medium text-[var(--text-primary)] tabular-nums">
              {todayMinutes} / {safeDailyGoal} min
            </span>
          </div>

          <div
            role="progressbar"
            aria-valuenow={dailyPct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`Today's reading goal: ${todayMinutes} of ${safeDailyGoal} minutes`}
            className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-surface)] border border-[var(--border-subtle)]"
          >
            <div
              className={cn(
                "h-full rounded-full transition-[width] duration-[var(--dur-3)] [transition-timing-function:var(--ease-paper)] motion-reduce:transition-none",
                dailyGoalMet ? "bg-[var(--accent-sage)]" : "bg-[var(--accent-primary)]"
              )}
              style={{ width: `${dailyPct}%` }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
            <span>
              {dailyGoalMet
                ? "Daily reading goal reached today."
                : `${dailyRemaining} min remaining to hit today's target.`}
            </span>
            <span className="font-mono tabular-nums">{dailyPct}%</span>
          </div>
        </div>
      </CardContent>

      <ModalDialog
        open={modalOpen}
        onClose={() => !saving && setModalOpen(false)}
        title="Edit Reading Goals"
        description="Set your annual volume challenge and daily focus target. Your daily goal stays synced with Settings."
        size="sm"
      >
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-2.5">
            <Input
              label={`${year} Yearly Book Goal`}
              type="number"
              min={1}
              max={365}
              step={1}
              value={draftYearlyGoal}
              onChange={(event) => setDraftYearlyGoal(event.target.value)}
              hint="Stored in this browser for your annual challenge ring."
            />
            <div className="flex flex-wrap gap-1.5">
              {YEARLY_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setDraftYearlyGoal(String(preset))}
                  className={cn(
                    "px-2.5 py-1 rounded-full text-xs font-mono border transition-colors cursor-pointer",
                    Number(draftYearlyGoal) === preset
                      ? "bg-[var(--text-primary)] text-[var(--bg-canvas)] border-transparent"
                      : "bg-[var(--bg-subtle)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  )}
                >
                  {preset} books
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2.5">
            <Input
              label="Daily Reading Goal (minutes)"
              type="number"
              min={5}
              max={360}
              step={5}
              value={draftDailyGoal}
              onChange={(event) => setDraftDailyGoal(event.target.value)}
              hint="Synced with your PageTurn profile across devices."
            />
            <div className="flex flex-wrap gap-1.5">
              {DAILY_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setDraftDailyGoal(String(preset))}
                  className={cn(
                    "px-2.5 py-1 rounded-full text-xs font-mono border transition-colors cursor-pointer",
                    Number(draftDailyGoal) === preset
                      ? "bg-[var(--text-primary)] text-[var(--bg-canvas)] border-transparent"
                      : "bg-[var(--bg-subtle)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  )}
                >
                  {preset}m
                </button>
              ))}
            </div>
          </div>

          {formError ? (
            <p className="text-xs font-medium text-[var(--danger)]" role="alert">
              {formError}
            </p>
          ) : null}

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              variant="quiet"
              onClick={() => setModalOpen(false)}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button type="submit" variant="strong" loading={saving}>
              Save Goals
            </Button>
          </div>
        </form>
      </ModalDialog>
    </Card>
  );
}

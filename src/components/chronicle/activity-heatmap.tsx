"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CalendarDays } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Segmented, type SegmentedOption } from "@/components/ui/segmented";
import {
  buildHeatmapWeeks,
  formatHoursMinutes,
  type HeatmapDayCell,
  type HeatmapIntensityLevel,
} from "@/lib/chronicle-helpers";
import { cn } from "@/lib/utils";

export interface ActivityHeatmapProps {
  sessionsByDate: Record<string, number>;
  className?: string;
}

type HeatmapSpan = "24" | "52";

const SPAN_OPTIONS: readonly SegmentedOption<HeatmapSpan>[] = [
  { value: "24", label: "24 Weeks" },
  { value: "52", label: "Full Year" },
];

const WEEKDAY_LABELS = ["", "Mon", "", "Wed", "", "Fri", ""] as const;

const INTENSITY_CLASSES: Record<HeatmapIntensityLevel, string> = {
  0: "bg-[var(--bg-subtle)] border border-[var(--border-subtle)]",
  1: "bg-[color-mix(in_oklab,var(--accent-sage)_30%,var(--bg-subtle))] border border-[color-mix(in_oklab,var(--accent-sage)_44%,transparent)]",
  2: "bg-[color-mix(in_oklab,var(--accent-sage)_62%,var(--bg-subtle))] border border-[color-mix(in_oklab,var(--accent-sage)_72%,transparent)]",
  3: "bg-[color-mix(in_oklab,var(--accent-primary)_70%,var(--bg-subtle))] border border-[color-mix(in_oklab,var(--accent-primary)_78%,transparent)]",
  4: "bg-[var(--accent-primary)] border border-[var(--accent-primary)]",
};

const LEGEND_LEVELS: readonly HeatmapIntensityLevel[] = [0, 1, 2, 3, 4];

export function ActivityHeatmap({ sessionsByDate, className }: ActivityHeatmapProps) {
  const [span, setSpan] = useState<HeatmapSpan>("52");
  const [inspectedDay, setInspectedDay] = useState<HeatmapDayCell | null>(null);
  const scrollRegionRef = useRef<HTMLDivElement>(null);

  const weeks = useMemo(
    () => buildHeatmapWeeks(sessionsByDate, Number(span)),
    [sessionsByDate, span]
  );

  const spanSummary = useMemo(() => {
    let activeDays = 0;
    let totalMinutes = 0;
    for (const week of weeks) {
      for (const day of week.days) {
        if (!day.isFuture && day.minutes > 0) {
          activeDays += 1;
          totalMinutes += day.minutes;
        }
      }
    }
    return { activeDays, totalMinutes };
  }, [weeks]);

  useEffect(() => {
    const region = scrollRegionRef.current;
    if (!region) return;
    if (region.scrollWidth > region.clientWidth) {
      region.scrollLeft = region.scrollWidth;
    }
  }, [span]);

  return (
    <Card variant="elevated" className={className}>
      <CardHeader className="pb-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <CalendarDays
                className="size-4 text-[var(--accent-primary)] shrink-0"
                aria-hidden="true"
              />
              <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--text-secondary)]">
                Daily Cadence
              </span>
            </div>
            <CardTitle as="h2" className="text-[length:var(--step-2)]">
              Reading Activity Heatmap
            </CardTitle>
            <CardDescription>
              {spanSummary.activeDays} active{" "}
              {spanSummary.activeDays === 1 ? "day" : "days"} and{" "}
              {formatHoursMinutes(spanSummary.totalMinutes)} logged over the past {span} weeks.
            </CardDescription>
          </div>

          <Segmented
            ariaLabel="Heatmap timeframe"
            size="sm"
            options={SPAN_OPTIONS}
            value={span}
            onValueChange={setSpan}
            className="self-start sm:self-auto"
          />
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <div
          ref={scrollRegionRef}
          tabIndex={0}
          role="region"
          aria-label={`Reading activity heatmap for the past ${span} weeks. Scroll horizontally to inspect earlier weeks.`}
          className="overflow-x-auto pb-2 rounded-[var(--r-2)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
        >
          <div className="inline-flex min-w-max items-start gap-2 pr-2">
            {/* Weekday axis */}
            <div className="flex flex-col gap-1.5 pt-6 pr-1 shrink-0" aria-hidden="true">
              {WEEKDAY_LABELS.map((label, index) => (
                <div
                  key={index}
                  className="h-3.5 flex items-center justify-end font-mono text-[10px] leading-none text-[var(--text-secondary)] w-7"
                >
                  {label}
                </div>
              ))}
            </div>

            {/* Weekly columns */}
            <div
              role="grid"
              aria-label="Daily reading minutes grid"
              className="flex gap-1.5"
            >
              {weeks.map((week) => (
                <div key={week.weekIndex} role="row" className="flex flex-col gap-1.5">
                  <div className="relative h-4.5" aria-hidden="true">
                    {week.monthLabel ? (
                      <span className="absolute left-0 top-0 font-mono text-[10px] leading-none text-[var(--text-secondary)] whitespace-nowrap">
                        {week.monthLabel}
                      </span>
                    ) : null}
                  </div>

                  {week.days.map((day) => {
                    if (day.isFuture) {
                      return (
                        <div
                          key={day.date}
                          aria-hidden="true"
                          className="h-3.5 w-3.5 rounded-[3px] bg-transparent"
                        />
                      );
                    }

                    const label = `${day.date}: ${day.minutes} min`;
                    return (
                      <button
                        key={day.date}
                        type="button"
                        role="gridcell"
                        title={label}
                        aria-label={label}
                        onMouseEnter={() => setInspectedDay(day)}
                        onFocus={() => setInspectedDay(day)}
                        onClick={() => setInspectedDay(day)}
                        className={cn(
                          "h-3.5 w-3.5 rounded-[3px] transition-transform duration-[var(--dur-1)] hover:scale-125 focus-visible:scale-125 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-primary)] cursor-pointer motion-reduce:transition-none motion-reduce:hover:scale-100",
                          INTENSITY_CLASSES[day.level]
                        )}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-[var(--border-subtle)]">
          <p className="font-mono text-xs text-[var(--text-secondary)] tabular-nums" aria-live="polite">
            {inspectedDay
              ? `${inspectedDay.date}: ${inspectedDay.minutes} min`
              : "Select or hover a day square to inspect minutes read."}
          </p>

          <div className="flex items-center gap-1.5 font-mono text-[11px] text-[var(--text-secondary)]">
            <span>Less</span>
            {LEGEND_LEVELS.map((level) => (
              <span
                key={level}
                aria-hidden="true"
                className={cn("h-3 w-3 rounded-[3px] inline-block", INTENSITY_CLASSES[level])}
              />
            ))}
            <span>More</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

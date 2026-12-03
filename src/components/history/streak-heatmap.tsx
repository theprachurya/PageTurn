"use client";

import { useMemo } from "react";
import { format, subDays } from "date-fns";

interface StreakHeatmapProps {
  sessionsByDate: Record<string, number>;
}

function parseLocalDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function StreakHeatmap({ sessionsByDate }: StreakHeatmapProps) {
  const { weeks, months } = useMemo(() => {
    const today = new Date();
    const numWeeks = 20;
    const cells: { date: string; minutes: number; level: number }[][] = [];

    for (let w = numWeeks - 1; w >= 0; w -= 1) {
      const week: { date: string; minutes: number; level: number }[] = [];
      for (let d = 0; d < 7; d += 1) {
        const date = subDays(today, w * 7 + (6 - d));
        const dateStr = format(date, "yyyy-MM-dd");
        const minutes = sessionsByDate[dateStr] || 0;

        let level = 0;
        if (minutes > 0 && minutes <= 15) level = 1;
        else if (minutes > 15 && minutes <= 30) level = 2;
        else if (minutes > 30 && minutes <= 60) level = 3;
        else if (minutes > 60) level = 4;

        week.push({ date: dateStr, minutes, level });
      }
      cells.push(week);
    }

    const monthLabels: { label: string; col: number }[] = [];
    let lastMonth = -1;
    let lastCol = -10;
    cells.forEach((week, i) => {
      const d = parseLocalDate(week[0].date);
      const month = d.getMonth();
      if (month !== lastMonth) {
        if (i - lastCol >= 2) {
          monthLabels.push({
            label: d.toLocaleString("default", { month: "short" }),
            col: i,
          });
          lastCol = i;
        }
        lastMonth = month;
      }
    });

    return { weeks: cells, months: monthLabels };
  }, [sessionsByDate]);

  const levelStyles = [
    "bg-[var(--pt-surface-raised)] border border-[var(--pt-border)]",
    "bg-[color-mix(in_srgb,var(--pt-accent)_22%,var(--pt-surface-raised))]",
    "bg-[color-mix(in_srgb,var(--pt-accent)_45%,var(--pt-surface-raised))]",
    "bg-[color-mix(in_srgb,var(--pt-accent)_72%,var(--pt-surface-raised))]",
    "bg-[var(--pt-accent)]",
  ];

  const dayLabels = ["", "Mon", "", "Wed", "", "Fri", ""];

  return (
    <div className="overflow-x-auto">
      <div className="flex gap-1.5 min-w-max">
        <div className="flex flex-col gap-1 mr-1 pt-5">
          {dayLabels.map((label, i) => (
            <div
              key={i}
              className="h-3 flex items-center text-[10px] font-mono text-[var(--pt-ink-subtle)]"
            >
              {label}
            </div>
          ))}
        </div>

        <div>
          <div className="relative h-4 mb-1">
            {months.map((m, i) => (
              <div
                key={i}
                className="absolute top-0 text-[10px] font-mono text-[var(--pt-ink-muted)] whitespace-nowrap"
                style={{ left: `${m.col * 16}px` }}
              >
                {m.label}
              </div>
            ))}
          </div>

          <div className="flex gap-1">
            {weeks.map((week, wi) => (
              <div key={wi} className="flex flex-col gap-1">
                {week.map((day, di) => (
                  <div
                    key={`${wi}-${di}`}
                    className={`w-3 h-3 rounded-[3px] ${levelStyles[day.level]} transition-transform hover:scale-125`}
                    title={`${day.date}: ${day.minutes} min`}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1.5 mt-4 justify-end text-[10px] text-[var(--pt-ink-subtle)] font-mono">
        <span>Less</span>
        {levelStyles.map((style, i) => (
          <div key={i} className={`w-3 h-3 rounded-[3px] ${style}`} />
        ))}
        <span>More</span>
      </div>
    </div>
  );
}

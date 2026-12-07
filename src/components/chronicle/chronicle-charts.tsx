"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { BarChart3, Layers } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from "recharts";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Segmented, type SegmentedOption } from "@/components/ui/segmented";
import {
  formatHoursMinutes,
  type GenreBreakdownEntry,
  type MonthlyPagesDatum,
} from "@/lib/chronicle-helpers";
import { cn } from "@/lib/utils";

export interface ChronicleChartsProps {
  year: number;
  monthlySeries: MonthlyPagesDatum[];
  genreBreakdown: GenreBreakdownEntry[];
  totalBooksCount: number;
  className?: string;
}

type MonthlyMetric = "pages" | "minutes";

const METRIC_OPTIONS: readonly SegmentedOption<MonthlyMetric>[] = [
  { value: "pages", label: "Pages" },
  { value: "minutes", label: "Minutes" },
];

const GENRE_BAR_COLORS = [
  "var(--accent-primary)",
  "var(--accent-sage)",
  "var(--ochre)",
  "var(--mark-slate-stroke)",
  "var(--mark-rose-stroke)",
  "var(--text-secondary)",
] as const;

function MonthlyChartTooltip({
  active,
  payload,
  metric,
  year,
}: Partial<TooltipContentProps> & {
  metric: MonthlyMetric;
  year: number;
}) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }

  const datum = payload[0]?.payload as MonthlyPagesDatum | undefined;
  if (!datum) return null;

  return (
    <div className="rounded-[var(--r-2)] border border-[var(--hairline-strong)] bg-[var(--bg-surface)] px-3.5 py-2.5 shadow-[0_12px_28px_-16px_var(--shadow-color)] text-xs">
      <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--text-secondary)]">
        {datum.month} {year}
      </p>
      <p className="mt-1 font-editorial text-lg font-medium text-[var(--text-primary)] tabular-nums">
        {metric === "pages"
          ? `${datum.pages.toLocaleString()} est. pages`
          : formatHoursMinutes(datum.minutes)}
      </p>
      <p className="mt-0.5 font-mono text-[11px] text-[var(--text-secondary)] tabular-nums">
        {metric === "pages"
          ? `${formatHoursMinutes(datum.minutes)} across ${datum.sessionsCount} ${datum.sessionsCount === 1 ? "session" : "sessions"}`
          : `${datum.pages.toLocaleString()} est. pages across ${datum.sessionsCount} ${datum.sessionsCount === 1 ? "session" : "sessions"}`}
      </p>
    </div>
  );
}

export function ChronicleCharts({
  year,
  monthlySeries,
  genreBreakdown,
  totalBooksCount,
  className,
}: ChronicleChartsProps) {
  const [metric, setMetric] = useState<MonthlyMetric>("pages");

  const monthlySummary = useMemo(() => {
    let totalPages = 0;
    let totalMinutes = 0;
    let totalSessions = 0;
    let peakMonth: MonthlyPagesDatum | null = null;

    for (const item of monthlySeries) {
      totalPages += item.pages;
      totalMinutes += item.minutes;
      totalSessions += item.sessionsCount;
      if (
        item.pages > 0 ||
        item.minutes > 0
      ) {
        if (!peakMonth || item[metric] > peakMonth[metric]) {
          peakMonth = item;
        }
      }
    }

    const activeMonths = monthlySeries.filter((m) => m.pages > 0 || m.minutes > 0);

    return {
      totalPages,
      totalMinutes,
      totalSessions,
      peakMonth,
      activeMonths,
      hasData: totalPages > 0 || totalMinutes > 0,
    };
  }, [monthlySeries, metric]);

  const totalGenreAssignments = useMemo(
    () => genreBreakdown.reduce((sum, entry) => sum + entry.count, 0),
    [genreBreakdown]
  );

  const chartAccentColor =
    metric === "pages" ? "var(--accent-primary)" : "var(--accent-sage)";

  return (
    <section
      aria-label="Reading volume and genre analytics"
      className={cn("grid grid-cols-1 lg:grid-cols-12 gap-5", className)}
    >
      {/* Monthly Volume Chart */}
      <Card variant="elevated" className="lg:col-span-7 min-w-0 flex flex-col">
        <CardHeader className="pb-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <BarChart3
                  className="size-4 text-[var(--accent-primary)] shrink-0"
                  aria-hidden="true"
                />
                <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--text-secondary)]">
                  Monthly Volume ({year})
                </span>
              </div>
              <CardTitle as="h2" className="text-[length:var(--step-2)]">
                {metric === "pages" ? "Estimated Pages per Month" : "Reading Minutes per Month"}
              </CardTitle>
              <CardDescription>
                {monthlySummary.hasData
                  ? metric === "pages"
                    ? `${monthlySummary.totalPages.toLocaleString()} estimated pages across ${monthlySummary.totalSessions} sessions in ${year}.`
                    : `${formatHoursMinutes(monthlySummary.totalMinutes)} read across ${monthlySummary.totalSessions} sessions in ${year}.`
                  : `No reading sessions recorded in ${year} yet.`}
              </CardDescription>
            </div>

            <Segmented
              ariaLabel="Monthly chart metric"
              size="sm"
              options={METRIC_OPTIONS}
              value={metric}
              onValueChange={setMetric}
              className="self-start sm:self-auto"
            />
          </div>
        </CardHeader>

        <CardContent className="flex-1 flex flex-col justify-between gap-4">
          <div className="h-72 w-full min-w-0">
            {monthlySummary.hasData ? (
              <ResponsiveContainer
                width="100%"
                height="100%"
                minWidth={0}
                minHeight={220}
                initialDimension={{ width: 520, height: 280 }}
              >
                <BarChart
                  data={monthlySeries}
                  margin={{ top: 10, right: 8, left: -14, bottom: 0 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="var(--border-subtle)"
                  />
                  <XAxis
                    dataKey="month"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fill: "var(--text-secondary)" }}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: "var(--text-secondary)" }}
                  />
                  <Tooltip
                    cursor={{ fill: "var(--accent-soft)" }}
                    content={(tooltipProps) => (
                      <MonthlyChartTooltip
                        {...tooltipProps}
                        metric={metric}
                        year={year}
                      />
                    )}
                  />
                  <Bar
                    dataKey={metric}
                    fill={chartAccentColor}
                    radius={[5, 5, 0, 0]}
                    maxBarSize={36}
                    name={metric === "pages" ? "Estimated Pages" : "Minutes"}
                  />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full w-full rounded-[var(--r-2)] border border-dashed border-[var(--border-subtle)] bg-[var(--bg-subtle)] flex flex-col items-center justify-center p-6 text-center gap-3">
                <p className="font-editorial text-[length:var(--step-1)] text-[var(--text-primary)]">
                  No monthly cadence recorded for {year} yet.
                </p>
                <p className="text-xs text-[var(--text-secondary)] max-w-[38ch]">
                  Complete a reading session in the Focus Studio or Reader to chart your monthly
                  page and time output.
                </p>
                <Link href="/studio">
                  <Button variant="standard" size="sm">
                    Open Focus Studio
                  </Button>
                </Link>
              </div>
            )}
          </div>

          {monthlySummary.hasData ? (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)] text-xs text-[var(--text-secondary)]">
              <span>
                Peak month:{" "}
                <strong className="font-medium text-[var(--text-primary)]">
                  {monthlySummary.peakMonth?.month}
                </strong>{" "}
                ({monthlySummary.peakMonth?.pages.toLocaleString()} pp,{" "}
                {formatHoursMinutes(monthlySummary.peakMonth?.minutes ?? 0)})
              </span>
              <span className="font-mono text-[11px] tabular-nums">
                Est. 250 words per page
              </span>
            </div>
          ) : null}

          {/* Screen-reader breakdown of monthly values */}
          <div className="sr-only">
            <h3>Monthly Reading Summary for {year}</h3>
            {monthlySummary.activeMonths.length === 0 ? (
              <p>No active reading months recorded in {year}.</p>
            ) : (
              <ul>
                {monthlySummary.activeMonths.map((item) => (
                  <li key={item.month}>
                    {item.month} {year}: {item.pages} estimated pages, {item.minutes} minutes,{" "}
                    {item.sessionsCount} sessions
                  </li>
                ))}
              </ul>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Genre & Tag Breakdown */}
      <Card variant="elevated" className="lg:col-span-5 min-w-0 flex flex-col">
        <CardHeader className="pb-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Layers
                className="size-4 text-[var(--accent-sage)] shrink-0"
                aria-hidden="true"
              />
              <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--text-secondary)]">
                Library Composition
              </span>
            </div>
            <CardTitle as="h2" className="text-[length:var(--step-2)]">
              Genre &amp; Tag Breakdown
            </CardTitle>
            <CardDescription>
              Distribution across {totalBooksCount}{" "}
              {totalBooksCount === 1 ? "volume" : "volumes"} combining dossier genres and shelf tags.
            </CardDescription>
          </div>
        </CardHeader>

        <CardContent className="flex-1 flex flex-col justify-between gap-5">
          {genreBreakdown.length === 0 ? (
            <div className="flex-1 min-h-[220px] rounded-[var(--r-2)] border border-dashed border-[var(--border-subtle)] bg-[var(--bg-subtle)] flex flex-col items-center justify-center p-6 text-center gap-3">
              <p className="font-editorial text-[length:var(--step-1)] text-[var(--text-primary)]">
                Your shelf genres will appear here.
              </p>
              <p className="text-xs text-[var(--text-secondary)] max-w-[34ch]">
                Import EPUBs or tag books in your Library to reveal your literary concentration.
              </p>
              <Link href="/library">
                <Button variant="standard" size="sm">
                  Browse Library
                </Button>
              </Link>
            </div>
          ) : (
            <>
              <div className="space-y-2.5">
                <div
                  role="img"
                  aria-label={`Genre distribution: ${genreBreakdown
                    .slice(0, 6)
                    .map((g) => `${g.genre} ${g.percentage}%`)
                    .join(", ")}`}
                  className="flex h-3.5 w-full overflow-hidden rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-0.5 gap-0.5"
                >
                  {genreBreakdown.map((entry, idx) => {
                    const widthPct =
                      totalGenreAssignments > 0
                        ? (entry.count / totalGenreAssignments) * 100
                        : 0;
                    return (
                      <div
                        key={entry.genre}
                        title={`${entry.genre}: ${entry.count} (${entry.percentage}%)`}
                        style={{
                          width: `${Math.max(widthPct, 2)}%`,
                          backgroundColor:
                            GENRE_BAR_COLORS[idx % GENRE_BAR_COLORS.length],
                        }}
                        className="h-full rounded-full first:rounded-l-full last:rounded-r-full transition-[width] duration-[var(--dur-3)]"
                      />
                    );
                  })}
                </div>
              </div>

              <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5">
                {genreBreakdown.slice(0, 7).map((entry, idx) => {
                  const color = GENRE_BAR_COLORS[idx % GENRE_BAR_COLORS.length];
                  return (
                    <li
                      key={entry.genre}
                      className="rounded-[var(--r-2)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3.5 py-2.5 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2 min-w-0">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            aria-hidden="true"
                            className="size-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: color }}
                          />
                          <span className="truncate text-sm font-medium text-[var(--text-primary)]">
                            {entry.genre}
                          </span>
                        </div>
                        <span className="shrink-0 font-mono text-xs text-[var(--text-secondary)] tabular-nums">
                          {entry.count} {entry.count === 1 ? "vol" : "vols"} ({entry.percentage}%)
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-surface)]">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${Math.max(entry.percentage, 3)}%`,
                            backgroundColor: color,
                          }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>

              {genreBreakdown.length > 7 ? (
                <p className="text-xs font-mono text-[var(--text-secondary)]">
                  + {genreBreakdown.length - 7} additional shelf{" "}
                  {genreBreakdown.length - 7 === 1 ? "tag" : "tags"} tracked.
                </p>
              ) : null}
            </>
          )}
        </CardContent>
      </Card>
    </section>
  );
}

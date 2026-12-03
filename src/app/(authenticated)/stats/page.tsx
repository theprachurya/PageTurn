"use client";

import { useCallback, useEffect, useState } from "react";
import { getStats, type StatsData, type StatsRange } from "@/app/actions/stats.actions";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
} from "recharts";
import {
  Loader2,
  Flame,
  BookOpen,
  Clock,
  Activity,
  CalendarDays,
  Gauge,
  AlertTriangle,
  RefreshCw,
  Target,
  Award,
} from "lucide-react";
import { computeGoalSummary } from "@/lib/reading-analytics";

export default function StatsPage() {
  const [stats, setStats] = useState<StatsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [range, setRange] = useState<StatsRange>("30");

  const fetchStats = useCallback(async (selectedRange: StatsRange) => {
    return getStats(selectedRange);
  }, []);

  useEffect(() => {
    let cancelled = false;

    fetchStats(range)
      .then((data) => {
        if (!cancelled) {
          setError(null);
          setStats(data);
        }
      })
      .catch((err) => {
        console.error("Failed to load stats", err);
        if (!cancelled) {
          setError("Unable to load reading analytics. Check your connection and try again.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [range, fetchStats]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3">
        <Loader2 className="w-6 h-6 animate-spin text-[var(--pt-accent)]" />
        <p className="text-xs text-[var(--pt-ink-muted)]">Loading reading analytics...</p>
      </div>
    );
  }

  if (error || !stats) {
    return (
      <div className="max-w-md mx-auto px-5 py-20 text-center">
        <div className="pt-surface rounded-3xl p-8 space-y-4">
          <AlertTriangle className="w-8 h-8 text-[var(--pt-ochre)] mx-auto" />
          <h1 className="font-editorial text-2xl font-medium text-[var(--pt-ink)]">
            Analytics Unavailable
          </h1>
          <p className="text-sm text-[var(--pt-ink-muted)]">
            {error || "Could not load reading stats."}
          </p>
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              setError(null);
              fetchStats(range)
                .then((data) => setStats(data))
                .catch((err) => {
                  console.error("Failed to load stats", err);
                  setError("Unable to load reading analytics. Check your connection and try again.");
                })
                .finally(() => setLoading(false));
            }}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[var(--pt-accent)] text-[var(--pt-accent-ink)] text-xs font-semibold hover:bg-[var(--pt-accent-hover)] cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Retry</span>
          </button>
        </div>
      </div>
    );
  }

  const formatDate = (dateStr: string) => {
    const [year, month, day] = dateStr.split("-").map(Number);
    const d = new Date(year, month - 1, day);
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  };

  const rangeLabels: Record<StatsRange, string> = {
    "30": "Last 30 Days",
    "90": "Last 90 Days",
    year: "This Year",
    all: "All Time",
  };
  const emptyDataMessage: Record<StatsRange, string> = {
    "30": "No reading data in the last 30 days yet.",
    "90": "No reading data in the last 90 days yet.",
    year: "No reading data this year yet.",
    all: "No reading data yet.",
  };

  const chartData = stats.dailyStats.map((d) => ({
    name: formatDate(d.date),
    minutes: d.minutes,
    words: d.words,
    fullDate: d.date,
  }));

  const hasData = chartData.some((d) => d.minutes > 0 || d.words > 0);
  const avgWpm =
    stats.totalMinutes > 0 && stats.totalWords > 0
      ? Math.round(stats.totalWords / stats.totalMinutes)
      : 0;
  const goalSummary = computeGoalSummary(stats.dailyStats, stats.dailyGoalMinutes);

  return (
    <div className="max-w-7xl mx-auto px-5 sm:px-8 py-7 sm:py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-editorial text-3xl sm:text-4xl font-medium tracking-tight text-[var(--pt-ink)]">
            Reading Analytics
          </h1>
          <p className="text-sm text-[var(--pt-ink-muted)] mt-1">
            Pace, active volume, and daily goal consistency.
          </p>
        </div>

        <div className="inline-flex items-center gap-2.5 bg-[var(--pt-surface)] border border-[var(--pt-border)] rounded-full px-4 py-2 self-start sm:self-auto">
          <CalendarDays className="w-4 h-4 text-[var(--pt-ink-muted)]" />
          <select
            aria-label="Chart date range"
            value={range}
            onChange={(event) => setRange(event.target.value as StatsRange)}
            className="bg-[var(--pt-surface)] border-none text-[var(--pt-ink)] text-xs font-medium focus:outline-none cursor-pointer pr-2 rounded-full"
          >
            <option value="30">Last 30 Days</option>
            <option value="90">Last 90 Days</option>
            <option value="year">This Year</option>
            <option value="all">All Time</option>
          </select>
        </div>
      </div>

      {/* Key Metrics */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="pt-surface rounded-2xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <Flame className="w-5 h-5 text-[var(--pt-accent)]" />
            <span className="rounded-full bg-[var(--pt-accent-soft)] px-2.5 py-0.5 text-[10px] font-mono text-[var(--pt-accent)]">
              Streak
            </span>
          </div>
          <div>
            <p className="text-xs font-mono uppercase tracking-wider text-[var(--pt-ink-subtle)]">
              Current Streak
            </p>
            <p className="font-editorial text-3xl font-medium text-[var(--pt-ink)] mt-1 tabular-nums">
              {stats.currentStreak}{" "}
              <span className="text-sm font-sans text-[var(--pt-ink-muted)]">days</span>
            </p>
            <p className="text-[11px] font-mono text-[var(--pt-ink-subtle)] mt-1">
              Best: {stats.longestStreak} days
            </p>
          </div>
        </div>

        <div className="pt-surface rounded-2xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <BookOpen className="w-5 h-5 text-[var(--pt-sage)]" />
            <span className="rounded-full bg-[color-mix(in_srgb,var(--pt-sage)_14%,transparent)] px-2.5 py-0.5 text-[10px] font-mono text-[var(--pt-sage)]">
              Lifetime
            </span>
          </div>
          <div>
            <p className="text-xs font-mono uppercase tracking-wider text-[var(--pt-ink-subtle)]">
              Completed
            </p>
            <p className="font-editorial text-3xl font-medium text-[var(--pt-ink)] mt-1 tabular-nums">
              {stats.booksCompleted}{" "}
              <span className="text-sm font-sans text-[var(--pt-ink-muted)]">books</span>
            </p>
          </div>
        </div>

        <div className="pt-surface rounded-2xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <Activity className="w-5 h-5 text-[var(--pt-accent)]" />
          </div>
          <div>
            <p className="text-xs font-mono uppercase tracking-wider text-[var(--pt-ink-subtle)]">
              Words Read
            </p>
            <p className="font-editorial text-3xl font-medium text-[var(--pt-accent)] mt-1 tabular-nums">
              {stats.totalWords.toLocaleString()}
            </p>
          </div>
        </div>

        <div className="pt-surface rounded-2xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <Clock className="w-5 h-5 text-[var(--pt-ochre)]" />
          </div>
          <div>
            <p className="text-xs font-mono uppercase tracking-wider text-[var(--pt-ink-subtle)]">
              Time Read
            </p>
            <p className="font-editorial text-3xl font-medium text-[var(--pt-ink)] mt-1 tabular-nums">
              {Math.floor(stats.totalMinutes / 60)}
              <span className="text-sm font-sans text-[var(--pt-ink-muted)]">h</span>{" "}
              {stats.totalMinutes % 60}
              <span className="text-sm font-sans text-[var(--pt-ink-muted)]">m</span>
            </p>
          </div>
        </div>

        <div className="pt-surface rounded-2xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <Gauge className="w-5 h-5 text-[var(--pt-accent)]" />
            <span className="rounded-full bg-[var(--pt-surface-raised)] px-2.5 py-0.5 text-[10px] font-mono text-[var(--pt-ink-muted)]">
              Pace
            </span>
          </div>
          <div>
            <p className="text-xs font-mono uppercase tracking-wider text-[var(--pt-ink-subtle)]">
              Average Pace
            </p>
            <p className="font-editorial text-3xl font-medium text-[var(--pt-ink)] mt-1 tabular-nums">
              {avgWpm > 0 ? avgWpm : "0"}{" "}
              <span className="text-sm font-sans text-[var(--pt-ink-muted)]">WPM</span>
            </p>
          </div>
        </div>
      </section>

      {/* Charts */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="pt-surface rounded-2xl p-6">
          <div className="mb-6">
            <h2 className="font-editorial text-xl font-medium text-[var(--pt-ink)]">
              Daily Minutes
            </h2>
            <p className="text-xs text-[var(--pt-ink-muted)] mt-0.5">{rangeLabels[range]}</p>
          </div>

          <div className="h-72 w-full">
            {hasData ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 10, right: 0, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--pt-border)" />
                  <XAxis
                    dataKey="name"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fill: "var(--pt-ink-subtle)" }}
                    minTickGap={20}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fill: "var(--pt-ink-subtle)" }}
                  />
                  <Tooltip
                    cursor={{ fill: "var(--pt-accent-soft)" }}
                    contentStyle={{
                      backgroundColor: "var(--pt-surface)",
                      borderRadius: "14px",
                      border: "1px solid var(--pt-border-strong)",
                      color: "var(--pt-ink)",
                    }}
                  />
                  <Bar
                    dataKey="minutes"
                    fill="var(--pt-accent)"
                    radius={[5, 5, 0, 0]}
                    name="Minutes"
                  />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center text-[var(--pt-ink-subtle)]">
                <Activity className="w-9 h-9 mb-3 opacity-35" />
                <p className="text-sm">{emptyDataMessage[range]}</p>
              </div>
            )}
          </div>
        </div>

        <div className="pt-surface rounded-2xl p-6">
          <div className="mb-6">
            <h2 className="font-editorial text-xl font-medium text-[var(--pt-ink)]">
              Words Read
            </h2>
            <p className="text-xs text-[var(--pt-ink-muted)] mt-0.5">{rangeLabels[range]}</p>
          </div>

          <div className="h-72 w-full">
            {hasData ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ top: 10, right: 0, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--pt-border)" />
                  <XAxis
                    dataKey="name"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fill: "var(--pt-ink-subtle)" }}
                    minTickGap={20}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fill: "var(--pt-ink-subtle)" }}
                  />
                  <Tooltip
                    cursor={{ stroke: "var(--pt-border-strong)", strokeWidth: 1, strokeDasharray: "4 4" }}
                    contentStyle={{
                      backgroundColor: "var(--pt-surface)",
                      borderRadius: "14px",
                      border: "1px solid var(--pt-border-strong)",
                      color: "var(--pt-ink)",
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="words"
                    stroke="var(--pt-sage)"
                    strokeWidth={2.5}
                    dot={{ r: 3.5, strokeWidth: 2, fill: "var(--pt-surface)", stroke: "var(--pt-sage)" }}
                    activeDot={{ r: 5, fill: "var(--pt-sage)", stroke: "var(--pt-surface)", strokeWidth: 2 }}
                    name="Words"
                  />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center text-[var(--pt-ink-subtle)]">
                <Activity className="w-9 h-9 mb-3 opacity-35" />
                <p className="text-sm">{emptyDataMessage[range]}</p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Consistency Summary */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="pt-surface rounded-2xl p-5 flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-mono uppercase tracking-wider text-[var(--pt-ink-subtle)]">
              Goal Compliance
            </p>
            <p className="font-editorial text-2xl font-medium text-[var(--pt-ink)] mt-1 tabular-nums">
              {goalSummary.compliancePct}%
            </p>
            <p className="text-xs text-[var(--pt-ink-muted)] mt-1 font-mono">
              {goalSummary.goalMetDays} / {goalSummary.activeDays} days met {stats.dailyGoalMinutes}m
            </p>
          </div>
          <Target className="w-6 h-6 text-[var(--pt-accent)] shrink-0" />
        </div>

        <div className="pt-surface rounded-2xl p-5 flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-mono uppercase tracking-wider text-[var(--pt-ink-subtle)]">
              Active Day Average
            </p>
            <p className="font-editorial text-2xl font-medium text-[var(--pt-ink)] mt-1 tabular-nums">
              {goalSummary.avgMinutesPerActiveDay} min
            </p>
            <p className="text-xs text-[var(--pt-ink-muted)] mt-1 font-mono">
              Across {goalSummary.activeDays} active days
            </p>
          </div>
          <Activity className="w-6 h-6 text-[var(--pt-sage)] shrink-0" />
        </div>

        <div className="pt-surface rounded-2xl p-5 flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-mono uppercase tracking-wider text-[var(--pt-ink-subtle)]">
              Peak Day
            </p>
            <p className="font-editorial text-2xl font-medium text-[var(--pt-ink)] mt-1 tabular-nums">
              {goalSummary.bestDay ? `${goalSummary.bestDay.minutes} min` : "0 min"}
            </p>
            <p className="text-xs text-[var(--pt-ink-muted)] mt-1 font-mono">
              {goalSummary.bestDay ? formatDate(goalSummary.bestDay.date) : "No sessions in range"}
            </p>
          </div>
          <Award className="w-6 h-6 text-[var(--pt-ochre)] shrink-0" />
        </div>
      </section>
    </div>
  );
}

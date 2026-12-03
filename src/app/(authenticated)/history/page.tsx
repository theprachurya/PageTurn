"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { Flame, BookCheck, Clock, BookOpen, TrendingUp, Loader2 } from "lucide-react";
import { StreakHeatmap } from "@/components/history/streak-heatmap";
import { DailyGoalRing } from "@/components/history/daily-goal-ring";
import { formatDistanceToNow, format, subDays } from "date-fns";
import { toast } from "@/lib/toast";

interface Session {
  id: string;
  book_id: string;
  session_date: string;
  start_time: string;
  end_time: string;
  duration_minutes: number;
  chapter_name: string | null;
  books: {
    title: string;
    author: string | null;
    cover_url: string | null;
  };
}

export default function HistoryPage() {
  const [sessionsByDate, setSessionsByDate] = useState<Record<string, number>>({});
  const [recentSessions, setRecentSessions] = useState<Session[]>([]);
  const [todayMinutes, setTodayMinutes] = useState(0);
  const [dailyGoal, setDailyGoal] = useState(60);
  const [streak, setStreak] = useState(0);
  const [totalBooksRead, setTotalBooksRead] = useState(0);
  const [currentlyReading, setCurrentlyReading] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let ignore = false;

    async function loadData() {
      try {
        const supabase = createClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user || ignore) return;

        const [
          profileResult,
          sessionsResult,
          recentResult,
          completedCountResult,
          readingCountResult,
        ] = await Promise.all([
          supabase.from("profiles").select("daily_goal_minutes").eq("id", user.id).single(),
          supabase
            .from("reading_sessions")
            .select("session_date, duration_minutes")
            .eq("user_id", user.id)
            .order("session_date", { ascending: false }),
          supabase
            .from("reading_sessions")
            .select(
              `
              id,
              book_id,
              session_date,
              start_time,
              end_time,
              duration_minutes,
              chapter_name,
              books (
                title,
                author,
                cover_url
              )
            `
            )
            .eq("user_id", user.id)
            .order("start_time", { ascending: false })
            .limit(20),
          supabase
            .from("user_books")
            .select("*", { count: "exact", head: true })
            .eq("user_id", user.id)
            .eq("status", "completed"),
          supabase
            .from("user_books")
            .select("*", { count: "exact", head: true })
            .eq("user_id", user.id)
            .eq("status", "reading"),
        ]);

        if (ignore) return;

        if (profileResult.data) setDailyGoal(profileResult.data.daily_goal_minutes);

        if (sessionsResult.data) {
          const byDate: Record<string, number> = {};
          sessionsResult.data.forEach(
            (s: { session_date: string; duration_minutes: number }) => {
              byDate[s.session_date] = (byDate[s.session_date] || 0) + s.duration_minutes;
            }
          );
          setSessionsByDate(byDate);

          const todayStr = format(new Date(), "yyyy-MM-dd");
          setTodayMinutes(byDate[todayStr] || 0);

          let currentStreak = 0;
          let checkDate = new Date();
          if (!byDate[todayStr] || byDate[todayStr] <= 0) {
            checkDate = subDays(checkDate, 1);
          }

          while (true) {
            const dateStr = format(checkDate, "yyyy-MM-dd");
            if (byDate[dateStr] && byDate[dateStr] > 0) {
              currentStreak += 1;
              checkDate = subDays(checkDate, 1);
            } else {
              break;
            }
          }
          setStreak(currentStreak);
        }

        if (recentResult.data) {
          setRecentSessions(recentResult.data as unknown as Session[]);
        }

        setTotalBooksRead(completedCountResult.count || 0);
        setCurrentlyReading(readingCountResult.count || 0);
      } catch (err) {
        console.error("Failed to load reading history:", err);
        toast.error("Failed to load reading history");
      } finally {
        if (!ignore) setLoading(false);
      }
    }

    void loadData();
    return () => {
      ignore = true;
    };
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-6 h-6 animate-spin text-[var(--pt-accent)]" />
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-5 sm:px-8 py-7 sm:py-10 space-y-8">
      <div>
        <h1 className="font-editorial text-3xl sm:text-4xl font-medium tracking-tight text-[var(--pt-ink)]">
          Reading History
        </h1>
        <p className="text-sm text-[var(--pt-ink-muted)] mt-1">
          Daily focus rhythm, streak cadence, and completed sessions.
        </p>
      </div>

      {/* Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="pt-surface rounded-2xl p-6 flex flex-col items-center justify-between">
          <div className="w-full flex items-center gap-2 mb-4">
            <TrendingUp className="w-4 h-4 text-[var(--pt-accent)]" />
            <span className="text-xs font-mono uppercase tracking-[0.1em] text-[var(--pt-accent)]">
              Daily Goal
            </span>
          </div>
          <DailyGoalRing currentMinutes={todayMinutes} goalMinutes={dailyGoal} />
          <p className="text-center text-xs text-[var(--pt-ink-muted)] mt-3">
            {todayMinutes >= dailyGoal
              ? "Daily goal reached"
              : `${Math.max(0, dailyGoal - todayMinutes)} min remaining today`}
          </p>
        </div>

        <div className="pt-surface rounded-2xl p-6 flex flex-col justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[var(--pt-accent-soft)] flex items-center justify-center text-[var(--pt-accent)]">
              <Flame className="w-4 h-4" />
            </div>
            <span className="text-xs font-mono uppercase tracking-[0.1em] text-[var(--pt-ink-subtle)]">
              Reading Streak
            </span>
          </div>
          <div className="my-4">
            <div className="flex items-baseline gap-1.5">
              <span className="font-editorial text-4xl font-medium text-[var(--pt-ink)] tabular-nums">
                {streak}
              </span>
              <span className="text-xs font-mono text-[var(--pt-ink-muted)]">days</span>
            </div>
          </div>
          <p className="text-xs text-[var(--pt-ink-muted)]">
            {streak > 0
              ? `${streak}-day continuous reading habit`
              : "Read a chapter today to begin a streak"}
          </p>
        </div>

        <div className="pt-surface rounded-2xl p-6 flex flex-col justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[color-mix(in_srgb,var(--pt-sage)_14%,transparent)] flex items-center justify-center text-[var(--pt-sage)]">
              <BookCheck className="w-4 h-4" />
            </div>
            <span className="text-xs font-mono uppercase tracking-[0.1em] text-[var(--pt-ink-subtle)]">
              Books Completed
            </span>
          </div>
          <div className="my-4">
            <div className="flex items-baseline gap-1.5">
              <span className="font-editorial text-4xl font-medium text-[var(--pt-ink)] tabular-nums">
                {totalBooksRead}
              </span>
              <span className="text-xs font-mono text-[var(--pt-ink-muted)]">finished</span>
            </div>
          </div>
          <p className="text-xs text-[var(--pt-ink-muted)]">
            {currentlyReading} currently in progress
          </p>
        </div>
      </div>

      {/* Heatmap Card */}
      <div className="pt-surface rounded-2xl p-6">
        <div className="flex items-center gap-2 mb-5">
          <Flame className="w-4 h-4 text-[var(--pt-accent)]" />
          <h2 className="font-editorial text-xl font-medium text-[var(--pt-ink)]">
            Activity Calendar
          </h2>
        </div>
        <StreakHeatmap sessionsByDate={sessionsByDate} />
      </div>

      {/* Recent Sessions */}
      <div className="pt-surface rounded-2xl p-6">
        <div className="flex items-center gap-2 mb-5">
          <Clock className="w-4 h-4 text-[var(--pt-accent)]" />
          <h2 className="font-editorial text-xl font-medium text-[var(--pt-ink)]">
            Recent Sessions
          </h2>
        </div>

        {recentSessions.length === 0 ? (
          <div className="text-center py-10">
            <BookOpen className="w-8 h-8 text-[var(--pt-ink-subtle)] mx-auto mb-3 opacity-60" />
            <p className="text-sm text-[var(--pt-ink-muted)]">
              No reading sessions logged yet. Open a volume to start tracking.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[var(--pt-border)]">
            {recentSessions.map((session) => (
              <Link
                key={session.id}
                href={`/read/${session.book_id}`}
                className="flex items-center gap-4 py-3.5 px-2 rounded-xl hover:bg-[var(--pt-surface-raised)]/60 transition-colors"
              >
                <div className="w-10 h-14 rounded-md overflow-hidden bg-[var(--pt-surface-sunken)] border border-[var(--pt-border)] shrink-0">
                  {session.books?.cover_url ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={session.books.cover_url}
                      alt={session.books.title}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-[var(--pt-ink-subtle)]">
                      <BookOpen className="w-4 h-4" />
                    </div>
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <h3 className="font-editorial text-base font-medium text-[var(--pt-ink)] truncate">
                    {session.books?.title || "Unknown Book"}
                  </h3>
                  {session.chapter_name && (
                    <p className="text-xs text-[var(--pt-ink-muted)] truncate">
                      {session.chapter_name}
                    </p>
                  )}
                </div>

                <div className="text-right shrink-0">
                  <div className="text-sm font-semibold text-[var(--pt-accent)] font-mono tabular-nums">
                    {session.duration_minutes} min
                  </div>
                  <div className="text-[11px] text-[var(--pt-ink-subtle)]">
                    {formatDistanceToNow(new Date(session.start_time), { addSuffix: true })}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  Award,
  BookOpen,
  Clock,
  Flame,
  Gauge,
  RefreshCw,
  Target,
  Timer,
} from "lucide-react";
import { getStats, type StatsData, type StatsRange } from "@/app/actions/stats.actions";
import { BookCover } from "@/components/books/book-cover";
import { ActivityHeatmap } from "@/components/chronicle/activity-heatmap";
import { ChronicleCharts } from "@/components/chronicle/chronicle-charts";
import {
  ReaderSnapshotCard,
  type FeaturedSnapshotBook,
} from "@/components/chronicle/reader-snapshot-card";
import { ReadingChallengeRing } from "@/components/chronicle/reading-challenge-ring";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Segmented, type SegmentedOption } from "@/components/ui/segmented";
import { SkeletonBlock, SkeletonLine } from "@/components/ui/skeleton";
import { appEvents } from "@/lib/app-events";
import {
  getAllBookDossiers,
  resolveEffectiveStatus,
  subscribeBookDossiers,
  type BookDossierRecord,
  type ExtendedBookStatus,
} from "@/lib/book-dossier";
import {
  buildGenreBreakdown,
  buildMonthlyPagesSeries,
  computeYearlyChallenge,
  DEFAULT_YEARLY_BOOK_GOAL,
  estimateSessionPages,
  formatHoursMinutes,
} from "@/lib/chronicle-helpers";
import {
  getStoredYearlyGoal,
  subscribeStoredYearlyGoal,
} from "@/lib/yearly-goal-store";
import { computeGoalSummary } from "@/lib/reading-analytics";
import { createClient } from "@/lib/supabase/client";
import { format, formatDistanceToNow } from "date-fns";

interface BookTagInfo {
  id: string;
  name: string;
  color: string | null;
}

interface SessionBookMeta {
  id?: string;
  title?: string | null;
  author?: string | null;
  cover_url?: string | null;
}

interface SessionQueryRow {
  id: string;
  book_id: string;
  session_date: string;
  start_time: string;
  end_time: string;
  duration_minutes: number;
  chapter_name: string | null;
  words_read?: number | null;
  books: SessionBookMeta | SessionBookMeta[] | null;
}

interface UserBookQueryRow {
  id: string;
  book_id: string;
  status: string | null;
  progress_percentage: number | string | null;
  last_read_at: string | null;
  completed_at: string | null;
  books:
    | {
        id: string;
        title?: string | null;
        author?: string | null;
        cover_url?: string | null;
      }
    | Array<{
        id: string;
        title?: string | null;
        author?: string | null;
        cover_url?: string | null;
      }>
    | null;
}

interface BookTagQueryRow {
  book_id: string;
  tags: BookTagInfo | BookTagInfo[] | null;
}

interface ChronicleBook {
  book_id: string;
  title: string;
  author: string | null;
  cover_url: string | null;
  status: string;
  last_read_at: string | null;
  completed_at: string | null;
  tags: BookTagInfo[];
}

interface ChronicleSession {
  id: string;
  book_id: string;
  session_date: string;
  start_time: string;
  end_time: string;
  duration_minutes: number;
  chapter_name: string | null;
  words_read: number;
  bookTitle: string;
  bookAuthor: string | null;
  bookCoverUrl: string | null;
}

const RANGE_OPTIONS: readonly SegmentedOption<StatsRange>[] = [
  { value: "30", label: "30 Days" },
  { value: "90", label: "90 Days" },
  { value: "year", label: "This Year" },
  { value: "all", label: "All Time" },
];

const RANGE_LABELS: Record<StatsRange, string> = {
  "30": "Last 30 days",
  "90": "Last 90 days",
  year: "Year to date",
  all: "All time",
};

function unwrapSingle<T>(value: T | T[] | null | undefined): T | null {
  if (!value) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

function extractYearFromTimestamp(value?: string | null): number | null {
  if (!value) return null;
  const iso = /^(\d{4})-/.exec(value.trim());
  if (iso) {
    const parsed = Number(iso[1]);
    return Number.isInteger(parsed) ? parsed : null;
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.getFullYear();
}

const getServerYearlyGoal = () => DEFAULT_YEARLY_BOOK_GOAL;

function ChronicleSkeleton() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-6 lg:py-10 space-y-8">
      <div className="space-y-2.5">
        <SkeletonLine width="1/4" height="sm" />
        <SkeletonLine width="1/3" height="lg" />
        <SkeletonLine width="1/2" height="md" />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <SkeletonBlock className="xl:col-span-5 h-72" />
        <div className="xl:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-3.5">
          {Array.from({ length: 6 }).map((_, idx) => (
            <SkeletonBlock key={idx} className="h-32" />
          ))}
        </div>
      </div>

      <SkeletonBlock className="h-60" />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <SkeletonBlock className="lg:col-span-7 h-88" />
        <SkeletonBlock className="lg:col-span-5 h-88" />
      </div>

      <SkeletonBlock className="h-72" />
    </div>
  );
}

interface ChroniclePayload {
  readerName: string | null;
  stats: StatsData;
  sessions: ChronicleSession[];
  books: ChronicleBook[];
  dossiers: Record<string, BookDossierRecord>;
}

async function fetchChroniclePayload(activeRange: StatsRange): Promise<ChroniclePayload> {
  const supabase = createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) {
    throw new Error(authError.message);
  }

  if (!user) {
    return {
      readerName: null,
      stats: {
        totalMinutes: 0,
        totalWords: 0,
        booksCompleted: 0,
        currentStreak: 0,
        longestStreak: 0,
        dailyGoalMinutes: 60,
        dailyStats: [],
      },
      sessions: [],
      books: [],
      dossiers: getAllBookDossiers(),
    };
  }

  const fullName =
    typeof user.user_metadata?.full_name === "string"
      ? user.user_metadata.full_name.trim()
      : typeof user.user_metadata?.name === "string"
        ? user.user_metadata.name.trim()
        : "";

  const [statsData, sessionsRes, booksRes, tagsRes] = await Promise.all([
    getStats(activeRange),
    supabase
      .from("reading_sessions")
      .select(
        "id, book_id, session_date, start_time, end_time, duration_minutes, chapter_name, words_read, books(id, title, author, cover_url)"
      )
      .eq("user_id", user.id)
      .order("start_time", { ascending: false }),
    supabase
      .from("user_books")
      .select(
        "id, book_id, status, progress_percentage, last_read_at, completed_at, books(id, title, author, cover_url)"
      )
      .eq("user_id", user.id)
      .order("last_read_at", { ascending: false }),
    supabase
      .from("book_tags")
      .select("book_id, tags(id, name, color)")
      .eq("user_id", user.id),
  ]);

  if (sessionsRes.error) {
    throw new Error(sessionsRes.error.message);
  }
  if (booksRes.error) {
    throw new Error(booksRes.error.message);
  }

  const tagsByBook = new Map<string, BookTagInfo[]>();
  if (tagsRes.data) {
    for (const row of tagsRes.data as unknown as BookTagQueryRow[]) {
      const tag = unwrapSingle(row.tags);
      if (!tag) continue;
      const list = tagsByBook.get(row.book_id);
      if (list) list.push(tag);
      else tagsByBook.set(row.book_id, [tag]);
    }
  }

  const mappedSessions: ChronicleSession[] = (
    (sessionsRes.data ?? []) as unknown as SessionQueryRow[]
  ).map((row) => {
    const book = unwrapSingle(row.books);
    return {
      id: row.id,
      book_id: row.book_id,
      session_date: row.session_date,
      start_time: row.start_time,
      end_time: row.end_time,
      duration_minutes: Math.max(0, Number(row.duration_minutes) || 0),
      chapter_name: row.chapter_name,
      words_read: Math.max(0, Number(row.words_read) || 0),
      bookTitle: book?.title || "Untitled Volume",
      bookAuthor: book?.author ?? null,
      bookCoverUrl: book?.cover_url ?? null,
    };
  });

  const mappedBooks: ChronicleBook[] = (
    (booksRes.data ?? []) as unknown as UserBookQueryRow[]
  ).map((row) => {
    const book = unwrapSingle(row.books);
    return {
      book_id: row.book_id,
      title: book?.title || "Untitled Volume",
      author: book?.author ?? null,
      cover_url: book?.cover_url ?? null,
      status: row.status || "reading",
      last_read_at: row.last_read_at,
      completed_at: row.completed_at,
      tags: tagsByBook.get(row.book_id) ?? [],
    };
  });

  return {
    readerName: fullName || user.email || null,
    stats: statsData,
    sessions: mappedSessions,
    books: mappedBooks,
    dossiers: getAllBookDossiers(),
  };
}

export default function ChroniclePage() {
  const currentYear = new Date().getFullYear();
  const [range, setRange] = useState<StatsRange>("30");
  const [selectedYear, setSelectedYear] = useState<number>(currentYear);
  const [stats, setStats] = useState<StatsData | null>(null);
  const [dailyGoalOverride, setDailyGoalOverride] = useState<number | null>(null);
  const [sessions, setSessions] = useState<ChronicleSession[]>([]);
  const [books, setBooks] = useState<ChronicleBook[]>([]);
  const [dossiers, setDossiers] = useState<Record<string, BookDossierRecord>>({});
  const [readerName, setReaderName] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const yearlyBookGoal = useSyncExternalStore(
    subscribeStoredYearlyGoal,
    getStoredYearlyGoal,
    getServerYearlyGoal
  );

  const applyPayload = useCallback((payload: ChroniclePayload) => {
    setReaderName(payload.readerName);
    setStats(payload.stats);
    setDailyGoalOverride(null);
    setSessions(payload.sessions);
    setBooks(payload.books);
    setDossiers(payload.dossiers);
    setError(null);
  }, []);

  const refreshChronicle = useCallback(
    async (activeRange: StatsRange) => {
      const payload = await fetchChroniclePayload(activeRange);
      applyPayload(payload);
    },
    [applyPayload]
  );

  useEffect(() => {
    let cancelled = false;

    async function run() {
      try {
        const payload = await fetchChroniclePayload(range);
        if (!cancelled) {
          applyPayload(payload);
        }
      } catch (err) {
        console.error("Failed to load Chronicle:", err);
        if (!cancelled) {
          setError("Unable to load reading analytics. Check your connection and try again.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void run();

    return () => {
      cancelled = true;
    };
  }, [applyPayload, range]);

  useEffect(() => {
    const unsubDossiers = subscribeBookDossiers(() => {
      setDossiers(getAllBookDossiers());
    });
    const unsubProgress = appEvents.onProgressUpdated(() => {
      void refreshChronicle(range).catch((err) =>
        console.error("Failed to refresh Chronicle after progress update:", err)
      );
    });
    const unsubUpload = appEvents.onBookUploaded(() => {
      void refreshChronicle(range).catch((err) =>
        console.error("Failed to refresh Chronicle after upload:", err)
      );
    });
    return () => {
      unsubDossiers();
      unsubProgress();
      unsubUpload();
    };
  }, [range, refreshChronicle]);

  const availableYears = useMemo(() => {
    const years = new Set<number>([currentYear]);
    for (const session of sessions) {
      const yr =
        extractYearFromTimestamp(session.session_date) ??
        extractYearFromTimestamp(session.start_time);
      if (yr) years.add(yr);
    }
    for (const book of books) {
      const yr = extractYearFromTimestamp(book.completed_at);
      if (yr) years.add(yr);
    }
    return Array.from(years).sort((a, b) => b - a);
  }, [books, currentYear, sessions]);

  const sessionsByDate = useMemo(() => {
    const map: Record<string, number> = {};
    for (const session of sessions) {
      map[session.session_date] = (map[session.session_date] || 0) + session.duration_minutes;
    }
    return map;
  }, [sessions]);

  const todayMinutes = useMemo(() => {
    const todayKey = format(new Date(), "yyyy-MM-dd");
    return sessionsByDate[todayKey] || 0;
  }, [sessionsByDate]);

  const enrichedBooks = useMemo(() => {
    return books.map((book) => {
      const dossier = dossiers[book.book_id] ?? null;
      const effectiveStatus: ExtendedBookStatus = resolveEffectiveStatus(book.status, dossier);
      return {
        ...book,
        dossier,
        effectiveStatus,
        dnf: effectiveStatus === "dnf",
        genre: dossier?.genre ?? null,
      };
    });
  }, [books, dossiers]);

  const challenge = useMemo(
    () => computeYearlyChallenge(enrichedBooks, selectedYear, yearlyBookGoal),
    [enrichedBooks, selectedYear, yearlyBookGoal]
  );

  const monthlySeries = useMemo(
    () => buildMonthlyPagesSeries(sessions, selectedYear),
    [sessions, selectedYear]
  );

  const genreBreakdown = useMemo(
    () => buildGenreBreakdown(enrichedBooks),
    [enrichedBooks]
  );

  const yearSnapshotStats = useMemo(() => {
    let estimatedPages = 0;
    let totalMinutes = 0;
    for (const item of monthlySeries) {
      estimatedPages += item.pages;
      totalMinutes += item.minutes;
    }

    const activeDateSet = new Set<string>();
    for (const session of sessions) {
      const yr =
        extractYearFromTimestamp(session.session_date) ??
        extractYearFromTimestamp(session.start_time);
      if (yr === selectedYear && session.duration_minutes > 0) {
        activeDateSet.add(session.session_date);
      }
    }

    const featuredFinished: FeaturedSnapshotBook[] = enrichedBooks
      .filter((book) => {
        if (book.effectiveStatus !== "completed") return false;
        const yr =
          extractYearFromTimestamp(book.completed_at) ??
          extractYearFromTimestamp(book.last_read_at);
        return yr === selectedYear;
      })
      .slice(0, 3)
      .map((book) => ({
        book_id: book.book_id,
        title: book.title,
        author: book.author,
        cover_url: book.cover_url,
      }));

    return {
      estimatedPages,
      totalMinutes,
      activeDays: activeDateSet.size,
      featuredFinished,
    };
  }, [enrichedBooks, monthlySeries, selectedYear, sessions]);

  const dailyGoalMinutes = dailyGoalOverride ?? stats?.dailyGoalMinutes ?? 60;
  const goalSummary = useMemo(
    () => computeGoalSummary(stats?.dailyStats ?? [], dailyGoalMinutes),
    [dailyGoalMinutes, stats?.dailyStats]
  );

  const avgWpm =
    stats && stats.totalMinutes > 0 && stats.totalWords > 0
      ? Math.round(stats.totalWords / stats.totalMinutes)
      : 0;

  const recentSessions = useMemo(() => sessions.slice(0, 15), [sessions]);

  if (loading) {
    return <ChronicleSkeleton />;
  }

  if (error || !stats) {
    return (
      <div className="max-w-md mx-auto px-4 py-20">
        <Card variant="elevated" padding="lg" className="text-center space-y-4">
          <AlertTriangle
            className="size-8 text-[var(--ochre)] mx-auto"
            aria-hidden="true"
          />
          <h1 className="font-editorial text-[length:var(--step-2)] font-medium text-[var(--text-primary)]">
            Chronicle Unavailable
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            {error || "Could not load your reading analytics right now."}
          </p>
          <Button
            variant="strong"
            icon={<RefreshCw />}
            onClick={() => {
              setLoading(true);
              setError(null);
              refreshChronicle(range)
                .catch((err) => {
                  console.error("Failed to reload Chronicle:", err);
                  setError(
                    "Unable to load reading analytics. Check your connection and try again."
                  );
                })
                .finally(() => setLoading(false));
            }}
          >
            Retry
          </Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-6 lg:py-10 space-y-8">
      {/* Page Title & Filter Bar */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[var(--border-subtle)] pb-6">
        <div className="space-y-1.5">
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[var(--accent-primary)]">
            Reading Analytics
          </p>
          <h1 className="font-editorial text-[length:var(--step-4)] font-medium tracking-tight leading-[1.08] text-[var(--text-primary)]">
            The Chronicle
          </h1>
          <p className="text-[length:var(--step-0)] text-[var(--text-secondary)] max-w-[58ch]">
            Yearly reading challenge, daily activity cadence, genre composition, and your
            shareable reader snapshot.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Segmented
            ariaLabel="Summary metrics timeframe"
            size="sm"
            options={RANGE_OPTIONS}
            value={range}
            onValueChange={setRange}
          />

          {availableYears.length > 1 ? (
            <select
              aria-label="Chronicle year"
              value={String(selectedYear)}
              onChange={(event) => setSelectedYear(Number(event.target.value))}
              className="min-h-10 rounded-[var(--r-2)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 font-mono text-xs font-medium text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] cursor-pointer"
            >
              {availableYears.map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>
          ) : (
            <Badge tone="neutral" size="md">
              {selectedYear}
            </Badge>
          )}

          <Link href="/studio">
            <Button variant="strong" size="sm" icon={<Timer />}>
              Focus Studio
            </Button>
          </Link>
        </div>
      </div>

      {/* Yearly Challenge Ring + Key Metrics */}
      <section
        aria-label="Yearly challenge and key metrics"
        className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch"
      >
        <div className="xl:col-span-5 min-w-0">
          <ReadingChallengeRing
            year={selectedYear}
            challenge={challenge}
            todayMinutes={todayMinutes}
            dailyGoalMinutes={dailyGoalMinutes}
            currentStreak={stats.currentStreak}
            longestStreak={stats.longestStreak}
            activeDays={goalSummary.activeDays}
            onGoalsUpdated={({ dailyGoalMinutes: nextDaily }) => {
              setDailyGoalOverride(nextDaily);
            }}
          />
        </div>

        <div className="xl:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-3.5 min-w-0">
          <Card variant="surface" padding="md" className="flex flex-col justify-between gap-4">
            <div className="flex items-center justify-between gap-2">
              <Clock className="size-4 text-[var(--ochre)]" aria-hidden="true" />
              <Badge tone="neutral">{RANGE_LABELS[range]}</Badge>
            </div>
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--text-secondary)]">
                Lifetime Time Read
              </p>
              <p className="mt-1 font-editorial text-[length:var(--step-3)] font-medium text-[var(--text-primary)] tabular-nums leading-tight">
                {formatHoursMinutes(stats.totalMinutes)}
              </p>
            </div>
          </Card>

          <Card variant="surface" padding="md" className="flex flex-col justify-between gap-4">
            <div className="flex items-center justify-between gap-2">
              <Activity className="size-4 text-[var(--accent-primary)]" aria-hidden="true" />
              <Badge tone="accent">Volume</Badge>
            </div>
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--text-secondary)]">
                Words Read
              </p>
              <p className="mt-1 font-editorial text-[length:var(--step-3)] font-medium text-[var(--accent-primary)] tabular-nums leading-tight">
                {stats.totalWords.toLocaleString()}
              </p>
            </div>
          </Card>

          <Card variant="surface" padding="md" className="flex flex-col justify-between gap-4">
            <div className="flex items-center justify-between gap-2">
              <Gauge className="size-4 text-[var(--accent-sage)]" aria-hidden="true" />
              <Badge tone="sage">Pace</Badge>
            </div>
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--text-secondary)]">
                Average Pace
              </p>
              <p className="mt-1 font-editorial text-[length:var(--step-3)] font-medium text-[var(--text-primary)] tabular-nums leading-tight">
                {avgWpm}{" "}
                <span className="font-mono text-xs text-[var(--text-secondary)]">WPM</span>
              </p>
            </div>
          </Card>

          <Card variant="surface" padding="md" className="flex flex-col justify-between gap-4">
            <div className="flex items-center justify-between gap-2">
              <Target className="size-4 text-[var(--accent-primary)]" aria-hidden="true" />
              <Badge tone="neutral">{dailyGoalMinutes}m goal</Badge>
            </div>
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--text-secondary)]">
                Goal Compliance
              </p>
              <p className="mt-1 font-editorial text-[length:var(--step-3)] font-medium text-[var(--text-primary)] tabular-nums leading-tight">
                {goalSummary.compliancePct}%
              </p>
              <p className="mt-1 font-mono text-[11px] text-[var(--text-secondary)] tabular-nums">
                {goalSummary.goalMetDays} / {goalSummary.activeDays} active days
              </p>
            </div>
          </Card>

          <Card variant="surface" padding="md" className="flex flex-col justify-between gap-4">
            <div className="flex items-center justify-between gap-2">
              <Flame className="size-4 text-[var(--accent-sage)]" aria-hidden="true" />
              <Badge tone="sage">{RANGE_LABELS[range]}</Badge>
            </div>
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--text-secondary)]">
                Active Day Avg
              </p>
              <p className="mt-1 font-editorial text-[length:var(--step-3)] font-medium text-[var(--text-primary)] tabular-nums leading-tight">
                {goalSummary.avgMinutesPerActiveDay} min
              </p>
              <p className="mt-1 font-mono text-[11px] text-[var(--text-secondary)] tabular-nums">
                Across {goalSummary.activeDays} days
              </p>
            </div>
          </Card>

          <Card variant="surface" padding="md" className="flex flex-col justify-between gap-4">
            <div className="flex items-center justify-between gap-2">
              <Award className="size-4 text-[var(--ochre)]" aria-hidden="true" />
              <Badge tone="ochre">Peak</Badge>
            </div>
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--text-secondary)]">
                Best Session Day
              </p>
              <p className="mt-1 font-editorial text-[length:var(--step-3)] font-medium text-[var(--text-primary)] tabular-nums leading-tight">
                {goalSummary.bestDay ? `${goalSummary.bestDay.minutes} min` : "0 min"}
              </p>
              <p className="mt-1 font-mono text-[11px] text-[var(--text-secondary)] tabular-nums">
                {goalSummary.bestDay ? goalSummary.bestDay.date : "No sessions in range"}
              </p>
            </div>
          </Card>
        </div>
      </section>

      {/* Reading Activity Heatmap */}
      <ActivityHeatmap sessionsByDate={sessionsByDate} />

      {/* Pages/Minutes Monthly Chart & Genre Breakdown */}
      <ChronicleCharts
        year={selectedYear}
        monthlySeries={monthlySeries}
        genreBreakdown={genreBreakdown}
        totalBooksCount={enrichedBooks.length}
      />

      {/* Editorial Shareable Reader Snapshot */}
      <ReaderSnapshotCard
        year={selectedYear}
        readerName={readerName}
        booksCompleted={challenge.completedCount}
        yearlyGoalBooks={challenge.goalBooks}
        estimatedPages={yearSnapshotStats.estimatedPages}
        totalMinutes={yearSnapshotStats.totalMinutes}
        activeDays={yearSnapshotStats.activeDays}
        currentStreak={stats.currentStreak}
        topGenre={genreBreakdown[0]?.genre ?? null}
        featuredBooks={yearSnapshotStats.featuredFinished}
      />

      {/* Recent Reading Sessions Ledger */}
      <Card variant="elevated">
        <CardHeader className="pb-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <BookOpen
                  className="size-4 text-[var(--accent-primary)] shrink-0"
                  aria-hidden="true"
                />
                <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--text-secondary)]">
                  Session Ledger
                </span>
              </div>
              <CardTitle as="h2" className="text-[length:var(--step-2)]">
                Recent Reading Sessions
              </CardTitle>
              <CardDescription>
                Your latest logged reading blocks across the Reader and Focus Studio.
              </CardDescription>
            </div>

            <Link href="/studio" className="self-start sm:self-auto">
              <Button variant="standard" size="sm" icon={<Timer />}>
                Log in Focus Studio
              </Button>
            </Link>
          </div>
        </CardHeader>

        <CardContent>
          {recentSessions.length === 0 ? (
            <EmptyState
              sentence="No reading sessions recorded yet. Start a timed sprint or open a volume to build your Chronicle."
              action={
                <Link href="/studio">
                  <Button variant="strong" icon={<Timer />}>
                    Start Reading Session
                  </Button>
                </Link>
              }
            />
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {recentSessions.map((session) => {
                const estPages = estimateSessionPages(
                  session.words_read,
                  session.duration_minutes
                );
                const startDate = new Date(session.start_time);
                const relativeTime = Number.isNaN(startDate.getTime())
                  ? session.session_date
                  : formatDistanceToNow(startDate, { addSuffix: true });

                return (
                  <div
                    key={session.id}
                    className="py-3.5 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <Link
                        href={`/book/${session.book_id}`}
                        className="w-11 shrink-0 rounded-[var(--r-1)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
                        aria-label={`Open dossier for ${session.bookTitle}`}
                      >
                        <BookCover
                          title={session.bookTitle}
                          author={session.bookAuthor}
                          coverUrl={session.bookCoverUrl}
                          size="sm"
                          interactive
                        />
                      </Link>

                      <div className="min-w-0 space-y-1">
                        <Link
                          href={`/book/${session.book_id}`}
                          className="font-editorial text-[length:var(--step-1)] font-medium text-[var(--text-primary)] hover:text-[var(--accent-primary)] transition-colors line-clamp-1"
                        >
                          {session.bookTitle}
                        </Link>
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[var(--text-secondary)]">
                          {session.chapter_name ? (
                            <span className="truncate max-w-[34ch]">
                              {session.chapter_name}
                            </span>
                          ) : session.bookAuthor ? (
                            <span className="truncate max-w-[30ch]">
                              {session.bookAuthor}
                            </span>
                          ) : null}
                          <span className="font-mono text-[11px] tabular-nums">
                            {session.session_date} ({relativeTime})
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2.5 shrink-0 pl-14 sm:pl-0">
                      <div className="flex items-center gap-2">
                        <Badge tone="accent" size="md">
                          {session.duration_minutes} min
                        </Badge>
                        <Badge tone="neutral" size="md">
                          {session.words_read > 0
                            ? `${session.words_read.toLocaleString()} words`
                            : `~${estPages} pp`}
                        </Badge>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <Link href={`/book/${session.book_id}`}>
                          <Button variant="quiet" size="sm" icon={<ArrowUpRight />}>
                            Dossier
                          </Button>
                        </Link>
                        <Link href={`/studio?bookId=${session.book_id}`}>
                          <Button variant="standard" size="sm">
                            Studio
                          </Button>
                        </Link>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

import { format, startOfWeek, addDays, subWeeks } from "date-fns";

export interface ChronicleSessionInput {
  session_date?: string | null;
  start_time?: string | null;
  duration_minutes?: number | null;
  words_read?: number | null;
}

export interface MonthlyPagesDatum {
  month: string;
  monthIndex: number;
  pages: number;
  minutes: number;
  sessionsCount: number;
}

export interface GenreBookInput {
  tags?: Array<{ name?: string | null } | string> | null;
  genre?: string | null;
  dossierGenre?: string | null;
}

export interface GenreBreakdownEntry {
  genre: string;
  count: number;
  percentage: number;
}

export interface YearlyChallengeBookInput {
  status?: string | null;
  effectiveStatus?: string | null;
  dnf?: boolean | null;
  completed_at?: string | null;
  last_read_at?: string | null;
}

export interface YearlyChallengeSummary {
  completedCount: number;
  readingCount: number;
  goalBooks: number;
  percentage: number;
  remaining: number;
}

export interface ReaderSnapshotBook {
  title: string;
  author?: string | null;
}

export interface ReaderSnapshotSummary {
  year: number;
  readerName?: string | null;
  booksCompleted: number;
  yearlyGoalBooks?: number | null;
  estimatedPages: number;
  totalMinutes: number;
  activeDays: number;
  currentStreak?: number;
  topGenre?: string | null;
  featuredBooks?: ReaderSnapshotBook[];
}

export type HeatmapIntensityLevel = 0 | 1 | 2 | 3 | 4;

export interface HeatmapDayCell {
  date: string;
  minutes: number;
  level: HeatmapIntensityLevel;
  isFuture: boolean;
  weekdayIndex: number;
}

export interface HeatmapWeekColumn {
  weekIndex: number;
  monthLabel: string | null;
  days: HeatmapDayCell[];
}

const MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

export const YEARLY_GOAL_STORAGE_KEY = "pageturn-yearly-book-goal";
export const DEFAULT_YEARLY_BOOK_GOAL = 24;

function parseSessionYearAndMonth(
  sessionDate?: string | null,
  startTime?: string | null
): { year: number; monthIndex: number } | null {
  if (typeof sessionDate === "string") {
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(sessionDate.trim());
    if (match) {
      const year = Number(match[1]);
      const monthIndex = Number(match[2]) - 1;
      if (Number.isInteger(year) && monthIndex >= 0 && monthIndex <= 11) {
        return { year, monthIndex };
      }
    }
  }

  if (typeof startTime === "string" && startTime.trim()) {
    const parsed = new Date(startTime);
    if (!Number.isNaN(parsed.getTime())) {
      return {
        year: parsed.getFullYear(),
        monthIndex: parsed.getMonth(),
      };
    }
  }

  return null;
}

function parseTimestampYear(value?: string | null): number | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  const isoPrefix = /^(\d{4})-\d{2}-\d{2}/.exec(trimmed);
  if (isoPrefix) {
    const year = Number(isoPrefix[1]);
    return Number.isInteger(year) ? year : null;
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.getFullYear();
}

export function estimateSessionPages(
  wordsRead?: number | null,
  durationMinutes?: number | null
): number {
  const safeWords = Math.max(0, Number(wordsRead) || 0);
  const safeMinutes = Math.max(0, Number(durationMinutes) || 0);
  return Math.round((safeWords || safeMinutes * 35) / 250);
}

export function buildMonthlyPagesSeries(
  sessions: ChronicleSessionInput[],
  year: number
): MonthlyPagesDatum[] {
  const buckets = MONTH_NAMES.map((month, monthIndex) => ({
    month,
    monthIndex,
    effectiveWords: 0,
    minutes: 0,
    sessionsCount: 0,
  }));

  if (!Array.isArray(sessions) || !Number.isInteger(year)) {
    return buckets.map(({ month, monthIndex, minutes, sessionsCount }) => ({
      month,
      monthIndex,
      pages: 0,
      minutes,
      sessionsCount,
    }));
  }

  for (const session of sessions) {
    const ym = parseSessionYearAndMonth(session.session_date, session.start_time);
    if (!ym || ym.year !== year) continue;

    const bucket = buckets[ym.monthIndex];
    if (!bucket) continue;

    const mins = Math.max(0, Math.round(Number(session.duration_minutes) || 0));
    const words = Math.max(0, Math.round(Number(session.words_read) || 0));
    const effectiveWords = words || mins * 35;

    bucket.minutes += mins;
    bucket.effectiveWords += effectiveWords;
    bucket.sessionsCount += 1;
  }

  return buckets.map(({ month, monthIndex, effectiveWords, minutes, sessionsCount }) => ({
    month,
    monthIndex,
    pages: Math.round(effectiveWords / 250),
    minutes,
    sessionsCount,
  }));
}

export function buildGenreBreakdown(books: GenreBookInput[]): GenreBreakdownEntry[] {
  if (!Array.isArray(books) || books.length === 0) {
    return [];
  }

  const genreCounts = new Map<string, { label: string; count: number }>();

  for (const book of books) {
    const uniquePerBook = new Map<string, string>();

    const dossierGenre = (book.genre ?? book.dossierGenre ?? "").trim();
    if (dossierGenre) {
      uniquePerBook.set(dossierGenre.toLowerCase(), dossierGenre);
    }

    if (Array.isArray(book.tags)) {
      for (const rawTag of book.tags) {
        const tagName =
          typeof rawTag === "string"
            ? rawTag.trim()
            : typeof rawTag?.name === "string"
              ? rawTag.name.trim()
              : "";
        if (tagName) {
          const key = tagName.toLowerCase();
          if (!uniquePerBook.has(key)) {
            uniquePerBook.set(key, tagName);
          }
        }
      }
    }

    if (uniquePerBook.size === 0) {
      uniquePerBook.set("general literature", "General Literature");
    }

    for (const [key, label] of uniquePerBook.entries()) {
      const existing = genreCounts.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        genreCounts.set(key, { label, count: 1 });
      }
    }
  }

  const totalAssignments = Array.from(genreCounts.values()).reduce(
    (sum, item) => sum + item.count,
    0
  );

  return Array.from(genreCounts.values())
    .sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      const aFallback = a.label === "General Literature" || a.label === "Untagged";
      const bFallback = b.label === "General Literature" || b.label === "Untagged";
      if (aFallback !== bFallback) return aFallback ? 1 : -1;
      return a.label.localeCompare(b.label);
    })
    .map((item) => ({
      genre: item.label,
      count: item.count,
      percentage: totalAssignments > 0 ? Math.round((item.count / totalAssignments) * 100) : 0,
    }));
}

export function computeYearlyChallenge(
  books: YearlyChallengeBookInput[],
  targetYear: number,
  goalBooks: number = DEFAULT_YEARLY_BOOK_GOAL
): YearlyChallengeSummary {
  const safeGoal = Math.max(
    1,
    Math.round(Number.isFinite(goalBooks) && goalBooks > 0 ? goalBooks : DEFAULT_YEARLY_BOOK_GOAL)
  );

  if (!Array.isArray(books) || books.length === 0) {
    return {
      completedCount: 0,
      readingCount: 0,
      goalBooks: safeGoal,
      percentage: 0,
      remaining: safeGoal,
    };
  }

  let completedCount = 0;
  let readingCount = 0;

  for (const book of books) {
    const resolvedStatus = book.dnf
      ? "dnf"
      : (book.effectiveStatus ?? book.status ?? "reading");

    if (resolvedStatus === "reading") {
      readingCount += 1;
      continue;
    }

    if (resolvedStatus === "completed") {
      const completionYear =
        parseTimestampYear(book.completed_at) ?? parseTimestampYear(book.last_read_at);
      if (completionYear === targetYear) {
        completedCount += 1;
      }
    }
  }

  const percentage = Math.min(100, Math.round((completedCount / safeGoal) * 100));
  const remaining = Math.max(0, safeGoal - completedCount);

  return {
    completedCount,
    readingCount,
    goalBooks: safeGoal,
    percentage,
    remaining,
  };
}

export function formatHoursMinutes(totalMinutes: number): string {
  const safeMinutes = Math.max(0, Math.round(Number(totalMinutes) || 0));
  if (safeMinutes === 0) return "0m";
  if (safeMinutes < 60) return `${safeMinutes}m`;
  const hours = Math.floor(safeMinutes / 60);
  const mins = safeMinutes % 60;
  return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
}

export function formatReaderSnapshotText(summary: ReaderSnapshotSummary): string {
  const lines: string[] = [`PageTurn Reader Snapshot (${summary.year})`];
  if (summary.readerName && summary.readerName.trim()) {
    lines.push(`Reader: ${summary.readerName.trim()}`);
  }
  lines.push("");

  const goalSuffix =
    summary.yearlyGoalBooks && summary.yearlyGoalBooks > 0
      ? ` / ${summary.yearlyGoalBooks}`
      : "";
  lines.push(`- Books Finished: ${summary.booksCompleted}${goalSuffix}`);
  lines.push(`- Estimated Pages: ${summary.estimatedPages.toLocaleString("en-US")}`);
  lines.push(`- Time Read: ${formatHoursMinutes(summary.totalMinutes)}`);
  lines.push(`- Active Reading Days: ${summary.activeDays}`);

  if (summary.currentStreak && summary.currentStreak > 0) {
    lines.push(`- Current Streak: ${summary.currentStreak} days`);
  }
  if (summary.topGenre && summary.topGenre.trim()) {
    lines.push(`- Top Genre: ${summary.topGenre.trim()}`);
  }

  const featured = (summary.featuredBooks ?? []).slice(0, 3);
  if (featured.length > 0) {
    lines.push("");
    lines.push("Featured Finished Volumes:");
    for (const book of featured) {
      const author = book.author && book.author.trim() ? ` by ${book.author.trim()}` : "";
      lines.push(`- ${book.title}${author}`);
    }
  }

  return lines.join("\n");
}

function escapeXml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function truncateText(value: string, maxLength: number): string {
  const clean = value.trim();
  if (clean.length <= maxLength) return clean;
  return `${clean.slice(0, Math.max(1, maxLength - 3)).trimEnd()}...`;
}

export function buildReaderSnapshotSvg(summary: ReaderSnapshotSummary): string {
  const width = 840;
  const height = 490;
  const featured = (summary.featuredBooks ?? []).slice(0, 3);
  const topGenre = summary.topGenre?.trim() || "General Literature";
  const readerLine = summary.readerName?.trim()
    ? `CURATED FOR ${truncateText(summary.readerName, 36).toUpperCase()}`
    : "THE CHRONICLE EDITION";
  const booksRatio =
    summary.yearlyGoalBooks && summary.yearlyGoalBooks > 0
      ? `${summary.booksCompleted} / ${summary.yearlyGoalBooks}`
      : String(summary.booksCompleted);

  const featuredMarkup =
    featured.length > 0
      ? featured
          .map((book, idx) => {
            const x = 48 + idx * 252;
            const safeTitle = escapeXml(truncateText(book.title || "Untitled", 28));
            const safeAuthor = escapeXml(
              truncateText(book.author?.trim() || "Unattributed", 28)
            );
            return `
    <g transform="translate(${x}, 322)">
      <rect x="0" y="0" width="236" height="106" rx="10" fill="#FAF8F5" stroke="#E6E1D8" stroke-width="1"/>
      <rect x="0" y="0" width="6" height="106" rx="3" fill="#9E3B2E"/>
      <text x="20" y="34" font-family="Georgia, 'Times New Roman', serif" font-size="17" font-weight="600" fill="#1A1918">${safeTitle}</text>
      <text x="20" y="58" font-family="'Plus Jakarta Sans', system-ui, sans-serif" font-size="13" fill="#5C5852">${safeAuthor}</text>
      <text x="20" y="86" font-family="'JetBrains Mono', monospace" font-size="10" letter-spacing="1.4" fill="#4A6B5D">FINISHED VOLUME</text>
    </g>`;
          })
          .join("")
      : `
    <g transform="translate(48, 322)">
      <rect x="0" y="0" width="744" height="106" rx="10" fill="#FAF8F5" stroke="#E6E1D8" stroke-width="1"/>
      <text x="24" y="50" font-family="Georgia, 'Times New Roman', serif" font-size="18" fill="#1A1918">Every quiet page adds to your personal canon.</text>
      <text x="24" y="76" font-family="'Plus Jakarta Sans', system-ui, sans-serif" font-size="13" fill="#5C5852">Mark finished books in your library to feature them on your year-end card.</text>
    </g>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeXml(`PageTurn ${summary.year} Reader Snapshot`)}">
  <rect width="${width}" height="${height}" fill="#FAF8F5"/>
  <rect x="20" y="20" width="${width - 40}" height="${height - 40}" rx="18" fill="#FFFFFF" stroke="#E6E1D8" stroke-width="1.5"/>
  <rect x="20" y="20" width="${width - 40}" height="8" rx="4" fill="#9E3B2E"/>

  <text x="48" y="68" font-family="'JetBrains Mono', monospace" font-size="11" letter-spacing="2" fill="#9E3B2E">${escapeXml(readerLine)}</text>
  <text x="48" y="106" font-family="Georgia, 'Times New Roman', serif" font-size="34" font-weight="600" fill="#1A1918">Reader Snapshot ${summary.year}</text>
  <rect x="614" y="64" width="178" height="32" rx="16" fill="#F2EFE9" stroke="#E6E1D8" stroke-width="1"/>
  <text x="703" y="84" text-anchor="middle" font-family="'JetBrains Mono', monospace" font-size="11" fill="#4A6B5D">${escapeXml(truncateText(topGenre, 22))}</text>

  <line x1="48" y1="132" x2="792" y2="132" stroke="#E6E1D8" stroke-width="1"/>

  <g transform="translate(48, 158)">
    <rect x="0" y="0" width="174" height="114" rx="12" fill="#F2EFE9" stroke="#E6E1D8" stroke-width="1"/>
    <text x="18" y="30" font-family="'JetBrains Mono', monospace" font-size="10" letter-spacing="1.5" fill="#5C5852">BOOKS FINISHED</text>
    <text x="18" y="76" font-family="Georgia, 'Times New Roman', serif" font-size="34" font-weight="600" fill="#9E3B2E">${escapeXml(booksRatio)}</text>
    <text x="18" y="98" font-family="'Plus Jakarta Sans', system-ui, sans-serif" font-size="12" fill="#5C5852">volumes in ${summary.year}</text>
  </g>

  <g transform="translate(238, 158)">
    <rect x="0" y="0" width="174" height="114" rx="12" fill="#F2EFE9" stroke="#E6E1D8" stroke-width="1"/>
    <text x="18" y="30" font-family="'JetBrains Mono', monospace" font-size="10" letter-spacing="1.5" fill="#5C5852">PAGES ESTIMATED</text>
    <text x="18" y="76" font-family="Georgia, 'Times New Roman', serif" font-size="34" font-weight="600" fill="#1A1918">${escapeXml(summary.estimatedPages.toLocaleString("en-US"))}</text>
    <text x="18" y="98" font-family="'Plus Jakarta Sans', system-ui, sans-serif" font-size="12" fill="#5C5852">approx. 250 words/pg</text>
  </g>

  <g transform="translate(428, 158)">
    <rect x="0" y="0" width="174" height="114" rx="12" fill="#F2EFE9" stroke="#E6E1D8" stroke-width="1"/>
    <text x="18" y="30" font-family="'JetBrains Mono', monospace" font-size="10" letter-spacing="1.5" fill="#5C5852">TIME READING</text>
    <text x="18" y="76" font-family="Georgia, 'Times New Roman', serif" font-size="34" font-weight="600" fill="#1A1918">${escapeXml(formatHoursMinutes(summary.totalMinutes))}</text>
    <text x="18" y="98" font-family="'Plus Jakarta Sans', system-ui, sans-serif" font-size="12" fill="#5C5852">focused studio hours</text>
  </g>

  <g transform="translate(618, 158)">
    <rect x="0" y="0" width="174" height="114" rx="12" fill="#F2EFE9" stroke="#E6E1D8" stroke-width="1"/>
    <text x="18" y="30" font-family="'JetBrains Mono', monospace" font-size="10" letter-spacing="1.5" fill="#5C5852">ACTIVE DAYS</text>
    <text x="18" y="76" font-family="Georgia, 'Times New Roman', serif" font-size="34" font-weight="600" fill="#4A6B5D">${summary.activeDays}</text>
    <text x="18" y="98" font-family="'Plus Jakarta Sans', system-ui, sans-serif" font-size="12" fill="#5C5852">calendar days logged</text>
  </g>

  <text x="48" y="306" font-family="'JetBrains Mono', monospace" font-size="11" letter-spacing="1.8" fill="#5C5852">RECENTLY COMPLETED</text>
  ${featuredMarkup}

  <text x="48" y="454" font-family="'JetBrains Mono', monospace" font-size="11" fill="#5C5852">PAGETURN READING STUDIO</text>
  <text x="792" y="454" text-anchor="end" font-family="'JetBrains Mono', monospace" font-size="11" fill="#5C5852">CHRONICLE EXPORT</text>
</svg>`;
}

export function getHeatmapIntensityLevel(minutes: number): HeatmapIntensityLevel {
  if (minutes <= 0) return 0;
  if (minutes <= 15) return 1;
  if (minutes <= 30) return 2;
  if (minutes <= 60) return 3;
  return 4;
}

export function buildHeatmapWeeks(
  sessionsByDate: Record<string, number>,
  weeksCount: number = 52,
  referenceDate: Date = new Date()
): HeatmapWeekColumn[] {
  const safeWeeks = Math.max(1, Math.min(53, Math.round(weeksCount)));
  const today = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );
  const currentWeekStart = startOfWeek(today, { weekStartsOn: 0 });
  const firstWeekStart = subWeeks(currentWeekStart, safeWeeks - 1);

  const columns: HeatmapWeekColumn[] = [];
  let lastLabeledMonth = -1;
  let lastLabelWeekIndex = -10;

  for (let w = 0; w < safeWeeks; w += 1) {
    const weekStart = addDays(firstWeekStart, w * 7);
    const days: HeatmapDayCell[] = [];

    for (let d = 0; d < 7; d += 1) {
      const cellDate = addDays(weekStart, d);
      const dateStr = format(cellDate, "yyyy-MM-dd");
      const isFuture = cellDate.getTime() > today.getTime();
      const minutes = isFuture ? 0 : Math.max(0, Math.round(sessionsByDate[dateStr] || 0));

      days.push({
        date: dateStr,
        minutes,
        level: getHeatmapIntensityLevel(minutes),
        isFuture,
        weekdayIndex: d,
      });
    }

    const monthAnchor = weekStart;
    const monthNum = monthAnchor.getMonth();
    let monthLabel: string | null = null;
    if (monthNum !== lastLabeledMonth) {
      if (w - lastLabelWeekIndex >= 2 || w === 0) {
        monthLabel = MONTH_NAMES[monthNum] ?? null;
        lastLabelWeekIndex = w;
      }
      lastLabeledMonth = monthNum;
    }

    columns.push({
      weekIndex: w,
      monthLabel,
      days,
    });
  }

  return columns;
}

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  buildGenreBreakdown,
  buildHeatmapWeeks,
  buildMonthlyPagesSeries,
  buildReaderSnapshotSvg,
  computeYearlyChallenge,
  estimateSessionPages,
  formatHoursMinutes,
  formatReaderSnapshotText,
  getHeatmapIntensityLevel,
} from "../src/lib/chronicle-helpers";

describe("Chronicle helpers", () => {
  it("estimates pages cleanly from word count or time fallback", () => {
    assert.equal(estimateSessionPages(1000, 20), 4);
    assert.equal(estimateSessionPages(0, 30), 4); // 30 * 35 / 250 = 4.2 -> 4
    assert.equal(estimateSessionPages(null, 15), 2); // 15 * 35 / 250 = 2.1 -> 2
    assert.equal(estimateSessionPages(0, 0), 0);
  });

  it("builds 12-month pages and minutes series filtered to target year", () => {
    const series = buildMonthlyPagesSeries(
      [
        { session_date: "2026-01-12", duration_minutes: 30, words_read: 1250 }, // 5 pages
        { session_date: "2026-01-20", duration_minutes: 20, words_read: 0 }, // 700 words
        { session_date: "2026-06-05", duration_minutes: 45, words_read: 2000 }, // 8 pages
        { session_date: "2025-12-30", duration_minutes: 60, words_read: 3000 }, // excluded year
      ],
      2026
    );

    assert.equal(series.length, 12);
    assert.equal(series[0].month, "Jan");
    assert.equal(series[0].minutes, 50);
    assert.equal(series[0].sessionsCount, 2);
    // (1250 + 20 * 35) / 250 = 1950 / 250 = 7.8 -> 8 pages
    assert.equal(series[0].pages, 8);

    assert.equal(series[5].month, "Jun");
    assert.equal(series[5].pages, 8);
    assert.equal(series[5].minutes, 45);
    assert.equal(series[5].sessionsCount, 1);

    assert.equal(series[11].month, "Dec");
    assert.equal(series[11].pages, 0);
    assert.equal(series[11].minutes, 0);
    assert.equal(series[11].sessionsCount, 0);
  });

  it("combines dossier genres and Supabase tags with deduplication and fallback", () => {
    const breakdown = buildGenreBreakdown([
      {
        genre: "Literary Fiction",
        tags: [{ name: "literary fiction" }, { name: "Modernist" }],
      },
      {
        genre: null,
        tags: [{ name: "Modernist" }],
      },
      {
        genre: "",
        tags: [],
      },
      {
        dossierGenre: "Essays",
        tags: null,
      },
    ]);

    assert.equal(breakdown[0].genre, "Modernist");
    assert.equal(breakdown[0].count, 2);
    assert.equal(breakdown[0].percentage, 40);

    const genres = breakdown.map((entry) => entry.genre);
    assert.ok(genres.includes("Literary Fiction"));
    assert.ok(genres.includes("Essays"));
    assert.ok(genres.includes("General Literature"));
    assert.equal(breakdown.reduce((sum, item) => sum + item.count, 0), 5);
  });

  it("returns empty genre breakdown when library is empty", () => {
    assert.deepEqual(buildGenreBreakdown([]), []);
  });

  it("computes yearly challenge progress accurately including DNF exclusions", () => {
    const summary = computeYearlyChallenge(
      [
        { status: "completed", completed_at: "2026-02-14T10:00:00Z" },
        { status: "completed", completed_at: null, last_read_at: "2026-05-01T10:00:00Z" },
        { status: "completed", completed_at: "2025-11-20T10:00:00Z" },
        { status: "completed", effectiveStatus: "dnf", dnf: true, completed_at: "2026-03-01T00:00:00Z" },
        { status: "reading" },
        { status: "reading", dnf: true },
        { status: "plan_to_read" },
      ],
      2026,
      10
    );

    assert.equal(summary.completedCount, 2);
    assert.equal(summary.readingCount, 1);
    assert.equal(summary.goalBooks, 10);
    assert.equal(summary.percentage, 20);
    assert.equal(summary.remaining, 8);
  });

  it("caps challenge percentage at 100 and remaining at 0 when goal is surpassed", () => {
    const summary = computeYearlyChallenge(
      [
        { status: "completed", completed_at: "2026-01-10T00:00:00Z" },
        { status: "completed", completed_at: "2026-02-10T00:00:00Z" },
        { status: "completed", completed_at: "2026-03-10T00:00:00Z" },
      ],
      2026,
      2
    );

    assert.equal(summary.completedCount, 3);
    assert.equal(summary.percentage, 100);
    assert.equal(summary.remaining, 0);
  });

  it("formats durations cleanly", () => {
    assert.equal(formatHoursMinutes(0), "0m");
    assert.equal(formatHoursMinutes(42), "42m");
    assert.equal(formatHoursMinutes(120), "2h");
    assert.equal(formatHoursMinutes(145), "2h 25m");
  });

  it("formats Reader Snapshot text and SVG without em dashes, en dashes, or emojis", () => {
    const input = {
      year: 2026,
      readerName: "Elena Vance",
      booksCompleted: 14,
      yearlyGoalBooks: 24,
      estimatedPages: 4120,
      totalMinutes: 1945,
      activeDays: 78,
      currentStreak: 9,
      topGenre: "Speculative & Essays",
      featuredBooks: [
        { title: "Pride & Prejudice", author: "Jane Austen" },
        { title: "Invisible Cities", author: "Italo Calvino" },
      ],
    };

    const text = formatReaderSnapshotText(input);
    assert.match(text, /PageTurn Reader Snapshot \(2026\)/);
    assert.match(text, /Books Finished: 14 \/ 24/);
    assert.match(text, /Estimated Pages: 4,120/);
    assert.match(text, /Time Read: 32h 25m/);
    assert.match(text, /Pride & Prejudice by Jane Austen/);
    assert.equal(text.includes("\u2014"), false);
    assert.equal(text.includes("\u2013"), false);
    assert.equal(/\p{Extended_Pictographic}/u.test(text), false);

    const svg = buildReaderSnapshotSvg(input);
    assert.ok(svg.startsWith("<svg "));
    assert.ok(svg.includes("Pride &amp; Prejudice"));
    assert.ok(svg.includes("Speculative &amp; Essays"));
    assert.equal(svg.includes("\u2014"), false);
    assert.equal(svg.includes("\u2013"), false);
    assert.equal(/\p{Extended_Pictographic}/u.test(svg), false);
  });

  it("builds calendar-aligned heatmap weeks and intensity levels", () => {
    assert.equal(getHeatmapIntensityLevel(0), 0);
    assert.equal(getHeatmapIntensityLevel(10), 1);
    assert.equal(getHeatmapIntensityLevel(25), 2);
    assert.equal(getHeatmapIntensityLevel(50), 3);
    assert.equal(getHeatmapIntensityLevel(90), 4);

    // Reference Wednesday 2026-12-09 -> Sun..Wed are non-future, Thu..Sat are future
    const weeks = buildHeatmapWeeks(
      { "2026-12-07": 45, "2026-12-09": 75 },
      24,
      new Date(2026, 11, 9)
    );

    assert.equal(weeks.length, 24);
    const lastWeek = weeks[weeks.length - 1];
    assert.equal(lastWeek.days.length, 7);
    assert.equal(lastWeek.days[1].date, "2026-12-07");
    assert.equal(lastWeek.days[1].minutes, 45);
    assert.equal(lastWeek.days[1].level, 3);
    assert.equal(lastWeek.days[3].date, "2026-12-09");
    assert.equal(lastWeek.days[3].level, 4);
    assert.equal(lastWeek.days[3].isFuture, false);
    assert.equal(lastWeek.days[4].isFuture, true);
  });
});

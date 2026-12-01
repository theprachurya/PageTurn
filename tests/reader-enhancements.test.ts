import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_READER_SETTINGS,
  sanitizeReaderSettings,
} from "../src/lib/reader-settings";
import { formatQuoteCitation } from "../src/lib/export-markdown";
import { computeGoalSummary } from "../src/lib/reading-analytics";

describe("Reader Settings Sanitization", () => {
  it("clamps numeric bounds and preserves valid new display options", () => {
    const res = sanitizeReaderSettings({
      theme: "eink",
      fontSize: 999,
      lineHeight: 0.2,
      ttsRate: 5,
      spreadMode: "spread",
      pageWidth: "wide",
      readingRuler: true,
    });

    assert.equal(res.theme, "eink");
    assert.equal(res.fontSize, 200);
    assert.equal(res.lineHeight, 1.2);
    assert.equal(res.ttsRate, 2.0);
    assert.equal(res.spreadMode, "spread");
    assert.equal(res.pageWidth, "wide");
    assert.equal(res.readingRuler, true);
  });

  it("falls back safely on invalid enum values and NaN numbers", () => {
    const res = sanitizeReaderSettings({
      theme: "neon" as unknown as "light",
      fontSize: Number.NaN,
      spreadMode: "quad" as unknown as "single",
      pageWidth: "ultra" as unknown as "balanced",
    });

    assert.equal(res.theme, DEFAULT_READER_SETTINGS.theme);
    assert.equal(res.fontSize, DEFAULT_READER_SETTINGS.fontSize);
    assert.equal(res.spreadMode, DEFAULT_READER_SETTINGS.spreadMode);
    assert.equal(res.pageWidth, DEFAULT_READER_SETTINGS.pageWidth);
  });
});

describe("Quote Citation Formatting", () => {
  it("formats quote with author, book title, chapter, and note", () => {
    const out = formatQuoteCitation({
      text: "  All we have to decide is what to do with the time that is given us.  ",
      author: "J.R.R. Tolkien",
      title: "The Fellowship of the Ring",
      chapter: "Chapter II",
      note: "Core theme",
    });

    assert.equal(
      out,
      '> "All we have to decide is what to do with the time that is given us."\n— J.R.R. Tolkien, *The Fellowship of the Ring*, Chapter II\nNote: Core theme'
    );
  });

  it("returns empty string for whitespace-only selection", () => {
    assert.equal(formatQuoteCitation({ text: "   \n\t " }), "");
  });
});

describe("Reading Goal Compliance Analytics", () => {
  it("computes goal met days, compliance percentage, average, and peak day", () => {
    const summary = computeGoalSummary(
      [
        { date: "2026-11-01", minutes: 0, words: 0 },
        { date: "2026-11-02", minutes: 45, words: 6000 },
        { date: "2026-11-03", minutes: 75, words: 9000 },
        { date: "2026-11-04", minutes: 30, words: 3500 },
      ],
      45
    );

    assert.equal(summary.activeDays, 3);
    assert.equal(summary.goalMetDays, 2);
    assert.equal(summary.compliancePct, 67);
    assert.equal(summary.avgMinutesPerActiveDay, 50);
    assert.deepEqual(summary.bestDay, { date: "2026-11-03", minutes: 75, words: 9000 });
  });

  it("handles empty daily stats cleanly", () => {
    const summary = computeGoalSummary([], 60);
    assert.equal(summary.activeDays, 0);
    assert.equal(summary.compliancePct, 0);
    assert.equal(summary.bestDay, null);
  });
});

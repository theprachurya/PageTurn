export type ReaderTheme = "light" | "dark" | "sepia" | "eink";
export type ReaderFontFamily = "serif" | "sans-serif" | "dyslexic";
export type ReaderMode = "scrolled" | "paginated";
export type ReaderSpreadMode = "single" | "spread";
export type ReaderPageWidth = "narrow" | "balanced" | "wide";

export interface ReaderSettings {
  theme: ReaderTheme;
  fontSize: number;
  fontFamily: ReaderFontFamily;
  disablePublisherCSS: boolean;
  readingMode: ReaderMode;
  spreadMode: ReaderSpreadMode;
  pageWidth: ReaderPageWidth;
  readingRuler: boolean;
  lineHeight: number;
  ttsRate: number;
}

const STORAGE_KEY = "pageturn-reader-settings";

export const DEFAULT_READER_SETTINGS: ReaderSettings = {
  theme: "light",
  fontSize: 100,
  fontFamily: "serif",
  disablePublisherCSS: false,
  readingMode: "scrolled",
  spreadMode: "single",
  pageWidth: "balanced",
  readingRuler: false,
  lineHeight: 1.65,
  ttsRate: 1.0,
};

const VALID_THEMES = new Set<ReaderTheme>(["light", "dark", "sepia", "eink"]);
const VALID_FONTS = new Set<ReaderFontFamily>(["serif", "sans-serif", "dyslexic"]);
const VALID_MODES = new Set<ReaderMode>(["scrolled", "paginated"]);
const VALID_SPREADS = new Set<ReaderSpreadMode>(["single", "spread"]);
const VALID_WIDTHS = new Set<ReaderPageWidth>(["narrow", "balanced", "wide"]);

export function sanitizeReaderSettings(
  input: Partial<ReaderSettings> | null | undefined,
  base: ReaderSettings = DEFAULT_READER_SETTINGS
): ReaderSettings {
  const merged = { ...base, ...(input || {}) };
  const fontSize = Number.isFinite(merged.fontSize)
    ? Math.max(60, Math.min(200, Math.round(merged.fontSize)))
    : base.fontSize;
  const lineHeight = Number.isFinite(merged.lineHeight)
    ? Math.max(1.2, Math.min(2.4, Number(merged.lineHeight.toFixed(2))))
    : base.lineHeight;
  const ttsRate = Number.isFinite(merged.ttsRate)
    ? Math.max(0.5, Math.min(2.0, Number(merged.ttsRate.toFixed(2))))
    : base.ttsRate;

  return {
    theme: VALID_THEMES.has(merged.theme) ? merged.theme : base.theme,
    fontSize,
    fontFamily: VALID_FONTS.has(merged.fontFamily) ? merged.fontFamily : base.fontFamily,
    disablePublisherCSS: Boolean(merged.disablePublisherCSS),
    readingMode: VALID_MODES.has(merged.readingMode) ? merged.readingMode : base.readingMode,
    spreadMode: VALID_SPREADS.has(merged.spreadMode) ? merged.spreadMode : base.spreadMode,
    pageWidth: VALID_WIDTHS.has(merged.pageWidth) ? merged.pageWidth : base.pageWidth,
    readingRuler: Boolean(merged.readingRuler),
    lineHeight,
    ttsRate,
  };
}

export function getReaderSettings(): ReaderSettings {
  if (typeof window === "undefined") return DEFAULT_READER_SETTINGS;
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return DEFAULT_READER_SETTINGS;
    return sanitizeReaderSettings(JSON.parse(stored) as Partial<ReaderSettings>);
  } catch {
    return DEFAULT_READER_SETTINGS;
  }
}

export function saveReaderSettings(settings: Partial<ReaderSettings>): ReaderSettings {
  const current = getReaderSettings();
  const updated = sanitizeReaderSettings(settings, current);
  if (typeof window !== "undefined") {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  }
  return updated;
}

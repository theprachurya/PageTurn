"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  CloudOff,
  Highlighter,
  LineChart,
  RefreshCw,
  Type,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { BookCarousel, type CarouselSlideItem } from "@/components/books/book-carousel";
import { BookCover } from "@/components/books/book-cover";
import { ProgressRing } from "@/components/ui/progress-ring";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { cn } from "@/lib/utils";

interface SpecimenVolume {
  id: string;
  title: string;
  author: string;
  chapter: string;
  progress: number;
  page: number;
  pagesTotal: number;
  note: string;
  quote: string;
  body: string[];
}

const SPECIMEN_VOLUMES: SpecimenVolume[] = [
  {
    id: "frankenstein",
    title: "Frankenstein",
    author: "Mary Shelley",
    chapter: "Volume I, Chapter IV",
    progress: 34,
    page: 64,
    pagesTotal: 188,
    note: "Cross-reference Prometheus epigraph against Walton's opening letters.",
    quote: "Learn from me, if not by my precepts, at least by my example, how dangerous is the acquirement of knowledge.",
    body: [
      "Winter, spring, and summer passed away during my labours; but I did not watch the blossom or the expanding leaves, sights which before always yielded me supreme delight.",
      "I had worked hard for nearly two years, for the sole purpose of infusing life into an inanimate body. For this I had deprived myself of rest and health.",
    ],
  },
  {
    id: "meditations",
    title: "Meditations",
    author: "Marcus Aurelius",
    chapter: "Book IV, Section III",
    progress: 52,
    page: 102,
    pagesTotal: 196,
    note: "Highlighted passage on inward retreats; exported to commonplace Markdown.",
    quote: "Nowhere can a person find a quieter or more untroubled retreat than in their own soul.",
    body: [
      "Men seek retreats for themselves, houses in the country, sea-shores, and mountains; and thou too art wont to desire such things very much.",
      "Yet this is altogether a mark of the most common sort of men, for it is in thy power whenever thou shalt choose to retire into thyself.",
    ],
  },
  {
    id: "persuasion",
    title: "Persuasion",
    author: "Jane Austen",
    chapter: "Chapter X",
    progress: 68,
    page: 148,
    pagesTotal: 218,
    note: "Autumn walks near Winthrop; cadence shifts noticeably between chapters IX and X.",
    quote: "There was nothing to be done, but to wait with quiet patience for the evening's end.",
    body: [
      "Her pleasure in the walk must arise from the exercise and the day, from the view of the last smiles of the year upon the tawny leaves and withered hedges.",
      "Anne found amusement enough in repeating to herself some few of the thousand poetical descriptions extant of autumn.",
    ],
  },
  {
    id: "dubliners",
    title: "Dubliners",
    author: "James Joyce",
    chapter: "The Dead",
    progress: 89,
    page: 192,
    pagesTotal: 216,
    note: "Snow motif recurs across closing paragraphs before Gabriel looks west.",
    quote: "His soul swooned slowly as he heard the snow falling faintly through the universe.",
    body: [
      "A few light taps upon the pane made him turn to the window. It had begun to snow again.",
      "He watched sleepily the flakes, silver and dark, falling obliquely against the lamplight. The time had come for him to set out on his journey westward.",
    ],
  },
  {
    id: "walden",
    title: "Walden",
    author: "Henry David Thoreau",
    chapter: "Where I Lived, and What I Lived For",
    progress: 100,
    page: 254,
    pagesTotal: 254,
    note: "Completed edition with 14 highlights archived offline in IndexedDB.",
    quote: "I went to the woods because I wished to live deliberately, to front only the essential facts of life.",
    body: [
      "Morning is when I am awake and there is a dawn in me. Moral reform is the effort to throw off sleep.",
      "We must learn to reawaken and keep ourselves awake, not by mechanical aids, but by an infinite expectation of the dawn.",
    ],
  },
];

const CRAFT_PILLARS = [
  {
    id: "offline",
    title: "Offline EPUB Vault",
    summary: "Books cache locally in IndexedDB with a resilient replay queue when you reconnect.",
    metric: "100% readable offline",
    detail: "EPUB binaries, highlights, bookmarks, and reading positions queue locally and reconcile via timestamp conflict resolution.",
    icon: CloudOff,
  },
  {
    id: "sync",
    title: "Cross-Device Sync",
    summary: "CFI reading positions and progress sync smoothly across phone, tablet, and desktop.",
    metric: "Exact CFI tracking",
    detail: "Last-write-wins timestamp guards prevent stale tabs or delayed networks from overwriting newer chapters.",
    icon: RefreshCw,
  },
  {
    id: "marginalia",
    title: "Cross-Book Marginalia",
    summary: "Collect color-coded highlights, notes, and inline dictionary lookups into clean Markdown.",
    metric: "Instant Markdown export",
    detail: "Every highlight retains exact book, author, note context, and one-click citation formatting.",
    icon: Highlighter,
  },
  {
    id: "rhythm",
    title: "Reading Rhythm",
    summary: "Daily focus streaks, WPM pace telemetry, and quiet session logs without noisy gamification.",
    metric: "Active-time WPM",
    detail: "Idle-aware session logging measures real focused reading minutes and daily goal compliance.",
    icon: LineChart,
  },
] as const;

type SpecimenTheme = "light" | "sepia" | "dark" | "eink";
type SpecimenFont = "serif" | "sans" | "mono";

const SPECIMEN_THEMES: Record<
  SpecimenTheme,
  { label: string; bg: string; fg: string; muted: string; border: string; highlight: string }
> = {
  light: {
    label: "Daylight",
    bg: "#ffffff",
    fg: "#181512",
    muted: "#6b6359",
    border: "#e5ddd0",
    highlight: "rgba(250, 204, 21, 0.35)",
  },
  sepia: {
    label: "Paper",
    bg: "#f4ecd8",
    fg: "#433426",
    muted: "#7a6650",
    border: "#dfd1b4",
    highlight: "rgba(180, 120, 60, 0.24)",
  },
  dark: {
    label: "Nocturnal",
    bg: "#151311",
    fg: "#ede8df",
    muted: "#9b9184",
    border: "#2e2923",
    highlight: "rgba(228, 125, 93, 0.32)",
  },
  eink: {
    label: "E-Ink",
    bg: "#f5f5f2",
    fg: "#0c0c0c",
    muted: "#4f4f4b",
    border: "#c8c8c0",
    highlight: "rgba(20, 20, 20, 0.14)",
  },
};

export default function LandingPage() {
  const [selectedIdx, setSelectedIdx] = useState(2);
  const [flipDirection, setFlipDirection] = useState<"next" | "prev" | null>(null);
  const [specimenTheme, setSpecimenTheme] = useState<SpecimenTheme>("sepia");
  const [specimenFont, setSpecimenFont] = useState<SpecimenFont>("serif");
  const [specimenSize, setSpecimenSize] = useState<"sm" | "md" | "lg">("md");
  const [highlightActive, setHighlightActive] = useState(true);
  const [activePillar, setActivePillar] = useState<string>("offline");
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const stepSpecimen = (dir: -1 | 1) => {
    setFlipDirection(dir > 0 ? "next" : "prev");
    setSelectedIdx((prev) => (prev + dir + SPECIMEN_VOLUMES.length) % SPECIMEN_VOLUMES.length);
  };

  const selectSpecimen = (idx: number) => {
    if (idx === selectedIdx) return;
    setFlipDirection(idx > selectedIdx ? "next" : "prev");
    setSelectedIdx(idx);
  };

  const handleSignIn = async () => {
    setAuthError(null);
    if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
      setAuthError(
        "Supabase authentication is not configured in this environment. Use local configuration or check your environment variables."
      );
      return;
    }

    setSigningIn(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
        },
      });
      if (error) {
        setAuthError(error.message);
        setSigningIn(false);
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : "Could not start sign in.");
      setSigningIn(false);
    }
  };

  const activeVolume = SPECIMEN_VOLUMES[selectedIdx] || SPECIMEN_VOLUMES[0];
  const themeStyle = SPECIMEN_THEMES[specimenTheme];
  const currentPillar = CRAFT_PILLARS.find((p) => p.id === activePillar) || CRAFT_PILLARS[0];

  const carouselItems: CarouselSlideItem[] = SPECIMEN_VOLUMES.map((vol, idx) => {
    const isSelected = idx === selectedIdx;
    return {
      id: vol.id,
      label: vol.title,
      content: (
        <button
          type="button"
          onClick={() => selectSpecimen(idx)}
          data-snap-highlight="true"
          className={cn(
            "pt-book-card group w-full text-left flex flex-col rounded-2xl border bg-[var(--bg-surface)] p-3.5 shadow-[0_12px_32px_-22px_var(--shadow-color)] transition-all cursor-pointer",
            isSelected
              ? "border-[var(--accent-primary)] ring-1 ring-[var(--accent-primary)]"
              : "border-[var(--border-subtle)] hover:border-[var(--hairline-strong)]"
          )}
        >
          <div className="relative overflow-hidden rounded-r-[10px] rounded-l-[3px] shadow-[0_14px_26px_-14px_rgba(0,0,0,0.45)]">
            <BookCover
              title={vol.title}
              author={vol.author}
              showRibbon={vol.progress > 0 && vol.progress < 100}
            />
            <div className="absolute bottom-2.5 right-2.5 rounded-full border border-[var(--border-subtle)] bg-[color-mix(in_oklab,var(--bg-surface)_94%,transparent)] p-0.5 shadow-sm">
              <ProgressRing percentage={vol.progress} size={34} strokeWidth={3} />
            </div>
          </div>

          <div className="mt-3 flex flex-col gap-1">
            <h3 className="font-editorial text-base font-medium leading-snug text-[var(--text-primary)] group-hover:text-[var(--accent-primary)] transition-colors line-clamp-2">
              {vol.title}
            </h3>
            <p className="text-xs text-[var(--text-secondary)] truncate">{vol.author}</p>
            <div className="mt-2 pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between text-[11px] font-mono text-[var(--ink-3)]">
              <span>{vol.progress === 100 ? "Finished" : "Reading"}</span>
              <span className="tabular-nums">{vol.progress}%</span>
            </div>
          </div>
        </button>
      ),
    };
  });

  return (
    <div className="min-h-[100dvh] pt-paper-grain bg-[var(--bg-canvas)] text-[var(--text-primary)] overflow-x-clip">
      <main className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-12 py-7 sm:py-10 lg:py-12 space-y-14 lg:space-y-18">
        {/* Inline identity strip */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Link
            href="/"
            className="inline-flex min-h-11 items-center gap-3 rounded-[var(--r-2)] pr-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-[var(--r-2)] bg-[var(--accent-primary)] text-[var(--accent-ink)] font-editorial text-lg font-semibold shadow-sm">
              P
            </span>
            <span className="font-editorial text-xl font-medium tracking-tight text-[var(--text-primary)]">
              PageTurn
            </span>
          </Link>

          <nav aria-label="Account actions" className="flex flex-wrap items-center gap-1.5 sm:gap-2.5">
            <ThemeToggle variant="compact" />

            <Link
              href="/login"
              className="inline-flex min-h-10 sm:min-h-11 items-center justify-center rounded-[var(--r-2)] px-2.5 sm:px-3.5 py-2 text-xs sm:text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] transition-colors"
            >
              Sign In
            </Link>

            <Link
              href="/register"
              className="hidden sm:inline-flex min-h-11 items-center justify-center rounded-[var(--r-2)] border border-[var(--hairline-strong)] bg-[var(--bg-surface)] px-4 py-2 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors"
            >
              Create Account
            </Link>

            <button
              type="button"
              onClick={handleSignIn}
              disabled={signingIn}
              className="inline-flex min-h-10 sm:min-h-11 items-center gap-1.5 sm:gap-2 rounded-full bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] text-[var(--accent-ink)] px-3.5 sm:px-5 py-2 sm:py-2.5 text-xs sm:text-sm font-semibold transition-all cursor-pointer disabled:opacity-60"
            >
              <span>{signingIn ? "Connecting..." : "Open Library"}</span>
              <ArrowRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
            </button>
          </nav>
        </div>

        {/* Hero + Live Reader Specimen Split */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-5 space-y-6 pt-enter">
            <p className="inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-1.5 text-xs font-mono text-[var(--text-secondary)]">
              <BookOpen className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
              Personal EPUB Reading Studio
            </p>

            <h1 className="font-editorial text-4xl sm:text-5xl xl:text-[3.75rem] font-medium leading-[1.03] tracking-tight text-[var(--text-primary)]">
              A quiet, tactile home for <em className="italic text-[var(--accent-primary)]">every</em> book you keep.
            </h1>

            <p className="text-base sm:text-lg text-[var(--text-secondary)] leading-relaxed max-w-xl">
              Read EPUB editions offline, annotate passages across books, and pick up on the exact sentence across devices.
            </p>

            <div className="space-y-3 pt-1">
              <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3">
                <button
                  type="button"
                  onClick={handleSignIn}
                  disabled={signingIn}
                  className="inline-flex w-full sm:w-auto min-h-11 items-center justify-center gap-2.5 rounded-full bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] text-[var(--accent-ink)] px-6 py-3 text-sm font-semibold shadow-sm transition-all cursor-pointer disabled:opacity-60"
                >
                  <span>{signingIn ? "Signing in with Google..." : "Continue with Google"}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>

                <a
                  href="#specimen-carousel"
                  className="inline-flex w-full sm:w-auto min-h-11 items-center justify-center gap-2 rounded-full border border-[var(--hairline-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] text-[var(--text-primary)] px-5 py-3 text-sm font-medium transition-colors"
                >
                  Explore the Shelf
                </a>
              </div>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--text-secondary)]">
                <span>Or use email and password:</span>
                <div className="inline-flex items-center gap-2.5">
                  <Link
                    href="/login"
                    className="font-medium text-[var(--accent-primary)] hover:text-[var(--accent-hover)] underline-offset-4 hover:underline"
                  >
                    Sign In
                  </Link>
                  <span aria-hidden="true" className="text-[var(--ink-3)]">/</span>
                  <Link
                    href="/register"
                    className="font-medium text-[var(--accent-primary)] hover:text-[var(--accent-hover)] underline-offset-4 hover:underline"
                  >
                    Create Account
                  </Link>
                </div>
              </div>
            </div>

            {authError ? (
              <p role="alert" className="text-xs text-[var(--danger)] font-medium">
                {authError}
              </p>
            ) : null}

            <div className="pt-4 border-t border-[var(--border-subtle)] max-w-lg grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-2.5 pt-stagger">
              <div className="flex items-baseline justify-between gap-2 border-b border-[var(--border-subtle)]/60 pb-2">
                <span className="text-xs text-[var(--text-secondary)]">Reading Canvases</span>
                <span className="font-mono text-xs font-medium text-[var(--text-primary)] tabular-nums">4 stocks</span>
              </div>
              <div className="flex items-baseline justify-between gap-2 border-b border-[var(--border-subtle)]/60 pb-2">
                <span className="text-xs text-[var(--text-secondary)]">Local Storage</span>
                <span className="font-mono text-xs font-medium text-[var(--text-primary)]">IndexedDB Vault</span>
              </div>
              <div className="flex items-baseline justify-between gap-2 pb-1">
                <span className="text-xs text-[var(--text-secondary)]">Annotations</span>
                <span className="font-mono text-xs font-medium text-[var(--text-primary)]">Markdown Export</span>
              </div>
              <div className="flex items-baseline justify-between gap-2 pb-1">
                <span className="text-xs text-[var(--text-secondary)]">Position Sync</span>
                <span className="font-mono text-xs font-medium text-[var(--text-primary)]">EPUB CFI</span>
              </div>
            </div>
          </div>

          {/* Interactive Live Reader Specimen */}
          <div className="lg:col-span-7">
            <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-[0_12px_32px_-22px_var(--shadow-color)] p-4 sm:p-6 space-y-4">
              {/* Specimen Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--border-subtle)]">
                <div className="min-w-0">
                  <p className="text-xs font-mono text-[var(--ink-3)] truncate">
                    {activeVolume.chapter}
                  </p>
                  <p className="font-editorial text-lg font-medium text-[var(--text-primary)] truncate">
                    {activeVolume.title}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {(Object.keys(SPECIMEN_THEMES) as SpecimenTheme[]).map((key) => {
                    const active = specimenTheme === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setSpecimenTheme(key)}
                        className={cn(
                          "min-h-[30px] px-2.5 py-1 rounded-full text-xs font-medium border transition-colors cursor-pointer",
                          active
                            ? "bg-[var(--accent-primary)] text-[var(--accent-ink)] border-transparent"
                            : "bg-[var(--bg-canvas)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:text-[var(--text-primary)]"
                        )}
                      >
                        {SPECIMEN_THEMES[key].label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Simulated Physical Spread */}
              <div style={{ perspective: "1400px" }}>
                <div
                  key={activeVolume.id}
                  className={cn(
                    "rounded-2xl border p-6 sm:p-8 transition-colors duration-300 shadow-inner",
                    flipDirection === "next" && "page-turn-anim-next",
                    flipDirection === "prev" && "page-turn-anim-prev"
                  )}
                  style={{
                    backgroundColor: themeStyle.bg,
                    color: themeStyle.fg,
                    borderColor: themeStyle.border,
                  }}
                >
                  <div
                    className="flex items-center justify-between gap-2 text-[11px] font-mono uppercase tracking-[0.12em] mb-5"
                    style={{ color: themeStyle.muted }}
                  >
                    <span className="min-w-0 truncate">{activeVolume.author}</span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => stepSpecimen(-1)}
                        aria-label="Previous specimen volume"
                        className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border transition-opacity hover:opacity-80 cursor-pointer"
                        style={{ borderColor: themeStyle.border }}
                      >
                        <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <span className="tabular-nums px-1">
                        Page {activeVolume.page} / {activeVolume.pagesTotal}
                      </span>
                      <button
                        type="button"
                        onClick={() => stepSpecimen(1)}
                        aria-label="Next specimen volume"
                        className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border transition-opacity hover:opacity-80 cursor-pointer"
                        style={{ borderColor: themeStyle.border }}
                      >
                        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <div
                    className={cn(
                      "space-y-4 leading-relaxed transition-all duration-200",
                      specimenFont === "serif" && "font-editorial",
                      specimenFont === "sans" && "font-sans",
                      specimenFont === "mono" && "font-mono",
                      specimenSize === "sm" && "text-sm",
                      specimenSize === "md" && "text-base sm:text-[17px]",
                      specimenSize === "lg" && "text-lg sm:text-xl"
                    )}
                  >
                    <p>{activeVolume.body[0]}</p>
                    <p>
                      <mark
                        className="rounded px-1 py-0.5 transition-colors"
                        style={{
                          backgroundColor: highlightActive ? themeStyle.highlight : "transparent",
                          color: "inherit",
                        }}
                      >
                        {activeVolume.quote}
                      </mark>{" "}
                      {activeVolume.body[1].replace(activeVolume.quote, "").trim()}
                    </p>
                  </div>

                  {/* Inline specimen marginalia note */}
                  <div
                    className="mt-6 pt-4 border-t flex flex-wrap items-center justify-between gap-3 text-xs"
                    style={{ borderColor: themeStyle.border, color: themeStyle.muted }}
                  >
                    <span className="flex items-center gap-1.5">
                      <Highlighter className="h-3.5 w-3.5" aria-hidden="true" />
                      {activeVolume.note}
                    </span>
                    <span className="font-mono tabular-nums">{activeVolume.progress}% complete</span>
                  </div>
                </div>
              </div>

              {/* Typography & Highlight Interactive Controls */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex items-center gap-1.5">
                  <Type className="h-3.5 w-3.5 text-[var(--ink-3)] mr-1" aria-hidden="true" />
                  {(
                    [
                      { id: "serif" as const, label: "Serif" },
                      { id: "sans" as const, label: "Sans" },
                      { id: "mono" as const, label: "Mono" },
                    ] as const
                  ).map((font) => (
                    <button
                      key={font.id}
                      type="button"
                      onClick={() => setSpecimenFont(font.id)}
                      className={cn(
                        "min-h-[30px] px-2.5 py-1 rounded-lg text-xs border transition-colors cursor-pointer",
                        specimenFont === font.id
                          ? "bg-[var(--bg-subtle)] border-[var(--hairline-strong)] text-[var(--text-primary)] font-semibold"
                          : "border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      )}
                    >
                      {font.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <div className="inline-flex items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-0.5">
                    {(["sm", "md", "lg"] as const).map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => setSpecimenSize(sz)}
                        aria-label={`Font size ${sz}`}
                        className={cn(
                          "min-h-[28px] min-w-[30px] px-2.5 py-1 text-xs font-mono uppercase rounded-md transition-colors cursor-pointer",
                          specimenSize === sz
                            ? "bg-[var(--bg-surface)] text-[var(--text-primary)] font-semibold shadow-xs"
                            : "text-[var(--text-secondary)]"
                        )}
                      >
                        {sz}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => setHighlightActive((prev) => !prev)}
                    className={cn(
                      "min-h-[30px] inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs border transition-colors cursor-pointer",
                      highlightActive
                        ? "bg-[var(--accent-soft)] border-[var(--accent-primary)] text-[var(--accent-primary)] font-medium"
                        : "border-[var(--border-subtle)] text-[var(--text-secondary)]"
                    )}
                  >
                    <Check className="h-3 w-3" aria-hidden="true" />
                    Highlight
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Continuous Looping Book Carousel Showcase */}
        <section id="specimen-carousel" className="pt-2">
          <BookCarousel
            ariaLabel="Curated specimen shelf"
            title="Select a volume to inspect in the reader"
            subtitle="Swipe, drag, or use the controls to browse editions and preview their typography live above."
            items={carouselItems}
            variant="spotlight"
            loop={true}
            align="center"
            activeIndex={selectedIdx}
            onActiveIndexChange={selectSpecimen}
          />
        </section>

        {/* Interactive Craft Architecture Selector */}
        <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-[0_12px_32px_-22px_var(--shadow-color)] p-5 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div
            role="tablist"
            aria-label="Architecture capabilities"
            className="lg:col-span-5 flex flex-col gap-2"
            onKeyDown={(e) => {
              const currentIdx = CRAFT_PILLARS.findIndex((p) => p.id === activePillar);
              if (e.key === "ArrowDown" || e.key === "ArrowRight") {
                e.preventDefault();
                setActivePillar(CRAFT_PILLARS[(currentIdx + 1) % CRAFT_PILLARS.length].id);
              } else if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
                e.preventDefault();
                setActivePillar(
                  CRAFT_PILLARS[(currentIdx - 1 + CRAFT_PILLARS.length) % CRAFT_PILLARS.length].id
                );
              }
            }}
          >
            {CRAFT_PILLARS.map((pillar) => {
              const Icon = pillar.icon;
              const isSelected = activePillar === pillar.id;
              return (
                <button
                  key={pillar.id}
                  id={`pillar-tab-${pillar.id}`}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  aria-controls="craft-pillar-panel"
                  onClick={() => setActivePillar(pillar.id)}
                  className={cn(
                    "w-full text-left flex items-center gap-3.5 rounded-2xl p-3.5 border transition-all cursor-pointer",
                    isSelected
                      ? "bg-[var(--bg-subtle)] border-[var(--accent-primary)] shadow-xs"
                      : "border-transparent hover:bg-[var(--bg-subtle)]/60"
                  )}
                >
                  <div
                    className={cn(
                      "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors",
                      isSelected
                        ? "bg-[var(--accent-primary)] text-[var(--accent-ink)]"
                        : "bg-[var(--bg-canvas)] text-[var(--text-secondary)] border border-[var(--border-subtle)]"
                    )}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-medium text-sm text-[var(--text-primary)]">{pillar.title}</p>
                    <p className="text-xs text-[var(--text-secondary)] truncate">{pillar.metric}</p>
                  </div>
                </button>
              );
            })}
          </div>

          <div
            id="craft-pillar-panel"
            role="tabpanel"
            aria-labelledby={`pillar-tab-${currentPillar.id}`}
            className="lg:col-span-7 rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] p-6 sm:p-8 space-y-4"
          >
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-3 py-1 font-mono text-[11px] font-medium text-[var(--accent-primary)]">
              {currentPillar.metric}
            </span>
            <h2 className="font-editorial text-2xl sm:text-3xl font-medium text-[var(--text-primary)]">
              {currentPillar.title}
            </h2>
            <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed">
              {currentPillar.summary}
            </p>
            <p className="text-sm text-[var(--ink-3)] leading-relaxed pt-2 border-t border-[var(--border-subtle)]">
              {currentPillar.detail}
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                type="button"
                onClick={handleSignIn}
                disabled={signingIn}
                className="min-h-[32px] py-1.5 inline-flex items-center gap-2 text-sm font-semibold text-[var(--accent-primary)] hover:text-[var(--accent-hover)] transition-colors cursor-pointer"
              >
                <span>Start reading with your own EPUBs</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <Link
                href="/register"
                className="min-h-[32px] py-1.5 inline-flex items-center gap-1.5 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
              >
                <span>Or create an email account</span>
              </Link>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

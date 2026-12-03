"use client";

import { useState, useSyncExternalStore } from "react";
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  CloudOff,
  Highlighter,
  LineChart,
  Moon,
  RefreshCw,
  Sun,
  Type,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { BookCarousel, type CarouselSlideItem } from "@/components/books/book-carousel";
import { BookCover } from "@/components/books/book-cover";
import { ProgressRing } from "@/components/books/progress-ring";
import {
  applyColorScheme,
  getStoredColorScheme,
  subscribeColorScheme,
  type ColorSchemePreference,
} from "@/lib/theme";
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
    id: "atelier-paper",
    title: "Notes on Paper & Proportion",
    author: "Henrik Lind",
    chapter: "Section II: Margins",
    progress: 42,
    page: 74,
    pagesTotal: 176,
    note: "Compare classic 2:3 proportion ratios for wide spreads.",
    quote: "White space is not absence; it is the hinge on which attention turns.",
    body: [
      "Open a well-printed octavo and notice where the thumb rests. Good margins keep your fingers off the prose while giving the eye a calm threshold before each return.",
      "White space is not absence; it is the hinge on which attention turns. Tightening every corner only makes the reader tire sooner.",
    ],
  },
  {
    id: "cartography-north",
    title: "An Atlas of Forgotten Passes",
    author: "Mina Sato",
    chapter: "Chapter VII: Granite Ridge",
    progress: 81,
    page: 214,
    pagesTotal: 264,
    note: "Exported to Markdown study archive for autumn fieldwork.",
    quote: "Every route looks flat on linen until snow fills the contours.",
    body: [
      "Surveyors carried brass dividers in wool pouches so cold would not warp the joints. At dawn, shadow lines revealed every ridge that noon light flattened.",
      "Every route looks flat on linen until snow fills the contours. Only someone who walked the valley twice understood why the older trail curved south.",
    ],
  },
  {
    id: "letters-winter",
    title: "Letters From a Quiet Harbor",
    author: "Clara Vance",
    chapter: "Chapter IV: Tide Tables",
    progress: 64,
    page: 118,
    pagesTotal: 184,
    note: "Parallel passage on coastal fog and early instrument logs.",
    quote: "Nothing hurried ever wrote a sentence worth keeping past dusk.",
    body: [
      "The lantern stayed lit past midnight while the harbor settled into low water. Every ledger along the quay carried salt along its margins, yet the handwriting remained steady.",
      "Nothing hurried ever wrote a sentence worth keeping past dusk. We measured time not by bells, but by how long ink took to dry in damp air.",
    ],
  },
  {
    id: "sound-wood",
    title: "Resonance in Spruce & Maple",
    author: "Julian Mercer",
    chapter: "Chapter III: Seasoning",
    progress: 29,
    page: 52,
    pagesTotal: 180,
    note: "Check acoustic density benchmarks against Chapter I.",
    quote: "Patience enters the instrument years before the first string is wound.",
    body: [
      "In the drying loft above the workshop, boards waited through six winters with cedar spacers between each cut. No kiln could hurry the resin into stillness.",
      "Patience enters the instrument years before the first string is wound. Tap the grain lightly with a knuckle and you hear whether the tree grew in wind or shelter.",
    ],
  },
  {
    id: "night-observatory",
    title: "Chronicles of the Glass Dome",
    author: "Nadia Al-Mansoor",
    chapter: "Chapter IX: Meridian",
    progress: 100,
    page: 240,
    pagesTotal: 240,
    note: "Completed volume with 14 annotated passages synced offline.",
    quote: "Even glass remembers the warmth of the hand that polished its curve.",
    body: [
      "Long before motorized mounts, observers tracked faint stars with counterweights and brass gears oiled against frost. A single notebook captured forty nights of drift.",
      "Even glass remembers the warmth of the hand that polished its curve. When clouds rolled over the dome, they returned to their marginalia by lamplight.",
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
  const schemePref = useSyncExternalStore<ColorSchemePreference>(
    subscribeColorScheme,
    getStoredColorScheme,
    () => "system"
  );

  const stepSpecimen = (dir: -1 | 1) => {
    setFlipDirection(dir > 0 ? "next" : "prev");
    setSelectedIdx((prev) => (prev + dir + SPECIMEN_VOLUMES.length) % SPECIMEN_VOLUMES.length);
  };

  const selectSpecimen = (idx: number) => {
    if (idx === selectedIdx) return;
    setFlipDirection(idx > selectedIdx ? "next" : "prev");
    setSelectedIdx(idx);
  };

  const handleToggleScheme = () => {
    const isCurrentlyDark =
      schemePref === "dark" ||
      (schemePref === "system" &&
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-color-scheme: dark)").matches);
    const next: ColorSchemePreference = isCurrentlyDark ? "light" : "dark";
    applyColorScheme(next);
  };

  const handleSignIn = async () => {
    setSigningIn(true);
    setAuthError(null);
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
            "pt-book-card pt-surface group w-full text-left flex flex-col rounded-2xl p-3.5 transition-all cursor-pointer",
            isSelected
              ? "border-[var(--pt-accent)] ring-1 ring-[var(--pt-accent)]"
              : "hover:border-[var(--pt-border-strong)]"
          )}
        >
          <div className="relative overflow-hidden rounded-r-[10px] rounded-l-[3px] shadow-[0_14px_26px_-14px_rgba(0,0,0,0.45)]">
            <BookCover
              title={vol.title}
              author={vol.author}
              showRibbon={vol.progress > 0 && vol.progress < 100}
            />
            <div className="absolute bottom-2.5 right-2.5 rounded-full pt-glass p-0.5">
              <ProgressRing percentage={vol.progress} size={34} strokeWidth={3} />
            </div>
          </div>

          <div className="mt-3 flex flex-col gap-1">
            <h3 className="font-editorial text-base font-medium leading-snug text-[var(--pt-ink)] group-hover:text-[var(--pt-accent)] transition-colors line-clamp-2">
              {vol.title}
            </h3>
            <p className="text-xs text-[var(--pt-ink-muted)] truncate">{vol.author}</p>
            <div className="mt-2 pt-2 border-t border-[var(--pt-border)] flex items-center justify-between text-[11px] font-mono text-[var(--pt-ink-subtle)]">
              <span>{vol.progress === 100 ? "Finished" : "Reading"}</span>
              <span className="tabular-nums">{vol.progress}%</span>
            </div>
          </div>
        </button>
      ),
    };
  });

  return (
    <div className="min-h-[100dvh] pt-paper-grain bg-[var(--pt-bg)] text-[var(--pt-ink)] overflow-x-clip">
      <main className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-12 py-7 sm:py-10 lg:py-12 space-y-14 lg:space-y-18">
        {/* Inline identity strip (no full-width header bar) */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="inline-flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--pt-accent)] text-[var(--pt-accent-ink)] font-editorial text-lg font-semibold shadow-sm">
              P
            </span>
            <span className="font-editorial text-xl font-medium tracking-tight text-[var(--pt-ink)]">
              PageTurn
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleToggleScheme}
              aria-label="Toggle light or dark appearance"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)] hover:border-[var(--pt-border-strong)] transition-colors cursor-pointer"
            >
              <Sun className="h-4 w-4 pt-show-light" />
              <Moon className="h-4 w-4 pt-show-dark" />
            </button>

            <button
              type="button"
              onClick={handleSignIn}
              disabled={signingIn}
              className="inline-flex items-center gap-2 rounded-full bg-[var(--pt-accent)] hover:bg-[var(--pt-accent-hover)] text-[var(--pt-accent-ink)] px-5 py-2.5 text-sm font-semibold transition-all cursor-pointer disabled:opacity-60"
            >
              <span>{signingIn ? "Connecting..." : "Open Library"}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Hero + Live Reader Specimen Split */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-5 space-y-6 pt-enter">
            <p className="inline-flex items-center gap-2 rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface)] px-3.5 py-1.5 text-xs font-mono text-[var(--pt-ink-muted)]">
              <BookOpen className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
              Personal EPUB Reading Studio
            </p>

            <h1 className="font-editorial text-4xl sm:text-5xl xl:text-[3.75rem] font-medium leading-[1.03] tracking-tight text-[var(--pt-ink)]">
              A quiet, tactile home for <em className="italic text-[var(--pt-accent)]">every</em> book you keep.
            </h1>

            <p className="text-base sm:text-lg text-[var(--pt-ink-muted)] leading-relaxed max-w-xl">
              Read EPUB editions offline, annotate passages across books, and pick up on the exact sentence across devices.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={handleSignIn}
                disabled={signingIn}
                className="inline-flex items-center gap-2.5 rounded-full bg-[var(--pt-accent)] hover:bg-[var(--pt-accent-hover)] text-[var(--pt-accent-ink)] px-6 py-3 text-sm font-semibold shadow-sm transition-all cursor-pointer disabled:opacity-60"
              >
                <span>{signingIn ? "Signing in with Google..." : "Continue with Google"}</span>
                <ArrowRight className="h-4 w-4" />
              </button>

              <a
                href="#specimen-carousel"
                className="inline-flex items-center gap-2 rounded-full border border-[var(--pt-border-strong)] bg-[var(--pt-surface)] hover:bg-[var(--pt-surface-raised)] text-[var(--pt-ink)] px-5 py-3 text-sm font-medium transition-colors"
              >
                Explore the Shelf
              </a>
            </div>

            {authError && (
              <p role="alert" className="text-xs text-[var(--pt-danger)] font-medium">
                {authError}
              </p>
            )}

            <div className="grid grid-cols-3 gap-3 sm:gap-4 pt-4 border-t border-[var(--pt-border)] max-w-md">
              <div>
                <p className="font-editorial text-xl sm:text-2xl font-medium text-[var(--pt-ink)]">4</p>
                <p className="text-xs text-[var(--pt-ink-muted)]">Reader Surfaces</p>
              </div>
              <div>
                <p className="font-editorial text-xl sm:text-2xl font-medium text-[var(--pt-ink)]">Offline</p>
                <p className="text-xs text-[var(--pt-ink-muted)]">IndexedDB Vault</p>
              </div>
              <div>
                <p className="font-editorial text-xl sm:text-2xl font-medium text-[var(--pt-ink)]">Markdown</p>
                <p className="text-xs text-[var(--pt-ink-muted)]">Portable Notes</p>
              </div>
            </div>
          </div>

          {/* Interactive Live Reader Specimen */}
          <div className="lg:col-span-7">
            <div className="pt-surface rounded-3xl p-4 sm:p-6 space-y-4">
              {/* Specimen Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--pt-border)]">
                <div className="min-w-0">
                  <p className="text-xs font-mono text-[var(--pt-ink-subtle)] truncate">
                    {activeVolume.chapter}
                  </p>
                  <p className="font-editorial text-lg font-medium text-[var(--pt-ink)] truncate">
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
                            ? "bg-[var(--pt-accent)] text-[var(--pt-accent-ink)] border-transparent"
                            : "bg-[var(--pt-bg)] text-[var(--pt-ink-muted)] border-[var(--pt-border)] hover:text-[var(--pt-ink)]"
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
                        <ChevronLeft className="h-3.5 w-3.5" />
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
                        <ChevronRight className="h-3.5 w-3.5" />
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
                    <Highlighter className="h-3.5 w-3.5" />
                    {activeVolume.note}
                  </span>
                  <span className="font-mono tabular-nums">{activeVolume.progress}% complete</span>
                </div>
                </div>
              </div>

              {/* Typography & Highlight Interactive Controls */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex items-center gap-1.5">
                  <Type className="h-3.5 w-3.5 text-[var(--pt-ink-subtle)] mr-1" />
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
                          ? "bg-[var(--pt-surface-raised)] border-[var(--pt-border-strong)] text-[var(--pt-ink)] font-semibold"
                          : "border-transparent text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]"
                      )}
                    >
                      {font.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <div className="inline-flex items-center rounded-lg border border-[var(--pt-border)] bg-[var(--pt-bg)] p-0.5">
                    {(["sm", "md", "lg"] as const).map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => setSpecimenSize(sz)}
                        aria-label={`Font size ${sz}`}
                        className={cn(
                          "min-h-[28px] min-w-[30px] px-2.5 py-1 text-xs font-mono uppercase rounded-md transition-colors cursor-pointer",
                          specimenSize === sz
                            ? "bg-[var(--pt-surface)] text-[var(--pt-ink)] font-semibold shadow-xs"
                            : "text-[var(--pt-ink-muted)]"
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
                        ? "bg-[var(--pt-accent-soft)] border-[var(--pt-accent)] text-[var(--pt-accent)] font-medium"
                        : "border-[var(--pt-border)] text-[var(--pt-ink-muted)]"
                    )}
                  >
                    <Check className="h-3 w-3" />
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

        {/* Interactive Craft Architecture Selector (replaces static SaaS boxes) */}
        <section className="pt-surface rounded-3xl p-5 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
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
                      ? "bg-[var(--pt-surface-raised)] border-[var(--pt-accent)] shadow-xs"
                      : "border-transparent hover:bg-[var(--pt-surface-raised)]/60"
                  )}
                >
                  <div
                    className={cn(
                      "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors",
                      isSelected
                        ? "bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]"
                        : "bg-[var(--pt-bg)] text-[var(--pt-ink-muted)] border border-[var(--pt-border)]"
                    )}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-medium text-sm text-[var(--pt-ink)]">{pillar.title}</p>
                    <p className="text-xs text-[var(--pt-ink-muted)] truncate">{pillar.metric}</p>
                  </div>
                </button>
              );
            })}
          </div>

          <div
            id="craft-pillar-panel"
            role="tabpanel"
            aria-labelledby={`pillar-tab-${currentPillar.id}`}
            className="lg:col-span-7 rounded-2xl bg-[var(--pt-bg)] border border-[var(--pt-border)] p-6 sm:p-8 space-y-4"
          >
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--pt-accent-soft)] px-3 py-1 font-mono text-[11px] font-medium text-[var(--pt-accent)]">
              {currentPillar.metric}
            </span>
            <h2 className="font-editorial text-2xl sm:text-3xl font-medium text-[var(--pt-ink)]">
              {currentPillar.title}
            </h2>
            <p className="text-sm sm:text-base text-[var(--pt-ink-muted)] leading-relaxed">
              {currentPillar.summary}
            </p>
            <p className="text-sm text-[var(--pt-ink-subtle)] leading-relaxed pt-2 border-t border-[var(--pt-border)]">
              {currentPillar.detail}
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={handleSignIn}
                disabled={signingIn}
                className="min-h-[32px] py-1.5 inline-flex items-center gap-2 text-sm font-semibold text-[var(--pt-accent)] hover:text-[var(--pt-accent-hover)] transition-colors cursor-pointer"
              >
                <span>Start reading with your own EPUBs</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

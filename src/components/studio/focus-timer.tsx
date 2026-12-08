"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import {
  CheckCircle2,
  Coffee,
  Maximize2,
  Minimize2,
  Palette,
  Pause,
  Play,
  RotateCcw,
  Timer,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Segmented, type SegmentedOption } from "@/components/ui/segmented";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import type { StudioBook } from "./session-log-modal";

export type StudioTimerMode = "pomodoro" | "stopwatch";
export type PomodoroPresetKey = "focus25" | "focus50" | "break5" | "break10";
export type StudioAtmosphere = "auto" | "light" | "sepia" | "dark";

interface PomodoroPreset {
  key: PomodoroPresetKey;
  label: string;
  shortLabel: string;
  seconds: number;
  kind: "focus" | "break";
}

const POMODORO_PRESETS: readonly PomodoroPreset[] = [
  { key: "focus25", label: "25m Focus", shortLabel: "25m", seconds: 25 * 60, kind: "focus" },
  { key: "focus50", label: "50m Focus", shortLabel: "50m", seconds: 50 * 60, kind: "focus" },
  { key: "break5", label: "5m Break", shortLabel: "5m Break", seconds: 5 * 60, kind: "break" },
  { key: "break10", label: "10m Break", shortLabel: "10m Break", seconds: 10 * 60, kind: "break" },
];

const MODE_OPTIONS: readonly SegmentedOption<StudioTimerMode>[] = [
  { value: "pomodoro", label: "Pomodoro" },
  { value: "stopwatch", label: "Stopwatch" },
];

const ATMOSPHERE_OPTIONS: ReadonlyArray<{
  value: StudioAtmosphere;
  label: string;
  swatchBg?: string;
  swatchBorder?: string;
}> = [
  { value: "auto", label: "Desk" },
  { value: "light", label: "Archival Light", swatchBg: "#FAF8F5", swatchBorder: "#E6E1D8" },
  { value: "sepia", label: "Paper Sepia", swatchBg: "#F4ECD8", swatchBorder: "#DDD0B6" },
  { value: "dark", label: "Midnight Study", swatchBg: "#121110", swatchBorder: "#2E2A26" },
];

const SCOPED_ATMOSPHERE_VARS: Record<Exclude<StudioAtmosphere, "auto">, Record<string, string>> = {
  light: {
    "--bg-canvas": "#FAF8F5",
    "--bg-surface": "#FFFFFF",
    "--bg-subtle": "#F2EFE9",
    "--surface-sunken": "#EAE5DB",
    "--text-primary": "#1A1918",
    "--text-secondary": "#5C5852",
    "--ink-3": "#6B6255",
    "--accent-primary": "#9E3B2E",
    "--accent-hover": "#822E23",
    "--accent-ink": "#FFFFFF",
    "--accent-sage": "#4A6B5D",
    "--border-subtle": "#E6E1D8",
    "--shadow-color": "rgba(26, 25, 24, 0.1)",
    "--paper": "#FAF8F5",
    "--surface": "#FFFFFF",
    "--surface-raised": "#F2EFE9",
    "--ink-1": "#1A1918",
    "--ink-2": "#5C5852",
    "--accent": "#9E3B2E",
    "--sage": "#4A6B5D",
    "--hairline": "#E6E1D8",
    "--hairline-strong": "rgba(26, 25, 24, 0.24)",
    "--accent-soft": "rgba(158, 59, 46, 0.11)",
  },
  sepia: {
    "--bg-canvas": "#F4ECD8",
    "--bg-surface": "#FAF3E3",
    "--bg-subtle": "#EAE0C8",
    "--surface-sunken": "#E0D3B7",
    "--text-primary": "#3B2D22",
    "--text-secondary": "#5B4636",
    "--ink-3": "#6B5442",
    "--accent-primary": "#8A2F25",
    "--accent-hover": "#72251C",
    "--accent-ink": "#FAF3E3",
    "--accent-sage": "#2B6750",
    "--border-subtle": "#DDD0B6",
    "--shadow-color": "rgba(59, 45, 34, 0.12)",
    "--paper": "#F4ECD8",
    "--surface": "#FAF3E3",
    "--surface-raised": "#EAE0C8",
    "--ink-1": "#3B2D22",
    "--ink-2": "#5B4636",
    "--accent": "#8A2F25",
    "--sage": "#2B6750",
    "--hairline": "#DDD0B6",
    "--hairline-strong": "rgba(59, 45, 34, 0.24)",
    "--accent-soft": "rgba(138, 47, 37, 0.11)",
  },
  dark: {
    "--bg-canvas": "#121110",
    "--bg-surface": "#1C1A18",
    "--bg-subtle": "#262320",
    "--surface-sunken": "#0C0B0A",
    "--text-primary": "#F4F1EA",
    "--text-secondary": "#A39E93",
    "--ink-3": "#9A9083",
    "--accent-primary": "#E2A86B",
    "--accent-hover": "#ECC08E",
    "--accent-ink": "#121110",
    "--accent-sage": "#6E9B87",
    "--border-subtle": "#2E2A26",
    "--shadow-color": "rgba(0, 0, 0, 0.55)",
    "--paper": "#121110",
    "--surface": "#1C1A18",
    "--surface-raised": "#262320",
    "--ink-1": "#F4F1EA",
    "--ink-2": "#A39E93",
    "--accent": "#E2A86B",
    "--sage": "#6E9B87",
    "--hairline": "#2E2A26",
    "--hairline-strong": "rgba(244, 241, 234, 0.24)",
    "--accent-soft": "rgba(226, 168, 107, 0.14)",
  },
};

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export interface FocusTimerProps {
  book: StudioBook;
  onRequestLogSession: (payload: {
    suggestedMinutes: number;
    sessionStartedAt: Date | null;
  }) => void;
}

export function FocusTimer({
  book,
  onRequestLogSession,
}: FocusTimerProps) {
  const [mode, setMode] = useState<StudioTimerMode>("pomodoro");
  const [presetKey, setPresetKey] = useState<PomodoroPresetKey>("focus25");
  const [isRunning, setIsRunning] = useState(false);
  const [blockElapsedMs, setBlockElapsedMs] = useState(0);
  const [focusAccumulatedMs, setFocusAccumulatedMs] = useState(0);
  const [sessionStartedAt, setSessionStartedAt] = useState<Date | null>(null);
  const [atmosphere, setAtmosphere] = useState<StudioAtmosphere>("auto");
  const [isDistractionFree, setIsDistractionFree] = useState(false);

  const lastTickAtRef = useRef<number | null>(null);
  const blockElapsedRef = useRef(0);
  const focusAccumulatedRef = useRef(0);

  const activePreset =
    POMODORO_PRESETS.find((p) => p.key === presetKey) ?? POMODORO_PRESETS[0];
  const isBreakPhase = mode === "pomodoro" && activePreset.kind === "break";
  const presetDurationMs = activePreset.seconds * 1000;

  useEffect(() => {
    if (!isRunning) {
      lastTickAtRef.current = null;
      return;
    }

    lastTickAtRef.current = Date.now();
    const intervalId = window.setInterval(() => {
      const now = Date.now();
      const prev = lastTickAtRef.current ?? now;
      const deltaMs = Math.max(0, now - prev);
      lastTickAtRef.current = now;

      const countsTowardsFocus = mode === "stopwatch" || activePreset.kind === "focus";

      if (mode === "pomodoro") {
        const nextBlockMs = Math.min(presetDurationMs, blockElapsedRef.current + deltaMs);
        const addedFocusMs = countsTowardsFocus
          ? Math.max(0, nextBlockMs - blockElapsedRef.current)
          : 0;
        blockElapsedRef.current = nextBlockMs;
        setBlockElapsedMs(nextBlockMs);

        if (addedFocusMs > 0) {
          focusAccumulatedRef.current += addedFocusMs;
          setFocusAccumulatedMs(focusAccumulatedRef.current);
        }

        if (nextBlockMs >= presetDurationMs) {
          setIsRunning(false);
          lastTickAtRef.current = null;
          toast.success(
            activePreset.kind === "break"
              ? "Break finished. Ready for your next focus block."
              : "Focus block complete. Log your session or take a short break."
          );
        }
      } else {
        blockElapsedRef.current += deltaMs;
        focusAccumulatedRef.current += deltaMs;
        setBlockElapsedMs(blockElapsedRef.current);
        setFocusAccumulatedMs(focusAccumulatedRef.current);
      }
    }, 250);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [activePreset.kind, isRunning, mode, presetDurationMs]);

  useEffect(() => {
    const handleFullscreenChange = () => {
      if (!document.fullscreenElement) {
        setIsDistractionFree(false);
      }
    };
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () => {
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
    };
  }, []);

  useEffect(() => {
    if (!isDistractionFree) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (document.fullscreenElement && typeof document.exitFullscreen === "function") {
          void document.exitFullscreen().catch(() => undefined);
        }
        setIsDistractionFree(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isDistractionFree]);

  const handleToggleFullscreen = useCallback(async () => {
    if (!isDistractionFree) {
      setIsDistractionFree(true);
      if (
        typeof document !== "undefined" &&
        document.fullscreenEnabled &&
        typeof document.documentElement.requestFullscreen === "function" &&
        !document.fullscreenElement
      ) {
        try {
          await document.documentElement.requestFullscreen();
        } catch {
          // Graceful fallback to focused overlay when browser blocks fullscreen
        }
      }
    } else {
      if (
        typeof document !== "undefined" &&
        document.fullscreenElement &&
        typeof document.exitFullscreen === "function"
      ) {
        try {
          await document.exitFullscreen();
        } catch {
          // Ignore exit errors
        }
      }
      setIsDistractionFree(false);
    }
  }, [isDistractionFree]);

  const handleToggleRunning = () => {
    if (isRunning) {
      setIsRunning(false);
      lastTickAtRef.current = null;
      return;
    }

    if (mode === "pomodoro" && blockElapsedRef.current >= presetDurationMs) {
      blockElapsedRef.current = 0;
      setBlockElapsedMs(0);
    }
    if (!sessionStartedAt) {
      setSessionStartedAt(new Date());
    }
    lastTickAtRef.current = Date.now();
    setIsRunning(true);
  };

  const handleReset = () => {
    setIsRunning(false);
    lastTickAtRef.current = null;
    blockElapsedRef.current = 0;
    setBlockElapsedMs(0);
    if (mode === "stopwatch") {
      focusAccumulatedRef.current = 0;
      setFocusAccumulatedMs(0);
      setSessionStartedAt(null);
    }
  };

  const handleModeChange = (nextMode: StudioTimerMode) => {
    if (nextMode === mode) return;
    setIsRunning(false);
    lastTickAtRef.current = null;
    blockElapsedRef.current = 0;
    setBlockElapsedMs(0);
    setMode(nextMode);
  };

  const handleSelectPreset = (nextPreset: PomodoroPresetKey) => {
    setIsRunning(false);
    lastTickAtRef.current = null;
    blockElapsedRef.current = 0;
    setBlockElapsedMs(0);
    setPresetKey(nextPreset);
  };

  const handleOpenCompleteModal = () => {
    if (isRunning) {
      setIsRunning(false);
      lastTickAtRef.current = null;
    }
    const accumulatedMinutes =
      focusAccumulatedMs >= 1000
        ? Math.max(1, Math.round(focusAccumulatedMs / 60000))
        : mode === "pomodoro" && activePreset.kind === "focus"
          ? Math.round(activePreset.seconds / 60)
          : 25;
    onRequestLogSession({
      suggestedMinutes: accumulatedMinutes,
      sessionStartedAt,
    });
  };

  const displaySeconds =
    mode === "pomodoro"
      ? Math.max(0, Math.ceil((presetDurationMs - blockElapsedMs) / 1000))
      : Math.floor(blockElapsedMs / 1000);

  const ringProgress =
    mode === "pomodoro"
      ? Math.min(1, Math.max(0, blockElapsedMs / Math.max(1, presetDurationMs)))
      : (displaySeconds % 3600) / 3600;

  const svgSize = 240;
  const strokeWidth = 7;
  const radius = (svgSize - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;
  const dashOffset = circumference - ringProgress * circumference;
  const isComplete = mode === "pomodoro" && blockElapsedMs >= presetDurationMs;
  const focusMinutesSoFar = Math.floor(focusAccumulatedMs / 60000);

  const scopedStyle: CSSProperties | undefined =
    atmosphere === "auto"
      ? undefined
      : (SCOPED_ATMOSPHERE_VARS[atmosphere] as unknown as CSSProperties);

  const timerCard = (
    <Card
      variant="elevated"
      padding="none"
      style={scopedStyle}
      className={cn(
        "relative overflow-hidden transition-colors duration-[var(--dur-2)] [transition-timing-function:var(--ease-paper)]",
        atmosphere !== "auto" &&
          "bg-[var(--bg-surface)] text-[var(--text-primary)] border-[var(--border-subtle)]",
        isDistractionFree && "w-full max-w-2xl shadow-2xl"
      )}
    >
      {/* Top Toolbar Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-5 py-3.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            aria-hidden="true"
            className={cn(
              "inline-flex size-8 shrink-0 items-center justify-center rounded-[var(--r-2)]",
              isBreakPhase
                ? "bg-[color-mix(in_oklab,var(--accent-sage)_14%,transparent)] text-[var(--accent-sage)]"
                : "bg-[var(--accent-soft)] text-[var(--accent-primary)]"
            )}
          >
            {isBreakPhase ? <Coffee className="size-4" /> : <Timer className="size-4" />}
          </span>
          <div className="min-w-0">
            <p className="font-editorial text-[length:var(--step-1)] font-medium text-[var(--text-primary)] truncate">
              Reading Session Timer
            </p>
            <p className="text-[11px] font-mono text-[var(--text-secondary)] truncate tabular-nums">
              {book.title}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Segmented
            ariaLabel="Timer mode"
            size="sm"
            options={MODE_OPTIONS}
            value={mode}
            onValueChange={handleModeChange}
          />
          <Button
            type="button"
            variant="standard"
            size="sm"
            onClick={() => void handleToggleFullscreen()}
            aria-label={isDistractionFree ? "Exit distraction-free view" : "Enter distraction-free view"}
            icon={
              isDistractionFree ? (
                <Minimize2 className="size-3.5" />
              ) : (
                <Maximize2 className="size-3.5" />
              )
            }
          >
            <span className="hidden sm:inline">
              {isDistractionFree ? "Exit Focus" : "Fullscreen"}
            </span>
          </Button>
        </div>
      </div>

      {/* Main Timer Body */}
      <div className="px-5 py-6 sm:px-8 sm:py-8 space-y-6">
        {mode === "pomodoro" ? (
          <div
            role="group"
            aria-label="Pomodoro presets"
            className="flex flex-wrap items-center justify-center gap-2"
          >
            {POMODORO_PRESETS.map((preset) => {
              const selected = preset.key === presetKey;
              return (
                <button
                  key={preset.key}
                  type="button"
                  onClick={() => handleSelectPreset(preset.key)}
                  aria-pressed={selected}
                  className={cn(
                    "min-h-8 rounded-full border px-3.5 py-1 text-[length:var(--step--1)] font-mono font-medium transition-colors cursor-pointer",
                    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]",
                    selected
                      ? preset.kind === "break"
                        ? "border-[var(--accent-sage)] bg-[var(--accent-sage)] text-[var(--accent-ink)]"
                        : "border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-ink)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:border-[var(--hairline-strong)] hover:text-[var(--text-primary)]"
                  )}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="flex justify-center">
            <Badge tone="neutral" size="md" dot>
              Open Stopwatch Session
            </Badge>
          </div>
        )}

        {/* Responsive SVG Progress Ring + Tabular Readout */}
        <div className="flex flex-col items-center justify-center">
          <div
            data-running={isRunning ? "true" : "false"}
            className="pt-focus-pulse relative flex size-56 sm:size-64 items-center justify-center"
          >
            <svg
              viewBox={`0 0 ${svgSize} ${svgSize}`}
              aria-hidden="true"
              className="h-full w-full -rotate-90"
            >
              <circle
                cx={svgSize / 2}
                cy={svgSize / 2}
                r={radius}
                fill="none"
                stroke="var(--border-subtle)"
                strokeWidth={strokeWidth}
                className="forced-colors:stroke-[ButtonBorder]"
              />
              <circle
                cx={svgSize / 2}
                cy={svgSize / 2}
                r={radius}
                fill="none"
                stroke={isBreakPhase ? "var(--accent-sage)" : "var(--accent-primary)"}
                strokeWidth={strokeWidth}
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                className="transition-[stroke-dashoffset] duration-300 ease-linear motion-reduce:transition-none forced-colors:stroke-[Highlight]"
              />
            </svg>

            <div className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
              <span className="pt-small-caps text-[11px] font-semibold tracking-[0.08em] text-[var(--text-secondary)]">
                {mode === "pomodoro" ? activePreset.label : "Elapsed"}
              </span>

              <div
                aria-live="off"
                className="mt-1 font-mono text-4xl sm:text-5xl font-medium tracking-tight text-[var(--text-primary)] tabular-nums"
              >
                {formatClock(displaySeconds)}
              </div>

              <span className="mt-1.5 font-mono text-[11px] text-[var(--text-secondary)] tabular-nums">
                {isComplete
                  ? "Block complete"
                  : isRunning
                    ? isBreakPhase
                      ? "Resting eyes"
                      : "In deep focus"
                    : blockElapsedMs > 0
                      ? "Paused"
                      : "Ready"}
                {focusMinutesSoFar > 0 ? ` / ${focusMinutesSoFar}m read` : ""}
              </span>
            </div>
          </div>
        </div>

        {/* Transport & Log Controls */}
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Button
            type="button"
            variant="strong"
            size="lg"
            onClick={handleToggleRunning}
            icon={isRunning ? <Pause className="size-4" /> : <Play className="size-4" />}
          >
            {isRunning ? "Pause" : blockElapsedMs > 0 && !isComplete ? "Resume" : "Start"}
          </Button>

          <Button
            type="button"
            variant="standard"
            size="lg"
            onClick={handleReset}
            disabled={blockElapsedMs === 0 && !isRunning}
            icon={<RotateCcw className="size-4" />}
          >
            Reset
          </Button>

          <Button
            type="button"
            variant="sage"
            size="lg"
            onClick={handleOpenCompleteModal}
            icon={<CheckCircle2 className="size-4" />}
          >
            Complete &amp; Log Session
          </Button>
        </div>

        {/* Studio Canvas Atmosphere Selector */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-4">
          <span className="inline-flex items-center gap-1.5 text-[length:var(--step--1)] font-medium text-[var(--text-secondary)]">
            <Palette className="size-3.5" aria-hidden="true" />
            <span>Studio Canvas Atmosphere</span>
          </span>

          <div
            role="radiogroup"
            aria-label="Studio Canvas Atmosphere"
            className="flex flex-wrap items-center gap-1.5"
          >
            {ATMOSPHERE_OPTIONS.map((option) => {
              const selected = atmosphere === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setAtmosphere(option.value)}
                  className={cn(
                    "inline-flex min-h-8 items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-medium transition-colors cursor-pointer",
                    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]",
                    selected
                      ? "border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--text-primary)] font-semibold"
                      : "border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:border-[var(--hairline-strong)] hover:text-[var(--text-primary)]"
                  )}
                >
                  {option.swatchBg ? (
                    <span
                      aria-hidden="true"
                      className="size-3 rounded-full border shrink-0"
                      style={{
                        backgroundColor: option.swatchBg,
                        borderColor: option.swatchBorder,
                      }}
                    />
                  ) : null}
                  <span>{option.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </Card>
  );

  if (isDistractionFree) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Distraction-free reading studio"
        style={scopedStyle}
        className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-5 overflow-y-auto bg-[var(--bg-canvas)] p-4 sm:p-8 text-[var(--text-primary)]"
      >
        <div className="flex w-full max-w-2xl flex-wrap items-center justify-between gap-2 px-1">
          <div className="min-w-0">
            <p className="pt-small-caps text-[11px] font-medium text-[var(--text-secondary)]">
              Distraction-Free Studio (Esc to exit)
            </p>
            <p className="font-editorial text-[length:var(--step-1)] font-medium text-[var(--text-primary)] truncate">
              {book.title}
            </p>
          </div>
          <Badge tone="neutral" size="md">
            Page {book.currentPage} of {book.pagesTotal} ({Math.round(book.progress_percentage)}%)
          </Badge>
        </div>

        {timerCard}
      </div>
    );
  }

  return timerCard;
}

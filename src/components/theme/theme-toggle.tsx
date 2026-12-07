"use client";

import { useRef, type KeyboardEvent } from "react";
import { BookOpen, Monitor, Moon, Sun, type LucideIcon } from "lucide-react";
import { useTheme } from "@/components/theme/theme-provider";
import type { ColorSchemePreference } from "@/lib/theme";
import { cn } from "@/lib/utils";

export interface ThemeToggleProps {
  variant?: "compact" | "segmented";
  className?: string;
  ariaLabel?: string;
}

interface ThemeOption {
  value: ColorSchemePreference;
  label: string;
  title: string;
  icon: LucideIcon;
}

const THEME_OPTIONS: readonly ThemeOption[] = [
  { value: "system", label: "System", title: "Follow system appearance", icon: Monitor },
  { value: "light", label: "Light", title: "Archival Light", icon: Sun },
  { value: "sepia", label: "Sepia", title: "Warm Sepia", icon: BookOpen },
  { value: "dark", label: "Dark", title: "Midnight Study", icon: Moon },
];

export function ThemeToggle({
  variant = "compact",
  className,
  ariaLabel = "Color theme",
}: ThemeToggleProps) {
  const { theme, setTheme } = useTheme();
  const radioRefs = useRef<Array<HTMLButtonElement | null>>([]);

  if (variant === "compact") {
    const currentIndex = THEME_OPTIONS.findIndex((option) => option.value === theme);
    const safeIndex = currentIndex === -1 ? 0 : currentIndex;
    const currentOption = THEME_OPTIONS[safeIndex];
    const nextOption = THEME_OPTIONS[(safeIndex + 1) % THEME_OPTIONS.length];
    const ActiveIcon = currentOption.icon;

    return (
      <button
        type="button"
        onClick={() => setTheme(nextOption.value)}
        aria-label={`${ariaLabel}: ${currentOption.title}. Switch to ${nextOption.title}.`}
        title={`${currentOption.title} (click for ${nextOption.title})`}
        data-theme-value={theme}
        className={cn(
          "inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-[var(--r-2)] cursor-pointer select-none",
          "border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]",
          "hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] hover:border-[var(--hairline-strong)]",
          "active:scale-[0.97] transition-[background-color,border-color,color,transform] duration-[var(--dur-1)] [transition-timing-function:var(--ease-paper)]",
          "motion-reduce:transition-none motion-reduce:active:scale-100",
          "focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-[var(--accent-primary)]",
          "forced-colors:border-[ButtonBorder] forced-colors:focus-visible:outline-[Highlight]",
          className
        )}
      >
        <ActiveIcon className="size-4 shrink-0" aria-hidden="true" />
      </button>
    );
  }

  const selectedIndex = THEME_OPTIONS.findIndex((option) => option.value === theme);
  const tabbableIndex = selectedIndex === -1 ? 0 : selectedIndex;

  const selectAtIndex = (index: number) => {
    const option = THEME_OPTIONS[index];
    if (!option) return;
    if (option.value !== theme) {
      setTheme(option.value);
    }
    radioRefs.current[index]?.focus();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, currentIndex: number) => {
    let nextIndex = -1;

    switch (event.key) {
      case "ArrowRight":
      case "ArrowDown":
        event.preventDefault();
        nextIndex = (currentIndex + 1) % THEME_OPTIONS.length;
        break;
      case "ArrowLeft":
      case "ArrowUp":
        event.preventDefault();
        nextIndex = (currentIndex - 1 + THEME_OPTIONS.length) % THEME_OPTIONS.length;
        break;
      case "Home":
        event.preventDefault();
        nextIndex = 0;
        break;
      case "End":
        event.preventDefault();
        nextIndex = THEME_OPTIONS.length - 1;
        break;
      default:
        return;
    }

    selectAtIndex(nextIndex);
  };

  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      aria-orientation="horizontal"
      className={cn(
        "inline-flex max-w-full flex-wrap items-center gap-1 rounded-[var(--r-2)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-1",
        "forced-colors:border-[ButtonBorder]",
        className
      )}
    >
      {THEME_OPTIONS.map((option, index) => {
        const Icon = option.icon;
        const isSelected = option.value === theme;
        const isTabbable = index === tabbableIndex;

        return (
          <button
            key={option.value}
            ref={(el) => {
              radioRefs.current[index] = el;
            }}
            type="button"
            role="radio"
            aria-checked={isSelected}
            title={option.title}
            tabIndex={isTabbable ? 0 : -1}
            onClick={() => selectAtIndex(index)}
            onKeyDown={(event) => handleKeyDown(event, index)}
            className={cn(
              "inline-flex min-h-9 items-center justify-center gap-1.5 rounded-[calc(var(--r-2)-2px)] border px-3 py-1.5",
              "text-[length:var(--step--1)] font-medium whitespace-nowrap select-none cursor-pointer",
              "[@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:px-3.5",
              "transition-[background-color,color,border-color,box-shadow] duration-[var(--dur-1)] [transition-timing-function:var(--ease-paper)]",
              "motion-reduce:transition-none",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]",
              "forced-colors:focus-visible:outline-2 forced-colors:focus-visible:outline-[Highlight]",
              isSelected
                ? "border-[var(--hairline-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[0_1px_2px_var(--shadow-color)] forced-colors:border-[Highlight] forced-colors:bg-[Highlight] forced-colors:text-[HighlightText]"
                : "border-transparent bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            )}
          >
            <Icon className="size-3.5 shrink-0" aria-hidden="true" />
            <span>{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}

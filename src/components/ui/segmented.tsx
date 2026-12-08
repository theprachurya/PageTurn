"use client";

import { useRef, type KeyboardEvent } from "react";
import { cn } from "@/lib/utils";

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  disabled?: boolean;
}

interface SegmentedBaseProps<T extends string> {
  options: readonly SegmentedOption<T>[];
  value: T;
  onValueChange: (value: T) => void;
  size?: "sm" | "md";
  className?: string;
}

export type SegmentedProps<T extends string> = SegmentedBaseProps<T> &
  (
    | { ariaLabel: string; ariaLabelledBy?: never }
    | { ariaLabel?: never; ariaLabelledBy: string }
  );

export function Segmented<T extends string>({
  options,
  value,
  onValueChange,
  ariaLabel,
  ariaLabelledBy,
  size = "md",
  className,
}: SegmentedProps<T>) {
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const enabledIndices = options
    .map((opt, idx) => (!opt.disabled ? idx : -1))
    .filter((idx) => idx !== -1);

  const selectedIndex = options.findIndex(
    (opt) => opt.value === value && !opt.disabled
  );
  const tabbableIndex = selectedIndex !== -1 ? selectedIndex : (enabledIndices[0] ?? -1);

  const selectAtIndex = (idx: number) => {
    const option = options[idx];
    if (!option || option.disabled) return;
    if (option.value !== value) {
      onValueChange(option.value);
    }
    itemRefs.current[idx]?.focus();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, currentIndex: number) => {
    if (enabledIndices.length === 0) return;

    const currentEnabledPos = enabledIndices.indexOf(currentIndex);
    let nextEnabledPos = -1;

    switch (event.key) {
      case "ArrowRight":
      case "ArrowDown": {
        event.preventDefault();
        nextEnabledPos =
          currentEnabledPos === -1
            ? 0
            : (currentEnabledPos + 1) % enabledIndices.length;
        break;
      }
      case "ArrowLeft":
      case "ArrowUp": {
        event.preventDefault();
        nextEnabledPos =
          currentEnabledPos <= 0
            ? enabledIndices.length - 1
            : currentEnabledPos - 1;
        break;
      }
      case "Home": {
        event.preventDefault();
        nextEnabledPos = 0;
        break;
      }
      case "End": {
        event.preventDefault();
        nextEnabledPos = enabledIndices.length - 1;
        break;
      }
      default:
        return;
    }

    if (nextEnabledPos !== -1) {
      selectAtIndex(enabledIndices[nextEnabledPos]);
    }
  };

  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      aria-orientation="horizontal"
      className={cn(
        "inline-flex max-w-full flex-wrap items-center gap-0.5 rounded-[var(--r-2)] border border-[var(--hairline)] bg-[var(--surface-raised)] p-1",
        "forced-colors:border-[ButtonBorder]",
        className
      )}
    >
      {options.map((option, index) => {
        const isSelected = option.value === value && !option.disabled;
        const isTabbable = index === tabbableIndex;

        return (
          <button
            key={option.value}
            ref={(el) => {
              itemRefs.current[index] = el;
            }}
            type="button"
            role="radio"
            aria-checked={isSelected}
            disabled={option.disabled}
            tabIndex={isTabbable ? 0 : -1}
            onClick={() => selectAtIndex(index)}
            onKeyDown={(event) => handleKeyDown(event, index)}
            className={cn(
              "inline-flex items-center justify-center rounded-[calc(var(--r-2)-2px)] border font-medium whitespace-nowrap select-none cursor-pointer",
              "transition-[background-color,color,border-color,box-shadow] duration-[var(--dur-1)] [transition-timing-function:var(--ease-paper)]",
              "motion-reduce:transition-none",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]",
              "forced-colors:focus-visible:outline-2 forced-colors:focus-visible:outline-[Highlight]",
              "disabled:pointer-events-none disabled:opacity-45",
              size === "sm"
                ? "min-h-8 px-2 sm:px-2.5 py-1 text-[length:var(--step--1)] [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:px-2 sm:[@media(pointer:coarse)]:px-3"
                : "min-h-9 px-3.5 py-1.5 text-[length:var(--step-0)] [@media(pointer:coarse)]:min-h-11",
              isSelected
                ? "border-[var(--hairline-strong)] bg-[var(--surface)] text-[var(--ink-1)] shadow-[0_1px_2px_var(--shadow-color)] forced-colors:border-[Highlight] forced-colors:bg-[Highlight] forced-colors:text-[HighlightText]"
                : "border-transparent bg-transparent text-[var(--ink-2)] hover:text-[var(--ink-1)]"
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

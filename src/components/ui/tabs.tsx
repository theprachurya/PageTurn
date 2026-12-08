"use client";

import { useId, useRef, type KeyboardEvent } from "react";
import { cn } from "@/lib/utils";

export type TabsVariant = "underline" | "pills";

export interface TabOption<T extends string> {
  value: T;
  label: string;
  panelId: string;
  disabled?: boolean;
}

interface TabsBaseProps<T extends string> {
  tabs: readonly TabOption<T>[];
  value: T;
  onValueChange: (value: T) => void;
  orientation?: "horizontal" | "vertical";
  variant?: TabsVariant;
  className?: string;
  tabClassName?: string;
}

export type TabsProps<T extends string> = TabsBaseProps<T> &
  (
    | { ariaLabel: string; ariaLabelledBy?: never }
    | { ariaLabel?: never; ariaLabelledBy: string }
  );

export function Tabs<T extends string>({
  tabs,
  value,
  onValueChange,
  ariaLabel,
  ariaLabelledBy,
  orientation = "horizontal",
  variant = "underline",
  className,
  tabClassName,
}: TabsProps<T>) {
  const baseId = useId();
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const enabledIndices = tabs
    .map((tab, index) => (!tab.disabled ? index : -1))
    .filter((index) => index >= 0);
  const selectedIndex = tabs.findIndex(
    (tab) => tab.value === value && !tab.disabled
  );
  const tabbableIndex = selectedIndex >= 0 ? selectedIndex : (enabledIndices[0] ?? -1);

  const selectAndFocus = (index: number) => {
    const tab = tabs[index];
    if (!tab || tab.disabled) return;
    onValueChange(tab.value);
    tabRefs.current[index]?.focus();
  };

  const handleKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    currentIndex: number
  ) => {
    const isHorizontalArrow =
      orientation === "horizontal" &&
      (event.key === "ArrowLeft" || event.key === "ArrowRight");
    const isVerticalArrow =
      orientation === "vertical" &&
      (event.key === "ArrowUp" || event.key === "ArrowDown");
    let nextPosition = -1;

    if (isHorizontalArrow || isVerticalArrow) {
      const currentPosition = enabledIndices.indexOf(currentIndex);
      if (currentPosition < 0 || enabledIndices.length === 0) return;

      let delta = event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : -1;
      if (
        orientation === "horizontal" &&
        getComputedStyle(event.currentTarget).direction === "rtl"
      ) {
        delta *= -1;
      }
      nextPosition =
        (currentPosition + delta + enabledIndices.length) % enabledIndices.length;
    } else if (event.key === "Home") {
      nextPosition = 0;
    } else if (event.key === "End") {
      nextPosition = enabledIndices.length - 1;
    } else {
      return;
    }

    if (enabledIndices.length === 0) return;
    event.preventDefault();
    selectAndFocus(enabledIndices[nextPosition]);
  };

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      aria-orientation={orientation}
      className={cn(
        "flex max-w-full min-w-0 gap-1",
        variant === "pills"
          ? "inline-flex flex-wrap rounded-[var(--r-2)] border border-[var(--border-subtle,var(--hairline))] bg-[var(--bg-subtle,var(--surface-raised))] p-1"
          : "overflow-x-auto border-b border-[var(--border-subtle,var(--hairline))]",
        orientation === "vertical" &&
          (variant === "pills" ? "flex-col" : "flex-col overflow-x-visible border-b-0 border-l"),
        "forced-colors:border-[ButtonBorder]",
        className
      )}
    >
      {tabs.map((tab, index) => {
        const selected = tab.value === value && !tab.disabled;
        const tabId = `${baseId}-tab-${index}-${tab.panelId}`;

        return (
          <button
            key={tab.value}
            ref={(element) => {
              tabRefs.current[index] = element;
            }}
            id={tabId}
            type="button"
            role="tab"
            aria-selected={selected}
            aria-controls={tab.panelId}
            disabled={tab.disabled}
            tabIndex={index === tabbableIndex ? 0 : -1}
            onClick={() => onValueChange(tab.value)}
            onKeyDown={(event) => handleKeyDown(event, index)}
            className={cn(
              "relative inline-flex min-h-10 shrink-0 items-center justify-center px-3 text-[length:var(--step--1)] font-medium text-[var(--text-secondary,var(--ink-2))] cursor-pointer",
              "transition-[color,border-color,background-color,box-shadow] duration-[var(--dur-1)] [transition-timing-function:var(--ease-paper)] motion-reduce:transition-none",
              "hover:text-[var(--text-primary,var(--ink-1))]",
              "focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--accent-primary,var(--accent))]",
              "forced-colors:focus-visible:outline-[Highlight] forced-colors:disabled:text-[GrayText]",
              "disabled:cursor-not-allowed disabled:opacity-50",
              "[@media(pointer:coarse)]:min-h-11",
              variant === "pills"
                ? cn(
                    "rounded-[calc(var(--r-2)-2px)] border border-transparent",
                    selected &&
                      "border-[var(--hairline-strong,var(--border-subtle))] bg-[var(--bg-surface,var(--surface))] text-[var(--text-primary,var(--ink-1))] shadow-[0_1px_2px_var(--shadow-color)] forced-colors:border-[Highlight] forced-colors:bg-[Highlight] forced-colors:text-[HighlightText]"
                  )
                : cn(
                    "-mb-px border-b-2 border-transparent",
                    selected &&
                      "border-[var(--accent-primary,var(--accent))] text-[var(--text-primary,var(--ink-1))] forced-colors:border-[Highlight]",
                    orientation === "vertical" &&
                      "-ml-px -mb-0 justify-start border-b-0 border-l-2",
                    selected &&
                      orientation === "vertical" &&
                      "border-l-[var(--accent-primary,var(--accent))]"
                  ),
              tabClassName
            )}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}

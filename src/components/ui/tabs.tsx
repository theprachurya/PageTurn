"use client";

import { useRef, type KeyboardEvent } from "react";
import { cn } from "@/lib/utils";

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
  className,
  tabClassName,
}: TabsProps<T>) {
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
        "flex min-w-0 gap-1 border-b border-[var(--hairline)]",
        orientation === "vertical" && "flex-col border-b-0 border-l",
        "forced-colors:border-[ButtonBorder]",
        className
      )}
    >
      {tabs.map((tab, index) => {
        const selected = tab.value === value && !tab.disabled;
        const tabId = `tab-${index}-${tab.panelId}`;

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
              "relative -mb-px inline-flex min-h-10 shrink-0 items-center justify-center border-b-2 border-transparent px-3 text-[length:var(--step--1)] font-medium text-[var(--ink-2)]",
              "transition-[color,border-color] duration-[var(--dur-1)] [transition-timing-function:var(--ease-paper)] motion-reduce:transition-none",
              "hover:text-[var(--ink-1)]",
              "focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--accent)]",
              "forced-colors:focus-visible:outline-[Highlight] forced-colors:disabled:text-[GrayText]",
              "disabled:cursor-not-allowed disabled:opacity-50",
              "[@media(pointer:coarse)]:min-h-11",
              selected &&
                "border-[var(--accent)] text-[var(--ink-1)] forced-colors:border-[Highlight]",
              orientation === "vertical" &&
                "-ml-px -mb-0 justify-start border-b-0 border-l-2",
              selected && orientation === "vertical" && "border-l-[var(--accent)]",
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

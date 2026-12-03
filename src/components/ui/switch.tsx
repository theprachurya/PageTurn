"use client";

import { useId } from "react";
import { cn } from "@/lib/utils";

export interface SwitchProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
  id?: string;
  className?: string;
}

export function Switch({
  checked,
  onCheckedChange,
  label,
  description,
  disabled = false,
  id,
  className,
}: SwitchProps) {
  const generatedId = useId();
  const switchId = id ?? generatedId;
  const labelId = `${switchId}-label`;
  const descriptionId = `${switchId}-desc`;

  const toggle = () => {
    if (!disabled) {
      onCheckedChange(!checked);
    }
  };

  return (
    <div
      className={cn(
        "flex min-h-11 items-center justify-between gap-4 py-1.5",
        disabled && "opacity-50",
        className
      )}
    >
      <div className="min-w-0 flex-1">
        <label
          id={labelId}
          htmlFor={switchId}
          className={cn(
            "block text-[length:var(--step-0)] font-medium text-[var(--ink-1)] select-none",
            !disabled && "cursor-pointer"
          )}
        >
          {label}
        </label>
        {description ? (
          <p
            id={descriptionId}
            className="mt-0.5 text-[length:var(--step--1)] text-[var(--ink-3)]"
          >
            {description}
          </p>
        ) : null}
      </div>

      <button
        id={switchId}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={labelId}
        aria-describedby={description ? descriptionId : undefined}
        disabled={disabled}
        onClick={toggle}
        className={cn(
          "relative inline-flex min-h-11 min-w-11 shrink-0 items-center justify-end rounded-[var(--r-2)] cursor-pointer select-none",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]",
          "forced-colors:focus-visible:outline-2 forced-colors:focus-visible:outline-[Highlight]",
          "disabled:cursor-not-allowed"
        )}
      >
        <span
          aria-hidden="true"
          className={cn(
            "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border p-0.5",
            "transition-colors duration-[var(--dur-1)] [transition-timing-function:var(--ease-paper)] motion-reduce:transition-none",
            checked
              ? "border-[var(--accent)] bg-[var(--accent)] forced-colors:border-[Highlight] forced-colors:bg-[Highlight]"
              : "border-[var(--hairline-strong)] bg-[var(--surface-raised)] forced-colors:border-[ButtonText] forced-colors:bg-[Canvas]"
          )}
        >
          <span
            className={cn(
              "block size-4.5 rounded-full shadow-[0_1px_2px_var(--shadow-color)]",
              "transition-transform duration-[var(--dur-1)] [transition-timing-function:var(--ease-paper)] motion-reduce:transition-none",
              checked
                ? "translate-x-5 bg-[var(--accent-ink)] forced-colors:bg-[HighlightText]"
                : "translate-x-0 bg-[var(--ink-2)] forced-colors:bg-[ButtonText]"
            )}
          />
        </span>
      </button>
    </div>
  );
}

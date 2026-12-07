"use client";

import { useEffect, useRef, useState } from "react";
import { AlertCircle, X } from "lucide-react";
import {
  whisper,
  type WhisperItem,
  type WhisperStore,
} from "@/lib/ui/whisper-store";
import { cn } from "@/lib/utils";

export interface WhisperProps {
  store?: WhisperStore;
  className?: string;
  label?: string;
}

export function Whisper({
  store = whisper,
  className,
  label = "Notifications",
}: WhisperProps) {
  const [items, setItems] = useState<WhisperItem[]>([]);
  const pointerInsideRef = useRef(false);
  const focusInsideRef = useRef(false);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    return store.subscribe(setItems);
  }, [store]);

  useEffect(() => {
    if (pointerInsideRef.current || focusInsideRef.current) store.pause();
    return () => store.resume();
  }, [store]);

  useEffect(() => {
    if (items.length === 0) {
      pointerInsideRef.current = false;
      focusInsideRef.current = false;
    }
  }, [items.length]);

  const syncPauseState = () => {
    if (pointerInsideRef.current || focusInsideRef.current) {
      store.pause();
    } else {
      store.resume();
    }
  };

  const handleDismiss = (id: string, index: number) => {
    const container = listRef.current;
    const hadFocusInRegion =
      container !== null &&
      typeof document !== "undefined" &&
      container.contains(document.activeElement);

    store.dismiss(id);

    if (hadFocusInRegion && typeof window !== "undefined") {
      window.requestAnimationFrame(() => {
        const remainingButtons = listRef.current?.querySelectorAll<HTMLButtonElement>(
          "[data-whisper-dismiss]"
        );
        if (!remainingButtons || remainingButtons.length === 0) return;
        const targetIndex = Math.min(index, remainingButtons.length - 1);
        remainingButtons[targetIndex]?.focus();
      });
    }
  };

  return (
    <div
      ref={listRef}
      role="region"
      aria-live="polite"
      aria-atomic="false"
      aria-relevant="additions text"
      aria-label={label}
      onPointerEnter={() => {
        pointerInsideRef.current = true;
        syncPauseState();
      }}
      onPointerLeave={() => {
        pointerInsideRef.current = false;
        syncPauseState();
      }}
      onFocus={() => {
        focusInsideRef.current = true;
        syncPauseState();
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          focusInsideRef.current = false;
          syncPauseState();
        }
      }}
      style={{
        bottom: "calc(1rem + env(safe-area-inset-bottom, 0px))",
        right: "calc(1rem + env(safe-area-inset-right, 0px))",
      }}
      className={cn(
        "fixed z-50 flex flex-col gap-2 w-[min(22rem,calc(100vw-2rem-env(safe-area-inset-left,0px)-env(safe-area-inset-right,0px)))] pointer-events-none",
        className
      )}
    >
      {items.map((item, index) => {
        const isAccent = item.tone === "accent";
        const isError = item.tone === "error";

        return (
          <div
            key={item.id}
            className={cn(
              "pointer-events-auto flex items-center gap-2.5 pl-3.5 pr-1.5 py-2 rounded-[var(--r-2)] border bg-[var(--surface)] text-[var(--ink-1)] shadow-[0_12px_30px_-18px_var(--shadow-color)] forced-colors:border-[ButtonBorder] forced-colors:bg-[Canvas] forced-colors:text-[CanvasText]",
              "motion-safe:transition-[opacity,transform] motion-safe:duration-[var(--dur-2)] motion-safe:ease-[var(--ease-paper)]",
              isError
                ? "border-[color-mix(in_oklab,var(--danger)_42%,var(--hairline))] forced-colors:border-[ButtonBorder]"
                : isAccent
                  ? "border-[var(--hairline-strong)] border-l-2 border-l-[var(--accent)] forced-colors:border-[ButtonBorder] forced-colors:border-l-[Highlight]"
                  : "border-[var(--hairline)] forced-colors:border-[ButtonBorder]"
            )}
          >
            {isError && (
              <AlertCircle
                aria-hidden="true"
                className="w-4 h-4 shrink-0 text-[var(--danger)] forced-colors:text-[CanvasText]"
              />
            )}
            {isAccent && (
              <span
                aria-hidden="true"
                className="w-1.5 h-1.5 rounded-full shrink-0 bg-[var(--accent)]"
              />
            )}

            <p className="flex-1 min-w-0 text-[var(--step--1)] leading-snug text-[var(--ink-1)]">
              {item.message}
            </p>

            {item.actionLabel && item.onAction && (
              <button
                type="button"
                onClick={() => {
                  try {
                    item.onAction?.();
                  } finally {
                    handleDismiss(item.id, index);
                  }
                }}
                data-whisper-action=""
                className="shrink-0 min-h-11 px-2.5 inline-flex items-center justify-center rounded-[var(--r-1)] text-[var(--step--1)] font-medium text-[var(--accent)] hover:text-[var(--accent-hover)] hover:bg-[var(--accent-soft)] motion-safe:transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] forced-colors:text-[LinkText] forced-colors:focus-visible:outline-[Highlight]"
              >
                {item.actionLabel}
              </button>
            )}

            <button
              type="button"
              data-whisper-dismiss=""
              onClick={() => handleDismiss(item.id, index)}
              aria-label={`Dismiss notification: ${item.message}`}
              className="shrink-0 min-h-11 min-w-11 inline-flex items-center justify-center rounded-[var(--r-1)] text-[var(--ink-2)] hover:text-[var(--ink-1)] hover:bg-[var(--surface-raised)] motion-safe:transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] forced-colors:text-[CanvasText] forced-colors:focus-visible:outline-[Highlight]"
            >
              <X aria-hidden="true" className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}

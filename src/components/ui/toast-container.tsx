"use client";

import { useEffect, useState } from "react";
import { toast, type ToastItem } from "@/lib/toast";
import { X, CheckCircle2, AlertTriangle, Info, Zap } from "lucide-react";
import { cn } from "@/lib/utils";

export function ToastContainer() {
  const [items, setItems] = useState<ToastItem[]>([]);

  useEffect(() => {
    return toast.subscribe((updated) => {
      setItems(updated);
    });
  }, []);

  if (items.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-atomic="true"
      className="fixed bottom-20 md:bottom-5 right-4 sm:right-5 z-[9999] flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)] pointer-events-none"
    >
      {items.map((item) => {
        const isSuccess = item.type === "success";
        const isError = item.type === "error";
        const isSignal = item.type === "signal";

        return (
          <div
            key={item.id}
            role="status"
            className={cn(
              "pt-glass pointer-events-auto flex items-start gap-3 p-3.5 rounded-2xl text-[var(--pt-ink)] transition-all",
              isSignal && "border-[var(--pt-accent)]",
              isError && "border-red-500/50",
              isSuccess && "border-[var(--pt-sage)]"
            )}
          >
            <div className="mt-0.5 shrink-0">
              {isSignal && <Zap className="w-4 h-4 text-[var(--pt-accent)]" />}
              {isSuccess && <CheckCircle2 className="w-4 h-4 text-[var(--pt-sage)]" />}
              {isError && <AlertTriangle className="w-4 h-4 text-red-500" />}
              {!isSignal && !isSuccess && !isError && (
                <Info className="w-4 h-4 text-[var(--pt-ink-muted)]" />
              )}
            </div>

            <div className="flex-1 min-w-0">
              {item.title && (
                <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--pt-ink-subtle)] font-medium mb-0.5">
                  {item.title}
                </p>
              )}
              <p className="text-xs text-[var(--pt-ink)] leading-snug">{item.message}</p>
            </div>

            <button
              type="button"
              onClick={() => toast.dismiss(item.id)}
              aria-label="Dismiss notification"
              className="p-1 -mr-1 -mt-1 text-[var(--pt-ink-subtle)] hover:text-[var(--pt-ink)] rounded-md transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}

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
              "pt-toast-enter pointer-events-auto flex items-start gap-3 rounded-[var(--r-2)] border p-3.5 shadow-[0_14px_34px_-18px_var(--shadow-color)]",
              "bg-[color-mix(in_oklab,var(--bg-surface)_95%,transparent)] backdrop-blur-md text-[var(--text-primary)]",
              "[@media(prefers-reduced-transparency:reduce)]:bg-[var(--bg-surface)] transition-colors",
              isSignal && "border-[var(--accent-primary)]",
              isError && "border-[color-mix(in_oklab,var(--danger)_60%,var(--border-subtle))]",
              isSuccess && "border-[var(--accent-sage)]",
              !isSignal && !isError && !isSuccess && "border-[var(--border-subtle)]"
            )}
          >
            <div className="mt-0.5 shrink-0">
              {isSignal && <Zap className="w-4 h-4 text-[var(--accent-primary)]" />}
              {isSuccess && <CheckCircle2 className="w-4 h-4 text-[var(--accent-sage)]" />}
              {isError && <AlertTriangle className="w-4 h-4 text-[var(--danger)]" />}
              {!isSignal && !isSuccess && !isError && (
                <Info className="w-4 h-4 text-[var(--text-secondary)]" />
              )}
            </div>

            <div className="flex-1 min-w-0">
              {item.title && (
                <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--text-tertiary)] font-medium mb-0.5">
                  {item.title}
                </p>
              )}
              <p className="text-xs text-[var(--text-primary)] leading-snug">{item.message}</p>
            </div>

            <button
              type="button"
              onClick={() => toast.dismiss(item.id)}
              aria-label="Dismiss notification"
              className="p-1 -mr-1 -mt-1 text-[var(--text-tertiary)] hover:text-[var(--text-primary)] rounded-md transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}

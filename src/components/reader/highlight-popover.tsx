"use client";

import { useState } from "react";
import { Check, X, MessageSquare, Copy } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatQuoteCitation } from "@/lib/export-markdown";
import { toast } from "@/lib/toast";

export type HighlightColor = "yellow" | "green" | "blue" | "purple" | "red";

export const HIGHLIGHT_COLORS: Record<HighlightColor, string> = {
  yellow: "#fef08a",
  green: "#bbf7d0",
  blue: "#bfdbfe",
  purple: "#e9d5ff",
  red: "#fecaca",
};

interface HighlightPopoverProps {
  x: number;
  y: number;
  selectedText?: string;
  bookTitle?: string;
  bookAuthor?: string | null;
  chapter?: string;
  initialColor?: HighlightColor;
  initialNote?: string;
  onSave: (color: HighlightColor, note?: string) => void;
  onClose: () => void;
  onDelete?: () => void;
  isExisting?: boolean;
}

export function HighlightPopover({
  x,
  y,
  selectedText,
  bookTitle,
  bookAuthor,
  chapter,
  initialColor = "yellow",
  initialNote = "",
  onSave,
  onClose,
  onDelete,
  isExisting = false,
}: HighlightPopoverProps) {
  const [color, setColor] = useState<HighlightColor>(initialColor);
  const [note, setNote] = useState(initialNote);
  const [isEditingNote, setIsEditingNote] = useState(!!initialNote);
  const [copied, setCopied] = useState(false);

  const handleCopyQuote = async () => {
    if (!selectedText?.trim()) return;
    const citation = formatQuoteCitation({
      text: selectedText,
      note,
      title: bookTitle,
      author: bookAuthor,
      chapter,
    });
    try {
      await navigator.clipboard.writeText(citation);
      setCopied(true);
      toast.success("Quote & citation copied");
      setTimeout(() => setCopied(false), 1600);
    } catch {
      toast.error("Clipboard access unavailable");
    }
  };

  const viewportWidth = typeof window !== "undefined" ? window.innerWidth : 1024;
  const viewportHeight = typeof window !== "undefined" ? window.innerHeight : 768;
  const style: React.CSSProperties = {
    position: "fixed",
    left: `${Math.max(12, Math.min(x - 136, viewportWidth - 284))}px`,
    top: `${Math.max(12, Math.min(y + 10, viewportHeight - 240))}px`,
    zIndex: 1000,
  };

  return (
    <div
      style={style}
      className="pt-toast-enter w-[min(272px,calc(100vw-1.5rem))] rounded-[var(--r-3)] border border-[var(--border-subtle)] bg-[color-mix(in_oklab,var(--bg-surface)_96%,transparent)] p-3.5 text-[var(--text-primary)] shadow-[0_14px_34px_-18px_var(--shadow-color)] backdrop-blur-md"
    >
      <div className="flex items-center justify-between mb-3">
        <div className="flex gap-2">
          {(Object.keys(HIGHLIGHT_COLORS) as HighlightColor[]).map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setColor(c)}
              className={cn(
                "w-6 h-6 rounded-full border-2 transition-transform cursor-pointer",
                color === c
                  ? "scale-110 border-[var(--text-primary)]"
                  : "border-black/15 hover:scale-105"
              )}
              style={{ backgroundColor: HIGHLIGHT_COLORS[c] }}
              aria-label={`Select ${c} highlight`}
            />
          ))}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close highlight popover"
          className="p-1 rounded-full hover:bg-[var(--bg-subtle)] text-[var(--text-secondary)] cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {isEditingNote ? (
        <div className="mb-2.5">
          <textarea
            autoFocus
            placeholder="Write a margin note..."
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="w-full h-20 p-2.5 text-xs bg-[var(--bg-canvas)] border border-[var(--border-subtle)] rounded-xl focus:outline-none focus:border-[var(--accent-primary)] resize-none text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)]"
          />
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setIsEditingNote(true)}
          className="w-full flex items-center gap-2 px-2.5 py-1.5 text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] rounded-xl transition-colors mb-2.5 cursor-pointer"
        >
          <MessageSquare className="w-3.5 h-3.5" />
          <span>Add Note</span>
        </button>
      )}

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onSave(color, note)}
          className="flex-1 flex items-center justify-center gap-1.5 bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] text-[var(--accent-ink)] py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer"
        >
          <Check className="w-3.5 h-3.5" />
          <span>{isExisting ? "Update" : "Save"}</span>
        </button>
        {selectedText?.trim() && (
          <button
            type="button"
            onClick={() => void handleCopyQuote()}
            title="Copy quote with citation"
            aria-label="Copy quote with citation"
            className="px-3 py-1.5 rounded-full bg-[var(--bg-subtle)] border border-[var(--border-subtle)] hover:border-[var(--hairline-strong)] text-[var(--text-primary)] text-xs transition-colors cursor-pointer flex items-center gap-1"
          >
            <Copy className="w-3 h-3" />
            <span>{copied ? "Copied" : "Cite"}</span>
          </button>
        )}
        {isExisting && onDelete && (
          <button
            type="button"
            onClick={onDelete}
            className="px-3 py-1.5 text-xs font-medium text-[var(--danger)] hover:bg-red-500/10 rounded-full transition-colors cursor-pointer"
          >
            Delete
          </button>
        )}
      </div>
    </div>
  );
}

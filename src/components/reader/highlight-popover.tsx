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

  // Keep it within screen bounds
  const viewportWidth = typeof window !== "undefined" ? window.innerWidth : 1024;
  const viewportHeight = typeof window !== "undefined" ? window.innerHeight : 768;
  const style: React.CSSProperties = {
    position: "fixed",
    left: `${Math.max(10, Math.min(x - 128, viewportWidth - 270))}px`,
    top: `${Math.max(10, Math.min(y + 8, viewportHeight - 230))}px`,
    zIndex: 1000,
  };

  return (
    <div 
      style={style}
      className="w-64 bg-[#151517] rounded-xl shadow-2xl shadow-black/60 border border-zinc-800/60 p-3 animate-in fade-in zoom-in-95 duration-200"
    >
      <div className="flex items-center justify-between mb-3">
        <div className="flex gap-2">
          {(Object.keys(HIGHLIGHT_COLORS) as HighlightColor[]).map((c) => (
            <button
              key={c}
              onClick={() => setColor(c)}
              className={cn(
                "w-6 h-6 rounded-full border-2 transition-transform",
                color === c ? "scale-110 border-zinc-400" : "border-transparent hover:scale-105"
              )}
              style={{ backgroundColor: HIGHLIGHT_COLORS[c] }}
              aria-label={`Select ${c} color`}
            />
          ))}
        </div>
        <button onClick={onClose} className="p-1 rounded-md hover:bg-zinc-800/60 text-zinc-500">
          <X className="w-4 h-4" />
        </button>
      </div>

      {isEditingNote ? (
        <div className="mb-2">
          <textarea
            autoFocus
            placeholder="Add a note..."
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="w-full h-20 p-2 text-sm bg-[#111113] border border-zinc-800/60 rounded-lg focus:outline-none focus:ring-1 focus:ring-gold-500/40 resize-none text-zinc-100 placeholder-zinc-600"
          />
        </div>
      ) : (
        <button 
          onClick={() => setIsEditingNote(true)}
          className="w-full flex items-center gap-2 px-2 py-1.5 text-sm text-zinc-500 hover:bg-zinc-800/40 rounded-md transition-colors mb-2"
        >
          <MessageSquare className="w-4 h-4" />
          <span>Add Note</span>
        </button>
      )}

      <div className="flex items-center gap-2 mt-2">
        <button
          onClick={() => onSave(color, note)}
          className="flex-1 flex items-center justify-center gap-2 bg-gold-500 hover:bg-gold-400 text-zinc-950 py-1.5 rounded-lg text-sm font-semibold transition-colors cursor-pointer"
        >
          <Check className="w-4 h-4" />
          {isExisting ? "Update" : "Save"}
        </button>
        {selectedText?.trim() && (
          <button
            type="button"
            onClick={() => void handleCopyQuote()}
            title="Copy quote with citation"
            aria-label="Copy quote with citation"
            className="px-2.5 py-1.5 rounded-lg bg-zinc-800/70 hover:bg-zinc-700 text-zinc-200 text-xs font-mono transition-colors cursor-pointer flex items-center gap-1"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>{copied ? "Copied" : "Cite"}</span>
          </button>
        )}
        {isExisting && onDelete && (
          <button
            onClick={onDelete}
            className="px-3 py-1.5 text-sm font-medium text-red-400/80 hover:bg-red-950/20 rounded-lg transition-colors cursor-pointer"
          >
            Delete
          </button>
        )}
      </div>
    </div>
  );
}

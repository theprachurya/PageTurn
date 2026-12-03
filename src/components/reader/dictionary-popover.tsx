"use client";

import { useEffect, useState } from "react";
import { lookupWord, type DictionaryDefinition } from "@/lib/dictionary";
import { Loader2, BookA, X } from "lucide-react";

interface DictionaryPopoverProps {
  word: string;
  x: number;
  y: number;
  onClose: () => void;
}

export function DictionaryPopover({ word, x, y, onClose }: DictionaryPopoverProps) {
  const [definition, setDefinition] = useState<DictionaryDefinition | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let ignore = false;
    lookupWord(word).then((res) => {
      if (!ignore) {
        setDefinition(res);
        setLoading(false);
      }
    });
    return () => {
      ignore = true;
    };
  }, [word]);

  const viewportWidth = typeof window !== "undefined" ? window.innerWidth : 1024;
  const viewportHeight = typeof window !== "undefined" ? window.innerHeight : 768;

  return (
    <div
      className="pt-glass fixed z-50 text-[var(--pt-ink)] rounded-2xl w-72 max-h-80 overflow-y-auto"
      style={{
        top: Math.max(12, Math.min(y + 12, viewportHeight - 280)),
        left: Math.max(12, Math.min(x - 144, viewportWidth - 300)),
      }}
    >
      <div className="sticky top-0 bg-[var(--pt-surface)]/95 backdrop-blur-md px-3.5 py-2.5 border-b border-[var(--pt-border)] flex items-center justify-between">
        <div className="flex items-center gap-2 min-w-0">
          <BookA className="w-4 h-4 text-[var(--pt-accent)] shrink-0" />
          <h3 className="font-editorial font-medium capitalize text-base truncate">
            {word.trim().replace(/[^a-zA-Z-]/g, "")}
          </h3>
          {definition?.phonetic && (
            <span className="text-xs text-[var(--pt-ink-subtle)] font-mono truncate">
              {definition.phonetic}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close definition"
          className="p-1 hover:bg-[var(--pt-surface-raised)] rounded-full cursor-pointer text-[var(--pt-ink-muted)]"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-3.5">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-6 gap-2 text-[var(--pt-ink-muted)]">
            <Loader2 className="w-5 h-5 animate-spin text-[var(--pt-accent)]" />
            <span className="text-xs">Looking up word...</span>
          </div>
        ) : definition ? (
          <div className="space-y-4">
            {definition.meanings.slice(0, 2).map((meaning, idx) => (
              <div key={idx} className="space-y-1.5">
                <span className="text-[10px] font-mono font-semibold text-[var(--pt-accent)] uppercase tracking-[0.12em]">
                  {meaning.partOfSpeech}
                </span>
                <ul className="space-y-2">
                  {meaning.definitions.slice(0, 2).map((def, dIdx) => (
                    <li key={dIdx} className="text-xs leading-relaxed">
                      <p className="text-[var(--pt-ink)]">
                        {dIdx + 1}. {def.definition}
                      </p>
                      {def.example && (
                        <p className="text-[11px] text-[var(--pt-ink-muted)] mt-1 italic">
                          &ldquo;{def.example}&rdquo;
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-4 text-xs text-[var(--pt-ink-subtle)]">
            No definition found for this word.
          </div>
        )}
      </div>
    </div>
  );
}

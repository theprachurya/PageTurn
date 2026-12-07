"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookmarkPlus,
  Check,
  Copy,
  Highlighter,
  MessageSquare,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/input";
import { formatQuoteCitation } from "@/lib/export-markdown";
import { enqueue } from "@/lib/offline-queue";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import type { StudioBook } from "./session-log-modal";

export type EditorialMarkColor = "ochre" | "sage" | "rose" | "slate";

interface EditorialMarkOption {
  id: EditorialMarkColor;
  label: string;
  meaning: string;
  bg: string;
  stroke: string;
  markClass: string;
}

const EDITORIAL_MARKS: readonly EditorialMarkOption[] = [
  {
    id: "ochre",
    label: "Ochre",
    meaning: "Key passage",
    bg: "var(--mark-ochre)",
    stroke: "var(--mark-ochre-stroke)",
    markClass: "pt-mark-ochre",
  },
  {
    id: "sage",
    label: "Sage",
    meaning: "Reflection",
    bg: "var(--mark-sage)",
    stroke: "var(--mark-sage-stroke)",
    markClass: "pt-mark-sage",
  },
  {
    id: "rose",
    label: "Rose",
    meaning: "Question",
    bg: "var(--mark-rose)",
    stroke: "var(--mark-rose-stroke)",
    markClass: "pt-mark-rose",
  },
  {
    id: "slate",
    label: "Slate",
    meaning: "Reference",
    bg: "var(--mark-slate)",
    stroke: "var(--mark-slate-stroke)",
    markClass: "pt-mark-slate",
  },
];

interface CapturedSessionQuote {
  id: string;
  bookId: string;
  bookTitle: string;
  bookAuthor: string | null;
  text: string;
  note: string | null;
  color: EditorialMarkColor;
  createdAt: string;
}

function MarkUnderlinePreview({ color }: { color: EditorialMarkOption }) {
  return (
    <svg
      width="18"
      height="6"
      viewBox="0 0 18 6"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      {color.id === "ochre" ? (
        <line
          x1="1"
          y1="3"
          x2="17"
          y2="3"
          stroke={color.stroke}
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      ) : color.id === "sage" ? (
        <line
          x1="2"
          y1="3"
          x2="16"
          y2="3"
          stroke={color.stroke}
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeDasharray="0.1 4.2"
        />
      ) : color.id === "rose" ? (
        <path
          d="M1 3.5 Q 3 1, 5 3.5 T 9 3.5 T 13 3.5 T 17 3"
          stroke={color.stroke}
          strokeWidth="1.7"
          strokeLinecap="round"
        />
      ) : (
        <>
          <line
            x1="1"
            y1="1.8"
            x2="17"
            y2="1.8"
            stroke={color.stroke}
            strokeWidth="1.3"
            strokeLinecap="round"
          />
          <line
            x1="1"
            y1="4.4"
            x2="17"
            y2="4.4"
            stroke={color.stroke}
            strokeWidth="1.3"
            strokeLinecap="round"
          />
        </>
      )}
    </svg>
  );
}

export interface QuickQuoteCaptureProps {
  book: StudioBook;
}

export function QuickQuoteCapture({ book }: QuickQuoteCaptureProps) {
  const [quoteText, setQuoteText] = useState("");
  const [marginNote, setMarginNote] = useState("");
  const [selectedColor, setSelectedColor] = useState<EditorialMarkColor>("ochre");
  const [saving, setSaving] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [sessionQuotes, setSessionQuotes] = useState<CapturedSessionQuote[]>([]);

  const handleSaveQuote = async (event: FormEvent) => {
    event.preventDefault();
    const trimmedText = quoteText.trim();
    if (!trimmedText) {
      toast.error("Paste or type a quote before saving");
      return;
    }

    const trimmedNote = marginNote.trim() || null;
    const id = crypto.randomUUID();
    const createdAt = new Date().toISOString();

    setSaving(true);
    try {
      await enqueue({
        type: "addHighlight",
        args: {
          id,
          bookId: book.book_id,
          cfiRange: `studio-note-${Date.now()}`,
          color: selectedColor,
          note: trimmedNote,
          text: trimmedText,
          createdAt,
        },
      });

      setSessionQuotes((prev) => [
        {
          id,
          bookId: book.book_id,
          bookTitle: book.title,
          bookAuthor: book.author,
          text: trimmedText,
          note: trimmedNote,
          color: selectedColor,
          createdAt,
        },
        ...prev,
      ]);

      setQuoteText("");
      setMarginNote("");
      toast.success(`Quote saved to "${book.title}" marginalia`);
    } catch (err) {
      console.error("Failed to save studio quote:", err);
      toast.error("Could not save quote right now");
    } finally {
      setSaving(false);
    }
  };

  const handleCopyCitation = async (
    payload: {
      text: string;
      note?: string | null;
      title?: string | null;
      author?: string | null;
    },
    targetId: string
  ) => {
    const formatted = formatQuoteCitation({
      text: payload.text,
      note: payload.note,
      title: payload.title,
      author: payload.author,
    });
    if (!formatted) return;

    try {
      await navigator.clipboard.writeText(formatted);
      setCopiedId(targetId);
      toast.success("Formatted citation copied");
      window.setTimeout(() => {
        setCopiedId((current) => (current === targetId ? null : current));
      }, 1800);
    } catch {
      toast.error("Clipboard access unavailable");
    }
  };

  return (
    <Card variant="surface" padding="none">
      <CardHeader className="border-b border-[var(--border-subtle)] pb-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="space-y-1">
            <p className="pt-small-caps text-[11px] font-medium text-[var(--ink-3)]">
              On-the-Fly Marginalia
            </p>
            <CardTitle as="h2" className="text-[length:var(--step-2)]">
              Quick Quote Capture
            </CardTitle>
            <CardDescription>
              Capture lines from a physical edition or e-book directly into {book.title}.
            </CardDescription>
          </div>
          <Link
            href={`/book/${book.book_id}`}
            className="inline-flex min-h-8 items-center gap-1 rounded-[var(--r-1)] px-2 py-1 text-[length:var(--step--1)] font-medium text-[var(--accent-primary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--accent-hover)] transition-colors"
          >
            <span>Dossier</span>
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        </div>
      </CardHeader>

      <CardContent className="pt-5 space-y-6">
        <form onSubmit={(event) => void handleSaveQuote(event)} className="space-y-4">
          <Textarea
            label="Quote or passage"
            surface="subtle"
            rows={4}
            value={quoteText}
            onChange={(event) => setQuoteText(event.target.value)}
            placeholder="Transcribe a passage while reading..."
            disabled={saving}
          />

          <Textarea
            label="Margin note (optional)"
            surface="subtle"
            rows={2}
            value={marginNote}
            onChange={(event) => setMarginNote(event.target.value)}
            placeholder="Add context, page number, or reflection..."
            disabled={saving}
          />

          <div className="space-y-2">
            <span className="block text-[length:var(--step--1)] font-medium text-[var(--text-primary)]">
              Editorial mark
            </span>
            <div
              role="radiogroup"
              aria-label="Editorial highlight mark"
              className="grid grid-cols-2 sm:grid-cols-4 gap-2"
            >
              {EDITORIAL_MARKS.map((mark) => {
                const isSelected = selectedColor === mark.id;
                return (
                  <button
                    key={mark.id}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    disabled={saving}
                    onClick={() => setSelectedColor(mark.id)}
                    className={cn(
                      "flex flex-col items-start gap-1 rounded-[var(--r-2)] border p-2.5 text-left transition-colors cursor-pointer",
                      "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]",
                      isSelected
                        ? "border-[var(--accent-primary)] ring-1 ring-[var(--accent-primary)] bg-[var(--bg-subtle)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--hairline-strong)]"
                    )}
                  >
                    <div className="flex w-full items-center justify-between gap-1.5">
                      <span
                        className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 font-mono text-[11px] font-medium text-[var(--text-primary)]"
                        style={{ backgroundColor: mark.bg }}
                      >
                        <span
                          aria-hidden="true"
                          className="size-1.5 rounded-full"
                          style={{ backgroundColor: mark.stroke }}
                        />
                        {mark.label}
                      </span>
                      <MarkUnderlinePreview color={mark} />
                    </div>
                    <span className="text-[11px] text-[var(--text-secondary)] pl-0.5">
                      {mark.meaning}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <Button
              type="submit"
              variant="strong"
              size="md"
              loading={saving}
              disabled={!quoteText.trim()}
              icon={<BookmarkPlus className="size-4" />}
              className="flex-1 sm:flex-initial"
            >
              Save to Marginalia
            </Button>

            <Button
              type="button"
              variant="standard"
              size="md"
              disabled={!quoteText.trim() || saving}
              icon={
                copiedId === "draft" ? (
                  <Check className="size-4 text-[var(--accent-sage)]" />
                ) : (
                  <Copy className="size-4" />
                )
              }
              onClick={() =>
                void handleCopyCitation(
                  {
                    text: quoteText,
                    note: marginNote,
                    title: book.title,
                    author: book.author,
                  },
                  "draft"
                )
              }
            >
              {copiedId === "draft" ? "Copied" : "Copy Citation"}
            </Button>
          </div>
        </form>

        {/* Session Captured Quotes List */}
        <div className="border-t border-[var(--border-subtle)] pt-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Highlighter className="size-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
              <h3 className="text-[length:var(--step--1)] font-semibold text-[var(--text-primary)]">
                Captured This Session
              </h3>
            </div>
            <Badge tone="neutral" size="sm">
              {sessionQuotes.length}
            </Badge>
          </div>

          {sessionQuotes.length === 0 ? (
            <p className="rounded-[var(--r-2)] border border-dashed border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-4 py-4 text-[length:var(--step--1)] text-[var(--text-secondary)]">
              Quotes you save during this session appear here for quick copying and review.
            </p>
          ) : (
            <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
              {sessionQuotes.map((quote) => {
                const mark =
                  EDITORIAL_MARKS.find((m) => m.id === quote.color) ?? EDITORIAL_MARKS[0];
                return (
                  <article
                    key={quote.id}
                    className="rounded-[var(--r-2)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5 space-y-2.5"
                    style={{ borderLeftWidth: "3px", borderLeftColor: mark.stroke }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] px-2 py-0.5 font-mono text-[10px] font-medium text-[var(--text-primary)]"
                        style={{ backgroundColor: mark.bg }}
                      >
                        <span>{mark.label}</span>
                        <span aria-hidden="true">/</span>
                        <span className="truncate max-w-[140px]">{quote.bookTitle}</span>
                      </span>
                      <span className="font-mono text-[10px] text-[var(--ink-3)] tabular-nums">
                        {new Date(quote.createdAt).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>

                    <blockquote className="font-editorial italic text-[length:var(--step-0)] leading-relaxed text-[var(--text-primary)]">
                      <span className={mark.markClass}>&ldquo;{quote.text}&rdquo;</span>
                    </blockquote>

                    {quote.note ? (
                      <div className="flex items-start gap-2 rounded-[var(--r-1)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-2">
                        <MessageSquare
                          className="size-3.5 shrink-0 mt-0.5 text-[var(--accent-primary)]"
                          aria-hidden="true"
                        />
                        <p className="text-[12px] leading-relaxed text-[var(--text-secondary)]">
                          {quote.note}
                        </p>
                      </div>
                    ) : null}

                    <div className="flex justify-end">
                      <Button
                        type="button"
                        variant="quiet"
                        size="sm"
                        icon={
                          copiedId === quote.id ? (
                            <Check className="size-3.5 text-[var(--accent-sage)]" />
                          ) : (
                            <Copy className="size-3.5" />
                          )
                        }
                        onClick={() =>
                          void handleCopyCitation(
                            {
                              text: quote.text,
                              note: quote.note,
                              title: quote.bookTitle,
                              author: quote.bookAuthor,
                            },
                            quote.id
                          )
                        }
                      >
                        {copiedId === quote.id ? "Copied" : "Copy Citation"}
                      </Button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

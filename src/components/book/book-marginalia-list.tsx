"use client";

import { useId, useMemo, useState, type KeyboardEvent } from "react";
import Link from "next/link";
import {
  Bookmark,
  BookOpen,
  Check,
  Copy,
  Highlighter,
  MessageSquare,
  Pencil,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Textarea } from "@/components/ui/input";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { SkeletonBlock } from "@/components/ui/skeleton";
import { Tabs, type TabOption } from "@/components/ui/tabs";
import { formatQuoteCitation } from "@/lib/export-markdown";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

export interface MarginaliaHighlight {
  id: string;
  book_id: string;
  cfi_range: string;
  color: string;
  text?: string | null;
  note?: string | null;
  created_at: string;
}

export interface MarginaliaBookmark {
  id: string;
  book_id: string;
  cfi: string;
  label: string | null;
  created_at: string;
}

export interface BookMarginaliaListProps {
  bookId: string;
  bookTitle: string;
  bookAuthor?: string | null;
  highlights: MarginaliaHighlight[];
  bookmarks: MarginaliaBookmark[];
  loading?: boolean;
  onUpdateHighlightNote: (highlightId: string, note: string | null) => Promise<void>;
  onDeleteHighlight: (highlightId: string) => Promise<void>;
  onDeleteBookmark: (bookmarkId: string) => Promise<void>;
}

type MarginaliaFilter = "all" | "highlights" | "bookmarks";
type MarkShape = "solid" | "dotted" | "wavy" | "double" | "dashed";

interface MarkVisual {
  label: string;
  bg: string;
  stroke: string;
  shape: MarkShape;
  markClass?: string;
}

function resolveMarkVisual(color: string): MarkVisual {
  const normalized = color.trim().toLowerCase();
  if (normalized === "yellow" || normalized === "ochre") {
    return {
      label: "Ochre",
      bg: "var(--mark-ochre)",
      stroke: "var(--mark-ochre-stroke)",
      shape: "solid",
      markClass: "pt-mark-ochre",
    };
  }
  if (normalized === "green" || normalized === "sage") {
    return {
      label: "Sage",
      bg: "var(--mark-sage)",
      stroke: "var(--mark-sage-stroke)",
      shape: "dotted",
      markClass: "pt-mark-sage",
    };
  }
  if (normalized === "red" || normalized === "rose") {
    return {
      label: "Rose",
      bg: "var(--mark-rose)",
      stroke: "var(--mark-rose-stroke)",
      shape: "wavy",
      markClass: "pt-mark-rose",
    };
  }
  if (normalized === "blue" || normalized === "slate") {
    return {
      label: "Slate",
      bg: "var(--mark-slate)",
      stroke: "var(--mark-slate-stroke)",
      shape: "double",
      markClass: "pt-mark-slate",
    };
  }
  if (normalized === "purple") {
    return {
      label: "Violet",
      bg: "color-mix(in oklab, #9333ea 14%, var(--bg-surface))",
      stroke: "#7e22ce",
      shape: "dashed",
    };
  }
  return {
    label: "Highlight",
    bg: "var(--bg-subtle)",
    stroke: color || "var(--accent-primary)",
    shape: "solid",
  };
}

function MarkShapeGlyph({ shape, stroke }: { shape: MarkShape; stroke: string }) {
  return (
    <svg
      width="20"
      height="8"
      viewBox="0 0 20 8"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      {shape === "solid" ? (
        <line x1="1" y1="4" x2="19" y2="4" stroke={stroke} strokeWidth="2.2" strokeLinecap="round" />
      ) : shape === "dotted" ? (
        <line
          x1="2"
          y1="4"
          x2="18"
          y2="4"
          stroke={stroke}
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeDasharray="0.1 4.5"
        />
      ) : shape === "wavy" ? (
        <path
          d="M1 4.5 Q 3.5 1.5, 6 4.5 T 11 4.5 T 16 4.5 T 19 4"
          stroke={stroke}
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      ) : shape === "double" ? (
        <>
          <line x1="1" y1="2.4" x2="19" y2="2.4" stroke={stroke} strokeWidth="1.4" strokeLinecap="round" />
          <line x1="1" y1="5.6" x2="19" y2="5.6" stroke={stroke} strokeWidth="1.4" strokeLinecap="round" />
        </>
      ) : (
        <line
          x1="1"
          y1="4"
          x2="19"
          y2="4"
          stroke={stroke}
          strokeWidth="2"
          strokeLinecap="round"
          strokeDasharray="4 3"
        />
      )}
    </svg>
  );
}

function formatEntryTimestamp(value: string, includeTime = false): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Unknown date";
  if (includeTime) {
    return date.toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  }
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

type CombinedMarginaliaEntry =
  | { kind: "highlight"; createdAtMs: number; item: MarginaliaHighlight }
  | { kind: "bookmark"; createdAtMs: number; item: MarginaliaBookmark };

export function BookMarginaliaList({
  bookId,
  bookTitle,
  bookAuthor,
  highlights,
  bookmarks,
  loading = false,
  onUpdateHighlightNote,
  onDeleteHighlight,
  onDeleteBookmark,
}: BookMarginaliaListProps) {
  const headingId = useId();
  const panelId = useId();
  const [filter, setFilter] = useState<MarginaliaFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [editingHighlightId, setEditingHighlightId] = useState<string | null>(null);
  const [draftNote, setDraftNote] = useState("");
  const [savingNoteId, setSavingNoteId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<{
    kind: "highlight" | "bookmark";
    id: string;
    preview: string;
  } | null>(null);
  const [deleting, setDeleting] = useState(false);

  const totalCount = highlights.length + bookmarks.length;

  const tabs: readonly TabOption<MarginaliaFilter>[] = useMemo(
    () => [
      { value: "all", label: `All (${totalCount})`, panelId },
      { value: "highlights", label: `Highlights (${highlights.length})`, panelId },
      { value: "bookmarks", label: `Bookmarks (${bookmarks.length})`, panelId },
    ],
    [bookmarks.length, highlights.length, panelId, totalCount]
  );

  const filteredEntries = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const entries: CombinedMarginaliaEntry[] = [];

    if (filter === "all" || filter === "highlights") {
      for (const hl of highlights) {
        if (query) {
          const hay = `${hl.text || ""} ${hl.note || ""} ${hl.color || ""}`.toLowerCase();
          if (!hay.includes(query)) continue;
        }
        entries.push({
          kind: "highlight",
          createdAtMs: new Date(hl.created_at).getTime() || 0,
          item: hl,
        });
      }
    }

    if (filter === "all" || filter === "bookmarks") {
      for (const bm of bookmarks) {
        if (query) {
          const hay = `${bm.label || "Saved Bookmark"}`.toLowerCase();
          if (!hay.includes(query)) continue;
        }
        entries.push({
          kind: "bookmark",
          createdAtMs: new Date(bm.created_at).getTime() || 0,
          item: bm,
        });
      }
    }

    return entries.sort((a, b) => b.createdAtMs - a.createdAtMs);
  }, [bookmarks, filter, highlights, searchQuery]);

  const startEditingNote = (hl: MarginaliaHighlight) => {
    setEditingHighlightId(hl.id);
    setDraftNote(hl.note ?? "");
  };

  const cancelEditingNote = () => {
    setEditingHighlightId(null);
    setDraftNote("");
  };

  const handleSaveNote = async (highlightId: string) => {
    setSavingNoteId(highlightId);
    try {
      const normalized = draftNote.trim() ? draftNote.trim() : null;
      await onUpdateHighlightNote(highlightId, normalized);
      setEditingHighlightId(null);
      setDraftNote("");
    } finally {
      setSavingNoteId(null);
    }
  };

  const handleNoteKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>, highlightId: string) => {
    if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
      event.preventDefault();
      void handleSaveNote(highlightId);
    } else if (event.key === "Escape") {
      event.preventDefault();
      cancelEditingNote();
    }
  };

  const handleCopyCitation = async (hl: MarginaliaHighlight) => {
    const quoteText = hl.text?.trim() || hl.note?.trim() || "";
    if (!quoteText) return;
    const citation = formatQuoteCitation({
      text: quoteText,
      note: hl.text?.trim() ? hl.note : undefined,
      title: bookTitle,
      author: bookAuthor,
    });
    try {
      await navigator.clipboard.writeText(citation);
      setCopiedId(hl.id);
      toast.success("Quote citation copied to clipboard");
      window.setTimeout(() => {
        setCopiedId((current) => (current === hl.id ? null : current));
      }, 1800);
    } catch {
      toast.error("Clipboard access unavailable");
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      if (pendingDelete.kind === "highlight") {
        await onDeleteHighlight(pendingDelete.id);
      } else {
        await onDeleteBookmark(pendingDelete.id);
      }
      setPendingDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <section aria-labelledby={headingId}>
      <Card variant="surface">
        <CardHeader className="gap-4 border-b border-[var(--border-subtle)] pb-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <p className="pt-small-caps text-[length:var(--step--1)] font-medium text-[var(--ink-3)]">
                Annotations &amp; Placeholders
              </p>
              <CardTitle id={headingId} as="h2" className="text-[length:var(--step-2)]">
                Marginalia &amp; Bookmarks
              </CardTitle>
              <CardDescription className="font-mono tabular-nums">
                {highlights.length} {highlights.length === 1 ? "highlight" : "highlights"},{" "}
                {bookmarks.length} {bookmarks.length === 1 ? "bookmark" : "bookmarks"}
              </CardDescription>
            </div>

            <Link
              href={`/read/${bookId}`}
              className={cn(
                "inline-flex min-h-9 items-center gap-1.5 rounded-[var(--r-2)] px-3.5 py-1.5",
                "border border-[var(--hairline-strong)] bg-[var(--bg-subtle)] text-[length:var(--step--1)] font-medium text-[var(--text-primary)]",
                "hover:bg-[var(--surface-sunken)] hover:border-[var(--ink-3)] transition-colors motion-reduce:transition-none",
                "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
              )}
            >
              <BookOpen className="size-3.5" aria-hidden="true" />
              <span>Open in Reader</span>
            </Link>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <Tabs
              tabs={tabs}
              value={filter}
              onValueChange={setFilter}
              variant="pills"
              ariaLabel="Filter marginalia by type"
            />

            <Input
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search quotes, notes, bookmarks..."
              aria-label="Search within book marginalia"
              surface="subtle"
              containerClassName="sm:w-64"
              className="min-h-10 py-1.5 text-[length:var(--step--1)]"
              leadingIcon={<Search className="size-4" />}
              trailingElement={
                searchQuery ? (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    aria-label="Clear marginalia search"
                    className="inline-flex size-7 items-center justify-center rounded-[var(--r-1)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    <X className="size-3.5" aria-hidden="true" />
                  </button>
                ) : null
              }
            />
          </div>
        </CardHeader>

        <CardContent id={panelId} role="tabpanel" className="pt-5">
          {loading ? (
            <div className="space-y-3">
              <SkeletonBlock lines={3} />
              <SkeletonBlock lines={2} />
            </div>
          ) : totalCount === 0 ? (
            <EmptyState
              sentence="Your margins are still clean. Open the reader to highlight passages, jot margin notes, or save a bookmark."
              action={
                <Link
                  href={`/read/${bookId}`}
                  className={cn(
                    "inline-flex min-h-10 items-center justify-center gap-2 rounded-[var(--r-2)] px-4 py-2",
                    "border border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-ink)]",
                    "text-[length:var(--step-0)] font-medium hover:bg-[var(--accent-hover)] transition-colors motion-reduce:transition-none",
                    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
                  )}
                >
                  <BookOpen className="size-4" aria-hidden="true" />
                  <span>Read &amp; Annotate</span>
                </Link>
              }
            />
          ) : filteredEntries.length === 0 ? (
            <EmptyState
              sentence={
                searchQuery.trim()
                  ? "No marginalia or bookmarks match your search."
                  : filter === "highlights"
                    ? "No highlights captured in this volume yet."
                    : "No bookmarks placed in this volume yet."
              }
              action={
                searchQuery.trim() ? (
                  <Button variant="standard" size="sm" onClick={() => setSearchQuery("")}>
                    Clear Search
                  </Button>
                ) : (
                  <Link
                    href={`/read/${bookId}`}
                    className={cn(
                      "inline-flex min-h-10 items-center justify-center gap-2 rounded-[var(--r-2)] px-4 py-2",
                      "border border-[var(--hairline-strong)] bg-[var(--bg-subtle)] text-[var(--text-primary)]",
                      "text-[length:var(--step-0)] font-medium hover:bg-[var(--surface-sunken)] transition-colors motion-reduce:transition-none"
                    )}
                  >
                    <BookOpen className="size-4" aria-hidden="true" />
                    <span>Open in Reader</span>
                  </Link>
                )
              }
            />
          ) : (
            <div className="space-y-4">
              {filteredEntries.map((entry) => {
                if (entry.kind === "bookmark") {
                  const bm = entry.item;
                  return (
                    <article
                      key={`bm-${bm.id}`}
                      className="rounded-[var(--r-2)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4 transition-colors hover:border-[var(--hairline-strong)]"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0 flex-1">
                          <div className="flex size-9 shrink-0 items-center justify-center rounded-[var(--r-2)] bg-[var(--accent-soft)] text-[var(--accent-primary)]">
                            <Bookmark className="size-4" aria-hidden="true" />
                          </div>
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <Badge tone="accent" size="sm">
                                Bookmark
                              </Badge>
                              <span className="font-mono text-[11px] text-[var(--ink-3)] tabular-nums">
                                {formatEntryTimestamp(bm.created_at, true)}
                              </span>
                            </div>
                            <p className="font-editorial text-[length:var(--step-1)] font-medium text-[var(--text-primary)] break-words">
                              {bm.label?.trim() || "Saved Bookmark"}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <Link
                            href={`/read/${bookId}`}
                            className={cn(
                              "inline-flex min-h-8 items-center gap-1.5 rounded-[var(--r-1)] px-2.5 py-1",
                              "text-[length:var(--step--1)] font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]",
                              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
                            )}
                          >
                            <BookOpen className="size-3.5" aria-hidden="true" />
                            <span>Resume</span>
                          </Link>
                          <Button
                            type="button"
                            variant="quiet"
                            size="sm"
                            aria-label={`Delete bookmark ${bm.label?.trim() || "Saved Bookmark"}`}
                            className="text-[var(--text-secondary)] hover:text-[var(--danger)]"
                            icon={<Trash2 className="size-3.5" />}
                            onClick={() =>
                              setPendingDelete({
                                kind: "bookmark",
                                id: bm.id,
                                preview: bm.label?.trim() || "Saved Bookmark",
                              })
                            }
                          >
                            Delete
                          </Button>
                        </div>
                      </div>
                    </article>
                  );
                }

                const hl = entry.item;
                const visual = resolveMarkVisual(hl.color);
                const isEditing = editingHighlightId === hl.id;
                const isSavingNote = savingNoteId === hl.id;
                const hasCitationSource = Boolean(hl.text?.trim() || hl.note?.trim());

                return (
                  <article
                    key={`hl-${hl.id}`}
                    className="rounded-[var(--r-2)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5 space-y-3.5 transition-colors hover:border-[var(--hairline-strong)]"
                    style={{ borderLeftWidth: "4px", borderLeftColor: visual.stroke }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className="inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] px-2.5 py-1 text-[11px] font-mono font-medium text-[var(--text-primary)]"
                          style={{ backgroundColor: visual.bg }}
                        >
                          <span
                            aria-hidden="true"
                            className="size-2 rounded-full shrink-0"
                            style={{ backgroundColor: visual.stroke }}
                          />
                          <MarkShapeGlyph shape={visual.shape} stroke={visual.stroke} />
                          <span>{visual.label}</span>
                        </span>

                        <span className="inline-flex items-center gap-1 text-[11px] font-mono text-[var(--ink-3)] tabular-nums">
                          <Highlighter className="size-3" aria-hidden="true" />
                          <span>{formatEntryTimestamp(hl.created_at)}</span>
                        </span>
                      </div>

                      <Link
                        href={`/read/${bookId}`}
                        className={cn(
                          "inline-flex min-h-8 items-center gap-1.5 rounded-[var(--r-1)] px-2.5 py-1",
                          "text-[length:var(--step--1)] font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]",
                          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
                        )}
                      >
                        <BookOpen className="size-3.5" aria-hidden="true" />
                        <span>Jump to Reader</span>
                      </Link>
                    </div>

                    {hl.text?.trim() ? (
                      <blockquote
                        className="font-editorial italic text-[length:var(--step-1)] leading-relaxed text-[var(--text-primary)] pl-3.5 border-l-2"
                        style={{ borderLeftColor: visual.stroke }}
                      >
                        <span className={cn(visual.markClass)}>
                          &ldquo;{hl.text.trim()}&rdquo;
                        </span>
                      </blockquote>
                    ) : (
                      <p className="text-[length:var(--step--1)] italic text-[var(--text-secondary)]">
                        Marked passage (open in reader to view full excerpt).
                      </p>
                    )}

                    {isEditing ? (
                      <div className="space-y-2.5 rounded-[var(--r-2)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5">
                        <Textarea
                          label="Margin note"
                          value={draftNote}
                          onChange={(event) => setDraftNote(event.target.value)}
                          onKeyDown={(event) => handleNoteKeyDown(event, hl.id)}
                          rows={3}
                          placeholder="Write your reflection or cross-reference..."
                          disabled={isSavingNote}
                          hint="Leave blank and save to remove the note. Press Ctrl+Enter to save."
                          autoFocus
                        />
                        <div className="flex flex-wrap items-center justify-end gap-2">
                          <Button
                            type="button"
                            variant="standard"
                            size="sm"
                            disabled={isSavingNote}
                            onClick={cancelEditingNote}
                          >
                            Cancel
                          </Button>
                          <Button
                            type="button"
                            variant="strong"
                            size="sm"
                            loading={isSavingNote}
                            onClick={() => void handleSaveNote(hl.id)}
                          >
                            Save Note
                          </Button>
                        </div>
                      </div>
                    ) : hl.note?.trim() ? (
                      <div className="flex items-start justify-between gap-3 rounded-[var(--r-2)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3.5 py-2.5">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <MessageSquare
                            className="size-4 shrink-0 mt-0.5 text-[var(--accent-primary)]"
                            aria-hidden="true"
                          />
                          <p className="text-[length:var(--step--1)] leading-relaxed text-[var(--text-primary)] whitespace-pre-line break-words">
                            {hl.note.trim()}
                          </p>
                        </div>
                        <Button
                          type="button"
                          variant="quiet"
                          size="sm"
                          icon={<Pencil className="size-3.5" />}
                          onClick={() => startEditingNote(hl)}
                          className="shrink-0"
                        >
                          Edit
                        </Button>
                      </div>
                    ) : null}

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
                      <div className="flex flex-wrap items-center gap-2">
                        {!isEditing && !hl.note?.trim() ? (
                          <Button
                            type="button"
                            variant="quiet"
                            size="sm"
                            icon={<Pencil className="size-3.5" />}
                            onClick={() => startEditingNote(hl)}
                          >
                            Add Margin Note
                          </Button>
                        ) : null}

                        <Button
                          type="button"
                          variant="standard"
                          size="sm"
                          disabled={!hasCitationSource}
                          icon={
                            copiedId === hl.id ? (
                              <Check className="size-3.5 text-[var(--accent-sage)]" />
                            ) : (
                              <Copy className="size-3.5" />
                            )
                          }
                          onClick={() => void handleCopyCitation(hl)}
                        >
                          {copiedId === hl.id ? "Copied" : "Copy Citation"}
                        </Button>
                      </div>

                      <Button
                        type="button"
                        variant="quiet"
                        size="sm"
                        aria-label="Delete highlight"
                        className="text-[var(--text-secondary)] hover:text-[var(--danger)]"
                        icon={<Trash2 className="size-3.5" />}
                        onClick={() =>
                          setPendingDelete({
                            kind: "highlight",
                            id: hl.id,
                            preview:
                              hl.text?.trim() || hl.note?.trim() || "this highlighted passage",
                          })
                        }
                      >
                        Delete
                      </Button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <ModalDialog
        open={Boolean(pendingDelete)}
        onClose={() => {
          if (!deleting) setPendingDelete(null);
        }}
        title={pendingDelete?.kind === "highlight" ? "Delete Highlight" : "Delete Bookmark"}
        description="This permanently removes the annotation from your dossier and reader."
        size="sm"
        preventClose={deleting}
      >
        <div className="space-y-5">
          {pendingDelete ? (
            <p className="rounded-[var(--r-2)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3 font-editorial text-[length:var(--step-0)] italic text-[var(--text-primary)] line-clamp-3">
              &ldquo;{pendingDelete.preview}&rdquo;
            </p>
          ) : null}
          <div className="flex flex-wrap items-center justify-end gap-2.5">
            <Button
              variant="standard"
              size="md"
              autoFocus
              disabled={deleting}
              onClick={() => setPendingDelete(null)}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              size="md"
              loading={deleting}
              onClick={() => void handleConfirmDelete()}
            >
              {pendingDelete?.kind === "highlight" ? "Delete Highlight" : "Delete Bookmark"}
            </Button>
          </div>
        </div>
      </ModalDialog>
    </section>
  );
}

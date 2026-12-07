"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowUpRight,
  BookOpen,
  Check,
  Copy,
  Download,
  Highlighter,
  MessageSquare,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { removeHighlight } from "@/app/actions/reader.actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Select } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { Pill } from "@/components/ui/pill";
import { SkeletonBlock, SkeletonLine } from "@/components/ui/skeleton";
import { formatAnnotationsMarkdown, formatQuoteCitation } from "@/lib/export-markdown";
import { removeLocalHighlight } from "@/lib/offline-queue";
import { createClient } from "@/lib/supabase/client";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

interface HighlightRow {
  id: string;
  book_id: string;
  cfi_range: string;
  color: string;
  text?: string | null;
  note?: string | null;
  created_at: string;
  books?: {
    id: string;
    title: string;
    author: string | null;
  } | null;
}

type MarkFamily = "ochre" | "sage" | "rose" | "slate" | "purple";
type MarkFilter = "all" | MarkFamily;
type MarkShape = "solid" | "dotted" | "wavy" | "double" | "dashed";

interface MarkVisual {
  family: MarkFamily;
  label: string;
  meaning: string;
  bg: string;
  stroke: string;
  shape: MarkShape;
  markClass?: string;
}

const MARK_FILTERS: ReadonlyArray<{
  id: MarkFilter;
  label: string;
  description: string;
  stroke?: string;
  shape?: MarkShape;
}> = [
  { id: "all", label: "All Marks", description: "Show every highlight and margin note" },
  {
    id: "ochre",
    label: "Ochre",
    description: "Key passages (Ochre & Yellow)",
    stroke: "var(--mark-ochre-stroke)",
    shape: "solid",
  },
  {
    id: "sage",
    label: "Sage",
    description: "Reflections (Sage & Green)",
    stroke: "var(--mark-sage-stroke)",
    shape: "dotted",
  },
  {
    id: "rose",
    label: "Rose",
    description: "Questions (Rose & Red)",
    stroke: "var(--mark-rose-stroke)",
    shape: "wavy",
  },
  {
    id: "slate",
    label: "Slate",
    description: "References (Slate & Blue)",
    stroke: "var(--mark-slate-stroke)",
    shape: "double",
  },
  {
    id: "purple",
    label: "Violet",
    description: "Cross-notes (Purple)",
    stroke: "color-mix(in oklab, #9333ea 72%, var(--text-primary))",
    shape: "dashed",
  },
];

function resolveHighlightMark(color: string): MarkVisual {
  const normalized = color.trim().toLowerCase();

  if (normalized === "yellow" || normalized === "ochre") {
    return {
      family: "ochre",
      label: normalized === "yellow" ? "Ochre (Yellow)" : "Ochre",
      meaning: "Key passage",
      bg: "var(--mark-ochre)",
      stroke: "var(--mark-ochre-stroke)",
      shape: "solid",
      markClass: "pt-mark-ochre",
    };
  }
  if (normalized === "green" || normalized === "sage") {
    return {
      family: "sage",
      label: normalized === "green" ? "Sage (Green)" : "Sage",
      meaning: "Reflection",
      bg: "var(--mark-sage)",
      stroke: "var(--mark-sage-stroke)",
      shape: "dotted",
      markClass: "pt-mark-sage",
    };
  }
  if (normalized === "red" || normalized === "rose") {
    return {
      family: "rose",
      label: normalized === "red" ? "Rose (Red)" : "Rose",
      meaning: "Question",
      bg: "var(--mark-rose)",
      stroke: "var(--mark-rose-stroke)",
      shape: "wavy",
      markClass: "pt-mark-rose",
    };
  }
  if (normalized === "blue" || normalized === "slate") {
    return {
      family: "slate",
      label: normalized === "blue" ? "Slate (Blue)" : "Slate",
      meaning: "Reference",
      bg: "var(--mark-slate)",
      stroke: "var(--mark-slate-stroke)",
      shape: "double",
      markClass: "pt-mark-slate",
    };
  }
  if (normalized === "purple") {
    return {
      family: "purple",
      label: "Violet",
      meaning: "Cross-note",
      bg: "color-mix(in oklab, #9333ea 14%, var(--bg-surface))",
      stroke: "color-mix(in oklab, #9333ea 72%, var(--text-primary))",
      shape: "dashed",
    };
  }

  return {
    family: "ochre",
    label: color || "Mark",
    meaning: "Highlight",
    bg: "var(--mark-ochre)",
    stroke: "var(--mark-ochre-stroke)",
    shape: "solid",
    markClass: "pt-mark-ochre",
  };
}

function MarkShapeGlyph({ shape, stroke }: { shape: MarkShape; stroke: string }) {
  return (
    <svg
      width="18"
      height="8"
      viewBox="0 0 18 8"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      {shape === "solid" ? (
        <line
          x1="1"
          y1="4"
          x2="17"
          y2="4"
          stroke={stroke}
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      ) : shape === "dotted" ? (
        <line
          x1="2"
          y1="4"
          x2="16"
          y2="4"
          stroke={stroke}
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeDasharray="0.1 4.2"
        />
      ) : shape === "wavy" ? (
        <path
          d="M1 4.5 Q 3.2 1.5, 5.4 4.5 T 9.8 4.5 T 14.2 4.5 T 17 4"
          stroke={stroke}
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      ) : shape === "double" ? (
        <>
          <line
            x1="1"
            y1="2.3"
            x2="17"
            y2="2.3"
            stroke={stroke}
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          <line
            x1="1"
            y1="5.7"
            x2="17"
            y2="5.7"
            stroke={stroke}
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </>
      ) : (
        <line
          x1="1"
          y1="4"
          x2="17"
          y2="4"
          stroke={stroke}
          strokeWidth="2"
          strokeLinecap="round"
          strokeDasharray="3.8 2.8"
        />
      )}
    </svg>
  );
}

function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
}

function formatDateLabel(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Unknown date";
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export default function HighlightsPage() {
  const [highlights, setHighlights] = useState<HighlightRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedBookId, setSelectedBookId] = useState<string>("all");
  const [selectedMark, setSelectedMark] = useState<MarkFilter>("all");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<HighlightRow | null>(null);
  const [deleting, setDeleting] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const loadHighlights = useCallback(async () => {
    setLoadError(null);

    if (!isSupabaseConfigured()) {
      setLoadError(
        "Supabase environment variables are not configured in this workspace."
      );
      setLoading(false);
      return;
    }

    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        setLoading(false);
        return;
      }

      const { data, error } = await supabase
        .from("highlights")
        .select("id, book_id, cfi_range, color, text, note, created_at, books (id, title, author)")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (error) throw error;
      setHighlights((data as unknown as HighlightRow[]) || []);
    } catch (err) {
      console.error("Failed to load highlights:", err);
      setLoadError("Could not load your marginalia archive right now.");
      toast.error("Could not load highlights");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let ignore = false;
    async function run() {
      if (!ignore) await loadHighlights();
    }
    void run();
    return () => {
      ignore = true;
    };
  }, [loadHighlights]);

  useEffect(() => {
    const onSlash = (event: KeyboardEvent) => {
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select" || target?.isContentEditable) {
        return;
      }
      event.preventDefault();
      searchInputRef.current?.focus();
    };
    window.addEventListener("keydown", onSlash);
    return () => window.removeEventListener("keydown", onSlash);
  }, []);

  const booksWithNotes = useMemo(() => {
    const map = new Map<string, { id: string; title: string; count: number }>();
    for (const hl of highlights) {
      const existing = map.get(hl.book_id);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(hl.book_id, {
          id: hl.book_id,
          title: hl.books?.title || "Untitled Book",
          count: 1,
        });
      }
    }
    return [...map.values()].sort((a, b) => a.title.localeCompare(b.title));
  }, [highlights]);

  const bookSelectOptions = useMemo(
    () => [
      { value: "all", label: `All Volumes (${highlights.length})` },
      ...booksWithNotes.map((book) => ({
        value: book.id,
        label: `${book.title} (${book.count})`,
      })),
    ],
    [booksWithNotes, highlights.length]
  );

  const filteredHighlights = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return highlights.filter((hl) => {
      if (selectedBookId !== "all" && hl.book_id !== selectedBookId) return false;
      if (selectedMark !== "all") {
        const mark = resolveHighlightMark(hl.color);
        if (mark.family !== selectedMark) return false;
      }
      if (q) {
        const hay = `${hl.text || ""} ${hl.note || ""} ${hl.books?.title || ""} ${hl.books?.author || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [highlights, searchQuery, selectedBookId, selectedMark]);

  const hasActiveFilters =
    Boolean(searchQuery.trim()) || selectedBookId !== "all" || selectedMark !== "all";

  const resetFilters = () => {
    setSearchQuery("");
    setSelectedBookId("all");
    setSelectedMark("all");
  };

  const handleCopyCitation = async (hl: HighlightRow) => {
    const text = hl.text?.trim() || hl.note?.trim() || "";
    if (!text) return;
    const formatted = formatQuoteCitation({
      text,
      note: hl.text?.trim() ? hl.note : undefined,
      title: hl.books?.title,
      author: hl.books?.author,
    });
    try {
      await navigator.clipboard.writeText(formatted);
      setCopiedId(hl.id);
      toast.success("Citation copied to clipboard");
      window.setTimeout(() => {
        setCopiedId((current) => (current === hl.id ? null : current));
      }, 1800);
    } catch {
      toast.error("Clipboard access unavailable");
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    const targetId = pendingDelete.id;
    setDeleting(true);
    try {
      await removeHighlight(targetId);
      await removeLocalHighlight(targetId).catch(() => undefined);
      setHighlights((prev) => prev.filter((item) => item.id !== targetId));
      setPendingDelete(null);
      toast.success("Highlight removed");
    } catch {
      toast.error("Failed to delete highlight");
    } finally {
      setDeleting(false);
    }
  };

  const handleExportFilteredMarkdown = () => {
    const books = new Map<string, { id: string; title: string; author?: string | null }>();
    for (const hl of filteredHighlights) {
      if (!books.has(hl.book_id)) {
        books.set(hl.book_id, {
          id: hl.book_id,
          title: hl.books?.title || "Untitled Book",
          author: hl.books?.author || null,
        });
      }
    }

    const md = formatAnnotationsMarkdown({
      exportedAt: new Date().toISOString(),
      books: [...books.values()],
      highlights: filteredHighlights.map((hl) => ({
        book_id: hl.book_id,
        text: hl.text,
        note: hl.note,
        color: hl.color,
        created_at: hl.created_at,
      })),
      bookmarks: [],
    });

    const blob = new Blob([md], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `pageturn-highlights-${new Date().toISOString().slice(0, 10)}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success(`Exported ${filteredHighlights.length} highlight(s) as Markdown`);
  };

  if (loading) {
    return (
      <div
        aria-busy="true"
        aria-label="Loading marginalia archive"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-6 lg:py-10 space-y-8"
      >
        <div className="space-y-2.5 border-b border-[var(--border-subtle)] pb-5">
          <SkeletonLine width="1/4" height="sm" />
          <SkeletonLine width="1/3" height="lg" />
          <SkeletonLine width="1/2" height="sm" />
        </div>

        <SkeletonBlock lines={2} />

        <div className="grid grid-cols-1 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <SkeletonBlock key={i} lines={4} />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-6 lg:py-10 space-y-8">
      {/* Masthead */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[var(--border-subtle)] pb-5">
        <div className="space-y-1.5">
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[var(--ink-3)]">
            Commonplace Archive
          </p>
          <h1 className="font-editorial text-[length:var(--step-3)] sm:text-[length:var(--step-4)] font-medium leading-[1.08] tracking-tight text-[var(--text-primary)]">
            Highlights &amp; Marginalia
          </h1>
          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <Badge tone="neutral" size="sm">
              {filteredHighlights.length} of {highlights.length} notes
            </Badge>
            <Badge tone="sage" size="sm">
              {booksWithNotes.length} {booksWithNotes.length === 1 ? "volume" : "volumes"}
            </Badge>
          </div>
        </div>

        <Button
          type="button"
          variant="strong"
          size="md"
          icon={<Download className="size-4" />}
          onClick={handleExportFilteredMarkdown}
          disabled={filteredHighlights.length === 0}
          className="shrink-0 self-start sm:self-auto"
        >
          Export Markdown ({filteredHighlights.length})
        </Button>
      </div>

      {loadError ? (
        <Card variant="subtle" padding="md" role="alert" className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-[length:var(--step--1)] text-[var(--danger)]">
            <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
            <span>{loadError}</span>
          </div>
          <Button
            type="button"
            variant="standard"
            size="sm"
            onClick={() => {
              setLoading(true);
              void loadHighlights();
            }}
          >
            Retry
          </Button>
        </Card>
      ) : null}

      {/* Search & Filter Controls */}
      <Card variant="surface" padding="md">
        <section aria-label="Filter marginalia" className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5 items-end">
            <Input
              ref={searchInputRef}
              label="Search passages and notes"
              type="search"
              placeholder="Search quotes, notes, titles, or authors (/)"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              leadingIcon={<Search className="size-4" />}
              trailingElement={
                searchQuery ? (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    aria-label="Clear search"
                    className="inline-flex size-7 items-center justify-center rounded-[var(--r-1)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    <X className="size-3.5" aria-hidden="true" />
                  </button>
                ) : null
              }
              surface="subtle"
              containerClassName="sm:col-span-8"
            />

            <Select
              label="Filter by book"
              value={selectedBookId}
              onChange={(e) => setSelectedBookId(e.target.value)}
              options={bookSelectOptions}
              containerClassName="sm:col-span-4"
              className="bg-[var(--bg-subtle)]"
            />
          </div>

          <div
            role="group"
            aria-label="Filter by highlight mark"
            className="flex flex-wrap items-center gap-2 pt-1"
          >
            {MARK_FILTERS.map((mf) => (
              <Pill
                key={mf.id}
                active={selectedMark === mf.id}
                onClick={() => setSelectedMark(mf.id)}
                icon={
                  mf.shape && mf.stroke ? (
                    <MarkShapeGlyph shape={mf.shape} stroke={mf.stroke} />
                  ) : undefined
                }
              >
                {mf.label}
              </Pill>
            ))}

            {hasActiveFilters ? (
              <Button
                type="button"
                variant="quiet"
                size="sm"
                onClick={resetFilters}
                className="ml-auto text-[var(--text-secondary)]"
              >
                Clear filters
              </Button>
            ) : null}
          </div>
        </section>
      </Card>

      {/* Archival Quotation Cards */}
      {filteredHighlights.length === 0 ? (
        <EmptyState
          variant="surface"
          eyebrow={highlights.length === 0 ? "Commonplace Ledger" : "No Matches"}
          icon={<Highlighter className="size-5" aria-hidden="true" />}
          title={
            highlights.length === 0
              ? "No highlights captured yet"
              : "No matching highlights"
          }
          description={
            highlights.length === 0
              ? "Select any passage while reading an EPUB or transcribe lines in the Focus Studio to gather highlights, margin notes, and citations here."
              : "Try clearing or adjusting your search query, volume filter, or editorial mark."
          }
          action={
            highlights.length === 0 ? (
              <Link
                href="/shelf"
                className={cn(
                  "inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--r-2)] px-5 py-2.5",
                  "border border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-ink)]",
                  "text-[length:var(--step-0)] font-medium hover:bg-[var(--accent-hover)] transition-colors"
                )}
              >
                <BookOpen className="size-4" aria-hidden="true" />
                <span>Open Reading Desk</span>
              </Link>
            ) : (
              <Button type="button" variant="standard" onClick={resetFilters}>
                Clear Filters
              </Button>
            )
          }
          secondaryAction={
            highlights.length === 0 ? (
              <Link
                href="/studio"
                className={cn(
                  "inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--r-2)] px-5 py-2.5",
                  "border border-[var(--hairline-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)]",
                  "text-[length:var(--step-0)] font-medium hover:bg-[var(--bg-subtle)] transition-colors"
                )}
              >
                <span>Open Focus Studio</span>
              </Link>
            ) : undefined
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {filteredHighlights.map((hl) => {
            const mark = resolveHighlightMark(hl.color);
            const bookTitle = hl.books?.title || "Untitled Book";
            const isCopied = copiedId === hl.id;

            return (
              <Card
                key={hl.id}
                variant="surface"
                className="overflow-hidden transition-colors hover:border-[var(--hairline-strong)]"
                style={{ borderLeftWidth: "4px", borderLeftColor: mark.stroke }}
              >
                <CardContent className="p-5 sm:p-6 space-y-4">
                  {/* Top Book Metadata & Mark Preview Row */}
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        <Link
                          href={`/book/${hl.book_id}`}
                          className="font-editorial text-[length:var(--step-1)] font-medium text-[var(--text-primary)] hover:text-[var(--accent-primary)] hover:underline underline-offset-4 truncate focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] rounded-[var(--r-1)]"
                        >
                          {bookTitle}
                        </Link>
                        <Link
                          href={`/book/${hl.book_id}`}
                          aria-label={`Open Dossier for ${bookTitle}`}
                          className="inline-flex items-center gap-0.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2 py-0.5 font-mono text-[10px] font-medium text-[var(--text-secondary)] hover:border-[var(--hairline-strong)] hover:text-[var(--text-primary)] transition-colors"
                        >
                          <span>Dossier</span>
                          <ArrowUpRight className="size-2.5" aria-hidden="true" />
                        </Link>
                      </div>
                      {hl.books?.author ? (
                        <p className="text-xs text-[var(--text-secondary)] truncate">
                          by {hl.books.author}
                        </p>
                      ) : null}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <span
                        className="inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] px-2.5 py-1 font-mono text-[11px] font-medium text-[var(--text-primary)]"
                        style={{ backgroundColor: mark.bg }}
                        title={mark.meaning}
                      >
                        <MarkShapeGlyph shape={mark.shape} stroke={mark.stroke} />
                        <span>{mark.label}</span>
                      </span>
                      <Badge tone="outline" size="sm">
                        {formatDateLabel(hl.created_at)}
                      </Badge>
                    </div>
                  </div>

                  {/* Highlighted Passage with .pt-mark-* Shape Preview */}
                  {hl.text ? (
                    <blockquote className="font-editorial italic text-[length:var(--step-1)] leading-relaxed text-[var(--text-primary)] pl-3.5 border-l border-[var(--hairline-strong)]">
                      {mark.markClass ? (
                        <span className={mark.markClass}>&ldquo;{hl.text}&rdquo;</span>
                      ) : (
                        <span
                          className="rounded-[var(--r-1)] px-1 underline decoration-dashed decoration-2 underline-offset-[3px]"
                          style={{
                            backgroundColor: mark.bg,
                            textDecorationColor: mark.stroke,
                          }}
                        >
                          &ldquo;{hl.text}&rdquo;
                        </span>
                      )}
                    </blockquote>
                  ) : null}

                  {/* Attached Margin Note */}
                  {hl.note ? (
                    <div className="flex items-start gap-2.5 rounded-[var(--r-2)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5 text-[length:var(--step--1)] text-[var(--text-secondary)]">
                      <MessageSquare
                        className="size-4 text-[var(--accent-primary)] mt-0.5 shrink-0"
                        aria-hidden="true"
                      />
                      <p className="leading-relaxed whitespace-pre-line break-words">
                        {hl.note}
                      </p>
                    </div>
                  ) : null}

                  {/* Action Strip */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--border-subtle)]">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/read/${hl.book_id}`}
                        className={cn(
                          "inline-flex min-h-9 items-center justify-center gap-1.5 rounded-[var(--r-1)] px-3 py-1.5",
                          "border border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-ink)]",
                          "text-[length:var(--step--1)] font-medium hover:bg-[var(--accent-hover)] transition-colors"
                        )}
                      >
                        <BookOpen className="size-3.5" aria-hidden="true" />
                        <span>Read</span>
                      </Link>
                      <Link
                        href={`/book/${hl.book_id}`}
                        className={cn(
                          "inline-flex min-h-9 items-center justify-center gap-1.5 rounded-[var(--r-1)] px-3 py-1.5",
                          "border border-[var(--hairline-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)]",
                          "text-[length:var(--step--1)] font-medium hover:bg-[var(--bg-subtle)] transition-colors"
                        )}
                      >
                        <span>Dossier</span>
                        <ArrowUpRight className="size-3.5" aria-hidden="true" />
                      </Link>
                    </div>

                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="standard"
                        size="sm"
                        disabled={!hl.text?.trim() && !hl.note?.trim()}
                        icon={
                          isCopied ? (
                            <Check className="size-3.5 text-[var(--accent-sage)]" />
                          ) : (
                            <Copy className="size-3.5" />
                          )
                        }
                        onClick={() => void handleCopyCitation(hl)}
                      >
                        {isCopied ? "Copied" : "Copy Citation"}
                      </Button>

                      <Button
                        type="button"
                        variant="quiet"
                        size="sm"
                        aria-label={`Delete highlight from ${bookTitle}`}
                        className="text-[var(--text-secondary)] hover:text-[var(--danger)]"
                        icon={<Trash2 className="size-3.5" />}
                        onClick={() => setPendingDelete(hl)}
                      >
                        Delete
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Accessible Delete Confirmation Modal */}
      <ModalDialog
        open={Boolean(pendingDelete)}
        onClose={() => {
          if (!deleting) setPendingDelete(null);
        }}
        title="Delete Highlight"
        description="Remove this highlight and its margin note from your archive?"
        size="sm"
        preventClose={deleting}
      >
        <div className="space-y-5">
          {pendingDelete ? (
            <div className="rounded-[var(--r-2)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5 space-y-1.5">
              <p className="font-mono text-[11px] text-[var(--ink-3)] truncate">
                {pendingDelete.books?.title || "Untitled Book"}
              </p>
              <p className="font-editorial italic text-[length:var(--step-0)] text-[var(--text-primary)] line-clamp-3">
                {pendingDelete.text
                  ? `"${pendingDelete.text}"`
                  : pendingDelete.note || "Selected highlight"}
              </p>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center justify-end gap-2.5">
            <Button
              type="button"
              variant="standard"
              size="md"
              autoFocus
              disabled={deleting}
              onClick={() => setPendingDelete(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              size="md"
              loading={deleting}
              onClick={() => void handleConfirmDelete()}
            >
              Delete Highlight
            </Button>
          </div>
        </div>
      </ModalDialog>
    </div>
  );
}

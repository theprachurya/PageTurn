"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { removeHighlight } from "@/app/actions/reader.actions";
import { removeLocalHighlight } from "@/lib/offline-queue";
import { formatAnnotationsMarkdown, formatQuoteCitation } from "@/lib/export-markdown";
import { HIGHLIGHT_COLORS, type HighlightColor } from "@/components/reader/highlight-popover";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import {
  BookOpen,
  Copy,
  Download,
  Highlighter,
  MessageSquare,
  Search,
  Trash2,
  X,
} from "lucide-react";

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

const COLOR_FILTERS: Array<{ id: HighlightColor | "all"; label: string; dot?: string }> = [
  { id: "all", label: "All Ink" },
  { id: "yellow", label: "Yellow", dot: HIGHLIGHT_COLORS.yellow },
  { id: "green", label: "Green", dot: HIGHLIGHT_COLORS.green },
  { id: "blue", label: "Blue", dot: HIGHLIGHT_COLORS.blue },
  { id: "purple", label: "Purple", dot: HIGHLIGHT_COLORS.purple },
  { id: "red", label: "Red", dot: HIGHLIGHT_COLORS.red },
];

export default function HighlightsPage() {
  const [highlights, setHighlights] = useState<HighlightRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedBookId, setSelectedBookId] = useState<string>("all");
  const [selectedColor, setSelectedColor] = useState<HighlightColor | "all">("all");
  const searchInputRef = useRef<HTMLInputElement>(null);

  const loadHighlights = useCallback(async () => {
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

  const filteredHighlights = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return highlights.filter((hl) => {
      if (selectedBookId !== "all" && hl.book_id !== selectedBookId) return false;
      if (selectedColor !== "all" && hl.color !== selectedColor) return false;
      if (q) {
        const hay = `${hl.text || ""} ${hl.note || ""} ${hl.books?.title || ""} ${hl.books?.author || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [highlights, searchQuery, selectedBookId, selectedColor]);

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
      toast.success("Citation copied to clipboard");
    } catch {
      toast.error("Clipboard access unavailable");
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this highlight and note?")) return;
    try {
      await removeHighlight(id);
      await removeLocalHighlight(id).catch(() => undefined);
      setHighlights((prev) => prev.filter((item) => item.id !== id));
      toast.success("Highlight deleted");
    } catch {
      toast.error("Failed to delete highlight");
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
      <div className="max-w-5xl mx-auto px-5 sm:px-8 py-10 space-y-5">
        <div className="h-10 w-64 rounded-xl bg-[var(--pt-surface-raised)] animate-pulse" />
        <div className="grid gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-32 rounded-2xl bg-[var(--pt-surface-raised)] animate-pulse"
            />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-5 sm:px-8 py-7 sm:py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-editorial text-3xl sm:text-4xl font-medium tracking-tight text-[var(--pt-ink)]">
            Highlights &amp; Marginalia
          </h1>
          <p className="text-xs sm:text-sm text-[var(--pt-ink-muted)] font-mono mt-1 tabular-nums">
            {filteredHighlights.length} of {highlights.length} notes across {booksWithNotes.length}{" "}
            {booksWithNotes.length === 1 ? "book" : "books"}
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportFilteredMarkdown}
          disabled={filteredHighlights.length === 0}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[var(--pt-accent)] hover:bg-[var(--pt-accent-hover)] text-[var(--pt-accent-ink)] font-semibold text-xs transition-colors disabled:opacity-40 cursor-pointer shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Export Markdown ({filteredHighlights.length})</span>
        </button>
      </div>

      {/* Search & Filter Controls */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1 group">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--pt-ink-subtle)] group-focus-within:text-[var(--pt-accent)] transition-colors" />
            <input
              ref={searchInputRef}
              type="text"
              placeholder="Search passages, notes, titles, or authors (/)"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-9 py-2.5 rounded-full bg-[var(--pt-surface)] border border-[var(--pt-border)] focus:outline-none focus:border-[var(--pt-accent)] text-sm text-[var(--pt-ink)] placeholder:text-[var(--pt-ink-subtle)]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[var(--pt-ink-subtle)] hover:text-[var(--pt-ink)] cursor-pointer"
                aria-label="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <select
            aria-label="Filter by book"
            value={selectedBookId}
            onChange={(e) => setSelectedBookId(e.target.value)}
            className="px-4 py-2.5 rounded-full bg-[var(--pt-surface)] border border-[var(--pt-border)] text-xs font-medium text-[var(--pt-ink)] focus:outline-none focus:border-[var(--pt-accent)] cursor-pointer"
          >
            <option value="all">All Books ({highlights.length})</option>
            {booksWithNotes.map((book) => (
              <option key={book.id} value={book.id}>
                {book.title} ({book.count})
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap gap-2">
          {COLOR_FILTERS.map((cf) => {
            const active = selectedColor === cf.id;
            return (
              <button
                key={cf.id}
                type="button"
                onClick={() => setSelectedColor(cf.id)}
                className={cn(
                  "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs border transition-colors cursor-pointer",
                  active
                    ? "bg-[var(--pt-ink)] text-[var(--pt-bg)] border-transparent font-medium"
                    : "bg-[var(--pt-surface)] text-[var(--pt-ink-muted)] border-[var(--pt-border)] hover:text-[var(--pt-ink)]"
                )}
              >
                {cf.dot && (
                  <span
                    className="w-2.5 h-2.5 rounded-full border border-black/20"
                    style={{ backgroundColor: cf.dot }}
                  />
                )}
                <span>{cf.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Archival Quotation Cards */}
      {filteredHighlights.length === 0 ? (
        <div className="pt-surface rounded-3xl text-center py-16 px-6 space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-[var(--pt-accent-soft)] flex items-center justify-center mx-auto text-[var(--pt-accent)]">
            <Highlighter className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-editorial text-2xl font-medium text-[var(--pt-ink)]">
              {highlights.length === 0 ? "No highlights captured yet" : "No matching highlights"}
            </h2>
            <p className="text-sm text-[var(--pt-ink-muted)] max-w-md mx-auto mt-1">
              {highlights.length === 0
                ? "Select any passage while reading an EPUB to save highlights, attach margin notes, and collect citations here."
                : "Try adjusting your search query, book filter, or ink color."}
            </p>
          </div>
          {highlights.length === 0 && (
            <Link
              href="/shelf"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[var(--pt-surface-raised)] border border-[var(--pt-border)] text-xs font-medium text-[var(--pt-accent)]"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Open Shelf</span>
            </Link>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {filteredHighlights.map((hl) => {
            const swatch = HIGHLIGHT_COLORS[hl.color as HighlightColor] || hl.color || "#fef08a";
            return (
              <article
                key={hl.id}
                className="pt-surface rounded-2xl p-5 sm:p-6 space-y-3.5 transition-colors hover:border-[var(--pt-border-strong)]"
                style={{ borderLeftWidth: "4px", borderLeftColor: swatch }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <Link
                      href={`/read/${hl.book_id}`}
                      className="font-editorial text-base font-medium text-[var(--pt-accent)] hover:underline truncate"
                    >
                      {hl.books?.title || "Untitled Book"}
                    </Link>
                    {hl.books?.author && (
                      <span className="text-[var(--pt-ink-muted)] truncate">
                        by {hl.books.author}
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] font-mono text-[var(--pt-ink-subtle)]">
                    {new Date(hl.created_at).toLocaleDateString()}
                  </span>
                </div>

                {hl.text && (
                  <blockquote className="font-editorial italic text-base sm:text-lg leading-relaxed text-[var(--pt-ink)] pl-3.5 border-l border-[var(--pt-border-strong)]">
                    &ldquo;{hl.text}&rdquo;
                  </blockquote>
                )}

                {hl.note && (
                  <div className="flex items-start gap-2 rounded-xl bg-[var(--pt-bg)] border border-[var(--pt-border)] p-3 text-xs text-[var(--pt-ink-muted)]">
                    <MessageSquare className="w-3.5 h-3.5 text-[var(--pt-accent)] mt-0.5 shrink-0" />
                    <p className="leading-relaxed">{hl.note}</p>
                  </div>
                )}

                <div className="flex items-center justify-between pt-1">
                  <Link
                    href={`/read/${hl.book_id}`}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--pt-ink-muted)] hover:text-[var(--pt-accent)] transition-colors"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>Open Book</span>
                  </Link>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleCopyCitation(hl)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--pt-surface-raised)] border border-[var(--pt-border)] hover:border-[var(--pt-border-strong)] text-xs text-[var(--pt-ink)] transition-colors cursor-pointer"
                    >
                      <Copy className="w-3 h-3" />
                      <span>Copy Citation</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(hl.id)}
                      className="p-1.5 rounded-full text-[var(--pt-ink-subtle)] hover:text-red-500 hover:bg-red-500/10 transition-colors cursor-pointer"
                      aria-label="Delete highlight"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

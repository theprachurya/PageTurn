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
  { id: "all", label: "All Colors" },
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
      toast.error("Could not load reading notes");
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
      <div className="max-w-5xl mx-auto px-4 md:px-8 py-10 space-y-4">
        <div className="h-10 w-64 rounded-xl bg-zinc-800/40 animate-pulse" />
        <div className="grid gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-32 rounded-2xl bg-zinc-800/30 animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-10 space-y-8 text-zinc-100">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#344137]/60">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="w-2 h-2 rounded-full bg-[#d7f36a]" />
            <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#d7f36a]">
              Knowledge Notebook
            </span>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-white tracking-tight">
            Highlights &amp; Margin Notes
          </h1>
          <p className="text-xs sm:text-sm text-zinc-400 font-mono mt-1">
            {filteredHighlights.length} of {highlights.length} annotations across {booksWithNotes.length}{" "}
            {booksWithNotes.length === 1 ? "book" : "books"}
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportFilteredMarkdown}
          disabled={filteredHighlights.length === 0}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#d7f36a] hover:bg-[#e7f4ad] text-[#17201b] font-display font-semibold text-xs transition-all disabled:opacity-40 cursor-pointer shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          Export Markdown ({filteredHighlights.length})
        </button>
      </header>

      {/* Search & Filter Controls */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
            <input
              ref={searchInputRef}
              type="text"
              placeholder="Search passages, notes, book titles, or authors... (/)"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-9 py-2.5 rounded-xl bg-[#1b241e] border border-[#344137] focus:outline-none focus:border-[#d7f36a]/60 text-xs sm:text-sm text-zinc-100 placeholder-zinc-500"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-zinc-500 hover:text-zinc-200 cursor-pointer"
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
            className="px-3.5 py-2.5 rounded-xl bg-[#1b241e] border border-[#344137] text-xs font-mono text-zinc-300 focus:outline-none focus:border-[#d7f36a]/60 cursor-pointer"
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
          {COLOR_FILTERS.map((cf) => (
            <button
              key={cf.id}
              type="button"
              onClick={() => setSelectedColor(cf.id)}
              className={cn(
                "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-mono border transition-all cursor-pointer",
                selectedColor === cf.id
                  ? "bg-[#d7f36a] text-[#17201b] border-[#d7f36a] font-bold"
                  : "bg-[#1b241e] text-zinc-400 border-[#344137] hover:text-zinc-200"
              )}
            >
              {cf.dot && (
                <span className="w-2.5 h-2.5 rounded-full border border-black/20" style={{ backgroundColor: cf.dot }} />
              )}
              {cf.label}
            </button>
          ))}
        </div>
      </section>

      {/* Highlights Stream */}
      {filteredHighlights.length === 0 ? (
        <div className="text-center py-20 px-6 bg-[#1b241e]/60 rounded-2xl border border-[#344137] space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-[#202a23] border border-[#344137] flex items-center justify-center mx-auto text-[#d7f36a]">
            <Highlighter className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display text-xl font-bold text-zinc-200">
              {highlights.length === 0 ? "No highlights captured yet" : "No matching highlights"}
            </h2>
            <p className="text-sm text-zinc-500 max-w-md mx-auto mt-1">
              {highlights.length === 0
                ? "Select any passage while reading an EPUB to highlight it in color, attach margin notes, and collect quotes here."
                : "Try adjusting your search query, book filter, or highlight color."}
            </p>
          </div>
          {highlights.length === 0 && (
            <Link
              href="/shelf"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#202a23] hover:bg-[#263229] border border-[#344137] text-xs font-mono text-[#d7f36a]"
            >
              <BookOpen className="w-3.5 h-3.5" />
              Open Shelf
            </Link>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {filteredHighlights.map((hl) => {
            const swatch = HIGHLIGHT_COLORS[hl.color as HighlightColor] || hl.color || "#fef08a";
            return (
              <article
                key={hl.id}
                className="rounded-2xl bg-[#1b241e] border border-[#344137] p-5 space-y-3 transition-colors hover:border-[#4b5a4d]"
                style={{ borderLeftWidth: "4px", borderLeftColor: swatch }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                  <div className="flex items-center gap-2 min-w-0">
                    <Link
                      href={`/read/${hl.book_id}`}
                      className="font-semibold text-[#d7f36a] hover:underline truncate"
                    >
                      {hl.books?.title || "Untitled Book"}
                    </Link>
                    {hl.books?.author && (
                      <span className="text-zinc-500 truncate">· {hl.books.author}</span>
                    )}
                  </div>
                  <span className="text-[11px] text-zinc-500">
                    {new Date(hl.created_at).toLocaleDateString()}
                  </span>
                </div>

                {hl.text && (
                  <blockquote className="font-serif text-base leading-relaxed text-zinc-100 pl-3 border-l border-zinc-700/80">
                    &ldquo;{hl.text}&rdquo;
                  </blockquote>
                )}

                {hl.note && (
                  <div className="flex items-start gap-2 rounded-xl bg-[#121a15] border border-[#344137] p-3 text-xs text-zinc-300">
                    <MessageSquare className="w-3.5 h-3.5 text-[#d7f36a] mt-0.5 shrink-0" />
                    <p className="leading-relaxed">{hl.note}</p>
                  </div>
                )}

                <div className="flex items-center justify-between pt-1">
                  <Link
                    href={`/read/${hl.book_id}`}
                    className="inline-flex items-center gap-1.5 text-xs font-mono text-zinc-400 hover:text-[#d7f36a] transition-colors"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    Open Book
                  </Link>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleCopyCitation(hl)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#202a23] hover:bg-[#263229] border border-[#344137] text-xs font-mono text-zinc-300 transition-colors cursor-pointer"
                    >
                      <Copy className="w-3 h-3" />
                      Copy Quote
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(hl.id)}
                      className="p-1.5 rounded-lg text-zinc-500 hover:text-red-400 hover:bg-red-950/20 transition-colors cursor-pointer"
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

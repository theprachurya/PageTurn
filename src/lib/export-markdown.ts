export interface ExportableHighlight {
  book_id: string;
  text?: string | null;
  note?: string | null;
  color?: string | null;
  created_at?: string | null;
}

export interface ExportableBookmark {
  book_id: string;
  label?: string | null;
  cfi?: string | null;
  created_at?: string | null;
}

export interface ExportableBook {
  id: string;
  title: string;
  author?: string | null;
}

export interface ExportPayload {
  exportedAt?: string;
  books?: ExportableBook[] | null;
  highlights?: ExportableHighlight[] | null;
  bookmarks?: ExportableBookmark[] | null;
}

export function formatQuoteCitation(input: {
  text: string;
  note?: string | null;
  title?: string | null;
  author?: string | null;
  chapter?: string | null;
}): string {
  const cleanText = input.text.trim().replace(/\s+/g, " ");
  if (!cleanText) return "";

  const parts: string[] = [`> "${cleanText}"`];
  const attribution: string[] = [];
  if (input.author?.trim()) attribution.push(input.author.trim());
  if (input.title?.trim()) attribution.push(`*${input.title.trim()}*`);
  if (input.chapter?.trim()) attribution.push(input.chapter.trim());

  if (attribution.length > 0) {
    parts.push(`— ${attribution.join(", ")}`);
  }
  if (input.note?.trim()) {
    parts.push(`Note: ${input.note.trim()}`);
  }
  return parts.join("\n");
}

/**
 * Formats a user's exported highlights and bookmarks into a clean Markdown document
 * suitable for Obsidian, Notion, or plain-text archiving.
 */
export function formatAnnotationsMarkdown(payload: ExportPayload): string {
  const books = payload.books || [];
  const highlights = payload.highlights || [];
  const bookmarks = payload.bookmarks || [];

  const bookMap = new Map<string, ExportableBook>(books.map((b) => [b.id, b]));
  const bookIds = new Set<string>([
    ...highlights.map((h) => h.book_id),
    ...bookmarks.map((b) => b.book_id),
  ]);

  const lines: string[] = [
    "# PageTurn Reading Notes & Annotations",
    "",
    `Exported: ${payload.exportedAt || new Date().toISOString()}`,
    "",
  ];

  if (bookIds.size === 0) {
    lines.push("_No highlights or bookmarks recorded yet._");
    return lines.join("\n");
  }

  for (const bookId of bookIds) {
    const book = bookMap.get(bookId);
    const title = book?.title || "Untitled Book";
    const author = book?.author ? ` — ${book.author}` : "";

    lines.push(`## ${title}${author}`);
    lines.push("");

    const bookHighlights = highlights.filter((h) => h.book_id === bookId);
    if (bookHighlights.length > 0) {
      lines.push("### Highlights");
      lines.push("");
      for (const hl of bookHighlights) {
        const snippet = (hl.text || "").trim();
        const colorTag = hl.color ? `[${hl.color}]` : "";
        if (snippet) {
          lines.push(`> ${snippet}`);
          lines.push("");
        }
        const metaParts: string[] = [];
        if (colorTag) metaParts.push(colorTag);
        if (hl.note?.trim()) metaParts.push(`Note: ${hl.note.trim()}`);
        if (metaParts.length > 0) {
          lines.push(`- ${metaParts.join(" · ")}`);
        }
        lines.push("");
      }
    }

    const bookBookmarks = bookmarks.filter((b) => b.book_id === bookId);
    if (bookBookmarks.length > 0) {
      lines.push("### Bookmarks");
      lines.push("");
      for (const bm of bookBookmarks) {
        const label = bm.label?.trim() || "Bookmark";
        const dateStr = bm.created_at ? bm.created_at.slice(0, 10) : "";
        lines.push(`- **${label}**${dateStr ? ` (${dateStr})` : ""}`);
      }
      lines.push("");
    }
  }

  return lines.join("\n").trimEnd() + "\n";
}

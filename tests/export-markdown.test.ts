import test, { describe } from "node:test";
import assert from "node:assert";
import { formatAnnotationsMarkdown } from "../src/lib/export-markdown";

describe("Markdown Annotations Export", () => {
  test("formats highlights, notes, and bookmarks grouped by book", () => {
    const md = formatAnnotationsMarkdown({
      exportedAt: "2026-11-25T10:00:00.000Z",
      books: [
        { id: "b1", title: "Dune", author: "Frank Herbert" },
        { id: "b2", title: "Piranesi", author: null },
      ],
      highlights: [
        {
          book_id: "b1",
          text: "Fear is the mind-killer.",
          note: "Core Litany",
          color: "yellow",
          created_at: "2026-11-20T12:00:00Z",
        },
      ],
      bookmarks: [
        {
          book_id: "b2",
          label: "The Vestibule",
          created_at: "2026-11-21T08:00:00Z",
        },
      ],
    });

    assert.match(md, /# PageTurn Reading Notes & Annotations/);
    assert.match(md, /## Dune — Frank Herbert/);
    assert.match(md, /> Fear is the mind-killer\./);
    assert.match(md, /\[yellow\] · Note: Core Litany/);
    assert.match(md, /## Piranesi\n/);
    assert.match(md, /- \*\*The Vestibule\*\* \(2026-11-21\)/);
  });

  test("handles empty exports gracefully", () => {
    const md = formatAnnotationsMarkdown({
      exportedAt: "2026-11-25T10:00:00.000Z",
      books: [],
      highlights: [],
      bookmarks: [],
    });

    assert.match(md, /_No highlights or bookmarks recorded yet\._/);
  });
});

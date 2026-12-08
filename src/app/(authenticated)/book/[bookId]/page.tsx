"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, BookOpenText, Pencil } from "lucide-react";
import {
  createCloudBookReview,
  deleteCloudBookReview,
  fetchCloudBookDossier,
  syncBookDossierMeta,
} from "@/app/actions/dossier.actions";
import {
  deleteBook,
  updateReadingStatus,
  type BookMetadata,
  type BookStatus,
} from "@/app/actions/library.actions";
import {
  getBookmarks,
  getHighlights,
  removeBookmark,
  removeHighlight,
  updateHighlight,
} from "@/app/actions/reader.actions";
import {
  BookDossierHero,
  type DossierBookData,
} from "@/components/book/book-dossier-hero";
import {
  BookMarginaliaList,
  type MarginaliaBookmark,
  type MarginaliaHighlight,
} from "@/components/book/book-marginalia-list";
import {
  BookReviewsSection,
  type BookReviewDraft,
} from "@/components/book/book-reviews-section";
import type { BookShelf, BookTag } from "@/types/library";
import { EditBookMetadataDialog } from "@/components/library/edit-book-metadata-dialog";
import { ManageCollectionsDialog } from "@/components/library/manage-collections-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { SkeletonBlock, SkeletonCover, SkeletonLine } from "@/components/ui/skeleton";
import { appEvents } from "@/lib/app-events";
import {
  getBookDossier,
  hydrateBookDossier,
  resolveEffectiveStatus,
  resolveTotalPages,
  subscribeBookDossiers,
  updateBookDossier,
  type BookDossierRecord,
  type BookReviewEntry,
  type ExtendedBookStatus,
} from "@/lib/book-dossier";
import { getCachedEpub, removeCachedEpub } from "@/lib/epub-cache";
import { formatAnnotationsMarkdown } from "@/lib/export-markdown";
import {
  enqueue,
  getLocalBookmarks,
  getLocalHighlights,
  getLocalReadingPosition,
  getQueue,
  isTransientError,
  purgeBookOfflineData,
  removeLocalBookmark,
  removeLocalHighlight,
  resolveConflict,
  updateLocalHighlight,
} from "@/lib/offline-queue";
import { createClient } from "@/lib/supabase/client";
import { toast } from "@/lib/toast";

interface UserBookQueryRow {
  id: string;
  book_id: string;
  status: string | null;
  current_cfi: string | null;
  progress_percentage: number | string | null;
  last_read_at: string | null;
  completed_at: string | null;
  books: {
    id: string;
    title: string | null;
    author: string | null;
    description: string | null;
    cover_url: string | null;
    created_at: string | null;
  } | null;
}

function normalizeBookStatus(value: string | null | undefined): BookStatus {
  if (value === "plan_to_read" || value === "completed" || value === "reading") {
    return value;
  }
  return "reading";
}

function formatLastRead(value: string | null): string {
  if (!value) return "Not opened yet";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Not opened yet";
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function slugifyFilename(title: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || "book";
}

export default function BookDossierPage() {
  const params = useParams<{ bookId: string }>();
  const router = useRouter();
  const bookId =
    typeof params?.bookId === "string"
      ? params.bookId
      : Array.isArray(params?.bookId)
        ? params.bookId[0] ?? ""
        : "";

  const [book, setBook] = useState<DossierBookData | null>(null);
  const [dossier, setDossier] = useState<BookDossierRecord>(() => ({
    bookId,
    updatedAt: new Date(0).toISOString(),
  }));
  const [highlights, setHighlights] = useState<MarginaliaHighlight[]>([]);
  const [bookmarks, setBookmarks] = useState<MarginaliaBookmark[]>([]);
  const [isCachedOffline, setIsCachedOffline] = useState(false);
  const [loading, setLoading] = useState(true);
  const [marginaliaLoading, setMarginaliaLoading] = useState(true);
  const [readerIdentity, setReaderIdentity] = useState({
    name: "Reader",
    handle: "@reader",
  });

  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [savingProgress, setSavingProgress] = useState(false);
  const [removingCache, setRemovingCache] = useState(false);
  const [deletingBook, setDeletingBook] = useState(false);

  const [editMetadataOpen, setEditMetadataOpen] = useState(false);
  const [manageCollectionsOpen, setManageCollectionsOpen] = useState(false);
  const [editionModalOpen, setEditionModalOpen] = useState(false);

  const [editionPages, setEditionPages] = useState("");
  const [editionPublisher, setEditionPublisher] = useState("");
  const [editionYear, setEditionYear] = useState("");
  const [editionIsbn, setEditionIsbn] = useState("");
  const [editionGenre, setEditionGenre] = useState("");
  const [editionError, setEditionError] = useState<string | null>(null);

  const loadMarginalia = useCallback(async (targetBookId: string) => {
    setMarginaliaLoading(true);
    try {
      const [queue, localHighlights, localBookmarks] = await Promise.all([
        getQueue().catch(() => []),
        getLocalHighlights(targetBookId).catch(() => []),
        getLocalBookmarks(targetBookId).catch(() => []),
      ]);

      const pendingHighlightAdds = new Set<string>();
      const pendingHighlightUpdates = new Set<string>();
      const pendingHighlightDeletes = new Set<string>();
      const pendingBookmarkAdds = new Set<string>();
      const pendingBookmarkDeletes = new Set<string>();

      for (const entry of queue) {
        const action = entry.action;
        if (action.type === "addHighlight" && action.args.bookId === targetBookId && action.args.id) {
          pendingHighlightAdds.add(action.args.id);
        } else if (action.type === "updateHighlight" && action.args.bookId === targetBookId) {
          pendingHighlightUpdates.add(action.args.id);
        } else if (action.type === "deleteHighlight" && action.args.bookId === targetBookId) {
          pendingHighlightDeletes.add(action.args.id);
        } else if (
          action.type === "addBookmark" &&
          action.args.bookId === targetBookId &&
          action.args.id
        ) {
          pendingBookmarkAdds.add(action.args.id);
        } else if (action.type === "removeBookmark" && action.args.bookId === targetBookId) {
          pendingBookmarkDeletes.add(action.args.id);
        }
      }

      let remoteHighlights: MarginaliaHighlight[] = [];
      let remoteBookmarks: MarginaliaBookmark[] = [];
      let usedOfflineFallback = false;

      try {
        const [hlRows, bmRows] = await Promise.all([
          getHighlights(targetBookId),
          getBookmarks(targetBookId),
        ]);
        remoteHighlights = (hlRows as MarginaliaHighlight[]) || [];
        remoteBookmarks = (bmRows as MarginaliaBookmark[]) || [];
      } catch {
        usedOfflineFallback = true;
      }

      if (usedOfflineFallback) {
        const mappedHighlights: MarginaliaHighlight[] = localHighlights
          .filter((item) => !pendingHighlightDeletes.has(item.id))
          .map((item) => ({
            id: item.id,
            book_id: item.bookId,
            cfi_range: item.cfiRange,
            color: item.color,
            text: item.text ?? null,
            note: item.note ?? null,
            created_at: item.createdAt,
          }));
        const mappedBookmarks: MarginaliaBookmark[] = localBookmarks
          .filter((item) => !pendingBookmarkDeletes.has(item.id))
          .map((item) => ({
            id: item.id,
            book_id: item.bookId,
            cfi: item.cfi,
            label: item.label,
            created_at: item.createdAt,
          }));
        setHighlights(mappedHighlights);
        setBookmarks(mappedBookmarks);
      } else {
        const highlightMap = new Map<string, MarginaliaHighlight>(
          remoteHighlights.map((item) => [item.id, item])
        );
        for (const localItem of localHighlights) {
          if (pendingHighlightAdds.has(localItem.id) || pendingHighlightUpdates.has(localItem.id)) {
            highlightMap.set(localItem.id, {
              id: localItem.id,
              book_id: localItem.bookId,
              cfi_range: localItem.cfiRange,
              color: localItem.color,
              text: localItem.text ?? null,
              note: localItem.note ?? null,
              created_at: localItem.createdAt,
            });
          }
        }
        for (const deletedId of pendingHighlightDeletes) {
          highlightMap.delete(deletedId);
        }

        const bookmarkMap = new Map<string, MarginaliaBookmark>(
          remoteBookmarks.map((item) => [item.id, item])
        );
        for (const localBm of localBookmarks) {
          if (pendingBookmarkAdds.has(localBm.id)) {
            bookmarkMap.set(localBm.id, {
              id: localBm.id,
              book_id: localBm.bookId,
              cfi: localBm.cfi,
              label: localBm.label,
              created_at: localBm.createdAt,
            });
          }
        }
        for (const deletedId of pendingBookmarkDeletes) {
          bookmarkMap.delete(deletedId);
        }

        setHighlights(
          [...highlightMap.values()].sort(
            (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
          )
        );
        setBookmarks(
          [...bookmarkMap.values()].sort(
            (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
          )
        );
      }
    } finally {
      setMarginaliaLoading(false);
    }
  }, []);

  const refreshCollections = useCallback(async (targetBookId: string) => {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const [{ data: tagsData }, { data: shelvesData }] = await Promise.all([
      supabase
        .from("book_tags")
        .select("tags (id, name, color)")
        .eq("user_id", user.id)
        .eq("book_id", targetBookId),
      supabase
        .from("shelf_books")
        .select("shelves (id, name)")
        .eq("user_id", user.id)
        .eq("book_id", targetBookId),
    ]);

    const nextTags: BookTag[] = [];
    for (const row of tagsData || []) {
      const tag = row.tags as unknown as BookTag | null;
      if (tag) nextTags.push(tag);
    }

    const nextShelves: BookShelf[] = [];
    for (const row of shelvesData || []) {
      const shelf = row.shelves as unknown as BookShelf | null;
      if (shelf) nextShelves.push(shelf);
    }

    setBook((prev) => (prev ? { ...prev, tags: nextTags, shelves: nextShelves } : prev));
  }, []);

  const loadDossierPage = useCallback(async () => {
    if (!bookId) {
      setLoading(false);
      setMarginaliaLoading(false);
      return;
    }

    setDossier(getBookDossier(bookId));

    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setBook(null);
      setLoading(false);
      setMarginaliaLoading(false);
      return;
    }

    const rawName =
      (user.user_metadata?.full_name as string | undefined) ||
      (user.user_metadata?.name as string | undefined) ||
      user.email?.split("@")[0] ||
      "Reader";
    const rawHandle =
      (user.email?.split("@")[0] || "reader").toLowerCase().replace(/[^a-z0-9_]/g, "") ||
      "reader";
    setReaderIdentity({ name: rawName, handle: `@${rawHandle}` });

    const [ubRes, tagsRes, shelvesRes, cachedEpub, localPos] = await Promise.all([
      supabase
        .from("user_books")
        .select(
          "id, book_id, status, current_cfi, progress_percentage, last_read_at, completed_at, books (id, title, author, description, cover_url, created_at)"
        )
        .eq("user_id", user.id)
        .eq("book_id", bookId)
        .maybeSingle(),
      supabase
        .from("book_tags")
        .select("tags (id, name, color)")
        .eq("user_id", user.id)
        .eq("book_id", bookId),
      supabase
        .from("shelf_books")
        .select("shelves (id, name)")
        .eq("user_id", user.id)
        .eq("book_id", bookId),
      getCachedEpub(bookId).catch(() => null),
      getLocalReadingPosition(bookId).catch(() => null),
    ]);

    setIsCachedOffline(Boolean(cachedEpub));

    const ub = ubRes.data as unknown as UserBookQueryRow | null;
    if (!ub || !ub.books) {
      setBook(null);
      setLoading(false);
      setMarginaliaLoading(false);
      return;
    }

    let resolvedProgress = Number(ub.progress_percentage) || 0;
    let resolvedCfi = ub.current_cfi || null;
    let resolvedLastRead = ub.last_read_at || null;

    if (localPos) {
      const conflict = resolveConflict(
        {
          cfi: localPos.cfi,
          progressPercentage: localPos.progressPercentage,
          timestamp: localPos.timestamp,
        },
        {
          cfi: ub.current_cfi || "",
          progressPercentage: resolvedProgress,
          timestamp: ub.last_read_at || "",
        }
      );
      resolvedProgress = conflict.resolved.progressPercentage;
      resolvedCfi = conflict.resolved.cfi || resolvedCfi;
      if (conflict.winner === "local" && localPos.timestamp) {
        resolvedLastRead = localPos.timestamp;
      }
    }

    const tags: BookTag[] = [];
    for (const row of tagsRes.data || []) {
      const tag = row.tags as unknown as BookTag | null;
      if (tag) tags.push(tag);
    }

    const shelves: BookShelf[] = [];
    for (const row of shelvesRes.data || []) {
      const shelf = row.shelves as unknown as BookShelf | null;
      if (shelf) shelves.push(shelf);
    }

    setBook({
      id: ub.id,
      book_id: ub.book_id,
      title: ub.books.title || "Untitled Book",
      author: ub.books.author || null,
      description: ub.books.description || null,
      cover_url: ub.books.cover_url || null,
      status: normalizeBookStatus(ub.status),
      current_cfi: resolvedCfi,
      progress_percentage: resolvedProgress,
      last_read_at: resolvedLastRead,
      completed_at: ub.completed_at || null,
      created_at: ub.books.created_at || null,
      tags,
      shelves,
    });
    setLoading(false);

    await Promise.all([
      loadMarginalia(bookId),
      fetchCloudBookDossier(bookId)
        .then((res) => {
          if (res.supported && res.patch) {
            setDossier(hydrateBookDossier(bookId, res.patch));
          }
        })
        .catch(() => {}),
    ]);
  }, [bookId, loadMarginalia]);

  useEffect(() => {
    let ignore = false;
    async function run() {
      if (!ignore) {
        await loadDossierPage();
      }
    }
    void run();
    const unsubDossiers = subscribeBookDossiers(() => {
      if (!ignore && bookId) {
        setDossier(getBookDossier(bookId));
      }
    });
    return () => {
      ignore = true;
      unsubDossiers();
    };
  }, [bookId, loadDossierPage]);

  const effectiveStatus = useMemo(
    () => resolveEffectiveStatus(book?.status, dossier),
    [book?.status, dossier]
  );

  const handleStatusChange = async (nextStatus: ExtendedBookStatus) => {
    if (!book) return;
    setUpdatingStatus(true);
    try {
      if (nextStatus === "dnf") {
        const updated = updateBookDossier(book.book_id, { dnf: true });
        setDossier(updated);
        void syncBookDossierMeta(book.book_id, { dnf: true }).catch(() => {});
        toast.success("Marked as Did Not Finish");
        return;
      }

      const clearedDnf = updateBookDossier(book.book_id, { dnf: false });
      setDossier(clearedDnf);
      await updateReadingStatus(book.book_id, nextStatus);

      setBook((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          status: nextStatus,
          progress_percentage:
            nextStatus === "completed"
              ? 100
              : nextStatus === "plan_to_read"
                ? 0
                : prev.progress_percentage,
          current_cfi: nextStatus === "plan_to_read" ? null : prev.current_cfi,
          completed_at:
            nextStatus === "completed"
              ? new Date().toISOString()
              : nextStatus === "plan_to_read"
                ? null
                : prev.completed_at,
        };
      });
      appEvents.notifyProgressUpdated();

      toast.success(
        nextStatus === "completed"
          ? "Marked as Finished"
          : nextStatus === "plan_to_read"
            ? "Moved to Want to Read"
            : "Moved to Currently Reading"
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update reading status");
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleRatingChange = (nextRating: number) => {
    if (!book) return;
    const next = updateBookDossier(book.book_id, { rating: nextRating });
    setDossier(next);
    void syncBookDossierMeta(book.book_id, { rating: nextRating }).catch(() => {});
    toast.success(nextRating > 0 ? `Rated ${nextRating} of 5 stars` : "Rating cleared");
  };

  const handleProgressSave = async (nextProgressPct: number, nextPage: number) => {
    if (!book) return;
    setSavingProgress(true);
    const nowIso = new Date().toISOString();
    const clampedPct = Math.max(0, Math.min(100, Math.round(nextProgressPct)));

    try {
      const nextDossier = updateBookDossier(book.book_id, { currentPage: nextPage });
      setDossier(nextDossier);

      await enqueue({
        type: "syncProgress",
        args: {
          bookId: book.book_id,
          cfi: book.current_cfi || "",
          progressPercentage: clampedPct,
          clientUpdatedAt: nowIso,
        },
      });

      setBook((prev) =>
        prev
          ? {
              ...prev,
              progress_percentage: clampedPct,
              last_read_at: nowIso,
            }
          : prev
      );
      appEvents.notifyProgressUpdated();
      toast.success(`Saved progress (${clampedPct}%, page ${nextPage})`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save reading progress");
    } finally {
      setSavingProgress(false);
    }
  };

  const handleRemoveOfflineCache = async () => {
    if (!book) return;
    setRemovingCache(true);
    try {
      await removeCachedEpub(book.book_id);
      setIsCachedOffline(false);
      toast.success("Removed offline copy from this device");
    } catch {
      toast.error("Failed to remove offline copy");
    } finally {
      setRemovingCache(false);
    }
  };

  const handleExportNotes = () => {
    if (!book) return;
    const markdown = formatAnnotationsMarkdown({
      exportedAt: new Date().toISOString(),
      books: [{ id: book.book_id, title: book.title, author: book.author }],
      highlights: highlights.map((hl) => ({
        book_id: hl.book_id,
        text: hl.text,
        note: hl.note,
        color: hl.color,
        created_at: hl.created_at,
      })),
      bookmarks: bookmarks.map((bm) => ({
        book_id: bm.book_id,
        label: bm.label,
        cfi: bm.cfi,
        created_at: bm.created_at,
      })),
    });

    const blob = new Blob([markdown], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${slugifyFilename(book.title)}-notes-${new Date().toISOString().slice(0, 10)}.md`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
    toast.success("Exported book notes as Markdown");
  };

  const handleDeleteBook = async () => {
    if (!book) return;
    setDeletingBook(true);
    try {
      await deleteBook(book.book_id);
      await removeCachedEpub(book.book_id);
      await purgeBookOfflineData(book.book_id);
      toast.success("Removed book from Vault");
      router.replace("/library");
    } catch (err) {
      setDeletingBook(false);
      toast.error(err instanceof Error ? err.message : "Failed to delete book");
    }
  };

  const handleMetadataSaved = (metadata: BookMetadata) => {
    setBook((prev) =>
      prev
        ? {
            ...prev,
            title: metadata.title,
            author: metadata.author || null,
            description: metadata.description || null,
            cover_url: metadata.cover_url || null,
          }
        : prev
    );
    toast.success("Book details updated");
  };

  const handleOpenEditionModal = () => {
    setEditionPages(dossier.pagesTotal ? String(dossier.pagesTotal) : "");
    setEditionPublisher(dossier.publisher || "");
    setEditionYear(dossier.publishedYear || "");
    setEditionIsbn(dossier.isbn || "");
    setEditionGenre(dossier.genre || "");
    setEditionError(null);
    setEditionModalOpen(true);
  };

  const handleSaveEditionMetadata = (event: FormEvent) => {
    event.preventDefault();
    if (!book) return;

    let parsedPages: number | undefined;
    if (editionPages.trim()) {
      const numeric = Number(editionPages.trim());
      if (!Number.isFinite(numeric) || numeric < 1 || numeric > 10000) {
        setEditionError("Total pages must be a number between 1 and 10,000.");
        return;
      }
      parsedPages = Math.round(numeric);
    }

    const updated = updateBookDossier(book.book_id, {
      pagesTotal: parsedPages,
      publisher: editionPublisher.trim() || undefined,
      publishedYear: editionYear.trim() || undefined,
      isbn: editionIsbn.trim() || undefined,
      genre: editionGenre.trim() || undefined,
    });
    setDossier(updated);
    void syncBookDossierMeta(book.book_id, {
      pagesTotal: parsedPages ?? null,
      publisher: editionPublisher.trim(),
      publishedYear: editionYear.trim(),
      isbn: editionIsbn.trim(),
      genre: editionGenre.trim(),
    }).catch(() => {});
    setEditionModalOpen(false);
    toast.success("Edition metadata saved");
  };

  const handleUpdateHighlightNote = async (highlightId: string, note: string | null) => {
    if (!book) return;
    const previous = highlights;
    setHighlights((curr) =>
      curr.map((item) => (item.id === highlightId ? { ...item, note } : item))
    );

    try {
      await updateLocalHighlight(highlightId, { note }).catch(() => undefined);
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        await enqueue({
          type: "updateHighlight",
          args: { id: highlightId, bookId: book.book_id, note },
        });
      } else {
        try {
          await updateHighlight(highlightId, { note });
        } catch (err) {
          if (isTransientError(err)) {
            await enqueue({
              type: "updateHighlight",
              args: { id: highlightId, bookId: book.book_id, note },
            });
          } else {
            throw err;
          }
        }
      }
      toast.success(note ? "Margin note saved" : "Margin note cleared");
    } catch (err) {
      setHighlights(previous);
      toast.error(err instanceof Error ? err.message : "Failed to save margin note");
    }
  };

  const handleDeleteHighlight = async (highlightId: string) => {
    if (!book) return;
    const previous = highlights;
    setHighlights((curr) => curr.filter((item) => item.id !== highlightId));

    try {
      await removeLocalHighlight(highlightId).catch(() => undefined);
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        await enqueue({
          type: "deleteHighlight",
          args: { id: highlightId, bookId: book.book_id },
        });
      } else {
        try {
          await removeHighlight(highlightId);
        } catch (err) {
          if (isTransientError(err)) {
            await enqueue({
              type: "deleteHighlight",
              args: { id: highlightId, bookId: book.book_id },
            });
          } else {
            throw err;
          }
        }
      }
      toast.success("Highlight deleted");
    } catch (err) {
      setHighlights(previous);
      toast.error(err instanceof Error ? err.message : "Failed to delete highlight");
    }
  };

  const handleDeleteBookmark = async (bookmarkId: string) => {
    if (!book) return;
    const previous = bookmarks;
    setBookmarks((curr) => curr.filter((item) => item.id !== bookmarkId));

    try {
      await removeLocalBookmark(bookmarkId).catch(() => undefined);
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        await enqueue({
          type: "removeBookmark",
          args: { id: bookmarkId, bookId: book.book_id },
        });
      } else {
        try {
          await removeBookmark(bookmarkId);
        } catch (err) {
          if (isTransientError(err)) {
            await enqueue({
              type: "removeBookmark",
              args: { id: bookmarkId, bookId: book.book_id },
            });
          } else {
            throw err;
          }
        }
      }
      toast.success("Bookmark deleted");
    } catch (err) {
      setBookmarks(previous);
      toast.error(err instanceof Error ? err.message : "Failed to delete bookmark");
    }
  };

  const handleSaveReview = (draft: BookReviewDraft) => {
    if (!book) return;
    const newReview: BookReviewEntry = {
      id: crypto.randomUUID(),
      authorName: readerIdentity.name,
      authorHandle: readerIdentity.handle,
      rating: draft.rating,
      body: draft.body,
      hasSpoiler: draft.hasSpoiler,
      chapterLabel: draft.chapterLabel,
      createdAt: new Date().toISOString(),
      isOwn: true,
    };

    const next = updateBookDossier(book.book_id, {
      reviews: [newReview, ...(dossier.reviews ?? [])],
    });
    setDossier(next);
    void createCloudBookReview(book.book_id, {
      rating: draft.rating,
      chapterLabel: draft.chapterLabel,
      body: draft.body,
      hasSpoiler: draft.hasSpoiler,
    })
      .then((res) => {
        if (res.supported && res.review) {
          const synced = [
            res.review,
            ...(getBookDossier(book.book_id).reviews ?? []).filter(
              (entry) => entry.id !== newReview.id
            ),
          ];
          setDossier(hydrateBookDossier(book.book_id, { reviews: synced }));
        }
      })
      .catch(() => {});
    toast.success("Reflection saved to dossier");
  };

  const handleDeleteReview = (reviewId: string) => {
    if (!book) return;
    const nextReviews = (dossier.reviews ?? []).filter((entry) => entry.id !== reviewId);
    const next = updateBookDossier(book.book_id, { reviews: nextReviews });
    setDossier(next);
    void deleteCloudBookReview(reviewId).catch(() => {});
    toast.success("Reflection removed");
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-6 lg:py-10 space-y-6">
        <SkeletonLine width="1/4" height="md" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          <div className="lg:col-span-4">
            <Card variant="surface" padding="md" className="space-y-6">
              <SkeletonCover size="lg" className="mx-auto" />
              <div className="space-y-2.5">
                <SkeletonLine width="3/4" height="lg" />
                <SkeletonLine width="1/2" height="sm" />
              </div>
              <SkeletonBlock lines={4} />
            </Card>
          </div>
          <div className="lg:col-span-8 space-y-6">
            <SkeletonBlock lines={4} />
            <SkeletonBlock lines={3} />
            <SkeletonBlock lines={5} />
          </div>
        </div>
      </div>
    );
  }

  if (!book) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-10 lg:py-16">
        <Card variant="surface" padding="lg" className="max-w-xl mx-auto">
          <EmptyState
            sentence="We could not locate that edition in your vault. It may have been removed or moved."
            action={
              <Link
                href="/library"
                className="inline-flex min-h-10 items-center gap-2 rounded-[var(--r-2)] border border-[var(--accent-primary)] bg-[var(--accent-primary)] px-4 py-2 text-[length:var(--step-0)] font-medium text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] transition-colors"
              >
                <ArrowLeft className="size-4" aria-hidden="true" />
                <span>Back to Vault</span>
              </Link>
            }
          />
        </Card>
      </div>
    );
  }

  const resolvedPages = resolveTotalPages(dossier);
  const metadataItems = [
    {
      label: "Pages",
      value: dossier.pagesTotal ? String(dossier.pagesTotal) : `${resolvedPages} (est.)`,
      mono: true,
    },
    {
      label: "Publisher",
      value: dossier.publisher || "Not set",
      mono: false,
    },
    {
      label: "Year",
      value: dossier.publishedYear || "Not set",
      mono: true,
    },
    {
      label: "ISBN",
      value: dossier.isbn || "Not set",
      mono: true,
    },
    {
      label: "Genre",
      value: dossier.genre || "Not set",
      mono: false,
    },
    {
      label: "Last Read",
      value: formatLastRead(book.last_read_at),
      mono: true,
    },
  ] as const;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-6 lg:py-10 space-y-6">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/library"
          className="inline-flex min-h-9 items-center gap-2 rounded-[var(--r-2)] px-2.5 py-1.5 text-[length:var(--step--1)] font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          <span>Back to Vault</span>
        </Link>

        <Link
          href="/highlights"
          className="inline-flex min-h-9 items-center gap-1.5 rounded-[var(--r-2)] px-2.5 py-1.5 text-[length:var(--step--1)] font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
        >
          <BookOpenText className="size-3.5" aria-hidden="true" />
          <span>All Highlights Archive</span>
        </Link>
      </nav>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
        <BookDossierHero
          book={book}
          dossier={dossier}
          effectiveStatus={effectiveStatus}
          isCachedOffline={isCachedOffline}
          updatingStatus={updatingStatus}
          savingProgress={savingProgress}
          removingCache={removingCache}
          deletingBook={deletingBook}
          onStatusChange={handleStatusChange}
          onRatingChange={handleRatingChange}
          onProgressSave={handleProgressSave}
          onOpenEditMetadata={() => setEditMetadataOpen(true)}
          onOpenManageCollections={() => setManageCollectionsOpen(true)}
          onExportNotes={handleExportNotes}
          onRemoveOfflineCache={handleRemoveOfflineCache}
          onDeleteBook={handleDeleteBook}
        />

        <div className="lg:col-span-8 space-y-6 min-w-0">
          {/* Synopsis Card */}
          <section aria-labelledby="synopsis-heading">
            <Card variant="surface">
              <CardHeader className="flex-row items-start justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
                <div className="space-y-1">
                  <p className="pt-small-caps text-[length:var(--step--1)] font-medium text-[var(--ink-3)]">
                    Volume Overview
                  </p>
                  <CardTitle id="synopsis-heading" as="h2" className="text-[length:var(--step-2)]">
                    Synopsis
                  </CardTitle>
                </div>

                <Button
                  type="button"
                  variant="quiet"
                  size="sm"
                  icon={<Pencil className="size-3.5" />}
                  onClick={() => setEditMetadataOpen(true)}
                >
                  Edit Details
                </Button>
              </CardHeader>

              <CardContent className="pt-5">
                {book.description?.trim() ? (
                  <p className="font-editorial text-[length:var(--step-1)] leading-[1.7] text-[var(--text-primary)] whitespace-pre-line max-w-[var(--measure-page)]">
                    {book.description.trim()}
                  </p>
                ) : (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-[var(--r-2)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4">
                    <p className="text-[length:var(--step-0)] text-[var(--text-secondary)] max-w-[48ch]">
                      No synopsis recorded for this edition yet. Add a blurb or summary to complete
                      your archival dossier.
                    </p>
                    <Button
                      type="button"
                      variant="standard"
                      size="sm"
                      icon={<Pencil className="size-3.5" />}
                      onClick={() => setEditMetadataOpen(true)}
                      className="shrink-0"
                    >
                      Add Synopsis
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          </section>

          {/* Metadata Strip Card */}
          <section aria-labelledby="edition-metadata-heading">
            <Card variant="surface">
              <CardHeader className="flex-row flex-wrap items-start justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
                <div className="space-y-1">
                  <p className="pt-small-caps text-[length:var(--step--1)] font-medium text-[var(--ink-3)]">
                    Bibliographic Record
                  </p>
                  <CardTitle
                    id="edition-metadata-heading"
                    as="h2"
                    className="text-[length:var(--step-2)]"
                  >
                    Edition Metadata
                  </CardTitle>
                  <CardDescription>
                    Colophon particulars stored locally for reading time estimates and cataloging.
                  </CardDescription>
                </div>

                <Button
                  type="button"
                  variant="standard"
                  size="sm"
                  icon={<Pencil className="size-3.5" />}
                  onClick={handleOpenEditionModal}
                >
                  Edit Edition Metadata
                </Button>
              </CardHeader>

              <CardContent className="pt-5">
                <dl className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                  {metadataItems.map((item) => (
                    <div
                      key={item.label}
                      className="rounded-[var(--r-2)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3.5 py-3 space-y-1 min-w-0"
                    >
                      <dt className="pt-small-caps text-[11px] font-medium text-[var(--ink-3)]">
                        {item.label}
                      </dt>
                      <dd
                        className={
                          item.mono
                            ? "font-mono text-[length:var(--step-0)] font-medium text-[var(--text-primary)] tabular-nums truncate"
                            : "text-[length:var(--step-0)] font-medium text-[var(--text-primary)] truncate"
                        }
                        title={item.value}
                      >
                        {item.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </CardContent>
            </Card>
          </section>

          {/* Marginalia & Bookmarks */}
          <BookMarginaliaList
            bookId={book.book_id}
            bookTitle={book.title}
            bookAuthor={book.author}
            highlights={highlights}
            bookmarks={bookmarks}
            loading={marginaliaLoading}
            onUpdateHighlightNote={handleUpdateHighlightNote}
            onDeleteHighlight={handleDeleteHighlight}
            onDeleteBookmark={handleDeleteBookmark}
          />

          {/* Reviews & Spoiler-Safe Reflections */}
          <BookReviewsSection
            bookTitle={book.title}
            reviews={dossier.reviews ?? []}
            defaultRating={dossier.rating}
            onSaveReview={handleSaveReview}
            onDeleteReview={handleDeleteReview}
          />
        </div>
      </div>

      {/* Edit Edition Metadata Modal */}
      <ModalDialog
        open={editionModalOpen}
        onClose={() => setEditionModalOpen(false)}
        title="Edit Edition Metadata"
        description="Refine page count, imprint, ISBN, and genre details for this dossier."
        size="md"
      >
        <form onSubmit={handleSaveEditionMetadata} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Total Pages"
              type="number"
              inputMode="numeric"
              min={1}
              max={10000}
              value={editionPages}
              onChange={(event) => {
                setEditionPages(event.target.value);
                if (editionError) setEditionError(null);
              }}
              error={editionError ?? undefined}
              placeholder="e.g. 320"
              hint="Used for page progress and time remaining estimates."
            />

            <Input
              label="Published Year"
              inputMode="numeric"
              value={editionYear}
              onChange={(event) => setEditionYear(event.target.value)}
              placeholder="e.g. 1998"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Publisher"
              value={editionPublisher}
              onChange={(event) => setEditionPublisher(event.target.value)}
              placeholder="e.g. Fitzcarraldo Editions"
            />

            <Input
              label="Genre"
              value={editionGenre}
              onChange={(event) => setEditionGenre(event.target.value)}
              placeholder="e.g. Literary Fiction"
            />
          </div>

          <Input
            label="ISBN"
            value={editionIsbn}
            onChange={(event) => setEditionIsbn(event.target.value)}
            placeholder="e.g. 978-0-14-044913-6"
          />

          <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[var(--border-subtle)] pt-4">
            <Button
              type="button"
              variant="standard"
              size="md"
              onClick={() => setEditionModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="strong" size="md">
              Save Edition Metadata
            </Button>
          </div>
        </form>
      </ModalDialog>

      {editMetadataOpen ? (
        <EditBookMetadataDialog
          bookId={book.book_id}
          initialMetadata={{
            title: book.title,
            author: book.author || "",
            description: book.description || "",
            cover_url: book.cover_url || "",
          }}
          onClose={() => setEditMetadataOpen(false)}
          onSaved={handleMetadataSaved}
        />
      ) : null}

      {manageCollectionsOpen ? (
        <ManageCollectionsDialog
          bookId={book.book_id}
          bookTitle={book.title}
          initialTags={book.tags}
          initialShelves={book.shelves}
          onClose={() => setManageCollectionsOpen(false)}
          onUpdate={() => {
            void refreshCollections(book.book_id);
          }}
        />
      ) : null}
    </div>
  );
}

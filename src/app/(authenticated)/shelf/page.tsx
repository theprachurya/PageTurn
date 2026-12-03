"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import {
  BookOpen,
  ArrowRight,
  Clock,
  Layers,
  CheckCircle2,
  Compass,
  Pencil,
  Upload,
} from "lucide-react";
import { BookCard, type BookData, type BookTag, type BookShelf } from "@/components/books/book-card";
import { BookCarousel, type CarouselSlideItem } from "@/components/books/book-carousel";
import { BookCover } from "@/components/books/book-cover";
import { ProgressRing } from "@/components/books/progress-ring";
import { updateReadingStatus, deleteBook, type BookStatus } from "@/app/actions/library.actions";
import { removeCachedEpub } from "@/lib/epub-cache";
import { purgeBookOfflineData } from "@/lib/offline-queue";
import { ManageCollectionsDialog } from "@/components/library/manage-collections-dialog";
import { EditBookMetadataDialog } from "@/components/library/edit-book-metadata-dialog";
import { appEvents, triggerUploadModal } from "@/lib/app-events";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

function formatRelativeTime(dateStr: string | null): string {
  if (!dateStr) return "Not started";
  const date = new Date(dateStr);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHours = Math.floor(diffMin / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffMin < 2) return "Just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

type ShelfTab = "all" | BookStatus;

export default function ShelfPage() {
  const [books, setBooks] = useState<BookData[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<ShelfTab>("all");
  const [editingBook, setEditingBook] = useState<BookData | null>(null);
  const [managingCollectionsForBook, setManagingCollectionsForBook] = useState<{
    id: string;
    title: string;
    tags: BookTag[];
    shelves: BookShelf[];
  } | null>(null);

  const fetchBooks = useCallback(async () => {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setLoading(false);
      return;
    }

    const [ubResult, tagsResult, shelvesResult] = await Promise.all([
      supabase
        .from("user_books")
        .select(
          `
          id, book_id, status, current_cfi, progress_percentage, last_read_at,
          books (id, title, author, description, cover_url)
        `
        )
        .eq("user_id", user.id)
        .order("last_read_at", { ascending: false }),
      supabase
        .from("book_tags")
        .select(
          `
          book_id,
          tags (id, name, color)
        `
        )
        .eq("user_id", user.id),
      supabase
        .from("shelf_books")
        .select(
          `
          book_id,
          shelves (id, name)
        `
        )
        .eq("user_id", user.id),
    ]);

    const ubData = ubResult.data;
    const tagsData = tagsResult.data;
    const shelvesData = shelvesResult.data;

    if (ubData) {
      const tagsByBook = new Map<string, BookTag[]>();
      for (const row of tagsData || []) {
        const tag = row.tags as unknown as BookTag | null;
        if (!tag) continue;
        const list = tagsByBook.get(row.book_id);
        if (list) list.push(tag);
        else tagsByBook.set(row.book_id, [tag]);
      }

      const shelvesByBook = new Map<string, BookShelf[]>();
      for (const row of shelvesData || []) {
        const shelf = row.shelves as unknown as BookShelf | null;
        if (!shelf) continue;
        const list = shelvesByBook.get(row.book_id);
        if (list) list.push(shelf);
        else shelvesByBook.set(row.book_id, [shelf]);
      }

      const mapped = (
        ubData as unknown as Array<{
          id: string;
          book_id: string;
          progress_percentage: number | null;
          current_cfi: string | null;
          last_read_at: string | null;
          status: BookStatus | null;
          books: {
            title?: string | null;
            author?: string | null;
            description?: string | null;
            cover_url?: string | null;
          } | null;
        }>
      ).map((ub) => {
        const book = ub.books;
        return {
          id: ub.id,
          book_id: ub.book_id,
          title: book?.title || "Unknown",
          author: book?.author || null,
          description: book?.description || null,
          cover_url: book?.cover_url || null,
          progress_percentage: Number(ub.progress_percentage) || 0,
          current_cfi: ub.current_cfi || null,
          last_read_at: ub.last_read_at || null,
          status: ub.status || "reading",
          tags: tagsByBook.get(ub.book_id) || [],
          shelves: shelvesByBook.get(ub.book_id) || [],
        };
      });
      setBooks(mapped);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    let ignore = false;
    async function load() {
      if (!ignore) {
        await fetchBooks();
      }
    }
    void load();
    const unsubUpload = appEvents.onBookUploaded(() => {
      void fetchBooks();
    });
    return () => {
      ignore = true;
      unsubUpload();
    };
  }, [fetchBooks]);

  const handleUpdateStatus = async (bookId: string, newStatus: BookStatus) => {
    try {
      await updateReadingStatus(bookId, newStatus);
      setBooks((prev) =>
        prev.map((b) => {
          if (b.book_id === bookId) {
            return {
              ...b,
              status: newStatus,
              progress_percentage:
                newStatus === "completed"
                  ? 100
                  : newStatus === "plan_to_read"
                  ? 0
                  : b.progress_percentage,
            };
          }
          return b;
        })
      );
      toast.success(
        `Moved to ${
          newStatus === "completed"
            ? "Finished"
            : newStatus === "plan_to_read"
            ? "Want to Read"
            : "Currently Reading"
        }`
      );
    } catch (err) {
      console.error("Failed to update status", err);
      toast.error("Failed to update status");
      void fetchBooks();
    }
  };

  const handleDelete = async (bookId: string) => {
    if (!confirm("Are you sure you want to remove this book from your library?")) return;
    try {
      await deleteBook(bookId);
      await removeCachedEpub(bookId);
      await purgeBookOfflineData(bookId);
      toast.success("Book removed");
      void fetchBooks();
    } catch (err) {
      console.error("Failed to delete book", err);
      toast.error("Failed to delete book");
      void fetchBooks();
    }
  };

  const stats = useMemo(() => {
    const reading = books.filter((b) => b.status === "reading").length;
    const completed = books.filter((b) => b.status === "completed").length;
    const wantToRead = books.filter((b) => b.status === "plan_to_read").length;
    return { reading, completed, wantToRead, total: books.length };
  }, [books]);

  const latestBook = useMemo(() => {
    return books.find((b) => b.status === "reading") || books[0] || null;
  }, [books]);

  const filteredBooks = useMemo(() => {
    const base = latestBook ? books.filter((b) => b.book_id !== latestBook.book_id) : books;
    if (activeTab === "all") return base;
    return books.filter((b) => b.status === activeTab);
  }, [activeTab, books, latestBook]);

  const queuedBooks = useMemo(
    () => books.filter((b) => b.status === "plan_to_read" && b.book_id !== latestBook?.book_id),
    [books, latestBook]
  );

  const toCarouselItems = useCallback(
    (list: BookData[]): CarouselSlideItem[] =>
      list.map((book) => ({
        id: book.id,
        label: book.title,
        content: (
          <BookCard
            book={book}
            variant="carousel"
            onDelete={handleDelete}
            onUpdateStatus={handleUpdateStatus}
            onEditMetadata={(id) => {
              const target = books.find((x) => x.book_id === id);
              if (target) setEditingBook(target);
            }}
            onManageTags={(id) => {
              const target = books.find((x) => x.book_id === id);
              if (target) {
                setManagingCollectionsForBook({
                  id: target.book_id,
                  title: target.title,
                  tags: target.tags || [],
                  shelves: target.shelves || [],
                });
              }
            }}
          />
        ),
      })),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- handlers derive from books
    [books]
  );

  const primaryCarouselItems = useMemo(
    () => toCarouselItems(filteredBooks),
    [filteredBooks, toCarouselItems]
  );

  const queueCarouselItems = useMemo(
    () => toCarouselItems(queuedBooks),
    [queuedBooks, toCarouselItems]
  );

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-5 sm:px-8 py-8 sm:py-12 space-y-10">
        <div className="pt-surface rounded-3xl p-6 sm:p-10 flex flex-col md:flex-row gap-8 items-center animate-pulse">
          <div className="w-44 sm:w-52 aspect-[2/3] rounded-xl bg-[var(--pt-surface-raised)]" />
          <div className="flex-1 space-y-4 w-full">
            <div className="h-4 w-28 rounded-full bg-[var(--pt-surface-raised)]" />
            <div className="h-10 w-3/4 rounded-xl bg-[var(--pt-surface-raised)]" />
            <div className="h-4 w-1/3 rounded-full bg-[var(--pt-surface-raised)]" />
            <div className="h-11 w-44 rounded-full bg-[var(--pt-surface-raised)] mt-4" />
          </div>
        </div>
        <div className="flex gap-5 overflow-hidden">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="w-48 shrink-0 aspect-[2/3] rounded-2xl bg-[var(--pt-surface-raised)] animate-pulse"
            />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-7xl mx-auto px-5 sm:px-8 py-7 sm:py-10 space-y-10">
      {/* Spotlight Continue Reading Stage */}
      {latestBook ? (
        <section className="pt-surface rounded-3xl p-6 sm:p-8 lg:p-10 relative overflow-hidden">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-7 md:gap-10 items-center">
            <div className="md:col-span-4 lg:col-span-3 flex justify-center md:justify-start">
              <Link
                href={`/read/${latestBook.book_id}`}
                className="group relative block w-44 sm:w-52 md:w-full max-w-[230px] shadow-[0_22px_40px_-16px_var(--pt-shadow)] transition-transform duration-500 ease-out hover:-translate-y-1.5"
                aria-label={`Resume ${latestBook.title}`}
              >
                <BookCover
                  title={latestBook.title}
                  author={latestBook.author}
                  coverUrl={latestBook.cover_url}
                  showRibbon={true}
                  size="lg"
                />
              </Link>
            </div>

            <div className="md:col-span-8 lg:col-span-9 flex flex-col justify-center space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex items-center gap-2 rounded-full bg-[var(--pt-accent-soft)] px-3 py-1 text-xs font-medium text-[var(--pt-accent)]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[var(--pt-accent)]" />
                  Continue Reading
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-mono text-[var(--pt-ink-subtle)]">
                  <Clock className="h-3.5 w-3.5" />
                  {formatRelativeTime(latestBook.last_read_at)}
                </span>
              </div>

              <div>
                <h1 className="font-editorial text-3xl sm:text-4xl lg:text-[2.75rem] font-medium text-[var(--pt-ink)] leading-[1.08] tracking-tight line-clamp-2">
                  {latestBook.title}
                </h1>
                <p className="text-sm sm:text-base text-[var(--pt-ink-muted)] mt-1.5">
                  {latestBook.author ? `by ${latestBook.author}` : "Author unknown"}
                </p>
                {latestBook.description && (
                  <p className="text-sm text-[var(--pt-ink-subtle)] line-clamp-2 mt-3 leading-relaxed max-w-2xl">
                    {latestBook.description}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-4 max-w-xl">
                <ProgressRing percentage={latestBook.progress_percentage} size={48} strokeWidth={4} />
                <div className="flex-1 space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-mono text-[var(--pt-ink-muted)]">
                    <span>Reading Progress</span>
                    <span className="font-semibold text-[var(--pt-ink)] tabular-nums">
                      {Math.round(latestBook.progress_percentage)}%
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-[var(--pt-surface-raised)] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[var(--pt-accent)] transition-all duration-500"
                      style={{
                        width: `${Math.max(2, Math.min(100, latestBook.progress_percentage))}%`,
                      }}
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <Link
                  href={`/read/${latestBook.book_id}`}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[var(--pt-accent)] hover:bg-[var(--pt-accent-hover)] text-[var(--pt-accent-ink)] font-semibold text-sm transition-all shadow-sm"
                >
                  <BookOpen className="w-4 h-4" />
                  <span>Resume Reading</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>

                <button
                  type="button"
                  onClick={() =>
                    setManagingCollectionsForBook({
                      id: latestBook.book_id,
                      title: latestBook.title,
                      tags: latestBook.tags || [],
                      shelves: latestBook.shelves || [],
                    })
                  }
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[var(--pt-surface-raised)] hover:border-[var(--pt-border-strong)] border border-[var(--pt-border)] text-xs font-medium text-[var(--pt-ink)] transition-colors cursor-pointer"
                >
                  <Layers className="w-3.5 h-3.5 text-[var(--pt-ink-muted)]" />
                  <span>
                    Collections ({(latestBook.shelves?.length || 0) + (latestBook.tags?.length || 0)})
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setEditingBook(latestBook)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[var(--pt-surface-raised)] hover:border-[var(--pt-border-strong)] border border-[var(--pt-border)] text-xs font-medium text-[var(--pt-ink)] transition-colors cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5 text-[var(--pt-ink-muted)]" />
                  <span>Edit Details</span>
                </button>

                {latestBook.status !== "completed" ? (
                  <button
                    type="button"
                    onClick={() => void handleUpdateStatus(latestBook.book_id, "completed")}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full border border-[var(--pt-border)] hover:border-[var(--pt-sage)] text-xs font-medium text-[var(--pt-ink-muted)] hover:text-[var(--pt-sage)] transition-colors cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Mark Finished</span>
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[color-mix(in_srgb,var(--pt-sage)_14%,transparent)] text-xs font-medium text-[var(--pt-sage)]">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Finished
                  </span>
                )}
              </div>
            </div>
          </div>
        </section>
      ) : (
        <section className="pt-surface rounded-3xl p-10 sm:p-16 text-center space-y-5">
          <div className="w-14 h-14 rounded-2xl bg-[var(--pt-accent-soft)] flex items-center justify-center mx-auto text-[var(--pt-accent)]">
            <BookOpen className="w-6 h-6" />
          </div>
          <div className="max-w-md mx-auto space-y-2">
            <h1 className="font-editorial text-3xl font-medium text-[var(--pt-ink)]">
              Your reading shelf is open
            </h1>
            <p className="text-sm text-[var(--pt-ink-muted)] leading-relaxed">
              Import any DRM-free EPUB to read offline with customizable typography, highlights, and synced progress.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={triggerUploadModal}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[var(--pt-accent)] hover:bg-[var(--pt-accent-hover)] text-[var(--pt-accent-ink)] font-semibold text-sm transition-colors cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              <span>Import EPUB</span>
            </button>
            <Link
              href="/library"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-full border border-[var(--pt-border-strong)] bg-[var(--pt-surface-raised)] text-sm font-medium text-[var(--pt-ink)] transition-colors"
            >
              <Compass className="w-4 h-4 text-[var(--pt-ink-muted)]" />
              <span>Browse Library</span>
            </Link>
          </div>
        </section>
      )}

      {/* Filter Bar + Compact Shelf Pulse */}
      {books.length > 0 && (
        <section className="flex flex-wrap items-center justify-between gap-4 border-y border-[var(--pt-border)] py-3.5">
          <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Filter shelf books">
            {(
              [
                { id: "all" as const, label: "Recent Shelf", count: stats.total },
                { id: "reading" as const, label: "Reading", count: stats.reading },
                { id: "plan_to_read" as const, label: "Want to Read", count: stats.wantToRead },
                { id: "completed" as const, label: "Finished", count: stats.completed },
              ] as const
            ).map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    "inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-medium transition-all cursor-pointer",
                    active
                      ? "bg-[var(--pt-ink)] text-[var(--pt-bg)] shadow-xs"
                      : "text-[var(--pt-ink-muted)] hover:bg-[var(--pt-surface-raised)] hover:text-[var(--pt-ink)]"
                  )}
                >
                  <span>{tab.label}</span>
                  <span className="font-mono text-[11px] opacity-70 tabular-nums">{tab.count}</span>
                </button>
              );
            })}
          </div>

          <Link
            href="/library"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--pt-accent)] hover:text-[var(--pt-accent-hover)] transition-colors"
          >
            <span>Open full catalog</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </section>
      )}

      {/* Primary Interactive Book Carousel */}
      {primaryCarouselItems.length > 0 && (
        <BookCarousel
          ariaLabel="Books on your shelf"
          title={
            activeTab === "all"
              ? "On Your Shelf"
              : activeTab === "reading"
              ? "Currently Reading"
              : activeTab === "plan_to_read"
              ? "Reading Queue"
              : "Finished Volumes"
          }
          subtitle="Scroll or drag horizontally to browse editions."
          items={primaryCarouselItems}
          variant="shelf"
          align="start"
        />
      )}

      {/* Secondary Reading Queue Carousel (when viewing All and queue has items) */}
      {activeTab === "all" && queueCarouselItems.length > 0 && (
        <BookCarousel
          ariaLabel="Want to read queue"
          title="Up Next"
          subtitle="Volumes queued to open next."
          items={queueCarouselItems}
          variant="shelf"
          align="start"
        />
      )}

      {managingCollectionsForBook && (
        <ManageCollectionsDialog
          bookId={managingCollectionsForBook.id}
          bookTitle={managingCollectionsForBook.title}
          initialTags={managingCollectionsForBook.tags}
          initialShelves={managingCollectionsForBook.shelves}
          onClose={() => setManagingCollectionsForBook(null)}
          onUpdate={() => void fetchBooks()}
        />
      )}

      {editingBook && (
        <EditBookMetadataDialog
          bookId={editingBook.book_id}
          initialMetadata={{
            title: editingBook.title,
            author: editingBook.author || "",
            description: editingBook.description || "",
            cover_url: editingBook.cover_url || "",
          }}
          onClose={() => setEditingBook(null)}
          onSaved={(metadata) => {
            setBooks((current) =>
              current.map((book) =>
                book.book_id === editingBook.book_id
                  ? {
                      ...book,
                      ...metadata,
                      author: metadata.author || null,
                      description: metadata.description || null,
                      cover_url: metadata.cover_url || null,
                    }
                  : book
              )
            );
            toast.success("Details updated");
          }}
        />
      )}
    </div>
  );
}

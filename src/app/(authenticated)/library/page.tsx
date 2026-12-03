"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import {
  LayoutGrid,
  List,
  GalleryHorizontalEnd,
  Filter,
  Library,
  Clock,
  Book,
  CheckCircle,
  Search,
  ArrowDownAZ,
  Tag,
  X,
  SlidersHorizontal,
} from "lucide-react";
import { BookCard, type BookData, type BookTag, type BookShelf } from "@/components/books/book-card";
import { BookCarousel, type CarouselSlideItem } from "@/components/books/book-carousel";
import { ShelvesSidebar, type Shelf } from "@/components/library/shelves-sidebar";
import { ManageCollectionsDialog } from "@/components/library/manage-collections-dialog";
import { EditBookMetadataDialog } from "@/components/library/edit-book-metadata-dialog";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { updateReadingStatus, deleteBook, type BookStatus } from "@/app/actions/library.actions";
import { removeCachedEpub } from "@/lib/epub-cache";
import { purgeBookOfflineData } from "@/lib/offline-queue";
import { appEvents } from "@/lib/app-events";
import { toast } from "@/lib/toast";

const BookUploader = dynamic(
  () => import("@/components/upload/book-uploader").then((module) => module.BookUploader),
  { ssr: false }
);

type FilterStatus = "all" | BookStatus;
type SortMode = "recent" | "title" | "progress";
type LibraryViewMode = "carousel" | "grid" | "list";

type LibraryBookRow = {
  id: string;
  book_id: string;
  status: string | null;
  current_cfi: string | null;
  progress_percentage: number | string | null;
  last_read_at: string | null;
  books: {
    id: string;
    title: string | null;
    author: string | null;
    description: string | null;
    cover_url: string | null;
  } | null;
};

export default function LibraryPage() {
  const [books, setBooks] = useState<BookData[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<LibraryViewMode>("carousel");
  const [statusFilter, setStatusFilter] = useState<FilterStatus>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<SortMode>("recent");
  const [activeShelfId, setActiveShelfId] = useState<string | null>(null);
  const [shelves, setShelves] = useState<Shelf[]>([]);
  const [shelvesRefreshKey, setShelvesRefreshKey] = useState(0);
  const [activeTagId, setActiveTagId] = useState<string | null>(null);
  const [allUserTags, setAllUserTags] = useState<{ id: string; name: string }[]>([]);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [managingCollectionsForBook, setManagingCollectionsForBook] = useState<{
    id: string;
    title: string;
    tags: BookTag[];
    shelves: BookShelf[];
  } | null>(null);
  const [editingBook, setEditingBook] = useState<BookData | null>(null);

  const fetchLibraryData = useCallback(async () => {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setLoading(false);
      return;
    }

    const [{ data: ubData }, { data: tagsData }, { data: userTagsData }, { data: shelvesData }] =
      await Promise.all([
        supabase
          .from("user_books")
          .select(
            `id, book_id, status, current_cfi, progress_percentage, last_read_at, books (id, title, author, description, cover_url)`
          )
          .eq("user_id", user.id)
          .order("last_read_at", { ascending: false }),
        supabase.from("book_tags").select(`book_id, tags (id, name, color)`).eq("user_id", user.id),
        supabase.from("tags").select("id, name").eq("user_id", user.id).order("name"),
        supabase.from("shelf_books").select(`book_id, shelves (id, name)`).eq("user_id", user.id),
      ]);

    setAllUserTags(userTagsData || []);

    if (ubData) {
      const tagsByBook = new Map<string, BookTag[]>();
      for (const row of tagsData || []) {
        const tag = row.tags as unknown as BookTag | null;
        if (!tag) continue;
        const bookTags = tagsByBook.get(row.book_id);
        if (bookTags) bookTags.push(tag);
        else tagsByBook.set(row.book_id, [tag]);
      }

      const shelvesByBook = new Map<string, BookShelf[]>();
      for (const row of shelvesData || []) {
        const shelf = row.shelves as unknown as BookShelf | null;
        if (!shelf) continue;
        const bookShelves = shelvesByBook.get(row.book_id);
        if (bookShelves) bookShelves.push(shelf);
        else shelvesByBook.set(row.book_id, [shelf]);
      }

      setBooks(
        (ubData as unknown as LibraryBookRow[]).map((ub) => {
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
            status: (ub.status as BookStatus) || "reading",
            tags: tagsByBook.get(ub.book_id) || [],
            shelves: shelvesByBook.get(ub.book_id) || [],
          };
        })
      );
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    let ignore = false;
    async function load() {
      if (!ignore) await fetchLibraryData();
    }
    void load();
    const unsubUpload = appEvents.onBookUploaded(() => {
      void fetchLibraryData();
    });
    return () => {
      ignore = true;
      unsubUpload();
    };
  }, [fetchLibraryData]);

  useEffect(() => {
    const handleSlashShortcut = (event: KeyboardEvent) => {
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select" || target?.isContentEditable) {
        return;
      }
      event.preventDefault();
      searchInputRef.current?.focus();
    };
    window.addEventListener("keydown", handleSlashShortcut);
    return () => window.removeEventListener("keydown", handleSlashShortcut);
  }, []);

  const handleDelete = async (bookId: string) => {
    if (!confirm("Are you sure you want to remove this book from your library?")) return;
    try {
      await deleteBook(bookId);
      await removeCachedEpub(bookId);
      await purgeBookOfflineData(bookId);
      toast.success("Book removed");
      void fetchLibraryData();
    } catch (err) {
      console.error("Failed to delete book", err);
      toast.error("Failed to delete book");
      void fetchLibraryData();
    }
  };

  const handleUpdateStatus = async (bookId: string, newStatus: BookStatus) => {
    try {
      await updateReadingStatus(bookId, newStatus);
      setBooks((current) =>
        current.map((b) =>
          b.book_id === bookId
            ? {
                ...b,
                status: newStatus,
                progress_percentage:
                  newStatus === "completed"
                    ? 100
                    : newStatus === "plan_to_read"
                    ? 0
                    : b.progress_percentage,
              }
            : b
        )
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
      void fetchLibraryData();
    }
  };

  const handleMetadataSaved = (
    bookId: string,
    metadata: { title: string; author: string; description: string; cover_url: string }
  ) => {
    setBooks((current) =>
      current.map((book) =>
        book.book_id === bookId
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
  };

  const filteredBooks = useMemo(() => {
    const query = searchQuery.toLowerCase().trim();
    const recentAt = new Map(
      books.map((book) => [
        book.book_id,
        book.last_read_at ? new Date(book.last_read_at).getTime() : 0,
      ])
    );

    return books
      .filter((book) => {
        if (statusFilter !== "all" && book.status !== statusFilter) return false;
        if (activeShelfId && !book.shelves?.some((shelf) => shelf.id === activeShelfId)) {
          return false;
        }
        if (activeTagId && !book.tags?.some((tag) => tag.id === activeTagId)) return false;
        if (
          query &&
          !book.title.toLowerCase().includes(query) &&
          !(book.author && book.author.toLowerCase().includes(query))
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === "title") return a.title.localeCompare(b.title);
        if (sortBy === "progress") return b.progress_percentage - a.progress_percentage;
        if (sortBy === "recent") {
          return (recentAt.get(b.book_id) || 0) - (recentAt.get(a.book_id) || 0);
        }
        return 0;
      });
  }, [books, statusFilter, activeShelfId, activeTagId, searchQuery, sortBy]);

  const bookCounts = useMemo(() => {
    const counts: Record<BookStatus, number> = { reading: 0, plan_to_read: 0, completed: 0 };
    for (const book of books) {
      if (book.status === "reading") counts.reading += 1;
      else if (book.status === "plan_to_read") counts.plan_to_read += 1;
      else if (book.status === "completed") counts.completed += 1;
    }
    return counts;
  }, [books]);

  const activeFiltersCount =
    (statusFilter !== "all" ? 1 : 0) +
    (activeShelfId ? 1 : 0) +
    (activeTagId ? 1 : 0) +
    (searchQuery ? 1 : 0);

  const resetAllFilters = () => {
    setStatusFilter("all");
    setActiveShelfId(null);
    setActiveTagId(null);
    setSearchQuery("");
  };

  const renderBookCard = useCallback(
    (book: BookData, variant: "carousel" | "grid" | "list") => (
      <BookCard
        key={book.id}
        book={book}
        variant={variant}
        onDelete={handleDelete}
        onUpdateStatus={handleUpdateStatus}
        onEditMetadata={(id) => {
          const selected = books.find((b) => b.book_id === id);
          if (selected) setEditingBook(selected);
        }}
        onManageTags={(id) => {
          const selected = books.find((b) => b.book_id === id);
          if (selected) {
            setManagingCollectionsForBook({
              id: selected.book_id,
              title: selected.title,
              tags: selected.tags || [],
              shelves: selected.shelves || [],
            });
          }
        }}
      />
    ),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- handlers derive from books
    [books]
  );

  const carouselGroups = useMemo(() => {
    const toSlides = (list: BookData[]): CarouselSlideItem[] =>
      list.map((book) => ({
        id: book.id,
        label: book.title,
        content: renderBookCard(book, "carousel"),
      }));

    if (statusFilter !== "all" || activeShelfId || activeTagId || searchQuery) {
      return [
        {
          id: "filtered",
          title: "Matching Editions",
          items: toSlides(filteredBooks),
          variant: "shelf" as const,
        },
      ];
    }

    const reading = filteredBooks.filter((b) => b.status === "reading");
    const queued = filteredBooks.filter((b) => b.status === "plan_to_read");
    const completed = filteredBooks.filter((b) => b.status === "completed");

    const groups: Array<{
      id: string;
      title: string;
      items: CarouselSlideItem[];
      variant: "spotlight" | "shelf";
    }> = [];
    if (reading.length > 0) {
      groups.push({
        id: "reading",
        title: "Currently Reading",
        items: toSlides(reading),
        variant: "shelf",
      });
    }
    if (queued.length > 0) {
      groups.push({
        id: "queued",
        title: "Want to Read",
        items: toSlides(queued),
        variant: "shelf",
      });
    }
    if (completed.length > 0) {
      groups.push({
        id: "completed",
        title: "Finished",
        items: toSlides(completed),
        variant: "shelf",
      });
    }
    return groups;
  }, [activeShelfId, activeTagId, filteredBooks, renderBookCard, searchQuery, statusFilter]);

  const filterRailContent = (
    <div className="space-y-7">
      <div>
        <div className="flex items-center justify-between mb-2.5 px-2">
          <p className="text-xs font-mono uppercase tracking-[0.12em] text-[var(--pt-ink-subtle)]">
            Views
          </p>
          {activeFiltersCount > 0 && (
            <button
              type="button"
              onClick={resetAllFilters}
              className="text-xs font-medium text-[var(--pt-accent)] hover:underline cursor-pointer"
            >
              Reset
            </button>
          )}
        </div>

        <div className="space-y-1">
          {[
            { id: "all" as const, label: "All Volumes", icon: Library, count: books.length },
            { id: "reading" as const, label: "Reading", icon: Book, count: bookCounts.reading },
            {
              id: "plan_to_read" as const,
              label: "Want to Read",
              icon: Clock,
              count: bookCounts.plan_to_read,
            },
            {
              id: "completed" as const,
              label: "Finished",
              icon: CheckCircle,
              count: bookCounts.completed,
            },
          ].map((item) => {
            const Icon = item.icon;
            const active = statusFilter === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setStatusFilter(item.id);
                  setMobileFiltersOpen(false);
                }}
                className={cn(
                  "w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer",
                  active
                    ? "bg-[var(--pt-accent-soft)] text-[var(--pt-accent)]"
                    : "text-[var(--pt-ink-muted)] hover:bg-[var(--pt-surface-raised)] hover:text-[var(--pt-ink)]"
                )}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
                <span className="ml-auto font-mono text-[11px] opacity-75 tabular-nums">
                  {item.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between mb-2.5 px-2">
          <p className="text-xs font-mono uppercase tracking-[0.12em] text-[var(--pt-ink-subtle)]">
            Tags
          </p>
          {activeTagId && (
            <button
              type="button"
              onClick={() => setActiveTagId(null)}
              className="text-xs text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)] cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>

        {allUserTags.length > 0 ? (
          <div className="flex flex-wrap gap-1.5 px-1">
            {allUserTags.map((tag) => {
              const active = activeTagId === tag.id;
              return (
                <button
                  key={tag.id}
                  type="button"
                  onClick={() => {
                    setActiveTagId(active ? null : tag.id);
                    setMobileFiltersOpen(false);
                  }}
                  className={cn(
                    "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs border transition-colors cursor-pointer",
                    active
                      ? "bg-[var(--pt-accent)] text-[var(--pt-accent-ink)] border-transparent font-medium"
                      : "bg-[var(--pt-surface)] text-[var(--pt-ink-muted)] border-[var(--pt-border)] hover:text-[var(--pt-ink)]"
                  )}
                >
                  <Tag className="w-3 h-3" />
                  <span>{tag.name}</span>
                </button>
              );
            })}
          </div>
        ) : (
          <p className="text-xs text-[var(--pt-ink-subtle)] italic px-2">No tags created yet</p>
        )}
      </div>

      <ShelvesSidebar
        activeShelfId={activeShelfId}
        onSelectShelf={(id) => {
          setActiveShelfId(id);
          setMobileFiltersOpen(false);
        }}
        refreshKey={shelvesRefreshKey}
        onShelvesLoaded={setShelves}
      />
    </div>
  );

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-5 sm:px-8 py-7 sm:py-10 flex flex-col lg:flex-row gap-8">
        <aside className="hidden lg:block w-60 shrink-0 space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div
              key={i}
              className="h-9 rounded-xl bg-[var(--pt-surface-raised)] animate-pulse"
            />
          ))}
        </aside>
        <div className="flex-1 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-5">
          {Array.from({ length: 8 }).map((_, i) => (
            <div
              key={i}
              className="aspect-[2/3] rounded-2xl bg-[var(--pt-surface-raised)] animate-pulse"
            />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-5 sm:px-8 py-7 sm:py-10 flex flex-col lg:flex-row gap-8">
      {/* Desktop Collections Rail */}
      <aside className="hidden lg:block w-60 shrink-0">
        <div className="sticky top-8 pt-surface rounded-2xl p-4">{filterRailContent}</div>
      </aside>

      {/* Main Catalog Workspace */}
      <div className="flex-1 min-w-0 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-editorial text-3xl sm:text-4xl font-medium tracking-tight text-[var(--pt-ink)]">
              {activeShelfId
                ? shelves.find((s) => s.id === activeShelfId)?.name || "Shelf"
                : statusFilter === "all"
                ? "Library Catalog"
                : statusFilter === "reading"
                ? "Currently Reading"
                : statusFilter === "plan_to_read"
                ? "Want to Read"
                : "Finished Volumes"}
            </h1>
            <p className="text-xs sm:text-sm text-[var(--pt-ink-muted)] mt-1 font-mono tabular-nums">
              {filteredBooks.length} {filteredBooks.length === 1 ? "edition" : "editions"}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileFiltersOpen(true)}
              className="lg:hidden inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface)] text-xs font-medium text-[var(--pt-ink)] cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-[var(--pt-accent)]" />
              <span>Collections</span>
              {activeFiltersCount > 0 && (
                <span className="rounded-full bg-[var(--pt-accent)] text-[var(--pt-accent-ink)] px-1.5 text-[10px] font-mono">
                  {activeFiltersCount}
                </span>
              )}
            </button>

            <BookUploader onUploadComplete={fetchLibraryData} />
          </div>
        </div>

        {/* Search, Sort & View Switcher */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative flex-1 group">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--pt-ink-subtle)] group-focus-within:text-[var(--pt-accent)] transition-colors" />
            <input
              ref={searchInputRef}
              type="text"
              placeholder="Search title or author (/)"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-9 py-2.5 rounded-full bg-[var(--pt-surface)] border border-[var(--pt-border)] focus:outline-none focus:border-[var(--pt-accent)] text-sm text-[var(--pt-ink)] placeholder:text-[var(--pt-ink-subtle)] transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[var(--pt-ink-subtle)] hover:text-[var(--pt-ink)] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <div className="relative">
              <select
                aria-label="Sort books"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortMode)}
                className="appearance-none pl-3.5 pr-8 py-2.5 rounded-full bg-[var(--pt-surface)] border border-[var(--pt-border)] text-xs font-medium text-[var(--pt-ink)] focus:outline-none focus:border-[var(--pt-accent)] cursor-pointer"
              >
                <option value="recent">Recently Opened</option>
                <option value="title">Title (A to Z)</option>
                <option value="progress">Progress</option>
              </select>
              <ArrowDownAZ className="absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[var(--pt-ink-subtle)] pointer-events-none" />
            </div>

            <div
              role="group"
              aria-label="Library view mode"
              className="inline-flex items-center rounded-full bg-[var(--pt-surface)] border border-[var(--pt-border)] p-1 shrink-0"
            >
              {(
                [
                  { id: "carousel" as const, label: "Carousel view", icon: GalleryHorizontalEnd },
                  { id: "grid" as const, label: "Grid view", icon: LayoutGrid },
                  { id: "list" as const, label: "List view", icon: List },
                ] as const
              ).map((mode) => {
                const Icon = mode.icon;
                const active = viewMode === mode.id;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => setViewMode(mode.id)}
                    aria-label={mode.label}
                    aria-pressed={active}
                    className={cn(
                      "p-1.5 rounded-full transition-colors cursor-pointer",
                      active
                        ? "bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]"
                        : "text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]"
                    )}
                  >
                    <Icon className="w-4 h-4" />
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Active Filter Chips */}
        {activeFiltersCount > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            {statusFilter !== "all" && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--pt-surface)] border border-[var(--pt-border)] text-xs text-[var(--pt-ink)]">
                Status: {statusFilter.replace(/_/g, " ")}
                <button
                  type="button"
                  onClick={() => setStatusFilter("all")}
                  aria-label="Clear status filter"
                  className="hover:text-[var(--pt-accent)] cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}
            {activeShelfId && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--pt-surface)] border border-[var(--pt-border)] text-xs text-[var(--pt-ink)]">
                Shelf: {shelves.find((s) => s.id === activeShelfId)?.name}
                <button
                  type="button"
                  onClick={() => setActiveShelfId(null)}
                  aria-label="Clear shelf filter"
                  className="hover:text-[var(--pt-accent)] cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}
            {activeTagId && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--pt-accent-soft)] border border-[var(--pt-accent)] text-xs text-[var(--pt-accent)]">
                Tag: {allUserTags.find((t) => t.id === activeTagId)?.name}
                <button
                  type="button"
                  onClick={() => setActiveTagId(null)}
                  aria-label="Clear tag filter"
                  className="hover:opacity-75 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}
            {searchQuery && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--pt-surface)] border border-[var(--pt-border)] text-xs text-[var(--pt-ink)]">
                Search: &ldquo;{searchQuery}&rdquo;
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="Clear search query"
                  className="hover:text-[var(--pt-accent)] cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}
          </div>
        )}

        {/* Document Collection Display */}
        {filteredBooks.length === 0 ? (
          <div className="pt-surface rounded-3xl py-16 px-6 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-[var(--pt-surface-raised)] flex items-center justify-center mx-auto text-[var(--pt-ink-muted)]">
              <Filter className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-editorial text-2xl font-medium text-[var(--pt-ink)]">
                {books.length === 0 ? "No volumes imported yet" : "No matching volumes"}
              </h2>
              <p className="text-sm text-[var(--pt-ink-muted)] max-w-sm mx-auto mt-1">
                {books.length === 0
                  ? "Import an EPUB file to begin building your reading library."
                  : "Try clearing your search or removing active shelf and tag filters."}
              </p>
            </div>
            {books.length > 0 && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-full bg-[var(--pt-surface-raised)] border border-[var(--pt-border)] text-xs font-medium text-[var(--pt-accent)] cursor-pointer"
              >
                Clear filters
              </button>
            )}
          </div>
        ) : viewMode === "carousel" ? (
          <div className="space-y-9">
            {carouselGroups.map((group) => (
              <BookCarousel
                key={group.id}
                ariaLabel={group.title}
                title={group.title}
                items={group.items}
                variant={group.variant}
                align="start"
              />
            ))}
          </div>
        ) : viewMode === "grid" ? (
          <div className="library-book-grid">
            {filteredBooks.map((book) => renderBookCard(book, "grid"))}
          </div>
        ) : (
          <div className="space-y-3">{filteredBooks.map((book) => renderBookCard(book, "list"))}</div>
        )}

        {/* Mobile Collections Filter Dialog */}
        <ModalDialog
          open={mobileFiltersOpen}
          onClose={() => setMobileFiltersOpen(false)}
          ariaLabel="Collections and filters"
          className="max-w-sm overflow-hidden"
        >
          <div className="p-5 bg-[var(--pt-surface)] text-[var(--pt-ink)] max-h-[82dvh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-[var(--pt-border)]">
              <h2 className="font-editorial text-xl font-medium">Collections</h2>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                aria-label="Close collections"
                className="p-1.5 rounded-lg text-[var(--pt-ink-muted)] hover:bg-[var(--pt-surface-raised)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {filterRailContent}
          </div>
        </ModalDialog>

        {managingCollectionsForBook && (
          <ManageCollectionsDialog
            bookId={managingCollectionsForBook.id}
            bookTitle={managingCollectionsForBook.title}
            initialTags={managingCollectionsForBook.tags}
            initialShelves={managingCollectionsForBook.shelves}
            onClose={() => setManagingCollectionsForBook(null)}
            onUpdate={() => {
              setShelvesRefreshKey((k) => k + 1);
              void fetchLibraryData();
            }}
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
            onSaved={(metadata) => handleMetadataSaved(editingBook.book_id, metadata)}
          />
        )}
      </div>
    </div>
  );
}

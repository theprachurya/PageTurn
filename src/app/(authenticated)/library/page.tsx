"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type DragEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { Folder, Search, Upload, X } from "lucide-react";
import {
  deleteBook,
  updateReadingStatus,
  type BookStatus,
} from "@/app/actions/library.actions";
import type { BookShelf, BookTag } from "@/types/library";
import {
  CustomShelvesDrawer,
  type CustomShelfRecord,
} from "@/components/library/custom-shelves-drawer";
import { EditBookMetadataDialog } from "@/components/library/edit-book-metadata-dialog";
import { ManageCollectionsDialog } from "@/components/library/manage-collections-dialog";
import { VaultGridView, type VaultBookItem } from "@/components/library/vault-grid-view";
import { VaultSpineShelf } from "@/components/library/vault-spine-shelf";
import { VaultTableView } from "@/components/library/vault-table-view";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DropVeil } from "@/components/ui/drop-veil";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Kbd } from "@/components/ui/kbd";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { Pill } from "@/components/ui/pill";
import { Segmented, type SegmentedOption } from "@/components/ui/segmented";
import { SkeletonBlock, SkeletonCover } from "@/components/ui/skeleton";
import { appEvents } from "@/lib/app-events";
import {
  computeCurrentPage,
  getAllBookDossiers,
  getBookDossier,
  resolveEffectiveStatus,
  resolveTotalPages,
  subscribeBookDossiers,
  updateBookDossier,
  type ExtendedBookStatus,
} from "@/lib/book-dossier";
import { removeCachedEpub } from "@/lib/epub-cache";
import { purgeBookOfflineData } from "@/lib/offline-queue";
import { createClient } from "@/lib/supabase/client";
import { toast } from "@/lib/toast";
import { withViewTransition } from "@/lib/ui/view-transition";

type VaultViewMode = "grid" | "shelf" | "table";
type VaultStatusFilter = "all" | ExtendedBookStatus;

interface RawVaultBook {
  id: string;
  book_id: string;
  title: string;
  author: string | null;
  description: string | null;
  cover_url: string | null;
  progress_percentage: number;
  current_cfi: string | null;
  last_read_at: string | null;
  status: BookStatus | string;
  tags: BookTag[];
  shelves: BookShelf[];
}

interface SupabaseTagRow {
  id: string;
  name: string;
  color: string | null;
}

interface SupabaseShelfRow {
  id: string;
  name: string;
  description: string | null;
}

interface SupabaseUserBookRow {
  id: string;
  book_id: string;
  status: string | null;
  current_cfi: string | null;
  progress_percentage: number | string | null;
  last_read_at: string | null;
  books:
    | {
        id: string;
        title: string | null;
        author: string | null;
        description: string | null;
        cover_url: string | null;
      }
    | Array<{
        id: string;
        title: string | null;
        author: string | null;
        description: string | null;
        cover_url: string | null;
      }>
    | null;
}

const VAULT_VIEW_STORAGE_KEY = "pageturn-vault-view";
const VAULT_VIEW_EVENT = "pageturn:vault-view";
const DOSSIER_STORAGE_KEY = "pageturn-book-dossiers-v1";

const VIEW_MODE_OPTIONS: readonly SegmentedOption<VaultViewMode>[] = [
  { value: "grid", label: "Grid" },
  { value: "shelf", label: "Spine Shelf" },
  { value: "table", label: "Table" },
];

function getStoredVaultView(): VaultViewMode {
  if (typeof window === "undefined") return "grid";
  try {
    const stored = localStorage.getItem(VAULT_VIEW_STORAGE_KEY);
    if (stored === "grid" || stored === "shelf" || stored === "table") {
      return stored;
    }
  } catch {
    // Ignore storage read errors
  }
  return "grid";
}

function setStoredVaultView(nextView: VaultViewMode): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(VAULT_VIEW_STORAGE_KEY, nextView);
  } catch {
    // Ignore storage write errors
  }
  window.dispatchEvent(new CustomEvent(VAULT_VIEW_EVENT));
}

function subscribeVaultView(onStoreChange: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handleStorage = (event: StorageEvent) => {
    if (event.key === VAULT_VIEW_STORAGE_KEY || event.key === null) {
      onStoreChange();
    }
  };
  const handleCustom = () => {
    onStoreChange();
  };
  window.addEventListener("storage", handleStorage);
  window.addEventListener(VAULT_VIEW_EVENT, handleCustom);
  return () => {
    window.removeEventListener("storage", handleStorage);
    window.removeEventListener(VAULT_VIEW_EVENT, handleCustom);
  };
}

const getServerVaultView = (): VaultViewMode => "grid";

function getDossierRawSnapshot(): string {
  if (typeof window === "undefined") return "";
  try {
    return localStorage.getItem(DOSSIER_STORAGE_KEY) ?? "";
  } catch {
    return "";
  }
}

const getServerDossierRawSnapshot = (): string => "";

function unwrapRelation<T>(value: T | T[] | null | undefined): T | null {
  if (!value) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

export default function LibraryPage() {
  const [rawBooks, setRawBooks] = useState<RawVaultBook[]>([]);
  const [allUserTags, setAllUserTags] = useState<BookTag[]>([]);
  const [shelves, setShelves] = useState<CustomShelfRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const [statusFilter, setStatusFilter] = useState<VaultStatusFilter>("all");
  const [activeTagId, setActiveTagId] = useState<string | null>(null);
  const [activeGenre, setActiveGenre] = useState<string | null>(null);
  const [activeShelfId, setActiveShelfId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  const [shelvesDrawerOpen, setShelvesDrawerOpen] = useState(false);
  const [editingBook, setEditingBook] = useState<VaultBookItem | null>(null);
  const [managingCollectionsForBook, setManagingCollectionsForBook] =
    useState<VaultBookItem | null>(null);
  const [bookToDelete, setBookToDelete] = useState<VaultBookItem | null>(null);
  const [deletingBook, setDeletingBook] = useState(false);

  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [importingDrop, setImportingDrop] = useState(false);
  const dragDepthRef = useRef(0);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const viewMode = useSyncExternalStore(
    subscribeVaultView,
    getStoredVaultView,
    getServerVaultView
  );

  const dossierSnapshot = useSyncExternalStore(
    subscribeBookDossiers,
    getDossierRawSnapshot,
    getServerDossierRawSnapshot
  );

  const dossiers = useMemo(() => {
    void dossierSnapshot;
    return getAllBookDossiers();
  }, [dossierSnapshot]);

  const fetchLibraryData = useCallback(async () => {
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setLoading(false);
        return;
      }

      const [
        { data: ubData },
        { data: bookTagsData },
        { data: userTagsData },
        { data: shelfBooksData },
        { data: shelvesData },
      ] = await Promise.all([
        supabase
          .from("user_books")
          .select(
            "id, book_id, status, current_cfi, progress_percentage, last_read_at, books (id, title, author, description, cover_url)"
          )
          .eq("user_id", user.id)
          .order("last_read_at", { ascending: false, nullsFirst: false }),
        supabase
          .from("book_tags")
          .select("book_id, tags (id, name, color)")
          .eq("user_id", user.id),
        supabase
          .from("tags")
          .select("id, name, color")
          .eq("user_id", user.id)
          .order("name"),
        supabase
          .from("shelf_books")
          .select("book_id, shelves (id, name)")
          .eq("user_id", user.id),
        supabase
          .from("shelves")
          .select("id, name, description")
          .eq("user_id", user.id)
          .order("created_at"),
      ]);

      setAllUserTags(
        ((userTagsData as SupabaseTagRow[] | null) || []).map((tag) => ({
          id: tag.id,
          name: tag.name,
          color: tag.color || "var(--accent-primary)",
        }))
      );

      setShelves(
        ((shelvesData as SupabaseShelfRow[] | null) || []).map((shelf) => ({
          id: shelf.id,
          name: shelf.name,
          description: shelf.description ?? null,
        }))
      );

      if (ubData) {
        const tagsByBook = new Map<string, BookTag[]>();
        for (const row of bookTagsData || []) {
          const tag = unwrapRelation(row.tags as unknown as BookTag | BookTag[] | null);
          if (!tag) continue;
          const existing = tagsByBook.get(row.book_id);
          if (existing) existing.push(tag);
          else tagsByBook.set(row.book_id, [tag]);
        }

        const shelvesByBook = new Map<string, BookShelf[]>();
        for (const row of shelfBooksData || []) {
          const shelf = unwrapRelation(
            row.shelves as unknown as BookShelf | BookShelf[] | null
          );
          if (!shelf) continue;
          const existing = shelvesByBook.get(row.book_id);
          if (existing) existing.push(shelf);
          else shelvesByBook.set(row.book_id, [shelf]);
        }

        setRawBooks(
          (ubData as unknown as SupabaseUserBookRow[]).map((ub) => {
            const book = unwrapRelation(ub.books);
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
    } catch (err) {
      console.error("Failed to fetch vault library data", err);
    } finally {
      setLoading(false);
    }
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
    const unsubProgress = appEvents.onProgressUpdated(() => {
      void fetchLibraryData();
    });

    return () => {
      ignore = true;
      unsubUpload();
      unsubProgress();
    };
  }, [fetchLibraryData]);

  useEffect(() => {
    const handleSlashShortcut = (event: KeyboardEvent) => {
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) return;
      if (document.querySelector("dialog[open], [role='dialog'][aria-modal='true']")) {
        return;
      }
      const target = event.target as HTMLElement | null;
      const tagName = target?.tagName?.toLowerCase();
      if (
        tagName === "input" ||
        tagName === "textarea" ||
        tagName === "select" ||
        target?.isContentEditable
      ) {
        return;
      }
      event.preventDefault();
      searchInputRef.current?.focus();
    };

    window.addEventListener("keydown", handleSlashShortcut);
    return () => window.removeEventListener("keydown", handleSlashShortcut);
  }, []);

  useEffect(() => {
    if (!isDraggingFile) return;

    const resetDrag = () => {
      dragDepthRef.current = 0;
      setIsDraggingFile(false);
    };

    window.addEventListener("dragend", resetDrag);
    window.addEventListener("drop", resetDrag);
    return () => {
      window.removeEventListener("dragend", resetDrag);
      window.removeEventListener("drop", resetDrag);
    };
  }, [isDraggingFile]);

  const books = useMemo<VaultBookItem[]>(() => {
    return rawBooks.map((book) => {
      const dossier = dossiers[book.book_id];
      const effectiveStatus = resolveEffectiveStatus(book.status, dossier);
      const pagesTotal = resolveTotalPages(dossier);
      const progressPct = Math.max(
        0,
        Math.min(100, Number(book.progress_percentage) || 0)
      );
      const currentPage = computeCurrentPage(progressPct, pagesTotal);
      const rating = dossier?.rating ?? 0;
      const genre = dossier?.genre?.trim() || null;

      return {
        ...book,
        progress_percentage: progressPct,
        effectiveStatus,
        rating,
        pagesTotal,
        currentPage,
        genre,
      };
    });
  }, [rawBooks, dossiers]);

  const statusCounts = useMemo(() => {
    const counts: Record<VaultStatusFilter, number> = {
      all: books.length,
      reading: 0,
      plan_to_read: 0,
      completed: 0,
      dnf: 0,
    };

    for (const book of books) {
      counts[book.effectiveStatus] += 1;
    }

    return counts;
  }, [books]);

  const distinctGenres = useMemo(() => {
    const genreSet = new Set<string>();
    for (const book of books) {
      if (book.genre) {
        genreSet.add(book.genre);
      }
    }
    return Array.from(genreSet).sort((a, b) => a.localeCompare(b));
  }, [books]);

  const activeShelf = useMemo(
    () => (activeShelfId ? shelves.find((s) => s.id === activeShelfId) ?? null : null),
    [activeShelfId, shelves]
  );

  const filteredBooks = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return books.filter((book) => {
      if (statusFilter !== "all" && book.effectiveStatus !== statusFilter) {
        return false;
      }
      if (activeShelfId && !book.shelves.some((shelf) => shelf.id === activeShelfId)) {
        return false;
      }
      if (activeTagId && !book.tags.some((tag) => tag.id === activeTagId)) {
        return false;
      }
      if (activeGenre && book.genre !== activeGenre) {
        return false;
      }
      if (query) {
        const matchesTitle = book.title.toLowerCase().includes(query);
        const matchesAuthor = Boolean(book.author?.toLowerCase().includes(query));
        const matchesGenre = Boolean(book.genre?.toLowerCase().includes(query));
        const matchesTag = book.tags.some((tag) =>
          tag.name.toLowerCase().includes(query)
        );
        if (!matchesTitle && !matchesAuthor && !matchesGenre && !matchesTag) {
          return false;
        }
      }
      return true;
    });
  }, [books, statusFilter, activeShelfId, activeTagId, activeGenre, searchQuery]);

  const hasActiveFilters =
    statusFilter !== "all" ||
    Boolean(activeShelfId) ||
    Boolean(activeTagId) ||
    Boolean(activeGenre) ||
    Boolean(searchQuery.trim());

  const resetAllFilters = () => {
    setStatusFilter("all");
    setActiveShelfId(null);
    setActiveTagId(null);
    setActiveGenre(null);
    setSearchQuery("");
  };

  const handleUpdateStatus = async (bookId: string, status: ExtendedBookStatus) => {
    if (status === "dnf") {
      updateBookDossier(bookId, { dnf: true });
      appEvents.notifyProgressUpdated();
      toast.success("Marked as Did Not Finish");
      return;
    }

    const previousDossier = getBookDossier(bookId);
    const wasDnf = Boolean(previousDossier.dnf);

    setRawBooks((current) =>
      current.map((book) =>
        book.book_id === bookId
          ? {
              ...book,
              status,
              progress_percentage:
                status === "completed"
                  ? 100
                  : status === "plan_to_read"
                    ? 0
                    : book.progress_percentage,
              current_cfi: status === "plan_to_read" ? null : book.current_cfi,
            }
          : book
      )
    );

    try {
      await updateReadingStatus(bookId, status);
      updateBookDossier(bookId, { dnf: false });
      appEvents.notifyProgressUpdated();
      toast.success(
        `Moved to ${
          status === "completed"
            ? "Finished"
            : status === "plan_to_read"
              ? "Want to Read"
              : "Currently Reading"
        }`
      );
    } catch (err) {
      console.error("Failed to update reading status", err);
      if (wasDnf) {
        updateBookDossier(bookId, { dnf: true });
      }
      toast.error("Failed to update reading status");
      void fetchLibraryData();
    }
  };

  const handleConfirmDeleteBook = async () => {
    if (!bookToDelete) return;
    const targetBookId = bookToDelete.book_id;
    const targetTitle = bookToDelete.title;

    setDeletingBook(true);
    try {
      await deleteBook(targetBookId);
      await Promise.allSettled([
        removeCachedEpub(targetBookId),
        purgeBookOfflineData(targetBookId),
      ]);
      setRawBooks((current) => current.filter((b) => b.book_id !== targetBookId));
      setBookToDelete(null);
      toast.success(`Removed "${targetTitle}"`);
      await fetchLibraryData();
      appEvents.notifyProgressUpdated();
    } catch (err) {
      console.error("Failed to delete book", err);
      toast.error("Failed to remove book");
    } finally {
      setDeletingBook(false);
    }
  };

  const handleDroppedEpub = async (file: File) => {
    if (importingDrop) return;

    try {
      const [{ validateEpubFile, checkForDrm, uploadBookToSupabase }, { extractEpubMetadata }] =
        await Promise.all([
          import("@/lib/upload-book"),
          import("@/lib/epub-utils"),
        ]);

      const validationError = validateEpubFile(file);
      if (validationError) {
        toast.error(validationError, "Invalid File");
        return;
      }

      setImportingDrop(true);
      const isDrm = await checkForDrm(file);
      if (isDrm) {
        toast.error(
          "This EPUB appears to be DRM-protected. PageTurn supports DRM-free EPUB files.",
          "DRM Protected"
        );
        return;
      }

      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        toast.error("Please sign in to import books");
        return;
      }

      toast.show(`Importing "${file.name}"...`, {
        title: "Processing EPUB",
        type: "info",
      });

      const extracted = await extractEpubMetadata(file);
      await uploadBookToSupabase(extracted, user.id);

      toast.success(`"${extracted.title}" added to The Vault.`, "Import Complete");
      appEvents.notifyBookUploaded();
      await fetchLibraryData();
    } catch (err) {
      console.error("Failed to import dropped EPUB", err);
      const message =
        err instanceof Error ? err.message : "Could not import EPUB file.";
      toast.error(message, "Import Failed");
    } finally {
      setImportingDrop(false);
    }
  };

  const handleDragEnter = (event: DragEvent<HTMLDivElement>) => {
    if (!event.dataTransfer?.types?.includes("Files")) return;
    event.preventDefault();
    dragDepthRef.current += 1;
    setIsDraggingFile(true);
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    if (!event.dataTransfer?.types?.includes("Files")) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
  };

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    if (!event.dataTransfer?.types?.includes("Files")) return;
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) {
      setIsDraggingFile(false);
    }
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    if (!event.dataTransfer?.types?.includes("Files")) return;
    event.preventDefault();
    dragDepthRef.current = 0;
    setIsDraggingFile(false);
    const file = event.dataTransfer.files?.[0];
    if (file) {
      void handleDroppedEpub(file);
    }
  };

  const handleSearchKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape" && searchQuery) {
      event.preventDefault();
      event.stopPropagation();
      setSearchQuery("");
    }
  };

  const statusTabItems: ReadonlyArray<{
    id: VaultStatusFilter;
    label: string;
    count: number;
  }> = [
    { id: "all", label: "All", count: statusCounts.all },
    { id: "reading", label: "Reading", count: statusCounts.reading },
    { id: "plan_to_read", label: "Want to Read", count: statusCounts.plan_to_read },
    { id: "completed", label: "Finished", count: statusCounts.completed },
    { id: "dnf", label: "DNF", count: statusCounts.dnf },
  ];

  return (
    <div
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-5 sm:py-6 lg:py-10 space-y-5 sm:space-y-6"
    >
      <DropVeil
        active={isDraggingFile}
        label="Drop an EPUB into The Vault"
        hint="DRM-free EPUB files up to 100 MB, cached locally for offline reading."
      />

      {/* Editorial Vault Masthead */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[var(--border-subtle)] pb-5">
        <div className="min-w-0 space-y-1.5">
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--ink-3)]">
            The Vault
          </p>
          <h1 className="font-editorial text-[length:var(--step-4)] font-medium leading-[1.1] tracking-tight text-[var(--text-primary)] break-words">
            {activeShelf ? activeShelf.name : "Personal Library"}
          </h1>
          <p className="font-mono text-xs text-[var(--text-secondary)] tabular-nums">
            {loading
              ? "Loading catalog..."
              : hasActiveFilters
                ? `Showing ${filteredBooks.length} of ${books.length} ${books.length === 1 ? "volume" : "volumes"}`
                : `${books.length} ${books.length === 1 ? "volume" : "volumes"} cataloged`}
          </p>
        </div>

        <div className="grid grid-cols-1 min-[360px]:grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 sm:gap-2.5 w-full sm:w-auto">
          <Button
            variant="standard"
            size="md"
            icon={<Folder />}
            onClick={() => setShelvesDrawerOpen(true)}
            className="min-w-0 w-full sm:w-auto justify-center px-3 sm:px-4 text-[length:var(--step--1)] sm:text-[length:var(--step-0)]"
          >
            <span className="truncate">Custom Shelves</span>
            {shelves.length > 0 && (
              <span className="ml-0.5 shrink-0 rounded-full bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--text-secondary)] tabular-nums">
                {shelves.length}
              </span>
            )}
          </Button>

          <Button
            variant="strong"
            size="md"
            icon={<Upload />}
            loading={importingDrop}
            onClick={() => appEvents.openUploader()}
            className="min-w-0 w-full sm:w-auto justify-center px-3 sm:px-4 text-[length:var(--step--1)] sm:text-[length:var(--step-0)]"
          >
            <span className="truncate">{importingDrop ? "Importing..." : "Import EPUB"}</span>
          </Button>
        </div>
      </div>

      {/* Search & View Switcher */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="w-full md:max-w-md flex-1">
          <Input
            ref={searchInputRef}
            surface="surface"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            onKeyDown={handleSearchKeyDown}
            placeholder="Search title, author, genre, or tag"
            aria-label="Search volumes in The Vault"
            leadingIcon={<Search />}
            trailingElement={
              searchQuery ? (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="Clear search"
                  className="inline-flex size-8 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] cursor-pointer"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              ) : (
                <Kbd className="hidden sm:inline-flex" aria-hidden="true">
                  /
                </Kbd>
              )
            }
          />
        </div>

        <div className="flex w-full md:w-auto items-center justify-between md:justify-end gap-3">
          <Segmented
            ariaLabel="Vault view mode"
            size="sm"
            value={viewMode}
            onValueChange={(nextView) => withViewTransition(() => setStoredVaultView(nextView))}
            options={VIEW_MODE_OPTIONS}
            className="w-full md:w-auto grid grid-cols-3 md:inline-flex"
          />
        </div>
      </div>

      {/* Status Tabs, Genre/Tag Pills & Active Shelf Filter */}
      <div className="space-y-2.5 sm:space-y-3">
        <div
          role="group"
          aria-label="Filter by reading status"
          className="flex items-center gap-1.5 overflow-x-auto overscroll-x-contain pb-1 -mx-4 px-4 sm:mx-0 sm:px-0 sm:pb-0 sm:flex-wrap sm:overflow-visible [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {statusTabItems.map((tab) => (
            <Pill
              key={tab.id}
              active={statusFilter === tab.id}
              onClick={() => setStatusFilter(tab.id)}
              className="shrink-0 whitespace-nowrap"
            >
              <span>{tab.label}</span>
              <span className="ml-1.5 font-mono text-[11px] opacity-75 tabular-nums">
                {tab.count}
              </span>
            </Pill>
          ))}
        </div>

        {(distinctGenres.length > 0 || allUserTags.length > 0 || activeShelf) && (
          <div className="flex items-center gap-1.5 overflow-x-auto overscroll-x-contain pb-1 -mx-4 px-4 sm:mx-0 sm:px-0 sm:pb-0 sm:flex-wrap sm:overflow-visible [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {activeShelf && (
              <Pill
                active
                icon={<Folder />}
                onRemove={() => setActiveShelfId(null)}
                removeLabel={`Clear shelf filter ${activeShelf.name}`}
                className="shrink-0 whitespace-nowrap"
              >
                Shelf: {activeShelf.name}
              </Pill>
            )}

            {distinctGenres.map((genre) => {
              const isActive = activeGenre === genre;
              return (
                <Pill
                  key={`genre:${genre}`}
                  active={isActive}
                  onClick={() => setActiveGenre(isActive ? null : genre)}
                  className="shrink-0 whitespace-nowrap"
                >
                  {genre}
                </Pill>
              );
            })}

            {allUserTags.map((tag) => {
              const isActive = activeTagId === tag.id;
              return (
                <Pill
                  key={`tag:${tag.id}`}
                  active={isActive}
                  onClick={() => setActiveTagId(isActive ? null : tag.id)}
                  className="shrink-0 whitespace-nowrap"
                  icon={
                    <span
                      className="size-2 rounded-full"
                      style={{ backgroundColor: tag.color || "var(--accent-primary)" }}
                    />
                  }
                >
                  {tag.name}
                </Pill>
              );
            })}

            {hasActiveFilters && (
              <Button variant="quiet" size="sm" onClick={resetAllFilters} className="shrink-0">
                Clear all
              </Button>
            )}
          </div>
        )}
      </div>

      {/* Vault Catalog Surface */}
      {loading ? (
        <div
          aria-label="Loading volumes"
          className="grid grid-cols-1 min-[480px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3.5 sm:gap-5"
        >
          {Array.from({ length: 10 }).map((_, index) => (
            <div key={index} className="space-y-2.5">
              <SkeletonCover size="full" />
              <SkeletonBlock lines={2} />
            </div>
          ))}
        </div>
      ) : books.length === 0 ? (
        <Card variant="surface" padding="lg">
          <EmptyState
            sentence="Your Vault is awaiting its first volume. Import a DRM-free EPUB or drop one anywhere on this page."
            action={
              <Button
                variant="strong"
                icon={<Upload />}
                onClick={() => appEvents.openUploader()}
              >
                Import EPUB
              </Button>
            }
          />
        </Card>
      ) : filteredBooks.length === 0 ? (
        <Card variant="surface" padding="lg">
          <EmptyState
            sentence="No volumes match your active filters. Try clearing your search, status tab, or shelf filter."
            action={
              <Button variant="standard" onClick={resetAllFilters}>
                Clear Filters
              </Button>
            }
          />
        </Card>
      ) : viewMode === "grid" ? (
        <VaultGridView
          books={filteredBooks}
          onUpdateStatus={(bookId, status) => void handleUpdateStatus(bookId, status)}
          onEditDetails={setEditingBook}
          onManageCollections={setManagingCollectionsForBook}
          onDeleteBook={setBookToDelete}
        />
      ) : viewMode === "shelf" ? (
        <VaultSpineShelf
          books={filteredBooks}
          onEditDetails={setEditingBook}
          onManageCollections={setManagingCollectionsForBook}
        />
      ) : (
        <VaultTableView books={filteredBooks} />
      )}

      {/* Custom Shelves Slide-Over Drawer */}
      <CustomShelvesDrawer
        open={shelvesDrawerOpen}
        onClose={() => setShelvesDrawerOpen(false)}
        shelves={shelves}
        books={books}
        activeShelfId={activeShelfId}
        onSelectShelf={setActiveShelfId}
        onShelvesChanged={() => {
          void fetchLibraryData();
        }}
      />

      {/* Manage Tags & Shelves Modal */}
      {managingCollectionsForBook && (
        <ManageCollectionsDialog
          bookId={managingCollectionsForBook.book_id}
          bookTitle={managingCollectionsForBook.title}
          initialTags={managingCollectionsForBook.tags}
          initialShelves={managingCollectionsForBook.shelves}
          onClose={() => setManagingCollectionsForBook(null)}
          onUpdate={() => {
            void fetchLibraryData();
          }}
        />
      )}

      {/* Edit Book Metadata Modal */}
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
            const targetBookId = editingBook.book_id;
            setRawBooks((current) =>
              current.map((book) =>
                book.book_id === targetBookId
                  ? {
                      ...book,
                      title: metadata.title,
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

      {/* Remove Book Confirmation Modal */}
      <ModalDialog
        open={Boolean(bookToDelete)}
        onClose={() => {
          if (!deletingBook) setBookToDelete(null);
        }}
        preventClose={deletingBook}
        size="sm"
        title="Remove Volume"
        description="This deletes the EPUB and your reading data from The Vault."
      >
        <div className="space-y-4">
          <p className="text-[length:var(--step--1)] leading-relaxed text-[var(--text-secondary)]">
            Are you sure you want to remove{" "}
            <span className="font-medium text-[var(--text-primary)]">
              {bookToDelete?.title}
            </span>
            ? All reading sessions, highlights, and bookmarks for this volume will be
            deleted.
          </p>

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[var(--border-subtle)] pt-4">
            <Button
              variant="standard"
              size="sm"
              onClick={() => setBookToDelete(null)}
              disabled={deletingBook}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              size="sm"
              loading={deletingBook}
              onClick={() => void handleConfirmDeleteBook()}
            >
              Remove Book
            </Button>
          </div>
        </div>
      </ModalDialog>
    </div>
  );
}

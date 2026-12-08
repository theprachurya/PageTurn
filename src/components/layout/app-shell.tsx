"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import dynamic from "next/dynamic";
import { usePathname, useRouter } from "next/navigation";
import { CommandPalette, type PaletteBookItem } from "./command-palette";
import { MobileBottomDock } from "./mobile-bottom-dock";
import { SidebarRail, useRailCollapsed } from "./sidebar-rail";
import { TopHeader } from "./top-header";
import { ToastViewport } from "@/components/ui/toast";
import { appEvents, type ReaderCommandHandlers } from "@/lib/app-events";
import { initOfflineSync } from "@/lib/offline-queue";
import { setLocalUserScope } from "@/lib/local-user-scope";
import { createClient } from "@/lib/supabase/client";
import type { AuthChangeEvent, Session } from "@supabase/supabase-js";
import { cn } from "@/lib/utils";

const BookUploader = dynamic(
  () => import("@/components/upload/book-uploader").then((module) => module.BookUploader),
  { ssr: false }
);

interface UserBookQueryRow {
  book_id: string;
  progress_percentage: number | string | null;
  current_cfi: string | null;
  status: string | null;
  last_read_at: string | null;
  books:
    | { title?: string | null; author?: string | null; cover_url?: string | null }
    | Array<{ title?: string | null; author?: string | null; cover_url?: string | null }>
    | null;
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  return target.isContentEditable || Boolean(target.closest('[contenteditable="true"]'));
}

function deriveUserDisplay(user: {
  email?: string | null;
  user_metadata?: Record<string, unknown> | null;
}): { initial: string | null; label: string | null } {
  const fullName =
    typeof user.user_metadata?.full_name === "string"
      ? user.user_metadata.full_name.trim()
      : typeof user.user_metadata?.name === "string"
        ? user.user_metadata.name.trim()
        : "";
  const email = typeof user.email === "string" ? user.email.trim() : "";
  const source = fullName || email;
  if (!source) {
    return { initial: null, label: null };
  }
  return {
    initial: source.charAt(0).toUpperCase(),
    label: source,
  };
}

interface LoadedShellData {
  userId: string | null;
  initial: string | null;
  label: string | null;
  books: PaletteBookItem[];
}

async function queryShellUserAndBooks(): Promise<LoadedShellData | null> {
  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return { userId: null, initial: null, label: null, books: [] };
    }

    const display = deriveUserDisplay(user);

    const { data } = await supabase
      .from("user_books")
      .select(
        "book_id, progress_percentage, current_cfi, status, last_read_at, books (title, author, cover_url)"
      )
      .eq("user_id", user.id)
      .order("last_read_at", { ascending: false, nullsFirst: false });

    const list: PaletteBookItem[] = [];
    if (data) {
      (data as UserBookQueryRow[]).forEach((row) => {
        const book = Array.isArray(row.books) ? row.books[0] : row.books;
        if (!book?.title) return;

        const parsedProgress = Number(row.progress_percentage ?? 0);
        list.push({
          book_id: row.book_id,
          title: book.title,
          author: book.author ?? null,
          cover_url: book.cover_url ?? null,
          progress_percentage: Number.isFinite(parsedProgress) ? parsedProgress : 0,
          current_cfi: row.current_cfi ?? null,
          status: row.status ?? null,
        });
      });
    }

    return {
      userId: user.id,
      initial: display.initial,
      label: display.label,
      books: list,
    };
  } catch {
    return null;
  }
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const isReader = Boolean(pathname?.startsWith("/read/"));

  const { collapsed: isRailCollapsed, toggleCollapsed: toggleRailCollapsed } = useRailCollapsed();

  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [isUploaderOpen, setIsUploaderOpen] = useState(false);
  const [booksList, setBooksList] = useState<PaletteBookItem[]>([]);
  const [booksLoading, setBooksLoading] = useState(true);
  const [userInitial, setUserInitial] = useState<string | null>(null);
  const [userLabel, setUserLabel] = useState<string | null>(null);
  const [readerActions, setReaderActions] = useState<ReaderCommandHandlers | null>(null);

  const booksLoadedRef = useRef(false);
  const isMountedRef = useRef(true);
  const scheduledFetchRef = useRef<Promise<void> | null>(null);
  const fetchSeqRef = useRef(0);
  const gChordRef = useRef(false);
  const gTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const applyShellData = useCallback((result: LoadedShellData | null) => {
    if (result) {
      setLocalUserScope(result.userId);
      setUserInitial(result.initial);
      setUserLabel(result.label);
      setBooksList(result.books);
      booksLoadedRef.current = true;
    }
    setBooksLoading(false);
  }, []);

  useEffect(() => {
    initOfflineSync();

    const supabase = createClient();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event: AuthChangeEvent, session: Session | null) => {
      setLocalUserScope(session?.user.id ?? null);
    });

    return () => subscription.unsubscribe();
  }, []);

  const fetchUserAndBooks = useCallback(() => {
    if (scheduledFetchRef.current) {
      return scheduledFetchRef.current;
    }

    const promise = Promise.resolve().then(async () => {
      scheduledFetchRef.current = null;
      const requestSeq = ++fetchSeqRef.current;
      const result = await queryShellUserAndBooks();
      if (!isMountedRef.current || requestSeq !== fetchSeqRef.current) return;
      applyShellData(result);
    });

    scheduledFetchRef.current = promise;
    return promise;
  }, [applyShellData]);

  useEffect(() => {
    isMountedRef.current = true;
    let ignore = false;
    const requestSeq = ++fetchSeqRef.current;

    async function loadInitialShellData() {
      const result = await queryShellUserAndBooks();
      if (ignore || !isMountedRef.current || requestSeq !== fetchSeqRef.current) return;
      applyShellData(result);
    }

    void loadInitialShellData();
    return () => {
      ignore = true;
      isMountedRef.current = false;
    };
  }, [applyShellData]);

  useEffect(() => {
    if (!isCommandPaletteOpen || booksLoadedRef.current) return;
    let ignore = false;
    const requestSeq = ++fetchSeqRef.current;

    async function loadOnPaletteOpen() {
      const result = await queryShellUserAndBooks();
      if (ignore || !isMountedRef.current || requestSeq !== fetchSeqRef.current) return;
      applyShellData(result);
    }

    void loadOnPaletteOpen();
    return () => {
      ignore = true;
    };
  }, [isCommandPaletteOpen, applyShellData]);

  const activeBook = useMemo(() => {
    return booksList.find((book) => book.status === "reading") ?? booksList[0] ?? null;
  }, [booksList]);

  // Global keyboard shortcuts (Cmd/Ctrl+K, G+H/V/L/S/C/B/N/P/,, U, and reader T/B/M)
  useEffect(() => {
    const clearChord = () => {
      gChordRef.current = false;
      if (gTimerRef.current) {
        clearTimeout(gTimerRef.current);
        gTimerRef.current = null;
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        clearChord();
        setIsCommandPaletteOpen((prev) => !prev);
        return;
      }

      if (
        isCommandPaletteOpen ||
        isUploaderOpen ||
        Boolean(document.querySelector("dialog[open], [role='dialog'][aria-modal='true']")) ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        isEditableElement(e.target)
      ) {
        return;
      }

      const key = e.key.toLowerCase();

      if (gChordRef.current) {
        clearChord();
        const routes: Record<string, string> = {
          h: "/shelf",
          v: "/library",
          l: "/library",
          s: "/studio",
          c: "/chronicle",
          b: "/clubs",
          n: "/highlights",
          p: "/profile",
          ",": "/settings",
        };
        if (routes[key]) {
          e.preventDefault();
          router.push(routes[key]);
        }
        return;
      }

      if (key === "g") {
        gChordRef.current = true;
        gTimerRef.current = setTimeout(clearChord, 1000);
        return;
      }

      if (key === "u" && !isReader) {
        e.preventDefault();
        setIsUploaderOpen(true);
        return;
      }

      if (isReader && readerActions) {
        if (key === "t") {
          e.preventDefault();
          readerActions.onToggleTTS();
        } else if (key === "b") {
          e.preventDefault();
          readerActions.onToggleBookmark();
        } else if (key === "m") {
          e.preventDefault();
          readerActions.onToggleSidebar();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      clearChord();
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isCommandPaletteOpen, isUploaderOpen, isReader, readerActions, router]);

  useEffect(() => {
    const unsubCommand = appEvents.onOpenCommandPalette(() => {
      setIsCommandPaletteOpen((prev) => !prev);
    });
    const unsubUpload = appEvents.onOpenUploader(() => {
      setIsUploaderOpen(true);
    });
    const unsubBookUploaded = appEvents.onBookUploaded(() => {
      booksLoadedRef.current = false;
      void fetchUserAndBooks();
    });
    const unsubProgressUpdated = appEvents.onProgressUpdated(() => {
      void fetchUserAndBooks();
    });
    const unsubReader = appEvents.onReaderHandlersChange((handlers) => {
      setReaderActions(handlers);
    });

    return () => {
      unsubCommand();
      unsubUpload();
      unsubBookUploaded();
      unsubProgressUpdated();
      unsubReader();
    };
  }, [fetchUserAndBooks]);

  return (
    <div
      data-reader={isReader ? "true" : undefined}
      className={cn(
        "min-h-screen flex flex-col max-w-full overflow-x-clip bg-[var(--bg-canvas)] text-[var(--text-primary)]",
        !isReader && "pt-paper-grain"
      )}
    >
      <a
        href="#main-content"
        className={cn(
          "sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100]",
          "inline-flex min-h-11 items-center rounded-[var(--r-2)] border border-[var(--hairline-strong)]",
          "bg-[var(--bg-surface)] px-4 py-2 text-[length:var(--step--1)] font-medium text-[var(--text-primary)]",
          "shadow-[0_12px_30px_-18px_var(--shadow-color)]",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]",
          "forced-colors:bg-[Canvas] forced-colors:text-[CanvasText] forced-colors:border-[Highlight]"
        )}
      >
        Skip to main content
      </a>

      {!isReader && (
        <>
          <SidebarRail
            activeBook={activeBook}
            booksLoading={booksLoading}
            userInitial={userInitial}
            userLabel={userLabel}
            collapsed={isRailCollapsed}
            onToggleCollapse={toggleRailCollapsed}
            onOpenSearch={() => setIsCommandPaletteOpen(true)}
            onOpenUpload={() => setIsUploaderOpen(true)}
          />
          <TopHeader
            userInitial={userInitial}
            userLabel={userLabel}
            onOpenSearch={() => setIsCommandPaletteOpen(true)}
            onOpenUpload={() => setIsUploaderOpen(true)}
          />
        </>
      )}

      <main
        id="main-content"
        tabIndex={-1}
        className={cn(
          "flex-1 min-w-0 relative z-10 w-full max-w-full outline-none",
          !isReader &&
            "transition-[padding-left] duration-[var(--dur-2)] [transition-timing-function:var(--ease-paper)] motion-reduce:transition-none",
          !isReader && (isRailCollapsed ? "lg:pl-[4.5rem]" : "lg:pl-60"),
          !isReader && "pb-[calc(5.75rem+env(safe-area-inset-bottom,0px))] lg:pb-10"
        )}
      >
        <div className={cn(!isReader && "pt-enter")}>{children}</div>
      </main>

      {!isReader && <MobileBottomDock />}

      <CommandPalette
        isOpen={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
        readerActions={readerActions || undefined}
        books={booksList}
        onOpenUpload={() => setIsUploaderOpen(true)}
        onQuickProgressLogged={() => {
          void fetchUserAndBooks();
        }}
      />

      {isUploaderOpen && (
        <BookUploader
          isOpenExternally={isUploaderOpen}
          onCloseExternal={() => setIsUploaderOpen(false)}
          onUploadComplete={() => {
            booksLoadedRef.current = false;
            appEvents.notifyBookUploaded();
            router.refresh();
          }}
        />
      )}

      <ToastViewport />
    </div>
  );
}

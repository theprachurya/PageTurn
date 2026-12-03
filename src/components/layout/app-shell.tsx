"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import dynamic from "next/dynamic";
import { usePathname, useRouter } from "next/navigation";
import { NavDock } from "./nav-dock";
import { CommandPalette } from "@/components/ui/command-palette";
import { ToastContainer } from "@/components/ui/toast-container";
import { appEvents, type ReaderCommandHandlers } from "@/lib/app-events";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

const BookUploader = dynamic(
  () => import("@/components/upload/book-uploader").then((module) => module.BookUploader),
  { ssr: false }
);

interface BookListItem {
  book_id: string;
  title: string;
  author?: string | null;
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  return target.isContentEditable || Boolean(target.closest('[contenteditable="true"]'));
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const isReader = pathname?.startsWith("/read/");

  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [isUploaderOpen, setIsUploaderOpen] = useState(false);
  const [booksList, setBooksList] = useState<BookListItem[]>([]);
  const [readerActions, setReaderActions] = useState<ReaderCommandHandlers | null>(null);
  const booksLoadedRef = useRef(false);
  const gChordRef = useRef(false);
  const gTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const fetchBooksForPalette = useCallback(async () => {
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { data } = await supabase
        .from("user_books")
        .select("book_id, books (title, author)")
        .eq("user_id", user.id)
        .order("last_read_at", { ascending: false });

      if (data) {
        const list: BookListItem[] = [];
        (
          data as Array<{
            book_id: string;
            books: { title?: string; author?: string } | null;
          }>
        ).forEach((row) => {
          const b = row.books;
          if (b?.title) {
            list.push({
              book_id: row.book_id,
              title: b.title,
              author: b.author || null,
            });
          }
        });
        setBooksList(list);
        booksLoadedRef.current = true;
      }
    } catch {
      // Ignore background fetch error
    }
  }, []);

  useEffect(() => {
    if (isCommandPaletteOpen && !booksLoadedRef.current) {
      void fetchBooksForPalette();
    }
  }, [isCommandPaletteOpen, fetchBooksForPalette]);

  // Global keyboard shortcuts (Cmd/Ctrl+K, G+S/L/N/T/H/,, U, and reader T/B/M)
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
        Boolean(document.querySelector("dialog[open]")) ||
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
          s: "/shelf",
          l: "/library",
          n: "/highlights",
          t: "/stats",
          h: "/history",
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
    const unsubReader = appEvents.onReaderHandlersChange((handlers) => {
      setReaderActions(handlers);
    });

    return () => {
      unsubCommand();
      unsubUpload();
      unsubReader();
    };
  }, []);

  return (
    <div
      data-reader={isReader ? "true" : undefined}
      className={cn(
        "min-h-screen flex flex-col bg-[var(--pt-bg)] text-[var(--pt-ink)]",
        !isReader && "pt-paper-grain"
      )}
    >
      {!isReader && <NavDock />}

      <main
        className={cn(
          "flex-1 relative z-10",
          !isReader && "md:pl-20 pb-24 md:pb-10"
        )}
      >
        <div className={cn(!isReader && "pt-enter")}>{children}</div>
      </main>

      <CommandPalette
        isOpen={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
        readerActions={readerActions || undefined}
        books={booksList}
        onOpenUpload={() => setIsUploaderOpen(true)}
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

      <ToastContainer />
    </div>
  );
}

"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { BookOpen, ArrowLeft } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { getCachedEpub, cacheEpub } from "@/lib/epub-cache";
import { getLocalReadingPosition, resolveConflict } from "@/lib/offline-queue";
import { EpubReader } from "@/components/reader/epub-reader";

export default function ReadPage() {
  const params = useParams();
  const bookId = params.bookId as string;

  return <ReadBook key={bookId} bookId={bookId} />;
}

function ReadBook({ bookId }: { bookId: string }) {
  const router = useRouter();
  const [epubUrl, setEpubUrl] = useState<string | ArrayBuffer | null>(null);
  const [bookTitle, setBookTitle] = useState("");
  const [bookAuthor, setBookAuthor] = useState<string | null>(null);
  const [initialCfi, setInitialCfi] = useState<string | null>(null);
  const [initialProgress, setInitialProgress] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingStatus, setLoadingStatus] = useState("Opening book...");
  const [error, setError] = useState<string | null>(null);

  const loadBook = useCallback(
    async (signal: AbortSignal) => {
      try {
        const supabase = createClient();
        let user = null;
        try {
          const { data } = await supabase.auth.getUser();
          user = data.user;
        } catch {
          // Offline or transient auth endpoint failure: fall back to cached session below
        }
        if (!user) {
          try {
            const {
              data: { session },
            } = await supabase.auth.getSession();
            user = session?.user ?? null;
          } catch {
            user = null;
          }
        }
        if (signal.aborted) return;

        if (!signal.aborted) setLoadingStatus("Checking offline cache...");
        const [cached, localPosition] = await Promise.all([
          getCachedEpub(bookId).catch(() => null),
          getLocalReadingPosition(bookId).catch(() => null),
        ]);
        if (signal.aborted) return;

        if (!user && !cached) {
          router.replace("/login");
          return;
        }

        let userBook: {
          current_cfi: string | null;
          progress_percentage: number | string | null;
          last_read_at: string | null;
        } | null = null;

        if (user) {
          try {
            const { data } = await supabase
              .from("user_books")
              .select("current_cfi, progress_percentage, last_read_at")
              .eq("user_id", user.id)
              .eq("book_id", bookId)
              .abortSignal(signal)
              .maybeSingle();
            userBook = data ?? null;
          } catch {
            // Offline: proceed with localPosition and cached EPUB cleanly
            userBook = null;
          }
        }
        if (signal.aborted) return;

        if (userBook && localPosition) {
          const resolved = resolveConflict(
            {
              cfi: localPosition.cfi,
              progressPercentage: localPosition.progressPercentage,
              timestamp: localPosition.timestamp,
            },
            {
              cfi: userBook.current_cfi,
              progressPercentage: Number(userBook.progress_percentage) || 0,
              timestamp: userBook.last_read_at || "",
            }
          );
          setInitialCfi(resolved.resolved.cfi);
          setInitialProgress(resolved.resolved.progressPercentage);
        } else if (localPosition) {
          setInitialCfi(localPosition.cfi);
          setInitialProgress(localPosition.progressPercentage);
        } else if (userBook) {
          setInitialCfi(userBook.current_cfi);
          setInitialProgress(Number(userBook.progress_percentage) || 0);
        }

        let arrayBuffer: ArrayBuffer;

        if (cached) {
          setLoadingStatus("Loading cached edition...");
          arrayBuffer = cached;
          if (user) {
            try {
              const { data: meta } = await supabase
                .from("books")
                .select("title, author")
                .eq("id", bookId)
                .eq("user_id", user.id)
                .abortSignal(signal)
                .maybeSingle();
              if (meta && !signal.aborted) {
                setBookTitle(meta.title || "");
                setBookAuthor(meta.author || null);
              }
            } catch {
              // Offline: proceed with cached binary cleanly
            }
          }
        } else {
          if (!user) {
            setError("Sign in to download this book for the first time.");
            setLoading(false);
            return;
          }
          setLoadingStatus("Fetching book metadata...");
          const { data: book, error: bookError } = await supabase
            .from("books")
            .select("epub_path, title, author")
            .eq("id", bookId)
            .eq("user_id", user.id)
            .abortSignal(signal)
            .single();

          if (signal.aborted) return;
          if (bookError || !book) {
            setError("Book not found");
            setLoading(false);
            return;
          }
          setBookTitle(book.title || "");
          setBookAuthor(book.author || null);

          setLoadingStatus("Downloading EPUB...");
          const { data: blob, error: downloadError } = await supabase.storage
            .from("epubs")
            .download(book.epub_path);

          if (signal.aborted) return;
          if (downloadError || !blob) {
            setError("Could not download EPUB file");
            setLoading(false);
            return;
          }

          arrayBuffer = await blob.arrayBuffer();
          if (signal.aborted) return;

          setLoadingStatus("Caching locally for offline reading...");
          await cacheEpub(bookId, arrayBuffer);
        }

        if (signal.aborted) return;
        setEpubUrl(arrayBuffer);
        setLoading(false);
      } catch {
        if (!signal.aborted) {
          setError("Failed to load book");
          setLoading(false);
        }
      }
    },
    [bookId, router]
  );

  useEffect(() => {
    const controller = new AbortController();
    const startTimer = setTimeout(() => {
      void loadBook(controller.signal);
    }, 0);
    return () => {
      clearTimeout(startTimer);
      controller.abort();
    };
  }, [loadBook]);

  if (loading) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-[var(--bg-canvas)] text-[var(--text-primary)] p-6">
        <div className="rounded-[var(--r-4)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-8 py-7 text-center space-y-4 max-w-xs w-full shadow-[0_14px_34px_-18px_var(--shadow-color)]">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-[var(--r-3)] bg-[var(--accent-soft)] text-[var(--accent-primary)] motion-safe:animate-pulse">
            <BookOpen className="h-5 w-5" />
          </div>
          <div>
            <p className="font-editorial text-lg font-medium">Preparing Page</p>
            <p className="text-xs text-[var(--text-secondary)] mt-1">{loadingStatus}</p>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-[var(--bg-canvas)] text-[var(--text-primary)] p-6">
        <div className="rounded-[var(--r-4)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center max-w-sm w-full space-y-4 shadow-[0_14px_34px_-18px_var(--shadow-color)]">
          <h1 className="font-editorial text-2xl font-medium">Unable to open book</h1>
          <p className="text-sm text-[var(--text-secondary)]">{error}</p>
          <button
            type="button"
            onClick={() => router.push("/shelf")}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] text-[var(--accent-ink)] text-xs font-semibold transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Shelf</span>
          </button>
        </div>
      </div>
    );
  }

  if (!epubUrl) return null;

  return (
    <EpubReader
      bookId={bookId}
      bookTitle={bookTitle}
      bookAuthor={bookAuthor}
      epubUrl={epubUrl}
      initialCfi={initialCfi}
      initialProgress={initialProgress}
    />
  );
}

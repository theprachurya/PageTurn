"use client";

import { useEffect, useRef, useState, useCallback, useMemo } from "react";
import ePub, { type Book, type Rendition } from "epubjs";
import { createClient } from "@/lib/supabase/client";
import {
  getReaderSettings,
  saveReaderSettings,
  type ReaderSettings,
} from "@/lib/reader-settings";
import {
  enqueue,
  getLocalBookmarks,
  getQueue,
  initOfflineSync,
  removeLocalBookmark,
  saveLocalBookmark,
} from "@/lib/offline-queue";
import { getBookmarks } from "@/app/actions/reader.actions";
import { updateReadingStatus } from "@/app/actions/library.actions";
import { ArrowLeft, ArrowRight, CheckCircle2, Pause, Play, Square, Volume2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatAnnotationsMarkdown } from "@/lib/export-markdown";
import {
  ReaderToolbar,
  type NavItem,
  type BookmarkData,
  type SearchResultItem,
} from "./reader-toolbar";
import { DictionaryPopover } from "./dictionary-popover";
import {
  HighlightPopover,
  HIGHLIGHT_COLORS,
  type HighlightColor,
} from "./highlight-popover";
import { useHighlights } from "@/lib/hooks/use-highlights";
import { appEvents } from "@/lib/app-events";
import { toast } from "@/lib/toast";

interface EpubReaderProps {
  bookId: string;
  bookTitle?: string;
  bookAuthor?: string | null;
  epubUrl: string | ArrayBuffer;
  initialCfi?: string | null;
  initialProgress?: number;
}

function resolveHighlightHex(color: string): string {
  return HIGHLIGHT_COLORS[color as HighlightColor] || color || HIGHLIGHT_COLORS.yellow;
}

export function EpubReader({
  bookId,
  bookTitle = "",
  bookAuthor = null,
  epubUrl,
  initialCfi,
  initialProgress = 0,
}: EpubReaderProps) {
  const viewerRef = useRef<HTMLDivElement>(null);
  const bookRef = useRef<Book | null>(null);
  const renditionRef = useRef<Rendition | null>(null);

  // Active reading session tracking (excludes hidden tab & idle > 2m)
  const sessionStartRef = useRef<Date | null>(null);
  const activeReadingMsRef = useRef<number>(0);
  const lastTickRef = useRef<number>(0);
  const lastActivityRef = useRef<number>(0);

  const totalWordsRef = useRef<number>(0);
  const lastProgressPctRef = useRef<number | null>(null);
  const sessionWordsReadRef = useRef<number>(0);
  const wpmRef = useRef<number>(250);

  const [showToolbar, setShowToolbar] = useState(false);
  const [showSidebar, setShowSidebar] = useState(false);
  const [distractionFree, setDistractionFree] = useState(false);
  const [flipDirection, setFlipDirection] = useState<"next" | "prev" | null>(null);
  const [currentCfi, setCurrentCfi] = useState(initialCfi || "");
  const [progress, setProgress] = useState(initialProgress);
  const [chapterProgress, setChapterProgress] = useState(0);
  const [chapter, setChapter] = useState("");
  const [toc, setToc] = useState<NavItem[]>([]);
  const [settings, setSettings] = useState<ReaderSettings>(getReaderSettings());
  const [estimatedTimeRemaining, setEstimatedTimeRemaining] = useState<number | null>(null);
  const [renditionVersion, setRenditionVersion] = useState(0);
  const [showFinishPrompt, setShowFinishPrompt] = useState(false);
  const [finishPromptDismissed, setFinishPromptDismissed] = useState(initialProgress >= 100);
  const [markingFinished, setMarkingFinished] = useState(false);

  const settingsRef = useRef(settings);
  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  const progressRef = useRef(progress);
  useEffect(() => {
    progressRef.current = progress;
  }, [progress]);

  const lastLocalSyncRef = useRef<{ cfi: string; at: number } | null>(null);
  const appliedAnnotationsRef = useRef<Map<string, { cfiRange: string; color: string }>>(new Map());

  const turnPage = useCallback((dir: "next" | "prev") => {
    if (!renditionRef.current) return;
    lastActivityRef.current = Date.now();
    setFlipDirection(dir);
    if (dir === "next") {
      renditionRef.current.next();
    } else {
      renditionRef.current.prev();
    }
    setTimeout(() => {
      setFlipDirection(null);
    }, 420);
  }, []);

  const turnPageRef = useRef(turnPage);
  useEffect(() => {
    turnPageRef.current = turnPage;
  }, [turnPage]);

  const [bookmarks, setBookmarks] = useState<BookmarkData[]>([]);
  const [searchResults, setSearchResults] = useState<SearchResultItem[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const searchAbortRef = useRef<AbortController | null>(null);

  const { highlights, addHighlight, removeHighlight, updateHighlight } = useHighlights(bookId);

  const highlightsRef = useRef(highlights);
  useEffect(() => {
    highlightsRef.current = highlights;
  }, [highlights]);

  const currentCfiRef = useRef(currentCfi);
  useEffect(() => {
    currentCfiRef.current = currentCfi;
  }, [currentCfi]);

  const [selection, setSelection] = useState<{
    cfiRange: string;
    text: string;
    x: number;
    y: number;
  } | null>(null);
  const selectionRef = useRef(selection);
  useEffect(() => {
    selectionRef.current = selection;
  }, [selection]);

  const [activeHighlightId, setActiveHighlightId] = useState<string | null>(null);
  const activeHighlightIdRef = useRef(activeHighlightId);
  useEffect(() => {
    activeHighlightIdRef.current = activeHighlightId;
  }, [activeHighlightId]);

  const [activeHighlightPos, setActiveHighlightPos] = useState<{ x: number; y: number } | null>(
    null
  );

  const [isReadingAloud, setIsReadingAloud] = useState(false);
  const [ttsPaused, setTtsPaused] = useState(false);
  const [ttsProgress, setTtsProgress] = useState<{ current: number; total: number } | null>(null);
  const [rulerY, setRulerY] = useState<number>(42);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const ttsPlayingRef = useRef(false);

  const [dictionaryWord, setDictionaryWord] = useState<{
    word: string;
    x: number;
    y: number;
  } | null>(null);
  const dictionaryWordRef = useRef(dictionaryWord);
  useEffect(() => {
    dictionaryWordRef.current = dictionaryWord;
  }, [dictionaryWord]);
  const [syncPrompt, setSyncPrompt] = useState<{ cfi: string; date: string } | null>(null);

  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingProgressRef = useRef<{ cfi: string; progressPercentage: number } | null>(null);
  const chapterRef = useRef(chapter);

  useEffect(() => {
    chapterRef.current = chapter;
  }, [chapter]);

  const supabase = useMemo(() => createClient(), []);

  useEffect(() => {
    initOfflineSync();
  }, []);

  // Accumulate active reading time (only when tab is visible and user interacted within last 2 mins)
  const accumulateReadingTime = useCallback(() => {
    const now = Date.now();
    const isVisible = typeof document !== "undefined" && document.visibilityState === "visible";
    const lastActivity = lastActivityRef.current || now;
    const lastTick = lastTickRef.current || now;
    const isIdle = now - lastActivity > 120_000;
    if (isVisible && !isIdle) {
      activeReadingMsRef.current += Math.max(0, now - lastTick);
    }
    lastTickRef.current = now;
  }, []);

  // Load Bookmarks via Server Actions + Local Queue Merge
  useEffect(() => {
    let mounted = true;

    async function loadData() {
      const [remoteResult, queueResult, localResult] = await Promise.allSettled([
        getBookmarks(bookId)
          .then((data) => ({ data, available: true }))
          .catch((err) => {
            console.warn("Could not load cloud bookmarks; using local bookmarks:", err);
            return { data: [], available: false };
          }),
        getQueue(),
        getLocalBookmarks(bookId),
      ]);

      if (!mounted) return;
      const queue = queueResult.status === "fulfilled" ? queueResult.value : [];
      const local = localResult.status === "fulfilled" ? localResult.value : [];
      const cloud =
        remoteResult.status === "fulfilled"
          ? remoteResult.value
          : { data: [], available: false };

      const pendingAdds = new Set<string>();
      const pendingDeletes = new Set<string>();
      for (const entry of queue) {
        const action = entry.action;
        if (action.type === "addBookmark" && action.args.bookId === bookId && action.args.id) {
          pendingAdds.add(action.args.id);
        } else if (
          action.type === "removeBookmark" &&
          (!action.args.bookId || action.args.bookId === bookId)
        ) {
          pendingDeletes.add(action.args.id);
        }
      }

      const merged = new Map<string, BookmarkData>(
        (cloud.available ? cloud.data : []).map((item) => [item.id, item])
      );
      for (const item of local) {
        if (!cloud.available || pendingAdds.has(item.id)) {
          merged.set(item.id, {
            id: item.id,
            cfi: item.cfi,
            label: item.label,
            created_at: item.createdAt,
          });
        }
      }
      for (const id of pendingDeletes) merged.delete(id);

      setBookmarks(
        [...merged.values()].sort(
          (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        )
      );
    }

    void loadData();
    return () => {
      mounted = false;
    };
  }, [bookId]);

  // Real-time Sync Subscription
  useEffect(() => {
    const channel = supabase
      .channel(`sync_${bookId}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "user_books",
          filter: `book_id=eq.${bookId}`,
        },
        (payload: { new: Record<string, unknown> }) => {
          const newData = payload.new as { current_cfi?: string; last_read_at?: string };
          if (
            newData.current_cfi &&
            newData.current_cfi !== currentCfiRef.current &&
            newData.last_read_at
          ) {
            // Ignore echoes of our own recent progress saves
            const lastLocal = lastLocalSyncRef.current;
            const remoteAt = new Date(newData.last_read_at).getTime();
            if (
              lastLocal &&
              (newData.current_cfi === lastLocal.cfi || remoteAt <= lastLocal.at + 2000)
            ) {
              return;
            }
            const timeDiff = Date.now() - remoteAt;
            if (timeDiff < 10000) {
              setSyncPrompt({ cfi: newData.current_cfi, date: newData.last_read_at });
            }
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [bookId, supabase]);

  // Apply settings to rendition
  const applySettings = useCallback((rendition: Rendition, s: ReaderSettings) => {
    const themes = {
      light: {
        body: {
          background: "#ffffff",
          color: "#18181b",
          padding: "2rem 5% !important",
          "overflow-x": "hidden !important",
        },
        img: { "max-width": "100% !important", height: "auto !important" },
        svg: { "max-width": "100% !important", height: "auto !important" },
      },
      dark: {
        body: {
          background: "#0f0f12",
          color: "#f4f4f5",
          padding: "2rem 5% !important",
          "overflow-x": "hidden !important",
        },
        img: { "max-width": "100% !important", height: "auto !important" },
        svg: { "max-width": "100% !important", height: "auto !important" },
      },
      sepia: {
        body: {
          background: "#f4ecd8",
          color: "#5b4636",
          padding: "2rem 5% !important",
          "overflow-x": "hidden !important",
        },
        img: { "max-width": "100% !important", height: "auto !important" },
        svg: { "max-width": "100% !important", height: "auto !important" },
      },
      eink: {
        body: {
          background: "#f7f7f5",
          color: "#09090b",
          padding: "2rem 6% !important",
          "overflow-x": "hidden !important",
          "-webkit-font-smoothing": "antialiased",
        },
        img: { "max-width": "100% !important", height: "auto !important", filter: "contrast(1.05)" },
        svg: { "max-width": "100% !important", height: "auto !important" },
      },
    };

    const fontFamilies = {
      serif: "'Source Serif 4', Georgia, 'Times New Roman', serif",
      "sans-serif": "'DM Sans', system-ui, -apple-system, sans-serif",
      dyslexic: "OpenDyslexic, 'Comic Sans MS', sans-serif",
    };

    Object.entries(themes).forEach(([name, styles]) => {
      rendition.themes.register(name, styles);
    });
    rendition.themes.select(s.theme);
    rendition.themes.fontSize(`${s.fontSize}%`);
    rendition.themes.override("font-family", fontFamilies[s.fontFamily]);

    rendition.themes.override("background", themes[s.theme].body.background);
    rendition.themes.override("color", themes[s.theme].body.color);
    rendition.themes.override("line-height", String(s.lineHeight || 1.65));

    if (s.disablePublisherCSS) {
      rendition.themes.override("text-align", "left");
      rendition.themes.override("padding", "2rem 5%");
    } else {
      rendition.themes.override("text-align", "inherit");
      rendition.themes.override("padding", "inherit");
    }
  }, []);

  // Save progress via offline queue (debounced)
  const saveProgress = useCallback(
    (cfi: string, pct: number) => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      const clampedPct = Number.isFinite(pct) ? Math.max(0, Math.min(pct, 100)) : 0;
      const nowIso = new Date().toISOString();
      const progressPayload = {
        cfi,
        progressPercentage: clampedPct,
        clientUpdatedAt: nowIso,
      };
      pendingProgressRef.current = progressPayload;
      saveTimerRef.current = setTimeout(async () => {
        pendingProgressRef.current = null;
        lastLocalSyncRef.current = { cfi, at: Date.now() };
        await enqueue({
          type: "syncProgress",
          args: { bookId, ...progressPayload },
        });
      }, 3000);
    },
    [bookId]
  );

  // Flush active reading session (>= 30s active time)
  const logSession = useCallback(
    async (skipOnlineCheck = false) => {
      accumulateReadingTime();
      const durationMs = activeReadingMsRef.current;
      const startTimeIso = (sessionStartRef.current ?? new Date()).toISOString();

      // Reset immediately so visibilitychange + unmount never double-log the same session
      activeReadingMsRef.current = 0;
      const wordsReadSnapshot = sessionWordsReadRef.current;
      sessionWordsReadRef.current = 0;
      sessionStartRef.current = new Date();
      lastTickRef.current = Date.now();

      if (durationMs < 30000) return;

      const endTime = new Date();
      const durationMinutes = Math.max(1, Math.round(durationMs / 60000));

      await enqueue(
        {
          type: "logSession",
          args: {
            bookId,
            startTime: startTimeIso,
            endTime: endTime.toISOString(),
            durationMinutes,
            chapterName: chapterRef.current || null,
            wordsRead: wordsReadSnapshot,
          },
        },
        skipOnlineCheck ? { skipOnlineCheck: true } : undefined
      );
    },
    [accumulateReadingTime, bookId]
  );

  // Sync highlights to epub.js annotations without duplicating SVG overlays on relocation
  useEffect(() => {
    const rendition = renditionRef.current;
    if (!rendition || renditionVersion === 0) return;

    const applied = appliedAnnotationsRef.current;
    const nextMap = new Map(highlights.map((h) => [h.id, h]));

    // Remove deleted or modified highlights
    for (const [id, prev] of applied.entries()) {
      const next = nextMap.get(id);
      if (!next || next.cfi_range !== prev.cfiRange || next.color !== prev.color) {
        try {
          rendition.annotations.remove(prev.cfiRange, "highlight");
        } catch {
          /* ignore */
        }
        applied.delete(id);
      }
    }

    // Add newly created or modified highlights
    for (const hl of highlights) {
      if (applied.has(hl.id)) continue;
      try {
        rendition.annotations.highlight(
          hl.cfi_range,
          { id: hl.id },
          () => {},
          "epub-highlight",
          { fill: resolveHighlightHex(hl.color) }
        );
        applied.set(hl.id, { cfiRange: hl.cfi_range, color: hl.color });
      } catch {
        /* ignore — CFI may be malformed or not yet parsed */
      }
    }
  }, [highlights, renditionVersion]);

  // Initialize epub.js
  useEffect(() => {
    if (!viewerRef.current) return;

    sessionStartRef.current = new Date();
    activeReadingMsRef.current = 0;
    lastTickRef.current = Date.now();
    lastActivityRef.current = Date.now();
    sessionWordsReadRef.current = 0;
    lastProgressPctRef.current = null;
    const appliedAnnotations = appliedAnnotationsRef.current;
    appliedAnnotations.clear();

    const book = ePub(epubUrl);
    bookRef.current = book;

    const isPaginated = settingsRef.current.readingMode === "paginated";
    const useSpread = isPaginated && settingsRef.current.spreadMode === "spread";
    const rendition = book.renderTo(viewerRef.current, {
      width: "100%",
      height: "100%",
      flow: isPaginated ? "paginated" : "scrolled-doc",
      spread: useSpread ? "auto" : "none",
      manager: isPaginated ? "default" : "continuous",
    });

    renditionRef.current = rendition;
    applySettings(rendition, settingsRef.current);
    setRenditionVersion((v) => v + 1);

    (
      rendition as unknown as {
        hooks: { content: { register: (fn: (contents: { document: Document }) => void) => void } };
      }
    ).hooks.content.register((contents: { document: Document }) => {
      const style = contents.document.createElement("style");
      style.innerHTML = `
        ::-webkit-scrollbar { width: 6px; }
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: rgba(215, 243, 106, 0.3); border-radius: 3px; }
        ::-webkit-scrollbar-thumb:hover { background: rgba(215, 243, 106, 0.6); }
        ::selection { background: rgba(215, 243, 106, 0.35); }
        .epub-highlight { fill-opacity: 0.35 !important; mix-blend-mode: multiply; }
      `;
      contents.document.head.appendChild(style);
    });

    const startTarget = currentCfiRef.current || initialCfi;
    if (startTarget) {
      rendition.display(startTarget);
    } else {
      rendition.display();
    }

    book.loaded.navigation.then((nav) => {
      if (nav && nav.toc) {
        setToc(nav.toc as unknown as NavItem[]);
      }
    });

    const updateProgressMetrics = (cfi: string, currentFraction: number, atEnd: boolean) => {
      const pct = Math.max(0, Math.min(100, currentFraction * 100));
      setProgress(pct);
      saveProgress(cfi, pct);

      if ((atEnd || pct >= 98) && !finishPromptDismissed) {
        setShowFinishPrompt(true);
      }

      try {
        const estimatedTotalWords = totalWordsRef.current > 0 ? totalWordsRef.current : 80000;
        if (lastProgressPctRef.current !== null) {
          const deltaFraction = currentFraction - lastProgressPctRef.current;
          // Only count forward reading progress increments (up to 5% per relocation event)
          if (deltaFraction > 0 && deltaFraction < 0.05) {
            sessionWordsReadRef.current += Math.round(deltaFraction * estimatedTotalWords);
          }
        }
        lastProgressPctRef.current = currentFraction;

        const elapsedMinutes = activeReadingMsRef.current / 60000;
        if (elapsedMinutes >= 1 && sessionWordsReadRef.current > 50) {
          wpmRef.current = Math.max(
            100,
            Math.min(1000, Math.round(sessionWordsReadRef.current / elapsedMinutes))
          );
        }

        const remainingWords = estimatedTotalWords * Math.max(0, 1 - currentFraction);
        setEstimatedTimeRemaining(Math.round(remainingWords / wpmRef.current));
      } catch (e) {
        console.warn("Failed to calculate words", e);
      }
    };

    rendition.on("relocated", (...args: unknown[]) => {
      accumulateReadingTime();
      lastActivityRef.current = Date.now();

      const location = args[0] as {
        start: { cfi: string; displayed: { page: number; total: number } };
        atEnd: boolean;
      };
      const cfi = location.start.cfi;
      setCurrentCfi(cfi);
      setSelection(null);
      setDictionaryWord(null);

      let currentFraction = progressRef.current / 100;
      if (book.locations.length() > 0) {
        const rawFraction = book.locations.percentageFromCfi(cfi);
        if (Number.isFinite(rawFraction)) {
          currentFraction = rawFraction;
          updateProgressMetrics(cfi, currentFraction, location.atEnd);
        }
      }

      if (location.start && location.start.displayed) {
        const currentP = location.start.displayed.page;
        const totalP = location.start.displayed.total;
        if (totalP > 0) {
          setChapterProgress((currentP / totalP) * 100);
        }
      }
    });

    rendition.on("rendered", (...args: unknown[]) => {
      const section = args[0] as { href: string };
      const currentToc = book.navigation?.toc;
      if (currentToc) {
        const match = currentToc.find((item: { href: string }) =>
          section.href.includes(item.href)
        );
        if (match) setChapter((match as { label: string }).label?.trim() || "");
      }
    });

    // Text Selection -> Highlight Popover + Single-Word Dictionary Lookup
    rendition.on("selected", (...args: unknown[]) => {
      lastActivityRef.current = Date.now();
      const cfiRange = args[0] as string;
      const contents = args[1] as { window: Window };
      const sel = contents.window.getSelection();
      if (!sel || sel.rangeCount === 0) return;
      const range = sel.getRangeAt(0);
      const rect = range.getBoundingClientRect();
      const text = sel.toString().trim();
      if (!text) return;

      const iframe =
        (contents.window.frameElement as HTMLElement | null) ||
        viewerRef.current?.querySelector("iframe");
      const iframeRect = iframe?.getBoundingClientRect();
      const x = (iframeRect ? iframeRect.left : 0) + rect.left + rect.width / 2;
      const y = (iframeRect ? iframeRect.top : 0) + rect.top;

      setSelection({ cfiRange, text, x, y });
      setActiveHighlightId(null);

      // If selection is a single dictionary word (letters/hyphens), also show DictionaryPopover
      const cleanedWord = text.replace(/^[^a-zA-Z]+|[^a-zA-Z]+$/g, "");
      if (cleanedWord && /^[a-zA-Z-]{2,30}$/.test(cleanedWord) && !/\s/.test(text)) {
        setDictionaryWord({ word: cleanedWord, x, y: y + rect.height });
      } else {
        setDictionaryWord(null);
      }
    });

    // Existing Highlight Click
    rendition.on("markClicked", (...args: unknown[]) => {
      const cfiRange = args[0] as string;
      const contents = args[2] as { document: Document; window?: Window };
      const highlight = highlightsRef.current.find((h) => h.cfi_range === cfiRange);
      if (highlight) {
        setActiveHighlightId(highlight.id);
        setDictionaryWord(null);

        try {
          const range = contents.document.querySelector(`[data-epubcfi="${cfiRange}"]`);
          const rect = range
            ? range.getBoundingClientRect()
            : { left: window.innerWidth / 2, top: window.innerHeight / 2, width: 0, height: 0 };

          const iframe =
            (contents.window?.frameElement as HTMLElement | null) ||
            (contents.document?.defaultView?.frameElement as HTMLElement | null) ||
            viewerRef.current?.querySelector("iframe");
          if (iframe && range) {
            const iframeRect = iframe.getBoundingClientRect();
            setActiveHighlightPos({
              x: iframeRect.left + rect.left + rect.width / 2,
              y: iframeRect.top + rect.top,
            });
          } else {
            setActiveHighlightPos({ x: rect.left, y: rect.top });
          }
        } catch {
          setActiveHighlightPos({ x: window.innerWidth / 2, y: window.innerHeight / 2 });
        }
      }
    });

    rendition.on("click", (...args: unknown[]) => {
      const e = args[0] as MouseEvent | undefined;
      if (e && e.button !== undefined && e.button !== 0) return;

      const contentsList = typeof rendition.getContents === "function" ? rendition.getContents() : [];
      for (const c of contentsList) {
        const sel = c.window?.getSelection();
        if (sel && sel.toString().length > 0) return;
      }

      if (selectionRef.current || dictionaryWordRef.current || activeHighlightIdRef.current) {
        setSelection(null);
        setDictionaryWord(null);
        setActiveHighlightId(null);
        return;
      }

      setShowToolbar((prev) => !prev);
    });

    book.ready
      .then(() => book.locations.generate(1600))
      .then(() => {
        const totalLocations = book.locations.length();
        totalWordsRef.current = Math.round(totalLocations * (1600 / 6));
        const activeCfi = currentCfiRef.current || initialCfi;
        if (activeCfi && totalLocations > 0) {
          const frac = book.locations.percentageFromCfi(activeCfi);
          if (Number.isFinite(frac)) {
            updateProgressMetrics(activeCfi, frac, false);
          }
        }
      });

    const isInputFocused = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = (target?.tagName || document.activeElement?.tagName || "").toLowerCase();
      return tag === "input" || tag === "textarea" || tag === "select" || Boolean(target?.isContentEditable);
    };

    const keydownHandler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        appEvents.openCommandPalette();
        return;
      }
      if (isInputFocused(e)) return;
      // Forward single-key and G-chord shortcuts from inside the epub.js iframe to window
      window.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: e.key,
          code: e.code,
          metaKey: e.metaKey,
          ctrlKey: e.ctrlKey,
          altKey: e.altKey,
          shiftKey: e.shiftKey,
          bubbles: true,
        })
      );
    };

    const keyupHandler = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || isInputFocused(e)) return;

      if (e.key === "ArrowLeft") turnPageRef.current("prev");
      if (e.key === "ArrowRight") turnPageRef.current("next");
      if (e.key === "f" || e.key === "F") {
        setDistractionFree((prev) => !prev);
      }
      if (e.key === "r" || e.key === "R") {
        setSettings((prev) => {
          const next = { ...prev, readingRuler: !prev.readingRuler };
          saveReaderSettings({ readingRuler: next.readingRuler });
          return next;
        });
      }
      if (e.key === "ArrowUp" && settingsRef.current.readingRuler) {
        setRulerY((y) => Math.max(12, y - 5));
      }
      if (e.key === "ArrowDown" && settingsRef.current.readingRuler) {
        setRulerY((y) => Math.min(88, y + 5));
      }
      if (e.key === "Escape") {
        setDistractionFree(false);
        setShowToolbar(false);
        setShowSidebar(false);
        setDictionaryWord(null);
        setSelection(null);
        setActiveHighlightId(null);
      }
    };

    rendition.on("keydown", (...args: unknown[]) => {
      keydownHandler(args[0] as KeyboardEvent);
    });

    rendition.on("keyup", (...args: unknown[]) => {
      keyupHandler(args[0] as KeyboardEvent);
    });

    document.addEventListener("keyup", keyupHandler);

    const handleVisibilityChange = () => {
      accumulateReadingTime();
      if (document.visibilityState === "hidden") {
        void logSession();
      }
    };

    const handlePageHide = () => {
      void logSession(true);
      const pendingProgress = pendingProgressRef.current;
      pendingProgressRef.current = null;
      if (pendingProgress) {
        if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
        void enqueue(
          {
            type: "syncProgress",
            args: { bookId, ...pendingProgress },
          },
          { skipOnlineCheck: true }
        );
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("pagehide", handlePageHide);

    return () => {
      void logSession(true);
      document.removeEventListener("keyup", keyupHandler);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("pagehide", handlePageHide);
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
      const pendingProgress = pendingProgressRef.current;
      pendingProgressRef.current = null;
      if (pendingProgress) {
        void enqueue(
          {
            type: "syncProgress",
            args: { bookId, ...pendingProgress },
          },
          { skipOnlineCheck: true }
        );
      }
      appliedAnnotations.clear();
      rendition.destroy();
      book.destroy();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- Book rendition re-initializes only on epubUrl, readingMode, or spreadMode change
  }, [epubUrl, settings.readingMode, settings.spreadMode]);

  const updateSettings = useCallback(
    (newSettings: Partial<ReaderSettings>) => {
      setSettings((prev) => {
        const updated = { ...prev, ...newSettings };
        saveReaderSettings(newSettings);
        if (renditionRef.current) {
          applySettings(renditionRef.current, updated);
        }
        return updated;
      });
    },
    [applySettings]
  );

  const navigateTo = useCallback((href: string) => {
    renditionRef.current?.display(href);
    setSelection(null);
    setDictionaryWord(null);
  }, []);

  const handleCenterTap = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    if (selection || dictionaryWord) {
      setSelection(null);
      setDictionaryWord(null);
      return;
    }
    setShowToolbar(!showToolbar);
  };

  const goNextChapter = () => {
    if (renditionRef.current && bookRef.current && currentCfi) {
      const bookWithSpine = bookRef.current as unknown as {
        spine: {
          get: (cfi: string) => {
            next?: () => { href?: string; cfiBase?: string } | null;
          } | null;
        };
      };
      const section = bookWithSpine.spine?.get(currentCfi);
      if (section && typeof section.next === "function") {
        const nextSection = section.next();
        if (nextSection) {
          renditionRef.current.display(nextSection.href || nextSection.cfiBase);
        }
      }
    }
  };

  const goPrevChapter = () => {
    if (renditionRef.current && bookRef.current && currentCfi) {
      const bookWithSpine = bookRef.current as unknown as {
        spine: {
          get: (cfi: string) => {
            prev?: () => { href?: string; cfiBase?: string } | null;
          } | null;
        };
      };
      const section = bookWithSpine.spine?.get(currentCfi);
      if (section && typeof section.prev === "function") {
        const prevSection = section.prev();
        if (prevSection) {
          renditionRef.current.display(prevSection.href || prevSection.cfiBase);
        }
      }
    }
  };

  const handleDeleteBookmark = useCallback(
    async (bookmarkId: string) => {
      const bookmark = bookmarks.find((item) => item.id === bookmarkId);
      if (!bookmark) return;

      setBookmarks((current) => current.filter((item) => item.id !== bookmarkId));

      try {
        await enqueue({
          type: "removeBookmark",
          args: { id: bookmarkId, bookId },
        });
      } catch (err) {
        console.error("Failed to delete bookmark:", err);
        await saveLocalBookmark({
          id: bookmark.id,
          bookId,
          cfi: bookmark.cfi,
          label: bookmark.label,
          createdAt: bookmark.created_at,
        }).catch(() => undefined);
        setBookmarks((current) =>
          current.some((item) => item.id === bookmarkId) ? current : [bookmark, ...current]
        );
      }
    },
    [bookId, bookmarks]
  );

  const handleToggleBookmark = useCallback(async () => {
    const snapshot = bookmarks;
    const existing = snapshot.find((b) => b.cfi === currentCfi);
    if (existing) {
      await handleDeleteBookmark(existing.id);
    } else {
      const optimistic: BookmarkData = {
        id: crypto.randomUUID(),
        cfi: currentCfi,
        label: chapter || "Bookmark",
        created_at: new Date().toISOString(),
      };
      setBookmarks((prev) => [optimistic, ...prev]);

      try {
        await enqueue({
          type: "addBookmark",
          args: {
            id: optimistic.id,
            bookId,
            cfi: optimistic.cfi,
            label: optimistic.label,
            createdAt: optimistic.created_at,
          },
        });
      } catch (err) {
        console.error("Failed to save bookmark:", err);
        await removeLocalBookmark(optimistic.id).catch(() => undefined);
        setBookmarks((prev) => prev.filter((bookmark) => bookmark.id !== optimistic.id));
      }
    }
  }, [ bookId, bookmarks, chapter, currentCfi, handleDeleteBookmark ]);

  const handleSaveHighlight = async (color: HighlightColor, note?: string) => {
    if (!selection) return;

    try {
      await addHighlight({
        book_id: bookId,
        cfi_range: selection.cfiRange,
        color,
        note,
        text: selection.text,
      });
    } catch (err) {
      console.error("Highlight save failed", err);
    }

    setSelection(null);
    setDictionaryWord(null);
    const contentsList =
      renditionRef.current && typeof renditionRef.current.getContents === "function"
        ? renditionRef.current.getContents()
        : [];
    for (const c of contentsList) {
      c.window?.getSelection()?.removeAllRanges();
    }
  };

  const handleUpdateExistingHighlight = async (color: HighlightColor, note?: string) => {
    if (activeHighlightId) {
      await updateHighlight(activeHighlightId, { color, note });
    }
    setActiveHighlightId(null);
  };

  const handleDeleteHighlight = async () => {
    if (activeHighlightId) {
      await removeHighlight(activeHighlightId);
    }
    setActiveHighlightId(null);
  };

  const handleSearch = async (query: string) => {
    const trimmed = query.trim();
    if (!bookRef.current || !trimmed) return;

    searchAbortRef.current?.abort();
    const controller = new AbortController();
    searchAbortRef.current = controller;

    setIsSearching(true);
    setSearchResults([]);

    try {
      const book = bookRef.current;
      const results: SearchResultItem[] = [];

      const bookWithSpine = book as unknown as {
        spine?: {
          spineItems?: Array<{
            load: (fn: unknown) => Promise<void>;
            find?: (q: string) => Array<{ cfi: string; excerpt: string }>;
            document?: Document;
            cfiFromElement: (el: Element) => string;
            unload: () => void;
          }>;
        };
      };

      for (const item of bookWithSpine.spine?.spineItems || []) {
        if (controller.signal.aborted) return;

        const wasLoaded = Boolean(item.document);
        try {
          if (!wasLoaded) {
            await item.load(book.load.bind(book));
          }

          if (typeof item.find === "function") {
            const matches = item.find(trimmed);
            for (const m of matches) {
              results.push({ cfi: m.cfi, excerpt: `...${m.excerpt || ""}...`, query: trimmed });
              if (results.length >= 50) break;
            }
          } else if (item.document?.body) {
            const rawText = item.document.body.textContent || "";
            const lowerText = rawText.toLowerCase();
            const q = trimmed.toLowerCase();
            let idx = lowerText.indexOf(q);
            while (idx !== -1) {
              const start = Math.max(0, idx - 40);
              const end = Math.min(rawText.length, idx + q.length + 40);
              const rawExcerpt = rawText.substring(start, end);
              const cfi = item.cfiFromElement(item.document.body);
              results.push({ cfi, excerpt: `...${rawExcerpt}...`, query: trimmed });
              idx = lowerText.indexOf(q, idx + q.length);
              if (results.length >= 50) break;
            }
          }
        } finally {
          if (!wasLoaded) {
            item.unload();
          }
        }

        if (results.length >= 50) break;
        await new Promise((r) => setTimeout(r, 0));
      }

      if (!controller.signal.aborted) {
        setSearchResults(results);
      }
    } catch (e) {
      console.error("Search error", e);
    } finally {
      if (!controller.signal.aborted) {
        setIsSearching(false);
      }
    }
  };

  // Chunked Web Speech Synthesis (avoids Chromium 15s cutoff)
  const stopTTS = useCallback(() => {
    ttsPlayingRef.current = false;
    utteranceRef.current = null;
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setIsReadingAloud(false);
    setTtsPaused(false);
    setTtsProgress(null);
  }, []);

  const handlePauseResumeTTS = useCallback(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window) || !isReadingAloud) return;
    if (ttsPaused) {
      window.speechSynthesis.resume();
      setTtsPaused(false);
    } else {
      window.speechSynthesis.pause();
      setTtsPaused(true);
    }
  }, [isReadingAloud, ttsPaused]);

  const handleToggleTTS = useCallback(async () => {
    if (isReadingAloud) {
      stopTTS();
      return;
    }

    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      toast.error("Read Aloud is not supported in this browser.");
      return;
    }

    try {
      const location = (
        renditionRef.current as unknown as { location?: { start?: { cfi?: string } } }
      )?.location;
      if (!location || !bookRef.current || !renditionRef.current) return;

      let text = "";
      const viewerRect = viewerRef.current?.getBoundingClientRect();
      const contentsList =
        typeof renditionRef.current.getContents === "function"
          ? renditionRef.current.getContents()
          : [];

      // Pick the currently visible iframe inside viewerRef instead of always grabbing the first iframe
      for (const c of contentsList) {
        const frame = c.window?.frameElement as HTMLElement | null;
        if (!c.document?.body) continue;
        if (frame && viewerRect) {
          const r = frame.getBoundingClientRect();
          if (r.bottom > viewerRect.top && r.top < viewerRect.bottom) {
            text = c.document.body.innerText;
            break;
          }
        }
      }

      if (!text && location.start?.cfi) {
        const bookWithSpine = bookRef.current as unknown as {
          spine?: { get: (cfi: string) => { document?: Document } | null };
        };
        const spineItem = bookWithSpine.spine?.get(location.start.cfi);
        if (spineItem?.document?.body) {
          text = spineItem.document.body.innerText;
        }
      }

      if (!text) {
        const iframe = viewerRef.current?.querySelector("iframe");
        if (iframe?.contentDocument?.body) {
          text = iframe.contentDocument.body.innerText;
        }
      }

      const chunks = text
        .split(/(?<=[.!?])\s+|\n+/g)
        .map((s) => s.trim())
        .filter(Boolean);

      if (chunks.length === 0) {
        toast.error("Could not extract text for Read Aloud.");
        return;
      }

      ttsPlayingRef.current = true;
      setIsReadingAloud(true);
      setTtsPaused(false);
      setTtsProgress({ current: 1, total: chunks.length });

      let index = 0;
      const speakNext = () => {
        if (!ttsPlayingRef.current || index >= chunks.length) {
          stopTTS();
          return;
        }
        setTtsProgress({ current: index + 1, total: chunks.length });
        const utterance = new SpeechSynthesisUtterance(chunks[index]);
        utterance.rate = settingsRef.current.ttsRate || 1.0;
        utterance.onend = () => {
          if (!ttsPlayingRef.current) return;
          index += 1;
          speakNext();
        };
        utterance.onerror = (ev) => {
          if (ev.error !== "canceled" && ev.error !== "interrupted") {
            console.warn("TTS error:", ev.error);
          }
          stopTTS();
        };
        utteranceRef.current = utterance;
        window.speechSynthesis.speak(utterance);
      };

      speakNext();
    } catch (e) {
      console.error("TTS Error", e);
      stopTTS();
    }
  }, [isReadingAloud, stopTTS]);

  const handleExportBookNotes = useCallback(() => {
    const markdown = formatAnnotationsMarkdown({
      exportedAt: new Date().toISOString(),
      books: [{ id: bookId, title: bookTitle || "Untitled Book", author: bookAuthor }],
      highlights: highlights.map((h) => ({
        book_id: bookId,
        text: h.text,
        note: h.note,
        color: h.color,
        created_at: h.created_at,
      })),
      bookmarks: bookmarks.map((b) => ({
        book_id: bookId,
        label: b.label,
        cfi: b.cfi,
        created_at: b.created_at,
      })),
    });

    const slug = (bookTitle || "book-notes")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    const blob = new Blob([markdown], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${slug || "pageturn"}-notes.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success("Exported book annotations as Markdown");
  }, [bookAuthor, bookId, bookTitle, bookmarks, highlights]);

  useEffect(() => {
    return () => {
      stopTTS();
      searchAbortRef.current?.abort();
    };
  }, [stopTTS]);

  // Register reader commands with AppShell / CommandPalette
  useEffect(() => {
    appEvents.setReaderHandlers({
      onToggleTheme: (theme) => updateSettings({ theme }),
      onToggleTTS: () => void handleToggleTTS(),
      onToggleBookmark: () => void handleToggleBookmark(),
      onToggleSidebar: () => {
        setShowToolbar(true);
        setDistractionFree(false);
        setShowSidebar((prev) => !prev);
      },
      onToggleDistractionFree: () => setDistractionFree((prev) => !prev),
      onToggleReadingRuler: () => updateSettings({ readingRuler: !settingsRef.current.readingRuler }),
      toc,
      onNavigateChapter: navigateTo,
    });
    return () => {
      appEvents.setReaderHandlers(null);
    };
  }, [handleToggleBookmark, handleToggleTTS, navigateTo, toc, updateSettings]);

  const bgColors = {
    light: "bg-[#f5f2eb]",
    dark: "bg-[#101317]",
    sepia: "bg-[#ede8db]",
    eink: "bg-[#ecece8]",
  };
  const widthClasses = {
    narrow: "max-w-2xl",
    balanced: "max-w-4xl",
    wide: "max-w-6xl",
  };
  const isSpreadActive = settings.readingMode === "paginated" && settings.spreadMode === "spread";
  const canvasWidthClass = isSpreadActive ? "max-w-6xl" : widthClasses[settings.pageWidth];
  const isBookmarked = bookmarks.some((b) => b.cfi === currentCfi);

  const handleMarkFinished = async () => {
    setMarkingFinished(true);
    try {
      await updateReadingStatus(bookId, "completed");
      setShowFinishPrompt(false);
      setFinishPromptDismissed(true);
      toast.success("Book marked as completed!");
    } catch (err) {
      console.error("Failed to mark book completed:", err);
      toast.error("Could not mark book as completed");
    } finally {
      setMarkingFinished(false);
    }
  };

  return (
    <div
      className={`fixed inset-0 ${bgColors[settings.theme]} flex flex-col select-none md:select-auto`}
    >
      {/* End-of-Book Completion Prompt */}
      {showFinishPrompt && !finishPromptDismissed && (
        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-50 bg-[#1b241e] text-zinc-100 border border-[#d7f36a]/40 px-5 py-3 rounded-2xl shadow-2xl flex items-center gap-4 animate-in slide-in-from-bottom-5">
          <CheckCircle2 className="w-4 h-4 text-[#d7f36a] shrink-0" />
          <span className="text-xs font-mono">You&apos;ve reached the end of this book.</span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={markingFinished}
              onClick={() => void handleMarkFinished()}
              className="px-3 py-1 bg-[#d7f36a] text-[#17201b] font-mono text-xs font-bold rounded-lg transition-colors cursor-pointer disabled:opacity-50"
            >
              {markingFinished ? "Saving..." : "Mark Finished"}
            </button>
            <button
              type="button"
              onClick={() => {
                setShowFinishPrompt(false);
                setFinishPromptDismissed(true);
              }}
              className="px-3 py-1 hover:bg-[#202a23] text-zinc-400 font-mono text-xs rounded-lg transition-colors cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Real-time Sync Prompt */}
      {syncPrompt && (
        <div className="absolute top-20 left-1/2 -translate-x-1/2 z-50 bg-[#1b241e] text-zinc-100 border border-[#d7f36a]/40 px-5 py-3 rounded-2xl shadow-2xl flex items-center gap-4 animate-in slide-in-from-top-5">
          <span className="text-xs font-mono">Synced to newer position on remote device.</span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                navigateTo(syncPrompt.cfi);
                setSyncPrompt(null);
              }}
              className="px-3 py-1 bg-[#d7f36a] text-[#17201b] font-mono text-xs font-bold rounded-lg transition-colors cursor-pointer"
            >
              Jump
            </button>
            <button
              type="button"
              onClick={() => setSyncPrompt(null)}
              className="px-3 py-1 hover:bg-[#202a23] text-zinc-400 font-mono text-xs rounded-lg transition-colors cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Floating Action Bars */}
      {selection && (
        <HighlightPopover
          x={selection.x}
          y={selection.y}
          selectedText={selection.text}
          bookTitle={bookTitle}
          bookAuthor={bookAuthor}
          chapter={chapter}
          onSave={handleSaveHighlight}
          onClose={() => setSelection(null)}
        />
      )}

      {activeHighlightId && activeHighlightPos && (
        <HighlightPopover
          x={activeHighlightPos.x}
          y={activeHighlightPos.y}
          isExisting={true}
          selectedText={highlights.find((h) => h.id === activeHighlightId)?.text || ""}
          bookTitle={bookTitle}
          bookAuthor={bookAuthor}
          chapter={chapter}
          initialColor={
            (highlights.find((h) => h.id === activeHighlightId)?.color as HighlightColor) ||
            "yellow"
          }
          initialNote={highlights.find((h) => h.id === activeHighlightId)?.note || ""}
          onSave={handleUpdateExistingHighlight}
          onDelete={handleDeleteHighlight}
          onClose={() => setActiveHighlightId(null)}
        />
      )}

      {dictionaryWord && (
        <DictionaryPopover
          word={dictionaryWord.word}
          x={dictionaryWord.x}
          y={dictionaryWord.y}
          onClose={() => setDictionaryWord(null)}
        />
      )}

      {/* Distraction Free / Zen Floating Badge */}
      {distractionFree && (
        <aside
          aria-label="Zen mode status"
          className="fixed top-4 right-4 z-40 flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#17201b]/90 backdrop-blur-md border border-[#344137] text-[11px] font-mono text-zinc-300 opacity-60 hover:opacity-100 transition-opacity"
        >
          <span className="w-1.5 h-1.5 rounded-full bg-[#d7f36a] animate-pulse" />
          Zen Mode (Press F or Esc)
          <button
            type="button"
            onClick={() => setDistractionFree(false)}
            className="ml-1 p-0.5 hover:text-white cursor-pointer"
            aria-label="Exit Zen mode"
          >
            ✕
          </button>
        </aside>
      )}

      {/* Desktop Quick Side Arrow Buttons */}
      <button
        type="button"
        onClick={() => turnPage("prev")}
        className="hidden md:flex absolute left-4 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-[#17201b]/70 backdrop-blur-md border border-[#344137] text-zinc-400 hover:text-[#d7f36a] hover:bg-[#202a23] items-center justify-center opacity-25 hover:opacity-100 transition-all cursor-pointer shadow-lg hover:scale-105"
        title="Previous Page (←)"
        aria-label="Previous Page"
      >
        <ArrowLeft className="w-4 h-4" />
      </button>

      <button
        type="button"
        onClick={() => turnPage("next")}
        className="hidden md:flex absolute right-4 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-[#17201b]/70 backdrop-blur-md border border-[#344137] text-zinc-400 hover:text-[#d7f36a] hover:bg-[#202a23] items-center justify-center opacity-25 hover:opacity-100 transition-all cursor-pointer shadow-lg hover:scale-105"
        title="Next Page (→)"
        aria-label="Next Page"
      >
        <ArrowRight className="w-4 h-4" />
      </button>

      {/* Floating Read Aloud (TTS) Control Pill */}
      {isReadingAloud && ttsProgress && (
        <aside
          aria-label="Read aloud playback"
          className="fixed bottom-5 left-4 z-40 flex items-center gap-2.5 px-3.5 py-2 rounded-full bg-[#17201b]/95 backdrop-blur-md border border-[#d7f36a]/40 text-xs font-mono text-zinc-200 shadow-2xl"
        >
          <Volume2 className="w-3.5 h-3.5 text-[#d7f36a] animate-pulse" />
          <span className="text-[11px]">
            {ttsProgress.current}/{ttsProgress.total} · {settings.ttsRate}x
          </span>
          <button
            type="button"
            onClick={handlePauseResumeTTS}
            className="p-1 rounded-full hover:bg-[#263229] text-[#d7f36a] cursor-pointer"
            title={ttsPaused ? "Resume Read Aloud" : "Pause Read Aloud"}
            aria-label={ttsPaused ? "Resume Read Aloud" : "Pause Read Aloud"}
          >
            {ttsPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={stopTTS}
            className="p-1 rounded-full hover:bg-red-950/40 text-zinc-400 hover:text-red-300 cursor-pointer"
            title="Stop Read Aloud"
            aria-label="Stop Read Aloud"
          >
            <Square className="w-3 h-3" />
          </button>
        </aside>
      )}

      {/* Reader Floating Instrument Toolbar */}
      <ReaderToolbar
        visible={showToolbar && !distractionFree}
        bookTitle={bookTitle}
        sidebarOpen={showSidebar}
        onSidebarOpenChange={setShowSidebar}
        chapter={chapter || "Unknown Chapter"}
        progress={progress}
        chapterProgress={chapterProgress}
        toc={toc}
        bookmarks={bookmarks}
        highlights={highlights}
        estimatedTimeRemaining={estimatedTimeRemaining}
        settings={settings}
        distractionFree={distractionFree}
        onToggleDistractionFree={() => setDistractionFree(!distractionFree)}
        onSettingsChange={updateSettings}
        isBookmarked={isBookmarked}
        onNavigate={navigateTo}
        onNextChapter={goNextChapter}
        onPrevChapter={goPrevChapter}
        onToggleBookmark={handleToggleBookmark}
        onDeleteBookmark={handleDeleteBookmark}
        onExportBookNotes={handleExportBookNotes}
        onToggleTTS={handleToggleTTS}
        isReadingAloud={isReadingAloud}
        onSearch={handleSearch}
        onClearSearch={() => setSearchResults([])}
        searchResults={searchResults}
        isSearching={isSearching}
        onClose={() => setShowToolbar(false)}
      />

      {/* Centered Physical Document Canvas */}
      <div
        className="reader-canvas-wrapper flex-1 overflow-hidden flex justify-center items-center w-full px-2 sm:px-6 py-2 sm:py-5"
        onMouseMove={(e) => {
          if (!settings.readingRuler) return;
          const rect = e.currentTarget.getBoundingClientRect();
          const pct = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 100;
          setRulerY(Math.max(10, Math.min(90, pct)));
        }}
      >
        <div
          data-reader-theme={settings.theme}
          className={cn(
            "reader-book-canvas relative w-full h-full flex flex-col overflow-hidden",
            canvasWidthClass,
            settings.theme !== "eink" && flipDirection === "next" && "page-turn-anim-next",
            settings.theme !== "eink" && flipDirection === "prev" && "page-turn-anim-prev"
          )}
        >
          {/* Realistic Paper Page Deckle Edge */}
          <div className="reader-page-edge pointer-events-none" />

          {/* Open-Book Two-Page Center Gutter */}
          {isSpreadActive && <div className="reader-spread-spine hidden md:block" />}

          {/* Focus Reading Ruler Guide */}
          {settings.readingRuler && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 z-20 transition-[top] duration-75"
              style={{ top: `${rulerY}%`, transform: "translateY(-50%)" }}
            >
              <div
                className={cn(
                  "h-10 border-y",
                  settings.theme === "dark"
                    ? "bg-[#d7f36a]/[0.08] border-[#d7f36a]/30"
                    : "bg-amber-300/20 border-amber-500/35"
                )}
              />
            </div>
          )}

          {/* 3D Paper Curl Shadow Sweep on Turn */}
          {settings.theme !== "eink" && flipDirection === "next" && <div className="paper-shadow-sweep-next" />}
          {settings.theme !== "eink" && flipDirection === "prev" && <div className="paper-shadow-sweep-prev" />}

          {/* EPUB Viewer Surface */}
          <div ref={viewerRef} onClick={handleCenterTap} className="w-full h-full flex-1" />
        </div>
      </div>

      {/* Ambient Reading Progress Bar */}
      {!distractionFree && (
        <div className={`h-1 ${settings.theme === "dark" ? "bg-[#121a15]" : "bg-zinc-300/60"}`}>
          <div
            className="h-full bg-gradient-to-r from-[#d7f36a] to-[#bfdc51] shadow-[0_0_8px_rgba(215,243,106,0.35)] transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
      )}
    </div>
  );
}

"use client";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
  type JSX,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  BookOpen,
  Bookmark,
  Check,
  Clock,
  Command,
  Eye,
  FileText,
  Highlighter,
  Home,
  Library,
  Menu,
  Monitor,
  Moon,
  Palette,
  PlusCircle,
  ScanLine,
  Search,
  Settings,
  Sun,
  Timer,
  Upload,
  User,
  Users,
  Volume2,
  X,
  type LucideIcon,
} from "lucide-react";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { Kbd } from "@/components/ui/kbd";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { BookCover } from "@/components/books/book-cover";
import { cn } from "@/lib/utils";
import {
  applyColorScheme,
  getStoredColorScheme,
  subscribeColorScheme,
  type ColorSchemePreference,
} from "@/lib/theme";
import { enqueue } from "@/lib/offline-queue";
import { appEvents, type ReaderCommandHandlers } from "@/lib/app-events";
import { toast } from "@/lib/toast";

export interface PaletteBookItem {
  book_id: string;
  title: string;
  author?: string | null;
  cover_url?: string | null;
  progress_percentage?: number;
  current_cfi?: string | null;
  status?: string | null;
}

export interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  readerActions?: ReaderCommandHandlers;
  books?: PaletteBookItem[];
  onOpenUpload?: () => void;
  onQuickProgressLogged?: () => void;
}

type FilterTab = "all" | "books" | "pages" | "themes" | "reader";
type PaletteMode = "search" | "quick-log";
type ItemCategory = "Actions" | "Reader" | "Pages" | "Themes" | "Books" | "Chapters";

interface PaletteActionItem {
  kind: "action";
  id: string;
  title: string;
  subtitle?: string;
  icon: LucideIcon;
  category: Exclude<ItemCategory, "Books">;
  keywords: string[];
  shortcut?: string;
  activeBadge?: string;
  perform: () => void;
}

interface PaletteBookEntry {
  kind: "book";
  id: string;
  book: PaletteBookItem;
  category: "Books";
  keywords: string[];
  perform: () => void;
  openDossier: () => void;
}

type PaletteItem = PaletteActionItem | PaletteBookEntry;

const CATEGORY_ORDER: readonly ItemCategory[] = [
  "Actions",
  "Reader",
  "Pages",
  "Themes",
  "Books",
  "Chapters",
];

const READER_FIRST_ORDER: readonly ItemCategory[] = [
  "Reader",
  "Actions",
  "Pages",
  "Themes",
  "Books",
  "Chapters",
];

const MINUTE_PRESETS = [0, 15, 25, 45] as const;
const PROGRESS_BUMPS = [5, 10, 25] as const;

function clampPercentage(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

function clampMinutes(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1440, Math.round(value)));
}

function getBookStatusMeta(status?: string | null): { label: string; tone: BadgeTone } | null {
  switch (status) {
    case "reading":
      return { label: "Reading", tone: "accent" };
    case "completed":
      return { label: "Finished", tone: "sage" };
    case "plan_to_read":
      return { label: "Queued", tone: "neutral" };
    case "dnf":
      return { label: "DNF", tone: "outline" };
    default:
      return null;
  }
}

function parseQueryPrefix(rawQuery: string): {
  prefixFilter: "commands" | "themes" | "books" | null;
  searchTerm: string;
} {
  const trimmedStart = rawQuery.trimStart();
  if (trimmedStart.startsWith(">")) {
    return { prefixFilter: "commands", searchTerm: trimmedStart.slice(1).trim() };
  }
  if (trimmedStart.startsWith("#")) {
    return { prefixFilter: "themes", searchTerm: trimmedStart.slice(1).trim() };
  }
  if (trimmedStart.startsWith("@")) {
    return { prefixFilter: "books", searchTerm: trimmedStart.slice(1).trim() };
  }
  return { prefixFilter: null, searchTerm: rawQuery.trim() };
}

function stripLeadingPrefix(rawQuery: string): string {
  const trimmedStart = rawQuery.trimStart();
  if (
    trimmedStart.startsWith(">") ||
    trimmedStart.startsWith("#") ||
    trimmedStart.startsWith("@")
  ) {
    return trimmedStart.slice(1).trimStart();
  }
  return rawQuery;
}

function scoreItemMatch(item: PaletteItem, tokens: string[]): number {
  if (tokens.length === 0) return 1;

  const title = (item.kind === "book" ? item.book.title : item.title).toLowerCase();
  const subtitle = (
    item.kind === "book" ? item.book.author || "" : item.subtitle || ""
  ).toLowerCase();
  const keywords = item.keywords.join(" ").toLowerCase();
  const haystack = `${title} ${subtitle} ${item.category.toLowerCase()} ${keywords}`;

  for (const token of tokens) {
    if (!haystack.includes(token)) {
      return 0;
    }
  }

  const joined = tokens.join(" ");
  if (title === joined) return 5;
  if (title.startsWith(joined)) return 4;
  if (title.includes(joined)) return 3;
  if (subtitle.includes(joined)) return 2;
  return 1;
}

function ShortcutKeys({ shortcut }: { shortcut: string }) {
  const keys = shortcut.split(" ").filter(Boolean);
  if (keys.length === 0) return null;

  return (
    <span className="inline-flex items-center gap-1 [@media(pointer:coarse)]:hidden">
      {keys.map((key, index) => (
        <Kbd key={`${key}-${index}`} className="min-h-5 px-1.5 text-[10px]">
          {key}
        </Kbd>
      ))}
    </span>
  );
}

export function CommandPalette({
  isOpen,
  onClose,
  readerActions,
  books = [],
  onOpenUpload,
  onQuickProgressLogged,
}: CommandPaletteProps): JSX.Element {
  const router = useRouter();
  const pathname = usePathname();
  const isReader = Boolean(pathname?.startsWith("/read/"));

  const searchInputId = useId();
  const quickLogBookSelectId = useId();
  const quickLogProgressInputId = useId();
  const quickLogMinutesInputId = useId();

  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [activeFilter, setActiveFilter] = useState<FilterTab>("all");
  const [mode, setMode] = useState<PaletteMode>("search");
  const colorScheme = useSyncExternalStore<ColorSchemePreference>(
    subscribeColorScheme,
    getStoredColorScheme,
    () => "system"
  );

  const [quickLogBookId, setQuickLogBookId] = useState("");
  const [quickLogProgressOverride, setQuickLogProgressOverride] = useState<number | null>(null);
  const [quickLogMinutes, setQuickLogMinutes] = useState(0);
  const [isSubmittingLog, setIsSubmittingLog] = useState(false);

  const [prevIsOpen, setPrevIsOpen] = useState(isOpen);
  if (isOpen !== prevIsOpen) {
    setPrevIsOpen(isOpen);
    if (isOpen) {
      setQuery("");
      setSelectedIndex(0);
      setActiveFilter("all");
      setMode("search");
      setQuickLogBookId("");
      setQuickLogProgressOverride(null);
      setQuickLogMinutes(0);
      setIsSubmittingLog(false);
    }
  }

  const inputRef = useRef<HTMLInputElement>(null);
  const quickLogBookSelectRef = useRef<HTMLSelectElement>(null);
  const quickLogBackBtnRef = useRef<HTMLButtonElement>(null);
  const listScrollRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<Array<HTMLLIElement | null>>([]);
  const escapeSubViewAtRef = useRef<number>(0);

  useEffect(() => {
    if (!isOpen) return;
    const timer = setTimeout(() => {
      if (mode === "search") {
        inputRef.current?.focus();
      } else {
        (quickLogBookSelectRef.current ?? quickLogBackBtnRef.current)?.focus();
      }
    }, 35);
    return () => clearTimeout(timer);
  }, [isOpen, mode]);

  const returnToSearch = useCallback(() => {
    setMode("search");
    setIsSubmittingLog(false);
  }, []);

  useEffect(() => {
    if (!isOpen || mode !== "quick-log") return;

    const handleCaptureKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        escapeSubViewAtRef.current = Date.now();
        returnToSearch();
      }
    };

    window.addEventListener("keydown", handleCaptureKeyDown, true);
    return () => {
      window.removeEventListener("keydown", handleCaptureKeyDown, true);
    };
  }, [isOpen, mode, returnToSearch]);

  const handleModalClose = useCallback(() => {
    if (mode === "quick-log" && Date.now() - escapeSubViewAtRef.current < 40) {
      return;
    }
    onClose();
  }, [mode, onClose]);

  const openQuickLog = useCallback(() => {
    setMode("quick-log");
    setQuickLogBookId("");
    setQuickLogProgressOverride(null);
    setQuickLogMinutes(0);
    setIsSubmittingLog(false);
  }, []);

  const defaultQuickLogBook = useMemo(() => {
    if (books.length === 0) return null;
    return books.find((b) => b.status === "reading") ?? books[0] ?? null;
  }, [books]);

  const selectedQuickLogBook = useMemo(() => {
    if (books.length === 0) return null;
    if (quickLogBookId) {
      const matched = books.find((b) => b.book_id === quickLogBookId);
      if (matched) return matched;
    }
    return defaultQuickLogBook;
  }, [books, quickLogBookId, defaultQuickLogBook]);

  const savedBookProgress = useMemo(
    () => clampPercentage(selectedQuickLogBook?.progress_percentage ?? 0),
    [selectedQuickLogBook]
  );

  const quickLogProgress = quickLogProgressOverride ?? savedBookProgress;

  const navigateTo = useCallback(
    (href: string) => {
      router.push(href);
      onClose();
    },
    [router, onClose]
  );

  const selectTheme = useCallback(
    (pref: ColorSchemePreference, label: string) => {
      applyColorScheme(pref);
      toast.success(`Theme set to ${label}`);
      onClose();
    },
    [onClose]
  );

  const allItems = useMemo<PaletteItem[]>(() => {
    const list: PaletteItem[] = [
      {
        kind: "action",
        id: "action-quick-log",
        title: "Quick-Log Reading Progress",
        subtitle: "Update progress percentage or log a reading session inline",
        icon: Clock,
        category: "Actions",
        keywords: ["log", "progress", "pages", "session", "minutes", "quick", "track"],
        perform: openQuickLog,
      },
      {
        kind: "action",
        id: "action-upload",
        title: "Import EPUB",
        subtitle: "Add a local DRM-free EPUB to your vault",
        icon: Upload,
        category: "Actions",
        shortcut: "U",
        keywords: ["import", "upload", "epub", "add", "book", "file"],
        perform: () => {
          onClose();
          if (onOpenUpload) {
            onOpenUpload();
          } else {
            appEvents.openUploader();
          }
        },
      },
      {
        kind: "action",
        id: "nav-shelf",
        title: "Home",
        subtitle: "The Literary Salon",
        icon: Home,
        category: "Pages",
        shortcut: "G H",
        activeBadge: pathname === "/shelf" ? "Current" : undefined,
        keywords: ["home", "shelf", "literary salon", "currently reading", "quote"],
        perform: () => navigateTo("/shelf"),
      },
      {
        kind: "action",
        id: "nav-library",
        title: "Vault",
        subtitle: "Personal Library",
        icon: Library,
        category: "Pages",
        shortcut: "G V",
        activeBadge: pathname?.startsWith("/library") ? "Current" : undefined,
        keywords: ["vault", "library", "catalog", "shelves", "tags", "collection"],
        perform: () => navigateTo("/library"),
      },
      {
        kind: "action",
        id: "nav-studio",
        title: "Focus Studio",
        subtitle: "Session Timer & Reading Companion",
        icon: Timer,
        category: "Pages",
        shortcut: "G S",
        activeBadge: pathname?.startsWith("/studio") ? "Current" : undefined,
        keywords: ["studio", "focus", "timer", "pomodoro", "stopwatch", "companion", "session"],
        perform: () => navigateTo("/studio"),
      },
      {
        kind: "action",
        id: "nav-chronicle",
        title: "Chronicle",
        subtitle: "Reading Analytics & Heatmap",
        icon: BarChart3,
        category: "Pages",
        shortcut: "G C",
        activeBadge: pathname?.startsWith("/chronicle") ? "Current" : undefined,
        keywords: ["chronicle", "analytics", "heatmap", "stats", "history", "streak", "challenge"],
        perform: () => navigateTo("/chronicle"),
      },
      {
        kind: "action",
        id: "nav-clubs",
        title: "Book Clubs",
        subtitle: "Buddy Reads & Discussions",
        icon: Users,
        category: "Pages",
        shortcut: "G B",
        activeBadge: pathname?.startsWith("/clubs") ? "Current" : undefined,
        keywords: ["clubs", "book clubs", "buddy reads", "discussions", "social", "friends"],
        perform: () => navigateTo("/clubs"),
      },
      {
        kind: "action",
        id: "nav-highlights",
        title: "Marginalia",
        subtitle: "Highlights & Notes Archive",
        icon: Highlighter,
        category: "Pages",
        shortcut: "G N",
        activeBadge: pathname?.startsWith("/highlights") ? "Current" : undefined,
        keywords: ["marginalia", "highlights", "notes", "quotes", "annotations", "markdown"],
        perform: () => navigateTo("/highlights"),
      },
      {
        kind: "action",
        id: "nav-profile",
        title: "Profile",
        subtitle: "Reader's Study",
        icon: User,
        category: "Pages",
        shortcut: "G P",
        activeBadge: pathname?.startsWith("/profile") ? "Current" : undefined,
        keywords: ["profile", "reader study", "top 5", "study"],
        perform: () => navigateTo("/profile"),
      },
      {
        kind: "action",
        id: "nav-settings",
        title: "Settings",
        subtitle: "Appearance, Goals & Vault",
        icon: Settings,
        category: "Pages",
        shortcut: "G ,",
        activeBadge: pathname?.startsWith("/settings") ? "Current" : undefined,
        keywords: ["settings", "preferences", "appearance", "goals", "vault", "backup", "export"],
        perform: () => navigateTo("/settings"),
      },
      {
        kind: "action",
        id: "theme-light",
        title: "Theme: Archival Light",
        subtitle: "Warm crisp editorial paper",
        icon: Sun,
        category: "Themes",
        activeBadge: colorScheme === "light" ? "Active" : undefined,
        keywords: ["theme", "light", "archival", "day", "bright", "color"],
        perform: () => selectTheme("light", "Archival Light"),
      },
      {
        kind: "action",
        id: "theme-sepia",
        title: "Theme: Warm Sepia",
        subtitle: "Tinted archival vellum surface",
        icon: Palette,
        category: "Themes",
        activeBadge: colorScheme === "sepia" ? "Active" : undefined,
        keywords: ["theme", "sepia", "warm", "paper", "vellum", "cream", "color"],
        perform: () => selectTheme("sepia", "Warm Sepia"),
      },
      {
        kind: "action",
        id: "theme-dark",
        title: "Theme: Midnight Study",
        subtitle: "Low-glare charcoal study palette",
        icon: Moon,
        category: "Themes",
        activeBadge: colorScheme === "dark" ? "Active" : undefined,
        keywords: ["theme", "dark", "midnight", "night", "study", "color"],
        perform: () => selectTheme("dark", "Midnight Study"),
      },
      {
        kind: "action",
        id: "theme-system",
        title: "Theme: System Default",
        subtitle: "Match operating system appearance",
        icon: Monitor,
        category: "Themes",
        activeBadge: colorScheme === "system" ? "Active" : undefined,
        keywords: ["theme", "system", "auto", "default", "os", "color"],
        perform: () => selectTheme("system", "System Default"),
      },
    ];

    if (isReader && readerActions) {
      if (readerActions.onToggleTheme) {
        list.push(
          {
            kind: "action",
            id: "reader-theme-light",
            title: "Reader Canvas: Daylight",
            subtitle: "Crisp white paper canvas",
            icon: Sun,
            category: "Reader",
            keywords: ["reader", "canvas", "theme", "daylight", "light", "paper"],
            perform: () => {
              readerActions.onToggleTheme("light");
              onClose();
            },
          },
          {
            kind: "action",
            id: "reader-theme-sepia",
            title: "Reader Canvas: Warm Paper",
            subtitle: "Tinted archival sepia surface",
            icon: BookOpen,
            category: "Reader",
            keywords: ["reader", "canvas", "theme", "warm paper", "sepia"],
            perform: () => {
              readerActions.onToggleTheme("sepia");
              onClose();
            },
          },
          {
            kind: "action",
            id: "reader-theme-dark",
            title: "Reader Canvas: Nocturnal Dark",
            subtitle: "Low-glare charcoal surface",
            icon: Moon,
            category: "Reader",
            keywords: ["reader", "canvas", "theme", "nocturnal", "dark", "night"],
            perform: () => {
              readerActions.onToggleTheme("dark");
              onClose();
            },
          },
          {
            kind: "action",
            id: "reader-theme-eink",
            title: "Reader Canvas: E-Ink Contrast",
            subtitle: "Matte monochrome high-contrast surface",
            icon: Eye,
            category: "Reader",
            keywords: ["reader", "canvas", "theme", "eink", "e-ink", "contrast", "monochrome"],
            perform: () => {
              readerActions.onToggleTheme("eink");
              onClose();
            },
          }
        );
      }

      if (readerActions.onToggleReadingRuler) {
        list.push({
          kind: "action",
          id: "reader-ruler",
          title: "Toggle Focus Reading Ruler",
          subtitle: "Highlight active reading line band",
          icon: ScanLine,
          category: "Reader",
          shortcut: "R",
          keywords: ["reader", "focus", "ruler", "line", "guide"],
          perform: () => {
            readerActions.onToggleReadingRuler?.();
            onClose();
          },
        });
      }

      if (readerActions.onToggleTTS) {
        list.push({
          kind: "action",
          id: "reader-tts",
          title: "Toggle Read Aloud",
          subtitle: "Listen to the current section",
          icon: Volume2,
          category: "Reader",
          shortcut: "T",
          keywords: ["reader", "tts", "read aloud", "audio", "speech", "listen"],
          perform: () => {
            readerActions.onToggleTTS();
            onClose();
          },
        });
      }

      if (readerActions.onToggleBookmark) {
        list.push({
          kind: "action",
          id: "reader-bookmark",
          title: "Bookmark Current Location",
          subtitle: "Add or remove a bookmark at this position",
          icon: Bookmark,
          category: "Reader",
          shortcut: "B",
          keywords: ["reader", "bookmark", "mark", "save place"],
          perform: () => {
            readerActions.onToggleBookmark();
            onClose();
          },
        });
      }

      if (readerActions.onToggleSidebar) {
        list.push({
          kind: "action",
          id: "reader-toc",
          title: "Toggle Table of Contents",
          subtitle: "Open chapters, bookmarks, notes, and search",
          icon: Menu,
          category: "Reader",
          shortcut: "M",
          keywords: ["reader", "toc", "table of contents", "chapters", "sidebar", "bookmarks"],
          perform: () => {
            readerActions.onToggleSidebar();
            onClose();
          },
        });
      }

      if (readerActions.onToggleDistractionFree) {
        list.push({
          kind: "action",
          id: "reader-zen",
          title: "Toggle Zen Mode",
          subtitle: "Hide all controls while reading",
          icon: Command,
          category: "Reader",
          shortcut: "F",
          keywords: ["reader", "zen", "distraction free", "fullscreen", "hide controls"],
          perform: () => {
            readerActions.onToggleDistractionFree();
            onClose();
          },
        });
      }

      if (readerActions.toc && readerActions.onNavigateChapter) {
        readerActions.toc.forEach((chapter, idx) => {
          const label = chapter.label?.trim();
          if (!label) return;
          list.push({
            kind: "action",
            id: `reader-chapter-${chapter.id || idx}`,
            title: `Chapter: ${label}`,
            subtitle: "Jump to chapter",
            icon: BookOpen,
            category: "Chapters",
            keywords: ["chapter", "toc", "jump", label],
            perform: () => {
              readerActions.onNavigateChapter?.(chapter.href);
              onClose();
            },
          });
        });
      }
    }

    books.forEach((book) => {
      list.push({
        kind: "book",
        id: `book-${book.book_id}`,
        book,
        category: "Books",
        keywords: [
          "book",
          "read",
          "dossier",
          book.title,
          book.author || "",
          book.status || "",
        ].filter(Boolean),
        perform: () => navigateTo(`/read/${book.book_id}`),
        openDossier: () => navigateTo(`/book/${book.book_id}`),
      });
    });

    return list;
  }, [
    books,
    colorScheme,
    isReader,
    navigateTo,
    onClose,
    onOpenUpload,
    openQuickLog,
    pathname,
    readerActions,
    selectTheme,
  ]);

  const { prefixFilter, searchTerm } = useMemo(() => parseQueryPrefix(query), [query]);

  const effectivePillFilter: FilterTab = useMemo(() => {
    if (prefixFilter === "books") return "books";
    if (prefixFilter === "themes") return "themes";
    if (prefixFilter === "commands") return "pages";
    return activeFilter;
  }, [activeFilter, prefixFilter]);

  const filteredSections = useMemo(() => {
    const tokens = searchTerm.toLowerCase().split(/\s+/).filter(Boolean);

    const matchesCategoryFilter = (item: PaletteItem): boolean => {
      if (prefixFilter === "commands") {
        return (
          item.category === "Pages" ||
          item.category === "Actions" ||
          item.category === "Reader" ||
          item.category === "Chapters"
        );
      }
      if (prefixFilter === "themes" || activeFilter === "themes") {
        return (
          item.category === "Themes" ||
          (item.category === "Reader" && item.id.startsWith("reader-theme-"))
        );
      }
      if (prefixFilter === "books" || activeFilter === "books") {
        return item.category === "Books";
      }
      if (activeFilter === "pages") {
        return item.category === "Pages" || item.id === "action-upload";
      }
      if (activeFilter === "reader") {
        return item.category === "Reader" || item.category === "Chapters";
      }
      return true;
    };

    const scored: Array<{ item: PaletteItem; score: number }> = [];
    for (const item of allItems) {
      if (!matchesCategoryFilter(item)) continue;
      const score = scoreItemMatch(item, tokens);
      if (score > 0) {
        scored.push({ item, score });
      }
    }

    const baseOrder = isReader ? READER_FIRST_ORDER : CATEGORY_ORDER;
    const categoryMaxScore = new Map<ItemCategory, number>();
    for (const entry of scored) {
      categoryMaxScore.set(
        entry.item.category,
        Math.max(categoryMaxScore.get(entry.item.category) ?? 0, entry.score)
      );
    }

    // When searching, lead with the category holding the strongest match so an
    // exact page title (for example "Vault") beats a command that only
    // mentions the word in its subtitle.
    const order = [...baseOrder];
    if (tokens.length > 0) {
      order.sort((a, b) => {
        const scoreDelta =
          (categoryMaxScore.get(b) ?? 0) - (categoryMaxScore.get(a) ?? 0);
        if (scoreDelta !== 0) return scoreDelta;
        return baseOrder.indexOf(a) - baseOrder.indexOf(b);
      });
    }

    const grouped = new Map<ItemCategory, Array<{ item: PaletteItem; score: number }>>();
    for (const category of order) {
      grouped.set(category, []);
    }

    for (const entry of scored) {
      grouped.get(entry.item.category)?.push(entry);
    }

    const sections: Array<{
      category: ItemCategory;
      items: PaletteItem[];
      startIndex: number;
    }> = [];
    let offset = 0;
    for (const category of order) {
      const entries = grouped.get(category) ?? [];
      if (entries.length === 0) continue;
      if (tokens.length > 0) {
        entries.sort((a, b) => b.score - a.score);
      }
      const items = entries.map((e) => e.item);
      sections.push({
        category,
        items,
        startIndex: offset,
      });
      offset += items.length;
    }

    return sections;
  }, [activeFilter, allItems, isReader, prefixFilter, searchTerm]);

  const flatItems = useMemo(() => {
    const items: PaletteItem[] = [];
    for (const section of filteredSections) {
      items.push(...section.items);
    }
    return items;
  }, [filteredSections]);

  const activeIndex =
    flatItems.length === 0 ? 0 : Math.min(selectedIndex, flatItems.length - 1);

  useEffect(() => {
    if (!isOpen || mode !== "search" || flatItems.length === 0) return;
    const activeEl = itemRefs.current[activeIndex];
    if (!activeEl) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    activeEl.scrollIntoView({
      block: "nearest",
      behavior: prefersReduced ? "auto" : "smooth",
    });
  }, [activeIndex, flatItems.length, isOpen, mode]);

  const handleFilterTabSelect = (tab: FilterTab) => {
    setActiveFilter(tab);
    setQuery((prev) => stripLeadingPrefix(prev));
    setSelectedIndex(0);
    if (listScrollRef.current) {
      listScrollRef.current.scrollTop = 0;
    }
    inputRef.current?.focus();
  };

  const handleSearchKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (flatItems.length > 0) {
        setSelectedIndex((prev) => (prev + 1) % flatItems.length);
      }
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      if (flatItems.length > 0) {
        setSelectedIndex((prev) => (prev <= 0 ? flatItems.length - 1 : prev - 1));
      }
    } else if (event.key === "Enter") {
      event.preventDefault();
      const target = flatItems[activeIndex];
      if (target) {
        target.perform();
      }
    } else if (event.key === "Escape") {
      event.preventDefault();
      onClose();
    }
  };

  const handleQuickLogSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedQuickLogBook || isSubmittingLog) return;

    setIsSubmittingLog(true);
    try {
      const now = new Date();
      const endTime = now.toISOString();
      const safeProgress = clampPercentage(quickLogProgress);
      const safeMinutes = clampMinutes(quickLogMinutes);

      await enqueue({
        type: "syncProgress",
        args: {
          bookId: selectedQuickLogBook.book_id,
          cfi: selectedQuickLogBook.current_cfi || "",
          progressPercentage: safeProgress,
          clientUpdatedAt: endTime,
        },
      });

      if (safeMinutes > 0) {
        const startTime = new Date(now.getTime() - safeMinutes * 60_000).toISOString();
        await enqueue({
          type: "logSession",
          args: {
            bookId: selectedQuickLogBook.book_id,
            startTime,
            endTime,
            durationMinutes: safeMinutes,
            chapterName: null,
            wordsRead: Math.round(safeMinutes * 220),
          },
        });
      }

      appEvents.notifyProgressUpdated();
      onQuickProgressLogged?.();
      toast.success(
        safeMinutes > 0
          ? `Logged ${safeProgress}% and ${safeMinutes} min for "${selectedQuickLogBook.title}"`
          : `Updated "${selectedQuickLogBook.title}" to ${safeProgress}%`
      );
      onClose();
    } catch {
      toast.error("Failed to save reading progress. Please try again.");
    } finally {
      setIsSubmittingLog(false);
    }
  };

  const filterChips: Array<{ id: FilterTab; label: string; hint?: string }> = [
    { id: "all", label: "All" },
    { id: "books", label: "Books", hint: "@" },
    { id: "pages", label: "Pages", hint: ">" },
    { id: "themes", label: "Themes", hint: "#" },
    ...(isReader && readerActions ? [{ id: "reader" as const, label: "Reader" }] : []),
  ];

  const activePrefixBadge =
    prefixFilter === "commands"
      ? "> Commands"
      : prefixFilter === "themes"
        ? "# Themes"
        : prefixFilter === "books"
          ? "@ Books"
          : null;

  return (
    <ModalDialog
      open={isOpen}
      onClose={handleModalClose}
      ariaLabel={mode === "quick-log" ? "Quick-Log Reading Progress" : "Command Palette"}
      size="md"
      className="overflow-hidden"
    >
      <div className="flex h-full max-h-dvh md:max-h-[min(82dvh,42rem)] flex-col bg-[var(--bg-surface)] text-[var(--text-primary)]">
        {mode === "search" ? (
          <>
            {/* Search Bar */}
            <div className="flex items-center gap-2.5 border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)]/55 px-4 py-3">
              <Search
                className="size-4 shrink-0 text-[var(--text-secondary)]"
                aria-hidden="true"
              />
              {activePrefixBadge ? (
                <span className="inline-flex shrink-0 items-center rounded-[var(--r-1)] border border-[color-mix(in_oklab,var(--accent-primary)_35%,transparent)] bg-[var(--accent-soft)] px-2 py-0.5 font-mono text-[11px] font-medium text-[var(--text-primary)]">
                  {activePrefixBadge}
                </span>
              ) : null}
              <label htmlFor={searchInputId} className="sr-only">
                Search commands, books, pages, and themes
              </label>
              <input
                ref={inputRef}
                id={searchInputId}
                type="text"
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setSelectedIndex(0);
                  if (listScrollRef.current) {
                    listScrollRef.current.scrollTop = 0;
                  }
                }}
                onKeyDown={handleSearchKeyDown}
                autoComplete="off"
                spellCheck={false}
                placeholder={
                  isReader
                    ? "Search books, chapters, canvas themes, or type > # @..."
                    : "Search books, pages, themes, or type > # @..."
                }
                className="min-w-0 flex-1 bg-transparent text-[length:max(1rem,var(--step-0))] text-[var(--text-primary)] placeholder:text-[var(--ink-3)] outline-none"
              />
              {query ? (
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    setSelectedIndex(0);
                    inputRef.current?.focus();
                  }}
                  aria-label="Clear search query"
                  className="inline-flex min-h-8 min-w-8 items-center justify-center rounded-[var(--r-1)] px-2 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer [@media(pointer:coarse)]:min-h-11"
                >
                  Clear
                </button>
              ) : null}
              <button
                type="button"
                onClick={onClose}
                aria-label="Close command palette"
                className="inline-flex min-h-9 min-w-9 shrink-0 items-center justify-center rounded-[var(--r-2)] text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] cursor-pointer [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:min-w-11"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>

            {/* Filter Chips & Prefix Hints */}
            <div
              role="toolbar"
              aria-label="Filter palette results"
              className="flex items-center gap-1.5 overflow-x-auto border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2"
            >
              {filterChips.map((chip) => {
                const isActive = effectivePillFilter === chip.id;
                return (
                  <button
                    key={chip.id}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => handleFilterTabSelect(chip.id)}
                    className={cn(
                      "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer select-none",
                      "min-h-8 [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:px-3.5",
                      "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]",
                      isActive
                        ? "border-[color-mix(in_oklab,var(--accent-primary)_40%,transparent)] bg-[var(--accent-soft)] text-[var(--text-primary)] forced-colors:border-[Highlight] forced-colors:bg-[Highlight] forced-colors:text-[HighlightText]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-subtle)]/60 text-[var(--text-secondary)] hover:border-[var(--hairline-strong)] hover:text-[var(--text-primary)]"
                    )}
                  >
                    {chip.hint ? (
                      <span
                        aria-hidden="true"
                        className="font-mono text-[10px] opacity-75"
                      >
                        {chip.hint}
                      </span>
                    ) : null}
                    <span>{chip.label}</span>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={openQuickLog}
                className={cn(
                  "ml-auto inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer select-none",
                  "min-h-8 [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:px-3.5",
                  "border-[color-mix(in_oklab,var(--accent-sage)_35%,transparent)] bg-[color-mix(in_oklab,var(--accent-sage)_10%,var(--bg-surface))] text-[var(--accent-sage)] hover:bg-[color-mix(in_oklab,var(--accent-sage)_18%,var(--bg-surface))]",
                  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
                )}
              >
                <PlusCircle className="size-3.5 shrink-0" aria-hidden="true" />
                <span>Quick Log</span>
              </button>
            </div>

            {/* Results List */}
            <div
              ref={listScrollRef}
              className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2.5"
            >
              <div className="sr-only" aria-live="polite" aria-atomic="true">
                {flatItems.length === 0
                  ? "No matching commands, themes, or books found."
                  : `${flatItems.length} result${flatItems.length === 1 ? "" : "s"} available.`}
              </div>

              {filteredSections.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-2 px-4 py-12 text-center">
                  <p className="font-editorial text-[length:var(--step-1)] text-[var(--text-primary)]">
                    Nothing matched your search
                  </p>
                  <p className="max-w-sm text-xs text-[var(--text-secondary)]">
                    Try searching a book title, author, route name, or use prefixes like &gt;
                    commands, # themes, or @ books.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredSections.map((section) => (
                    <div key={section.category} className="space-y-1">
                      <div className="flex items-center justify-between px-2.5 pt-1 pb-0.5">
                        <span className="font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-[var(--ink-3)]">
                          {section.category}
                        </span>
                        <span className="font-mono text-[10px] tabular-nums text-[var(--ink-3)]">
                          {section.items.length}
                        </span>
                      </div>

                      <ul role="list" className="space-y-1">
                        {section.items.map((item, idxInSection) => {
                          const itemIndex = section.startIndex + idxInSection;
                          const isSelected = itemIndex === activeIndex;

                          if (item.kind === "book") {
                            const { book } = item;
                            const statusMeta = getBookStatusMeta(book.status);
                            const hasProgress =
                              typeof book.progress_percentage === "number" &&
                              Number.isFinite(book.progress_percentage);
                            const roundedProgress = hasProgress
                              ? clampPercentage(book.progress_percentage!)
                              : null;

                            return (
                              <li
                                key={item.id}
                                ref={(el) => {
                                  itemRefs.current[itemIndex] = el;
                                }}
                                onMouseEnter={() => setSelectedIndex(itemIndex)}
                                data-active={isSelected ? "true" : undefined}
                                className={cn(
                                  "flex items-center gap-1.5 rounded-[var(--r-2)] border pr-2 transition-colors",
                                  "forced-colors:border-[ButtonBorder]",
                                  isSelected
                                    ? "border-[color-mix(in_oklab,var(--accent-primary)_35%,transparent)] bg-[var(--accent-soft)] forced-colors:outline-2 forced-colors:outline-[Highlight]"
                                    : "border-transparent hover:bg-[var(--bg-subtle)]/75"
                                )}
                              >
                                <button
                                  type="button"
                                  onClick={item.perform}
                                  className="flex min-w-0 flex-1 items-center gap-3 rounded-[var(--r-2)] px-2.5 py-2 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--accent-primary)] [@media(pointer:coarse)]:min-h-12"
                                >
                                  <div className="w-10 shrink-0 overflow-hidden rounded-[4px] shadow-xs">
                                    <BookCover
                                      title={book.title}
                                      author={book.author}
                                      coverUrl={book.cover_url}
                                      size="sm"
                                    />
                                  </div>
                                  <div className="min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <span className="truncate font-editorial text-[length:var(--step-0)] font-medium text-[var(--text-primary)]">
                                        {book.title}
                                      </span>
                                      {statusMeta ? (
                                        <Badge tone={statusMeta.tone} size="sm">
                                          {statusMeta.label}
                                        </Badge>
                                      ) : null}
                                      {roundedProgress !== null ? (
                                        <span className="font-mono text-[11px] tabular-nums text-[var(--text-secondary)]">
                                          {roundedProgress}%
                                        </span>
                                      ) : null}
                                    </div>
                                    <p className="truncate text-xs text-[var(--text-secondary)]">
                                      {book.author || "Unattributed"}
                                    </p>
                                  </div>
                                </button>

                                <button
                                  type="button"
                                  onClick={item.openDossier}
                                  aria-label={`Dossier for ${book.title}`}
                                  className={cn(
                                    "inline-flex shrink-0 items-center gap-1 rounded-[var(--r-1)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition-colors cursor-pointer",
                                    "min-h-8 [@media(pointer:coarse)]:min-h-10",
                                    "hover:border-[var(--hairline-strong)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]",
                                    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
                                  )}
                                >
                                  <FileText className="size-3.5 shrink-0" aria-hidden="true" />
                                  <span>Dossier</span>
                                </button>

                                {isSelected ? (
                                  <ArrowRight
                                    className="hidden size-3.5 shrink-0 text-[var(--accent-primary)] sm:block"
                                    aria-hidden="true"
                                  />
                                ) : null}
                              </li>
                            );
                          }

                          const Icon = item.icon;
                          return (
                            <li
                              key={item.id}
                              ref={(el) => {
                                itemRefs.current[itemIndex] = el;
                              }}
                              onMouseEnter={() => setSelectedIndex(itemIndex)}
                              data-active={isSelected ? "true" : undefined}
                            >
                              <button
                                type="button"
                                onClick={item.perform}
                                className={cn(
                                  "flex w-full items-center justify-between gap-3 rounded-[var(--r-2)] border px-2.5 py-2 text-left transition-colors cursor-pointer",
                                  "min-h-11 [@media(pointer:coarse)]:min-h-12",
                                  "focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--accent-primary)]",
                                  isSelected
                                    ? "border-[color-mix(in_oklab,var(--accent-primary)_35%,transparent)] bg-[var(--accent-soft)] text-[var(--text-primary)] forced-colors:outline-2 forced-colors:outline-[Highlight]"
                                    : "border-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]/75"
                                )}
                              >
                                <div className="flex min-w-0 items-center gap-3">
                                  <div
                                    aria-hidden="true"
                                    className={cn(
                                      "flex size-8 shrink-0 items-center justify-center rounded-[var(--r-1)] border transition-colors",
                                      isSelected
                                        ? "border-transparent bg-[var(--accent-primary)] text-[var(--accent-ink)]"
                                        : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]"
                                    )}
                                  >
                                    <Icon className="size-4" />
                                  </div>
                                  <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span className="truncate text-sm font-medium text-[var(--text-primary)]">
                                        {item.title}
                                      </span>
                                      {item.activeBadge ? (
                                        <Badge
                                          tone={
                                            item.activeBadge === "Active" ? "sage" : "accent"
                                          }
                                          size="sm"
                                        >
                                          {item.activeBadge}
                                        </Badge>
                                      ) : null}
                                    </div>
                                    {item.subtitle ? (
                                      <p className="truncate text-xs text-[var(--text-secondary)]">
                                        {item.subtitle}
                                      </p>
                                    ) : null}
                                  </div>
                                </div>

                                <div className="flex shrink-0 items-center gap-2">
                                  {item.shortcut ? (
                                    <ShortcutKeys shortcut={item.shortcut} />
                                  ) : null}
                                  {isSelected ? (
                                    <ArrowRight
                                      className="size-3.5 shrink-0 text-[var(--accent-primary)]"
                                      aria-hidden="true"
                                    />
                                  ) : null}
                                </div>
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Quiet Hints Bar */}
            <div className="hidden sm:flex items-center justify-between gap-4 border-t border-[var(--border-subtle)] bg-[var(--bg-subtle)]/45 px-4 py-2 text-[11px] text-[var(--text-secondary)]">
              <div className="flex items-center gap-3 [@media(pointer:coarse)]:hidden">
                <span className="inline-flex items-center gap-1">
                  <Kbd className="min-h-5 px-1.5 text-[10px]">Up</Kbd>
                  <Kbd className="min-h-5 px-1.5 text-[10px]">Down</Kbd>
                  <span>Navigate</span>
                </span>
                <span className="inline-flex items-center gap-1">
                  <Kbd className="min-h-5 px-1.5 text-[10px]">Enter</Kbd>
                  <span>Select</span>
                </span>
                <span className="inline-flex items-center gap-1">
                  <Kbd className="min-h-5 px-1.5 text-[10px]">Esc</Kbd>
                  <span>Close</span>
                </span>
              </div>
              <div className="ml-auto font-mono text-[10px] tracking-wide text-[var(--ink-3)]">
                &gt; commands | # themes | @ books
              </div>
            </div>
          </>
        ) : (
          /* Inline Quick-Log Reading Progress Mode */
          <form
            onSubmit={handleQuickLogSubmit}
            className="flex min-h-0 flex-1 flex-col"
          >
            {/* Quick-Log Top Bar */}
            <div className="flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)]/55 px-4 py-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <button
                  ref={quickLogBackBtnRef}
                  type="button"
                  onClick={returnToSearch}
                  aria-label="Back to command search"
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-[var(--r-2)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--hairline-strong)] hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] cursor-pointer [@media(pointer:coarse)]:min-h-11"
                >
                  <ArrowLeft className="size-3.5" aria-hidden="true" />
                  <span>Back</span>
                </button>
                <div className="min-w-0">
                  <h2 className="truncate font-editorial text-[length:var(--step-1)] font-medium text-[var(--text-primary)]">
                    Quick-Log Reading Progress
                  </h2>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <span className="hidden sm:inline-flex items-center gap-1 text-[11px] text-[var(--text-secondary)] [@media(pointer:coarse)]:hidden">
                  <Kbd className="min-h-5 px-1.5 text-[10px]">Esc</Kbd>
                  <span>Back</span>
                </span>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close command palette"
                  className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-[var(--r-2)] text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] cursor-pointer [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:min-w-11"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Quick-Log Form Body */}
            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain p-4 sm:p-5">
              {books.length === 0 || !selectedQuickLogBook ? (
                <div className="flex flex-col items-center justify-center gap-3 rounded-[var(--r-2)] border border-dashed border-[var(--hairline-strong)] bg-[var(--bg-subtle)]/40 px-5 py-10 text-center">
                  <BookOpen
                    className="size-6 text-[var(--text-secondary)]"
                    aria-hidden="true"
                  />
                  <div className="space-y-1">
                    <p className="font-editorial text-[length:var(--step-1)] font-medium text-[var(--text-primary)]">
                      No books in your vault yet
                    </p>
                    <p className="text-xs text-[var(--text-secondary)]">
                      Import a DRM-free EPUB to begin tracking reading progress and sessions.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                    <Button
                      type="button"
                      variant="strong"
                      size="sm"
                      onClick={() => {
                        onClose();
                        if (onOpenUpload) {
                          onOpenUpload();
                        } else {
                          appEvents.openUploader();
                        }
                      }}
                    >
                      Import EPUB
                    </Button>
                    <Button
                      type="button"
                      variant="standard"
                      size="sm"
                      onClick={returnToSearch}
                    >
                      Back to Search
                    </Button>
                  </div>
                </div>
              ) : (
                <>
                  {/* Book Selector + Selected Preview */}
                  <div className="space-y-2.5">
                    <label
                      htmlFor={quickLogBookSelectId}
                      className="block text-xs font-medium uppercase tracking-[0.08em] text-[var(--text-secondary)]"
                    >
                      Select Book
                    </label>
                    <select
                      ref={quickLogBookSelectRef}
                      id={quickLogBookSelectId}
                      value={selectedQuickLogBook.book_id}
                      onChange={(event) => {
                        setQuickLogBookId(event.target.value);
                        setQuickLogProgressOverride(null);
                      }}
                      className="min-h-11 w-full rounded-[var(--r-2)] border border-[var(--hairline-strong)] bg-[var(--bg-surface)] px-3 py-2 text-[length:max(1rem,var(--step-0))] text-[var(--text-primary)] outline-none transition-colors hover:border-[var(--ink-3)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
                    >
                      {books.map((book) => (
                        <option key={book.book_id} value={book.book_id}>
                          {book.title}
                          {book.author ? ` - ${book.author}` : ""}
                        </option>
                      ))}
                    </select>

                    <div className="flex items-center gap-3 rounded-[var(--r-2)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/55 p-3">
                      <div className="w-10 shrink-0 overflow-hidden rounded-[4px] shadow-xs">
                        <BookCover
                          title={selectedQuickLogBook.title}
                          author={selectedQuickLogBook.author}
                          coverUrl={selectedQuickLogBook.cover_url}
                          size="sm"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-editorial text-base font-medium text-[var(--text-primary)]">
                          {selectedQuickLogBook.title}
                        </p>
                        <p className="truncate text-xs text-[var(--text-secondary)]">
                          {selectedQuickLogBook.author || "Unattributed"}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <span className="block font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--ink-3)]">
                          Saved
                        </span>
                        <span className="font-mono text-sm font-semibold tabular-nums text-[var(--text-primary)]">
                          {savedBookProgress}%
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Progress Percentage Controls */}
                  <div className="space-y-3 rounded-[var(--r-2)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label
                        htmlFor={quickLogProgressInputId}
                        className="text-xs font-medium uppercase tracking-[0.08em] text-[var(--text-secondary)]"
                      >
                        New Progress
                      </label>
                      <div className="flex items-center gap-2">
                        {quickLogProgress !== savedBookProgress ? (
                          <Badge
                            tone={quickLogProgress > savedBookProgress ? "sage" : "neutral"}
                            size="sm"
                          >
                            {quickLogProgress > savedBookProgress ? "+" : ""}
                            {quickLogProgress - savedBookProgress}%
                          </Badge>
                        ) : null}
                        <span className="font-mono text-base font-semibold tabular-nums text-[var(--accent-primary)]">
                          {quickLogProgress}%
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {PROGRESS_BUMPS.map((bump) => (
                        <button
                          key={bump}
                          type="button"
                          onClick={() =>
                            setQuickLogProgressOverride(
                              clampPercentage(quickLogProgress + bump)
                            )
                          }
                          disabled={quickLogProgress >= 100}
                          className={cn(
                            "inline-flex items-center rounded-[var(--r-1)] border border-[var(--hairline-strong)] bg-[var(--bg-subtle)] px-3 py-1.5 font-mono text-xs font-medium text-[var(--text-primary)] transition-colors cursor-pointer",
                            "min-h-8 [@media(pointer:coarse)]:min-h-11",
                            "hover:border-[var(--accent-primary)] hover:bg-[var(--accent-soft)]",
                            "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]",
                            "disabled:pointer-events-none disabled:opacity-45"
                          )}
                        >
                          +{bump}%
                        </button>
                      ))}
                      {quickLogProgress !== savedBookProgress ? (
                        <button
                          type="button"
                          onClick={() => setQuickLogProgressOverride(null)}
                          className="ml-auto inline-flex min-h-8 items-center rounded-[var(--r-1)] px-2 text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer [@media(pointer:coarse)]:min-h-11"
                        >
                          Reset
                        </button>
                      ) : null}
                    </div>

                    <div className="flex items-center gap-3">
                      <input
                        type="range"
                        min={0}
                        max={100}
                        step={1}
                        value={quickLogProgress}
                        aria-label="Progress percentage slider"
                        onChange={(event) =>
                          setQuickLogProgressOverride(
                            clampPercentage(Number(event.target.value))
                          )
                        }
                        className="min-h-11 flex-1 accent-[var(--accent-primary)] cursor-pointer"
                      />
                      <div className="flex items-center gap-1.5">
                        <input
                          id={quickLogProgressInputId}
                          type="number"
                          min={0}
                          max={100}
                          step={1}
                          value={quickLogProgress}
                          onFocus={(event) => event.currentTarget.select()}
                          onChange={(event) =>
                            setQuickLogProgressOverride(
                              clampPercentage(Number(event.target.value))
                            )
                          }
                          className="min-h-10 w-20 rounded-[var(--r-1)] border border-[var(--hairline-strong)] bg-[var(--bg-subtle)]/50 px-2.5 py-1.5 text-right font-mono text-sm tabular-nums text-[var(--text-primary)] outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
                        />
                        <span className="font-mono text-xs text-[var(--text-secondary)]">
                          %
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Optional Session Minutes */}
                  <div className="space-y-3 rounded-[var(--r-2)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label
                        htmlFor={quickLogMinutesInputId}
                        className="text-xs font-medium uppercase tracking-[0.08em] text-[var(--text-secondary)]"
                      >
                        Session Duration (Optional)
                      </label>
                      {quickLogMinutes > 0 ? (
                        <span className="font-mono text-xs tabular-nums text-[var(--accent-sage)]">
                          ~{Math.round(quickLogMinutes * 220).toLocaleString()} words
                        </span>
                      ) : (
                        <span className="font-mono text-xs text-[var(--ink-3)]">
                          Progress only
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {MINUTE_PRESETS.map((preset) => {
                        const isSelected = quickLogMinutes === preset;
                        return (
                          <button
                            key={preset}
                            type="button"
                            aria-pressed={isSelected}
                            onClick={() => setQuickLogMinutes(preset)}
                            className={cn(
                              "inline-flex items-center rounded-full border px-3 py-1.5 font-mono text-xs font-medium transition-colors cursor-pointer",
                              "min-h-8 [@media(pointer:coarse)]:min-h-11",
                              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]",
                              isSelected
                                ? "border-[color-mix(in_oklab,var(--accent-primary)_45%,transparent)] bg-[var(--accent-soft)] text-[var(--text-primary)] forced-colors:border-[Highlight] forced-colors:bg-[Highlight] forced-colors:text-[HighlightText]"
                                : "border-[var(--border-subtle)] bg-[var(--bg-subtle)]/60 text-[var(--text-secondary)] hover:border-[var(--hairline-strong)] hover:text-[var(--text-primary)]"
                            )}
                          >
                            {preset === 0 ? "0 min (Skip)" : `${preset} min`}
                          </button>
                        );
                      })}
                      <div className="ml-auto flex items-center gap-1.5">
                        <input
                          id={quickLogMinutesInputId}
                          type="number"
                          min={0}
                          max={1440}
                          step={1}
                          value={quickLogMinutes}
                          onFocus={(event) => event.currentTarget.select()}
                          onChange={(event) =>
                            setQuickLogMinutes(clampMinutes(Number(event.target.value)))
                          }
                          className="min-h-10 w-20 rounded-[var(--r-1)] border border-[var(--hairline-strong)] bg-[var(--bg-subtle)]/50 px-2.5 py-1.5 text-right font-mono text-sm tabular-nums text-[var(--text-primary)] outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
                        />
                        <span className="font-mono text-xs text-[var(--text-secondary)]">
                          min
                        </span>
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Quick-Log Actions Bar */}
            <div className="flex items-center justify-between gap-3 border-t border-[var(--border-subtle)] bg-[var(--bg-subtle)]/45 px-4 py-3">
              <Button
                type="button"
                variant="quiet"
                size="md"
                onClick={returnToSearch}
                disabled={isSubmittingLog}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="strong"
                size="md"
                loading={isSubmittingLog}
                disabled={!selectedQuickLogBook || isSubmittingLog}
                icon={<Check className="size-4" />}
              >
                Save Progress
              </Button>
            </div>
          </form>
        )}
      </div>
    </ModalDialog>
  );
}

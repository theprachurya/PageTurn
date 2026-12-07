import type { BookStatus } from "@/app/actions/library.actions";
import {
  getUserScopedStorageKey,
  LOCAL_USER_SCOPE_EVENT,
} from "@/lib/local-user-scope";

export type ExtendedBookStatus = BookStatus | "dnf";

export interface BookReviewEntry {
  id: string;
  authorName: string;
  authorHandle: string;
  rating: number;
  body: string;
  hasSpoiler: boolean;
  chapterLabel?: string;
  createdAt: string;
  isOwn?: boolean;
}

export interface BookDossierRecord {
  bookId: string;
  rating?: number;
  dnf?: boolean;
  pagesTotal?: number;
  currentPage?: number;
  publisher?: string;
  publishedYear?: string;
  isbn?: string;
  genre?: string;
  reviews?: BookReviewEntry[];
  updatedAt: string;
}

export const DOSSIER_STORAGE_KEY = "pageturn-book-dossiers-v1";
const DOSSIER_EVENT = "pageturn:dossier-updated";

const DEFAULT_ESTIMATED_PAGES = 280;

function getStorage(): Storage | null {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      return window.localStorage;
    }
    if (
      typeof globalThis !== "undefined" &&
      "localStorage" in globalThis &&
      globalThis.localStorage
    ) {
      return globalThis.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function readStorageMap(): Record<string, BookDossierRecord> {
  const storageKey = getUserScopedStorageKey(DOSSIER_STORAGE_KEY);
  if (!storageKey) return {};
  const storage = getStorage();
  if (!storage) return {};
  try {
    const raw = storage.getItem(storageKey);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    return parsed as Record<string, BookDossierRecord>;
  } catch {
    return {};
  }
}

function writeStorageMap(map: Record<string, BookDossierRecord>): void {
  const storageKey = getUserScopedStorageKey(DOSSIER_STORAGE_KEY);
  if (!storageKey) return;
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.setItem(storageKey, JSON.stringify(map));
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent(DOSSIER_EVENT));
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function getBookDossier(bookId: string): BookDossierRecord {
  const map = readStorageMap();
  return (
    map[bookId] ?? {
      bookId,
      updatedAt: new Date(0).toISOString(),
    }
  );
}

export function getAllBookDossiers(): Record<string, BookDossierRecord> {
  return readStorageMap();
}

export function updateBookDossier(
  bookId: string,
  patch: Partial<Omit<BookDossierRecord, "bookId" | "updatedAt">>
): BookDossierRecord {
  const map = readStorageMap();
  const current = map[bookId] ?? {
    bookId,
    updatedAt: new Date().toISOString(),
  };

  const next: BookDossierRecord = {
    ...current,
    ...patch,
    bookId,
    updatedAt: new Date().toISOString(),
  };

  if (next.rating !== undefined) {
    next.rating = Math.max(0, Math.min(5, Math.round(next.rating)));
  }
  if (next.pagesTotal !== undefined) {
    next.pagesTotal = Math.max(1, Math.min(10000, Math.round(next.pagesTotal)));
  }
  if (next.currentPage !== undefined) {
    const cap = next.pagesTotal ?? DEFAULT_ESTIMATED_PAGES;
    next.currentPage = Math.max(0, Math.min(cap, Math.round(next.currentPage)));
  }

  map[bookId] = next;
  writeStorageMap(map);
  return next;
}

export function resolveEffectiveStatus(
  remoteStatus: BookStatus | string | null | undefined,
  dossier?: BookDossierRecord | null
): ExtendedBookStatus {
  if (dossier?.dnf) return "dnf";
  if (remoteStatus === "completed" || remoteStatus === "plan_to_read" || remoteStatus === "reading") {
    return remoteStatus;
  }
  return "reading";
}

export function resolveTotalPages(dossier?: BookDossierRecord | null): number {
  if (dossier?.pagesTotal && Number.isFinite(dossier.pagesTotal) && dossier.pagesTotal > 0) {
    return Math.round(dossier.pagesTotal);
  }
  return DEFAULT_ESTIMATED_PAGES;
}

export function computeCurrentPage(
  progressPercentage: number,
  pagesTotal: number = DEFAULT_ESTIMATED_PAGES
): number {
  const safeTotal = Math.max(1, Math.round(pagesTotal));
  const clampedPct = Math.max(0, Math.min(100, Number.isFinite(progressPercentage) ? progressPercentage : 0));
  return Math.round((clampedPct / 100) * safeTotal);
}

export function bumpProgressByPages(
  currentProgressPct: number,
  deltaPages: number,
  pagesTotal: number = DEFAULT_ESTIMATED_PAGES
): { nextPage: number; nextProgressPct: number } {
  const safeTotal = Math.max(1, Math.round(pagesTotal));
  const currentPage = computeCurrentPage(currentProgressPct, safeTotal);
  const nextPage = Math.max(0, Math.min(safeTotal, currentPage + deltaPages));
  const nextProgressPct = Math.min(100, Math.round((nextPage / safeTotal) * 100));
  return { nextPage, nextProgressPct };
}

export function estimateMinutesRemaining(
  progressPercentage: number,
  pagesTotal: number = DEFAULT_ESTIMATED_PAGES,
  minutesPerPage: number = 1.4
): number {
  const safeTotal = Math.max(1, Math.round(pagesTotal));
  const clampedPct = Math.max(0, Math.min(100, Number.isFinite(progressPercentage) ? progressPercentage : 0));
  if (clampedPct >= 100) return 0;
  const remainingPages = Math.max(0, safeTotal - computeCurrentPage(clampedPct, safeTotal));
  return Math.max(1, Math.round(remainingPages * minutesPerPage));
}

export function formatEstimatedRemaining(minutes: number): string {
  if (minutes <= 0) return "Finished";
  if (minutes < 60) return `${minutes}m left`;
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return mins > 0 ? `${hours}h ${mins}m left` : `${hours}h left`;
}

export function subscribeBookDossiers(onChange: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handleStorage = (e: StorageEvent) => {
    if (e.key === getUserScopedStorageKey(DOSSIER_STORAGE_KEY) || e.key === null) onChange();
  };
  window.addEventListener("storage", handleStorage);
  window.addEventListener(DOSSIER_EVENT, onChange);
  window.addEventListener(LOCAL_USER_SCOPE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", handleStorage);
    window.removeEventListener(DOSSIER_EVENT, onChange);
    window.removeEventListener(LOCAL_USER_SCOPE_EVENT, onChange);
  };
}

export function getSeededCommunityNotes(bookTitle: string): BookReviewEntry[] {
  return [
    {
      id: "community-1",
      authorName: "Clara Vance",
      authorHandle: "@claravance",
      rating: 5,
      body: `The pacing in ${bookTitle || "this volume"} rewards slow, attentive evenings. Notice how recurring motifs anchor the middle chapters without rushing the prose.`,
      hasSpoiler: false,
      chapterLabel: "Chapters 1 to 4",
      createdAt: "2026-10-14T18:20:00.000Z",
    },
    {
      id: "community-2",
      authorName: "Julian Mercer",
      authorHandle: "@jmercer",
      rating: 4,
      body: "The final chapter reframes the opening epigraph completely, revealing that the narrator withheld the decisive letter until the very last conversation.",
      hasSpoiler: true,
      chapterLabel: "Final Chapter",
      createdAt: "2026-11-02T21:10:00.000Z",
    },
  ];
}

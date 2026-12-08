import {
  getUserScopedStorageKey,
  LOCAL_USER_SCOPE_EVENT,
} from "@/lib/local-user-scope";

export const PROFILE_STORAGE_KEY = "pageturn-reader-profile-v1";
export const PROFILE_UPDATED_EVENT = "pageturn:profile-updated";
export const MAX_PINNED_BOOKS = 5;

export interface PinnedQuote {
  id: string;
  text: string;
  bookTitle: string;
  author: string;
  note?: string;
  sourceHighlightId?: string;
  createdAt: string;
}

export interface ProfileIdentity {
  displayName: string;
  handle: string;
  bio: string;
  favoriteGenre: string;
}

export interface ReaderProfileState extends ProfileIdentity {
  pinnedBookIds: string[];
  pinnedQuotes: PinnedQuote[];
  updatedAt: string;
}

export interface PinQuoteInput {
  id?: string;
  text: string;
  bookTitle: string;
  author?: string;
  note?: string;
  sourceHighlightId?: string;
  createdAt?: string;
}

type ProfileListener = (state: ReaderProfileState) => void;

const SERVER_PROFILE_STATE: ReaderProfileState = {
  displayName: "",
  handle: "",
  bio: "",
  favoriteGenre: "",
  pinnedBookIds: [],
  pinnedQuotes: [],
  updatedAt: "1970-01-01T00:00:00.000Z",
};

const listeners = new Set<ProfileListener>();
let cachedRaw: string | null = null;
let cachedState: ReaderProfileState | null = null;
let cachedStorageKey: string | null = null;
let isEmittingCustomEvent = false;
let quoteCounter = 0;

function getStorage(): Storage | null {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      return window.localStorage;
    }
    if (typeof globalThis !== "undefined" && "localStorage" in globalThis && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function createEmptyState(): ReaderProfileState {
  return {
    displayName: "",
    handle: "",
    bio: "",
    favoriteGenre: "",
    pinnedBookIds: [],
    pinnedQuotes: [],
    updatedAt: SERVER_PROFILE_STATE.updatedAt,
  };
}

function cloneState(state: ReaderProfileState): ReaderProfileState {
  return {
    displayName: state.displayName,
    handle: state.handle,
    bio: state.bio,
    favoriteGenre: state.favoriteGenre,
    pinnedBookIds: [...state.pinnedBookIds],
    pinnedQuotes: state.pinnedQuotes.map((quote) => ({ ...quote })),
    updatedAt: state.updatedAt,
  };
}

function sanitizeHandle(value: string): string {
  return value.trim().replace(/^@+/, "").replace(/\s+/g, "").slice(0, 40);
}

function sanitizeBookIds(ids: unknown): string[] {
  if (!Array.isArray(ids)) return [];
  const seen = new Set<string>();
  const clean: string[] = [];

  for (const item of ids) {
    if (typeof item !== "string") continue;
    const trimmed = item.trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    clean.push(trimmed);
    if (clean.length >= MAX_PINNED_BOOKS) break;
  }

  return clean;
}

function sanitizeQuote(raw: unknown): PinnedQuote | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const candidate = raw as Record<string, unknown>;
  const id = typeof candidate.id === "string" ? candidate.id.trim() : "";
  const text = typeof candidate.text === "string" ? candidate.text.trim() : "";
  if (!id || !text) return null;

  const bookTitle =
    typeof candidate.bookTitle === "string" && candidate.bookTitle.trim()
      ? candidate.bookTitle.trim()
      : "Untitled Book";
  const author =
    typeof candidate.author === "string" && candidate.author.trim()
      ? candidate.author.trim()
      : "Unknown Author";
  const note =
    typeof candidate.note === "string" && candidate.note.trim()
      ? candidate.note.trim()
      : undefined;
  const sourceHighlightId =
    typeof candidate.sourceHighlightId === "string" && candidate.sourceHighlightId.trim()
      ? candidate.sourceHighlightId.trim()
      : undefined;
  const createdAt =
    typeof candidate.createdAt === "string" && candidate.createdAt.trim()
      ? candidate.createdAt.trim()
      : new Date(0).toISOString();

  return {
    id,
    text,
    bookTitle,
    author,
    ...(note ? { note } : {}),
    ...(sourceHighlightId ? { sourceHighlightId } : {}),
    createdAt,
  };
}

function normalizeParsedState(raw: unknown): ReaderProfileState | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;

  const seenQuoteIds = new Set<string>();
  const pinnedQuotes: PinnedQuote[] = [];
  if (Array.isArray(obj.pinnedQuotes)) {
    for (const entry of obj.pinnedQuotes) {
      const normalized = sanitizeQuote(entry);
      if (!normalized || seenQuoteIds.has(normalized.id)) continue;
      seenQuoteIds.add(normalized.id);
      pinnedQuotes.push(normalized);
    }
  }

  return {
    displayName: typeof obj.displayName === "string" ? obj.displayName.trim().slice(0, 80) : "",
    handle: typeof obj.handle === "string" ? sanitizeHandle(obj.handle) : "",
    bio: typeof obj.bio === "string" ? obj.bio.trim().slice(0, 320) : "",
    favoriteGenre:
      typeof obj.favoriteGenre === "string" ? obj.favoriteGenre.trim().slice(0, 60) : "",
    pinnedBookIds: sanitizeBookIds(obj.pinnedBookIds),
    pinnedQuotes,
    updatedAt:
      typeof obj.updatedAt === "string" && obj.updatedAt.trim()
        ? obj.updatedAt.trim()
        : SERVER_PROFILE_STATE.updatedAt,
  };
}

function nextQuoteId(): string {
  if (typeof globalThis.crypto !== "undefined" && typeof globalThis.crypto.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }
  quoteCounter += 1;
  return `quote-${Date.now()}-${quoteCounter}`;
}

function notifySubscribers(state: ReaderProfileState): void {
  for (const listener of listeners) {
    listener(state);
  }

  if (typeof window !== "undefined") {
    isEmittingCustomEvent = true;
    try {
      window.dispatchEvent(new CustomEvent(PROFILE_UPDATED_EVENT, { detail: state }));
    } finally {
      isEmittingCustomEvent = false;
    }
  }
}

function persistState(next: ReaderProfileState): ReaderProfileState {
  const normalized: ReaderProfileState = {
    ...cloneState(next),
    pinnedBookIds: sanitizeBookIds(next.pinnedBookIds),
    updatedAt: new Date().toISOString(),
  };

  const serialized = JSON.stringify(normalized);
  cachedRaw = serialized;
  cachedState = normalized;

  const storageKey = getUserScopedStorageKey(PROFILE_STORAGE_KEY);
  cachedStorageKey = storageKey;
  const storage = getStorage();
  if (storage && storageKey) {
    try {
      storage.setItem(storageKey, serialized);
    } catch {
      // Ignore storage quota errors
    }
  }

  notifySubscribers(normalized);
  return normalized;
}

export function getServerProfileState(): ReaderProfileState {
  return SERVER_PROFILE_STATE;
}

export function getProfileState(): ReaderProfileState {
  const storageKey = getUserScopedStorageKey(PROFILE_STORAGE_KEY);
  if (!storageKey) {
    // Without a signed-in scope there is no storage key. Return a cached
    // empty snapshot so useSyncExternalStore sees a stable reference.
    if (cachedStorageKey !== null || cachedState === null) {
      cachedStorageKey = null;
      cachedRaw = null;
      cachedState = createEmptyState();
    }
    return cachedState;
  }
  if (cachedStorageKey !== storageKey) {
    cachedStorageKey = storageKey;
    cachedRaw = null;
    cachedState = null;
  }

  const storage = getStorage();
  if (storage) {
    try {
      const raw = storage.getItem(storageKey);
      if (raw === null) {
        if (cachedRaw !== null || cachedState === null) {
          cachedRaw = null;
          cachedState = createEmptyState();
        }
        return cachedState;
      }

      if (raw === cachedRaw && cachedState !== null) {
        return cachedState;
      }

      const parsed = normalizeParsedState(JSON.parse(raw));
      if (parsed) {
        cachedRaw = raw;
        cachedState = parsed;
        return cachedState;
      }
    } catch {
      // Fall through to clean state when stored JSON is malformed
    }
  }

  if (cachedState === null || cachedRaw !== null) {
    cachedRaw = null;
    cachedState = createEmptyState();
  }
  return cachedState;
}

export function resetProfileState(): ReaderProfileState {
  const fresh = createEmptyState();
  cachedRaw = null;
  cachedState = fresh;

  const storageKey = getUserScopedStorageKey(PROFILE_STORAGE_KEY);
  cachedStorageKey = storageKey;
  const storage = getStorage();
  if (storage && storageKey) {
    try {
      storage.removeItem(storageKey);
    } catch {
      // Ignore storage errors
    }
  }

  notifySubscribers(fresh);
  return fresh;
}

export function hydrateProfileState(
  patch: Partial<ReaderProfileState>
): ReaderProfileState {
  const current = getProfileState();
  return persistState({
    ...current,
    ...patch,
    pinnedBookIds: patch.pinnedBookIds
      ? sanitizeBookIds(patch.pinnedBookIds)
      : current.pinnedBookIds,
    pinnedQuotes: patch.pinnedQuotes ?? current.pinnedQuotes,
  });
}

export function updateProfileIdentity(
  patch: Partial<ProfileIdentity>
): ReaderProfileState {
  const current = getProfileState();

  const nextState: ReaderProfileState = {
    ...current,
    displayName:
      patch.displayName !== undefined
        ? patch.displayName.trim().slice(0, 80)
        : current.displayName,
    handle:
      patch.handle !== undefined
        ? sanitizeHandle(patch.handle)
        : current.handle,
    bio: patch.bio !== undefined ? patch.bio.trim().slice(0, 320) : current.bio,
    favoriteGenre:
      patch.favoriteGenre !== undefined
        ? patch.favoriteGenre.trim().slice(0, 60)
        : current.favoriteGenre,
  };

  return persistState(nextState);
}

export function pinBookToTopFive(bookId: string): ReaderProfileState {
  const cleanId = typeof bookId === "string" ? bookId.trim() : "";
  const current = getProfileState();
  if (!cleanId) return current;
  if (current.pinnedBookIds.includes(cleanId)) return current;
  if (current.pinnedBookIds.length >= MAX_PINNED_BOOKS) return current;

  return persistState({
    ...current,
    pinnedBookIds: [...current.pinnedBookIds, cleanId],
  });
}

export function unpinBookFromTopFive(bookId: string): ReaderProfileState {
  const cleanId = typeof bookId === "string" ? bookId.trim() : "";
  const current = getProfileState();
  if (!cleanId) return current;

  const nextIds = current.pinnedBookIds.filter((id) => id !== cleanId);
  if (nextIds.length === current.pinnedBookIds.length) return current;

  return persistState({
    ...current,
    pinnedBookIds: nextIds,
  });
}

export function movePinnedBook(bookId: string, direction: -1 | 1): ReaderProfileState {
  const cleanId = typeof bookId === "string" ? bookId.trim() : "";
  const current = getProfileState();
  const index = current.pinnedBookIds.indexOf(cleanId);
  if (index === -1) return current;

  const targetIndex = index + direction;
  if (targetIndex < 0 || targetIndex >= current.pinnedBookIds.length) {
    return current;
  }

  const nextIds = [...current.pinnedBookIds];
  const [moved] = nextIds.splice(index, 1);
  nextIds.splice(targetIndex, 0, moved);

  return persistState({
    ...current,
    pinnedBookIds: nextIds,
  });
}

export function setTopFiveBookIds(ids: string[]): ReaderProfileState {
  const current = getProfileState();
  const nextIds = sanitizeBookIds(ids);

  return persistState({
    ...current,
    pinnedBookIds: nextIds,
  });
}

export function pinQuote(input: PinQuoteInput): ReaderProfileState {
  const current = getProfileState();
  const text = typeof input.text === "string" ? input.text.trim() : "";
  if (!text) return current;

  const bookTitle =
    typeof input.bookTitle === "string" && input.bookTitle.trim()
      ? input.bookTitle.trim()
      : "Untitled Book";
  const author =
    typeof input.author === "string" && input.author.trim()
      ? input.author.trim()
      : "Unknown Author";
  const note =
    typeof input.note === "string" && input.note.trim() ? input.note.trim() : undefined;
  const sourceHighlightId =
    typeof input.sourceHighlightId === "string" && input.sourceHighlightId.trim()
      ? input.sourceHighlightId.trim()
      : undefined;

  if (
    sourceHighlightId &&
    current.pinnedQuotes.some((quote) => quote.sourceHighlightId === sourceHighlightId)
  ) {
    return current;
  }

  const normalizedText = text.toLowerCase();
  const normalizedTitle = bookTitle.toLowerCase();
  if (
    current.pinnedQuotes.some(
      (quote) =>
        quote.text.toLowerCase() === normalizedText &&
        quote.bookTitle.toLowerCase() === normalizedTitle
    )
  ) {
    return current;
  }

  const candidateId =
    typeof input.id === "string" && input.id.trim() ? input.id.trim() : nextQuoteId();
  if (current.pinnedQuotes.some((quote) => quote.id === candidateId)) {
    return current;
  }

  const createdQuote: PinnedQuote = {
    id: candidateId,
    text,
    bookTitle,
    author,
    ...(note ? { note } : {}),
    ...(sourceHighlightId ? { sourceHighlightId } : {}),
    createdAt:
      typeof input.createdAt === "string" && input.createdAt.trim()
        ? input.createdAt.trim()
        : new Date().toISOString(),
  };

  return persistState({
    ...current,
    pinnedQuotes: [createdQuote, ...current.pinnedQuotes],
  });
}

export function unpinQuote(id: string): ReaderProfileState {
  const cleanId = typeof id === "string" ? id.trim() : "";
  const current = getProfileState();
  if (!cleanId) return current;

  const nextQuotes = current.pinnedQuotes.filter((quote) => quote.id !== cleanId);
  if (nextQuotes.length === current.pinnedQuotes.length) return current;

  return persistState({
    ...current,
    pinnedQuotes: nextQuotes,
  });
}

export function subscribeProfileState(cb: ProfileListener): () => void {
  listeners.add(cb);

  if (typeof window === "undefined") {
    return () => {
      listeners.delete(cb);
    };
  }

  const handleStorage = (event: StorageEvent) => {
    if (event.key === getUserScopedStorageKey(PROFILE_STORAGE_KEY) || event.key === null) {
      cachedRaw = null;
      cachedState = null;
      cb(getProfileState());
    }
  };

  const handleScopeChange = () => {
    cachedRaw = null;
    cachedState = null;
    cachedStorageKey = getUserScopedStorageKey(PROFILE_STORAGE_KEY);
    cb(getProfileState());
  };

  const handleCustomEvent = () => {
    if (!isEmittingCustomEvent) {
      cb(getProfileState());
    }
  };

  window.addEventListener("storage", handleStorage);
  window.addEventListener(PROFILE_UPDATED_EVENT, handleCustomEvent);
  window.addEventListener(LOCAL_USER_SCOPE_EVENT, handleScopeChange);

  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", handleStorage);
    window.removeEventListener(PROFILE_UPDATED_EVENT, handleCustomEvent);
    window.removeEventListener(LOCAL_USER_SCOPE_EVENT, handleScopeChange);
  };
}

import {
  DEFAULT_YEARLY_BOOK_GOAL,
  YEARLY_GOAL_STORAGE_KEY,
} from "@/lib/chronicle-helpers";
import {
  getUserScopedStorageKey,
  LOCAL_USER_SCOPE_EVENT,
} from "@/lib/local-user-scope";

export const YEARLY_GOAL_UPDATED_EVENT = "pageturn:yearly-goal-updated";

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

export function getStoredYearlyGoal(): number {
  const storageKey = getUserScopedStorageKey(YEARLY_GOAL_STORAGE_KEY);
  if (!storageKey) return DEFAULT_YEARLY_BOOK_GOAL;
  const storage = getStorage();
  if (!storage) return DEFAULT_YEARLY_BOOK_GOAL;

  try {
    const raw = storage.getItem(storageKey);
    if (!raw) return DEFAULT_YEARLY_BOOK_GOAL;
    const parsed = Number(raw);
    if (Number.isFinite(parsed) && parsed >= 1 && parsed <= 365) {
      return Math.round(parsed);
    }
  } catch {
    // Ignore storage read errors
  }
  return DEFAULT_YEARLY_BOOK_GOAL;
}

export function saveStoredYearlyGoal(goal: number): number {
  const safe = Math.max(
    1,
    Math.min(365, Math.round(goal) || DEFAULT_YEARLY_BOOK_GOAL)
  );
  const storageKey = getUserScopedStorageKey(YEARLY_GOAL_STORAGE_KEY);
  const storage = getStorage();
  if (storage && storageKey) {
    try {
      storage.setItem(storageKey, String(safe));
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent(YEARLY_GOAL_UPDATED_EVENT));
      }
    } catch {
      // Ignore storage write errors
    }
  }
  return safe;
}

export function hydrateStoredYearlyGoal(goal: number): number {
  return saveStoredYearlyGoal(goal);
}

export function subscribeStoredYearlyGoal(onStoreChange: () => void): () => void {
  if (typeof window === "undefined") return () => {};

  const handleStorage = (event: StorageEvent) => {
    if (
      event.key === getUserScopedStorageKey(YEARLY_GOAL_STORAGE_KEY) ||
      event.key === null
    ) {
      onStoreChange();
    }
  };

  window.addEventListener("storage", handleStorage);
  window.addEventListener(YEARLY_GOAL_UPDATED_EVENT, onStoreChange);
  window.addEventListener(LOCAL_USER_SCOPE_EVENT, onStoreChange);

  return () => {
    window.removeEventListener("storage", handleStorage);
    window.removeEventListener(YEARLY_GOAL_UPDATED_EVENT, onStoreChange);
    window.removeEventListener(LOCAL_USER_SCOPE_EVENT, onStoreChange);
  };
}

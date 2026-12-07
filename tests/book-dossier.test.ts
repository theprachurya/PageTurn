import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  getUserScopedStorageKey,
  setLocalUserScope,
} from "../src/lib/local-user-scope";
import {
  DOSSIER_STORAGE_KEY,
  bumpProgressByPages,
  computeCurrentPage,
  estimateMinutesRemaining,
  formatEstimatedRemaining,
  getBookDossier,
  resolveEffectiveStatus,
  updateBookDossier,
} from "../src/lib/book-dossier";

function createMockStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, String(value));
    },
  };
}

describe("Book Dossier helpers", () => {
  it("computes page numbers and bumps progress by pages accurately", () => {
    assert.equal(computeCurrentPage(50, 300), 150);
    const bumped = bumpProgressByPages(50, 10, 200);
    assert.equal(bumped.nextPage, 110);
    assert.equal(bumped.nextProgressPct, 55);

    const capped = bumpProgressByPages(98, 25, 200);
    assert.equal(capped.nextPage, 200);
    assert.equal(capped.nextProgressPct, 100);
  });

  it("estimates remaining reading time and formats durations", () => {
    assert.equal(estimateMinutesRemaining(100, 250), 0);
    assert.equal(formatEstimatedRemaining(0), "Finished");
    assert.equal(formatEstimatedRemaining(45), "45m left");
    assert.equal(formatEstimatedRemaining(135), "2h 15m left");
  });

  it("resolves DNF override cleanly over remote status", () => {
    assert.equal(resolveEffectiveStatus("reading", { bookId: "1", dnf: true, updatedAt: "" }), "dnf");
    assert.equal(resolveEffectiveStatus("completed", { bookId: "1", dnf: false, updatedAt: "" }), "completed");
    assert.equal(resolveEffectiveStatus(null, null), "reading");
  });

  it("keeps local ratings and reading notes separate for each signed-in user", () => {
    const originalLocalStorage = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
    const storage = createMockStorage();
    Object.defineProperty(globalThis, "localStorage", {
      value: storage,
      configurable: true,
      writable: true,
    });

    try {
      setLocalUserScope("dossier-user-one");
      updateBookDossier("book-1", { rating: 5 });
      const userOneKey = getUserScopedStorageKey(DOSSIER_STORAGE_KEY);
      assert.ok(userOneKey);
      assert.ok(storage.getItem(userOneKey));

      setLocalUserScope("dossier-user-two");
      assert.equal(getBookDossier("book-1").rating, undefined);
      updateBookDossier("book-1", { rating: 2 });

      setLocalUserScope("dossier-user-one");
      assert.equal(getBookDossier("book-1").rating, 5);
    } finally {
      setLocalUserScope(null);
      if (originalLocalStorage) {
        Object.defineProperty(globalThis, "localStorage", originalLocalStorage);
      } else {
        Reflect.deleteProperty(globalThis, "localStorage");
      }
    }
  });
});

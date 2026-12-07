import { afterEach, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  getUserScopedStorageKey,
  setLocalUserScope,
} from "../src/lib/local-user-scope";
import {
  MAX_PINNED_BOOKS,
  PROFILE_STORAGE_KEY,
  getProfileState,
  movePinnedBook,
  pinBookToTopFive,
  pinQuote,
  resetProfileState,
  setTopFiveBookIds,
  subscribeProfileState,
  unpinBookFromTopFive,
  unpinQuote,
  updateProfileIdentity,
  type ReaderProfileState,
} from "../src/lib/profile-store";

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
      return map.has(key) ? (map.get(key) ?? null) : null;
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

describe("Profile Store (Reader's Study)", () => {
  const originalLocalStorage = Object.getOwnPropertyDescriptor(
    globalThis,
    "localStorage"
  );
  let mockStorage: Storage;

  beforeEach(() => {
    setLocalUserScope("profile-test-user");
    mockStorage = createMockStorage();
    Object.defineProperty(globalThis, "localStorage", {
      value: mockStorage,
      configurable: true,
      writable: true,
    });
    resetProfileState();
  });

  afterEach(() => {
    resetProfileState();
    setLocalUserScope(null);
    if (originalLocalStorage) {
      Object.defineProperty(globalThis, "localStorage", originalLocalStorage);
    } else {
      Reflect.deleteProperty(globalThis, "localStorage");
    }
  });

  it("updates reader identity fields and normalizes handles in localStorage", () => {
    const initial = getProfileState();
    assert.equal(initial.displayName, "");
    assert.deepEqual(initial.pinnedBookIds, []);
    assert.deepEqual(initial.pinnedQuotes, []);

    const updated = updateProfileIdentity({
      displayName: "  Clara Vance  ",
      handle: "  @@claravance  ",
      bio: "  Slow fiction, coastal essays, and penciled margins.  ",
      favoriteGenre: "  Literary Fiction  ",
    });

    assert.equal(updated.displayName, "Clara Vance");
    assert.equal(updated.handle, "claravance");
    assert.equal(updated.bio, "Slow fiction, coastal essays, and penciled margins.");
    assert.equal(updated.favoriteGenre, "Literary Fiction");

    const storageKey = getUserScopedStorageKey(PROFILE_STORAGE_KEY);
    assert.ok(storageKey);
    const persistedRaw = mockStorage.getItem(storageKey);
    assert.ok(persistedRaw);
    const persisted = JSON.parse(persistedRaw) as ReaderProfileState;
    assert.equal(persisted.displayName, "Clara Vance");
    assert.equal(persisted.handle, "claravance");
  });

  it("returns a stable empty snapshot before a signed-in scope is available", () => {
    setLocalUserScope(null);
    const first = getProfileState();
    const second = getProfileState();

    assert.equal(first, second);
    assert.deepEqual(first.pinnedBookIds, []);
    assert.deepEqual(first.pinnedQuotes, []);
  });

  it("pins up to 5 books, deduplicates entries, and enforces the cap", () => {
    pinBookToTopFive("book-1");
    pinBookToTopFive("book-2");
    pinBookToTopFive("book-2"); // duplicate should be ignored
    pinBookToTopFive("  "); // blank should be ignored
    pinBookToTopFive("book-3");
    pinBookToTopFive("book-4");
    const fifth = pinBookToTopFive("book-5");

    assert.equal(fifth.pinnedBookIds.length, MAX_PINNED_BOOKS);
    assert.deepEqual(fifth.pinnedBookIds, [
      "book-1",
      "book-2",
      "book-3",
      "book-4",
      "book-5",
    ]);

    const overflowAttempt = pinBookToTopFive("book-6");
    assert.deepEqual(overflowAttempt.pinnedBookIds, [
      "book-1",
      "book-2",
      "book-3",
      "book-4",
      "book-5",
    ]);
  });

  it("sets Top 5 ids with deduplication and cap, and supports unpinning", () => {
    const setResult = setTopFiveBookIds([
      "book-a",
      "book-b",
      "book-a",
      " ",
      "book-c",
      "book-d",
      "book-e",
      "book-f",
    ]);

    assert.deepEqual(setResult.pinnedBookIds, [
      "book-a",
      "book-b",
      "book-c",
      "book-d",
      "book-e",
    ]);

    const afterUnpin = unpinBookFromTopFive("book-c");
    assert.deepEqual(afterUnpin.pinnedBookIds, [
      "book-a",
      "book-b",
      "book-d",
      "book-e",
    ]);

    const unchanged = unpinBookFromTopFive("non-existent");
    assert.deepEqual(unchanged.pinnedBookIds, [
      "book-a",
      "book-b",
      "book-d",
      "book-e",
    ]);
  });

  it("reorders pinned books cleanly and ignores out-of-bounds moves", () => {
    setTopFiveBookIds(["b1", "b2", "b3"]);

    // Moving first item up should be a no-op
    assert.deepEqual(movePinnedBook("b1", -1).pinnedBookIds, ["b1", "b2", "b3"]);
    // Moving last item down should be a no-op
    assert.deepEqual(movePinnedBook("b3", 1).pinnedBookIds, ["b1", "b2", "b3"]);
    // Unknown book should be a no-op
    assert.deepEqual(movePinnedBook("b9", 1).pinnedBookIds, ["b1", "b2", "b3"]);

    const movedUp = movePinnedBook("b3", -1);
    assert.deepEqual(movedUp.pinnedBookIds, ["b1", "b3", "b2"]);

    const movedDown = movePinnedBook("b1", 1);
    assert.deepEqual(movedDown.pinnedBookIds, ["b3", "b1", "b2"]);
  });

  it("pins, deduplicates, and unpins quotes", () => {
    const blankAttempt = pinQuote({
      text: "   ",
      bookTitle: "Invisible Cities",
      author: "Italo Calvino",
    });
    assert.equal(blankAttempt.pinnedQuotes.length, 0);

    const afterCustom = pinQuote({
      id: "q-1",
      text: "Cities, like dreams, are made of desires and fears.",
      bookTitle: "Invisible Cities",
      author: "Italo Calvino",
      note: "Opening dialogue",
    });
    assert.equal(afterCustom.pinnedQuotes.length, 1);
    assert.equal(afterCustom.pinnedQuotes[0].id, "q-1");
    assert.equal(afterCustom.pinnedQuotes[0].note, "Opening dialogue");

    // Duplicate text + bookTitle should not create a second card
    const dupTextAttempt = pinQuote({
      text: "  cities, like dreams, are made of desires and fears. ",
      bookTitle: "invisible cities",
      author: "Italo Calvino",
    });
    assert.equal(dupTextAttempt.pinnedQuotes.length, 1);

    const afterHighlight = pinQuote({
      id: "q-2",
      text: "To read is to voyage through another mind's winter.",
      bookTitle: "The Snow Leopard",
      author: "Peter Matthiessen",
      sourceHighlightId: "hl-42",
    });
    assert.equal(afterHighlight.pinnedQuotes.length, 2);
    assert.equal(afterHighlight.pinnedQuotes[0].id, "q-2");

    // Duplicate sourceHighlightId should not create a second card
    const dupHighlightAttempt = pinQuote({
      text: "Different wording",
      bookTitle: "The Snow Leopard",
      author: "Peter Matthiessen",
      sourceHighlightId: "hl-42",
    });
    assert.equal(dupHighlightAttempt.pinnedQuotes.length, 2);

    const afterUnpin = unpinQuote("q-1");
    assert.equal(afterUnpin.pinnedQuotes.length, 1);
    assert.equal(afterUnpin.pinnedQuotes[0].id, "q-2");
  });

  it("notifies subscribers on updates and recovers from malformed JSON", () => {
    const observedNames: string[] = [];
    const unsubscribe = subscribeProfileState((state) => {
      observedNames.push(state.displayName);
    });

    updateProfileIdentity({ displayName: "Ada" });
    updateProfileIdentity({ displayName: "Julian" });
    unsubscribe();
    updateProfileIdentity({ displayName: "Ignored" });

    assert.deepEqual(observedNames, ["Ada", "Julian"]);

    // Malformed JSON recovery
    const storageKey = getUserScopedStorageKey(PROFILE_STORAGE_KEY);
    assert.ok(storageKey);
    mockStorage.setItem(storageKey, "{not valid json");
    resetProfileState();
    mockStorage.setItem(storageKey, "{not valid json");
    const recovered = getProfileState();
    assert.equal(recovered.displayName, "");
    assert.deepEqual(recovered.pinnedBookIds, []);
  });

  it("keeps saved profile details separate for each signed-in user", () => {
    updateProfileIdentity({ displayName: "Reader One" });

    setLocalUserScope("profile-test-user-two");
    assert.equal(getProfileState().displayName, "");
    updateProfileIdentity({ displayName: "Reader Two" });

    setLocalUserScope("profile-test-user");
    assert.equal(getProfileState().displayName, "Reader One");
    setLocalUserScope("profile-test-user-two");
    assert.equal(getProfileState().displayName, "Reader Two");
  });
});

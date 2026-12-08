import { afterEach, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  getUserScopedStorageKey,
  setLocalUserScope,
} from "../src/lib/local-user-scope";
import {
  CLUBS_STORAGE_KEY,
  CURRENT_MEMBER_ID,
  addClubThread,
  addThreadComment,
  createBookClub,
  deleteBookClub,
  getClubMilestoneProgress,
  getClubsState,
  hydrateClubsState,
  isCommentSpoilerProtected,
  resetClubsState,
  subscribeClubsState,
  toggleActivityLike,
  toggleClubMembership,
  toggleClubMilestone,
  updateClubProgressChapter,
} from "../src/lib/clubs-store";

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

describe("Clubs Store (The Salon)", () => {
  const originalLocalStorage = Object.getOwnPropertyDescriptor(
    globalThis,
    "localStorage"
  );
  let mockStorage: Storage;

  beforeEach(() => {
    setLocalUserScope("clubs-test-user");
    mockStorage = createMockStorage();
    Object.defineProperty(globalThis, "localStorage", {
      value: mockStorage,
      configurable: true,
      writable: true,
    });
    resetClubsState();
  });

  afterEach(() => {
    resetClubsState();
    setLocalUserScope(null);
    if (originalLocalStorage) {
      Object.defineProperty(globalThis, "localStorage", originalLocalStorage);
    } else {
      Reflect.deleteProperty(globalThis, "localStorage");
    }
  });

  it("starts with an empty clubs list and empty activity feed with zero placeholders", () => {
    const state = getClubsState();
    assert.equal(state.clubs.length, 0);
    assert.equal(state.activities.length, 0);
  });

  it("returns a stable empty snapshot before a signed-in scope is available", () => {
    setLocalUserScope(null);
    const first = getClubsState();
    const second = getClubsState();

    assert.equal(first, second);
    assert.equal(first.clubs.length, 0);
    assert.equal(first.activities.length, 0);
  });

  it("strips legacy placeholder clubs and fake friends from stored localStorage", () => {
    const storageKey = getUserScopedStorageKey(CLUBS_STORAGE_KEY);
    assert.ok(storageKey);

    mockStorage.setItem(
      storageKey,
      JSON.stringify({
        clubs: [
          {
            id: "club-slow-fiction",
            name: "Placeholder Club",
            tagline: "Seeded",
            bookTitle: "Fake",
            bookAuthor: "Clara Vance",
            memberCount: 10,
            joined: true,
            userCurrentChapter: 2,
            totalChapters: 10,
            nextMeetingLabel: "Sun",
            milestones: [],
            threads: [],
          },
          {
            id: "user-created-club",
            name: "Frankenstein Close Read",
            tagline: "Genuine buddy read",
            bookTitle: "Frankenstein",
            bookAuthor: "Mary Shelley",
            memberCount: 2,
            joined: true,
            userCurrentChapter: 1,
            totalChapters: 24,
            nextMeetingLabel: "Fri",
            milestones: [],
            threads: [],
          },
        ],
        activities: [
          {
            id: "act-1",
            friendName: "Clara Vance",
            friendHandle: "@claravance",
            actionType: "finished",
            bookTitle: "Piranesi",
            bookAuthor: "Susanna Clarke",
            createdAt: "2026-01-01T00:00:00.000Z",
          },
        ],
      })
    );

    const migrated = getClubsState();
    assert.equal(migrated.clubs.length, 1);
    assert.equal(migrated.clubs[0].id, "user-created-club");
    assert.equal(migrated.activities.length, 0);
  });

  it("toggles club membership cleanly down to 0 members and persists in localStorage", () => {
    const created = createBookClub({
      name: "Walden Reading Circle",
      bookTitle: "Walden",
      bookAuthor: "Henry David Thoreau",
      totalChapters: 18,
    });
    assert.equal(created.joined, true);
    assert.equal(created.memberCount, 1);

    const leftState = toggleClubMembership(created.id);
    const updatedAfterLeave = leftState.clubs.find((club) => club.id === created.id);
    assert.ok(updatedAfterLeave);
    assert.equal(updatedAfterLeave.joined, false);
    assert.equal(updatedAfterLeave.memberCount, 0);

    const storageKey = getUserScopedStorageKey(CLUBS_STORAGE_KEY);
    assert.ok(storageKey);
    const persistedRaw = mockStorage.getItem(storageKey);
    assert.ok(persistedRaw);
    const persisted = JSON.parse(persistedRaw) as typeof leftState;
    assert.equal(
      persisted.clubs.find((club) => club.id === created.id)?.joined,
      false
    );

    const rejoinedState = toggleClubMembership(created.id);
    const updatedAfterRejoin = rejoinedState.clubs.find((club) => club.id === created.id);
    assert.ok(updatedAfterRejoin);
    assert.equal(updatedAfterRejoin.joined, true);
    assert.equal(updatedAfterRejoin.memberCount, 1);
  });

  it("toggles synchronized milestones and updates progress counts", () => {
    const club = createBookClub({
      name: "Persuasion Autumn Circle",
      bookTitle: "Persuasion",
      bookAuthor: "Jane Austen",
      totalChapters: 24,
    });
    const targetMilestone = club.milestones[0];
    assert.ok(targetMilestone);

    const beforeProgress = getClubMilestoneProgress(club);
    const afterAddState = toggleClubMilestone(club.id, targetMilestone.id);
    const updatedClub = afterAddState.clubs.find((c) => c.id === club.id);
    assert.ok(updatedClub);
    const afterAddProgress = getClubMilestoneProgress(updatedClub);

    assert.equal(afterAddProgress.completedCount, beforeProgress.completedCount + 1);
    assert.ok(
      updatedClub.milestones
        .find((ms) => ms.id === targetMilestone.id)
        ?.completedByMemberIds.includes(CURRENT_MEMBER_ID)
    );

    const afterRemoveState = toggleClubMilestone(club.id, targetMilestone.id);
    const revertedClub = afterRemoveState.clubs.find((c) => c.id === club.id);
    assert.ok(revertedClub);
    assert.equal(
      getClubMilestoneProgress(revertedClub).completedCount,
      beforeProgress.completedCount
    );
  });

  it("clamps chapter checkpoint updates and enforces spoiler protection rules", () => {
    const club = createBookClub({
      name: "Meditations Weekly",
      bookTitle: "Meditations",
      bookAuthor: "Marcus Aurelius",
      totalChapters: 12,
    });

    const clampedHigh = updateClubProgressChapter(club.id, 999);
    assert.equal(
      clampedHigh.clubs.find((c) => c.id === club.id)?.userCurrentChapter,
      club.totalChapters
    );

    const clampedLow = updateClubProgressChapter(club.id, -5);
    assert.equal(
      clampedLow.clubs.find((c) => c.id === club.id)?.userCurrentChapter,
      0
    );

    assert.equal(
      isCommentSpoilerProtected({ hasSpoiler: false, chapterNumber: 5 }, 3),
      true
    );
    assert.equal(
      isCommentSpoilerProtected({ hasSpoiler: false, chapterNumber: 3 }, 3),
      false
    );
    assert.equal(
      isCommentSpoilerProtected({ hasSpoiler: true, chapterNumber: 1 }, 5),
      true
    );
  });

  it("creates and deletes buddy read clubs cleanly", () => {
    const created = createBookClub({
      name: "Autumn Essays Circle",
      tagline: "Slow weekend notes",
      bookTitle: "The Dead",
      bookAuthor: "James Joyce",
      linkedBookId: "vault-book-42",
      totalChapters: 9,
      nextMeetingLabel: "Saturday, 17:00 UTC",
    });

    assert.equal(created.name, "Autumn Essays Circle");
    assert.equal(created.linkedBookId, "vault-book-42");
    assert.equal(created.joined, true);
    assert.equal(created.memberCount, 1);
    assert.equal(created.milestones.length, 3);

    const state = getClubsState();
    assert.equal(state.clubs[0].id, created.id);
    assert.equal(state.clubs.length, 1);

    const afterDelete = deleteBookClub(created.id);
    assert.equal(afterDelete.clubs.length, 0);
  });

  it("adds threads and spoiler-tagged comments and rejects blank submissions", () => {
    const club = createBookClub({
      name: "Frankenstein Study",
      bookTitle: "Frankenstein",
      bookAuthor: "Mary Shelley",
      totalChapters: 24,
    });

    const rejectedThread = addClubThread(club.id, {
      title: "   ",
      chapterNumber: 2,
    });
    assert.equal(rejectedThread, null);

    const createdThread = addClubThread(club.id, {
      title: "Walton frame narrative",
      chapterNumber: 5,
      pageNumber: 118,
      authorName: "Reader One",
      authorHandle: "@readerone",
      initialBody: "Opening thoughts on the arctic letters.",
      hasSpoiler: false,
    });
    assert.ok(createdThread);
    assert.equal(createdThread.comments.length, 1);

    const rejectedComment = addThreadComment(club.id, createdThread.id, {
      chapterNumber: 6,
      hasSpoiler: true,
      body: "   ",
    });
    assert.equal(rejectedComment, null);

    const spoilerComment = addThreadComment(club.id, createdThread.id, {
      authorName: "Reader One",
      authorHandle: "@readerone",
      chapterNumber: 8,
      pageNumber: 221,
      hasSpoiler: true,
      body: "Major callback to the opening letter sequence.",
    });
    assert.ok(spoilerComment);
    assert.equal(spoilerComment.hasSpoiler, true);
    assert.equal(spoilerComment.chapterNumber, 8);
    assert.equal(spoilerComment.pageNumber, 221);

    const latestClub = getClubsState().clubs.find((c) => c.id === club.id);
    const latestThread = latestClub?.threads.find((t) => t.id === createdThread.id);
    assert.equal(latestThread?.comments.length, 2);
  });

  it("hydrates remote clubs and toggles activity likes with subscriber notifications", () => {
    let notificationCount = 0;
    const unsubscribe = subscribeClubsState(() => {
      notificationCount += 1;
    });

    hydrateClubsState({
      clubs: [],
      activities: [
        {
          id: "real-act-1",
          friendName: "Aarav",
          friendHandle: "@aarav",
          actionType: "finished",
          bookTitle: "Frankenstein",
          bookAuthor: "Mary Shelley",
          createdAt: new Date().toISOString(),
          likedByMe: false,
        },
      ],
    });

    const target = getClubsState().activities[0];
    assert.ok(target);

    const likedState = toggleActivityLike(target.id);
    assert.equal(likedState.activities[0].likedByMe, true);
    assert.equal(notificationCount, 2);

    const unlikedState = toggleActivityLike(target.id);
    assert.equal(unlikedState.activities[0].likedByMe, false);
    assert.equal(notificationCount, 3);

    unsubscribe();
    toggleActivityLike(target.id);
    assert.equal(notificationCount, 3);
  });

  it("keeps local club changes separate for each signed-in user", () => {
    const club = createBookClub({
      name: "Reader One Circle",
      bookTitle: "Persuasion",
      bookAuthor: "Jane Austen",
      totalChapters: 9,
    });

    setLocalUserScope("clubs-test-user-two");
    assert.equal(getClubsState().clubs.some((entry) => entry.id === club.id), false);
    const secondClub = createBookClub({
      name: "Reader Two Circle",
      bookTitle: "Walden",
      bookAuthor: "Henry David Thoreau",
      totalChapters: 12,
    });

    setLocalUserScope("clubs-test-user");
    assert.equal(getClubsState().clubs.some((entry) => entry.id === club.id), true);
    assert.equal(getClubsState().clubs.some((entry) => entry.id === secondClub.id), false);
  });
});

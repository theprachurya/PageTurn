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
  getClubMilestoneProgress,
  getClubsState,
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

  it("seeds 3 literary clubs with threads, spoiler comments, and circle activity", () => {
    const state = getClubsState();
    assert.equal(state.clubs.length, 3);
    assert.ok(state.activities.length >= 4);

    const hasSpoilerComment = state.clubs.some((club) =>
      club.threads.some((thread) =>
        thread.comments.some((comment) => comment.hasSpoiler)
      )
    );
    assert.equal(hasSpoilerComment, true);
    assert.equal(
      state.activities.some((item) => Boolean(item.hasSpoiler)),
      true
    );
  });

  it("returns a stable seeded snapshot before a signed-in scope is available", () => {
    setLocalUserScope(null);
    const first = getClubsState();
    const second = getClubsState();

    assert.equal(first, second);
    assert.equal(first.clubs.length, 3);
  });

  it("toggles club membership and updates member count in localStorage", () => {
    const initial = getClubsState();
    const unjoined = initial.clubs.find((club) => !club.joined);
    assert.ok(unjoined);

    const joinedState = toggleClubMembership(unjoined.id);
    const updatedAfterJoin = joinedState.clubs.find((club) => club.id === unjoined.id);
    assert.ok(updatedAfterJoin);
    assert.equal(updatedAfterJoin.joined, true);
    assert.equal(updatedAfterJoin.memberCount, unjoined.memberCount + 1);

    const storageKey = getUserScopedStorageKey(CLUBS_STORAGE_KEY);
    assert.ok(storageKey);
    const persistedRaw = mockStorage.getItem(storageKey);
    assert.ok(persistedRaw);
    const persisted = JSON.parse(persistedRaw) as typeof joinedState;
    assert.equal(
      persisted.clubs.find((club) => club.id === unjoined.id)?.joined,
      true
    );

    const leftState = toggleClubMembership(unjoined.id);
    const updatedAfterLeave = leftState.clubs.find((club) => club.id === unjoined.id);
    assert.ok(updatedAfterLeave);
    assert.equal(updatedAfterLeave.joined, false);
    assert.equal(updatedAfterLeave.memberCount, unjoined.memberCount);
  });

  it("toggles synchronized milestones and updates progress counts", () => {
    const initial = getClubsState();
    const club = initial.clubs[0];
    const targetMilestone = club.milestones.find(
      (ms) => !ms.completedByMemberIds.includes(CURRENT_MEMBER_ID)
    );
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
    const club = getClubsState().clubs[0];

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

  it("creates a new buddy read club with generated milestones and optional Vault link", () => {
    const created = createBookClub({
      name: "Autumn Essays Circle",
      tagline: "Slow weekend notes",
      bookTitle: "Invisible Cities",
      bookAuthor: "Italo Calvino",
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
    assert.equal(state.clubs.length, 4);
  });

  it("adds threads and spoiler-tagged comments and rejects blank submissions", () => {
    const club = getClubsState().clubs[0];

    const rejectedThread = addClubThread(club.id, {
      title: "   ",
      chapterNumber: 2,
    });
    assert.equal(rejectedThread, null);

    const createdThread = addClubThread(club.id, {
      title: "Motifs of silk and decay",
      chapterNumber: 5,
      pageNumber: 118,
      authorName: "Ada Reader",
      authorHandle: "@adareads",
      initialBody: "Opening thoughts on chapter five.",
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
      authorName: "Ada Reader",
      authorHandle: "@adareads",
      chapterNumber: 8,
      pageNumber: 221,
      hasSpoiler: true,
      body: "Major callback to the opening station scene.",
    });
    assert.ok(spoilerComment);
    assert.equal(spoilerComment.hasSpoiler, true);
    assert.equal(spoilerComment.chapterNumber, 8);
    assert.equal(spoilerComment.pageNumber, 221);

    const latestClub = getClubsState().clubs.find((c) => c.id === club.id);
    const latestThread = latestClub?.threads.find((t) => t.id === createdThread.id);
    assert.equal(latestThread?.comments.length, 2);
  });

  it("likes and unlikes friend activity items and notifies subscribers", () => {
    let notificationCount = 0;
    const unsubscribe = subscribeClubsState(() => {
      notificationCount += 1;
    });

    const target = getClubsState().activities.find((item) => !item.likedByMe);
    assert.ok(target);

    const likedState = toggleActivityLike(target.id);
    assert.equal(
      likedState.activities.find((item) => item.id === target.id)?.likedByMe,
      true
    );
    assert.equal(notificationCount, 1);

    const unlikedState = toggleActivityLike(target.id);
    assert.equal(
      unlikedState.activities.find((item) => item.id === target.id)?.likedByMe,
      false
    );
    assert.equal(notificationCount, 2);

    unsubscribe();
    toggleActivityLike(target.id);
    assert.equal(notificationCount, 2);
  });

  it("keeps local club changes separate for each signed-in user", () => {
    const club = createBookClub({
      name: "Reader One Circle",
      bookTitle: "Invisible Cities",
      bookAuthor: "Italo Calvino",
      totalChapters: 9,
    });

    setLocalUserScope("clubs-test-user-two");
    assert.equal(getClubsState().clubs.some((entry) => entry.id === club.id), false);
    const secondClub = createBookClub({
      name: "Reader Two Circle",
      bookTitle: "The Snow Leopard",
      bookAuthor: "Peter Matthiessen",
      totalChapters: 12,
    });

    setLocalUserScope("clubs-test-user");
    assert.equal(getClubsState().clubs.some((entry) => entry.id === club.id), true);
    assert.equal(getClubsState().clubs.some((entry) => entry.id === secondClub.id), false);
  });
});

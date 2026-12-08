import {
  getUserScopedStorageKey,
  LOCAL_USER_SCOPE_EVENT,
} from "@/lib/local-user-scope";

export const CLUBS_STORAGE_KEY = "pageturn-clubs-v1";
export const CLUBS_UPDATED_EVENT = "pageturn:clubs-updated";
export const CURRENT_MEMBER_ID = "me";

const LEGACY_SEEDED_CLUB_IDS = new Set([
  "club-slow-fiction",
  "club-classic-essays",
  "club-translated-novella",
]);

const LEGACY_SEEDED_ACTIVITY_IDS = new Set([
  "act-1",
  "act-2",
  "act-3",
  "act-4",
  "act-5",
]);

export interface ClubMilestone {
  id: string;
  label: string;
  chapterRange: string;
  targetDate: string;
  completedByMemberIds: string[];
}

export interface ClubComment {
  id: string;
  authorName: string;
  authorHandle: string;
  chapterNumber: number;
  pageNumber?: number;
  hasSpoiler: boolean;
  body: string;
  createdAt: string;
  isOwn?: boolean;
}

export interface ClubThread {
  id: string;
  clubId: string;
  title: string;
  chapterNumber: number;
  pageNumber?: number;
  authorName: string;
  createdAt: string;
  comments: ClubComment[];
}

export interface BookClub {
  id: string;
  name: string;
  tagline: string;
  bookTitle: string;
  bookAuthor: string;
  linkedBookId?: string;
  coverUrl?: string;
  memberCount: number;
  joined: boolean;
  isOwner?: boolean;
  isPublic?: boolean;
  inviteCode?: string;
  userCurrentChapter: number;
  totalChapters: number;
  nextMeetingLabel: string;
  milestones: ClubMilestone[];
  threads: ClubThread[];
}

export interface FriendActivityItem {
  id: string;
  friendName: string;
  friendHandle: string;
  actionType: "finished" | "reviewed" | "milestone" | "quoted";
  bookTitle: string;
  bookAuthor: string;
  rating?: number;
  excerpt?: string;
  hasSpoiler?: boolean;
  chapterLabel?: string;
  createdAt: string;
  likedByMe?: boolean;
}

export interface ClubsState {
  clubs: BookClub[];
  activities: FriendActivityItem[];
}

export interface CreateBookClubInput {
  name: string;
  tagline?: string;
  bookTitle: string;
  bookAuthor: string;
  linkedBookId?: string;
  coverUrl?: string;
  totalChapters: number;
  nextMeetingLabel?: string;
  inviteCode?: string;
  id?: string;
  isPublic?: boolean;
  milestones?: Array<{
    label: string;
    chapterRange: string;
    targetDate: string;
  }>;
}

export interface AddClubThreadInput {
  id?: string;
  title: string;
  chapterNumber: number;
  pageNumber?: number;
  authorName?: string;
  authorHandle?: string;
  initialBody?: string;
  hasSpoiler?: boolean;
}

export interface AddThreadCommentInput {
  id?: string;
  authorName?: string;
  authorHandle?: string;
  chapterNumber: number;
  pageNumber?: number;
  hasSpoiler: boolean;
  body: string;
  isOwn?: boolean;
}

const EMPTY_CLUBS_STATE: ClubsState = {
  clubs: [],
  activities: [],
};

const listeners = new Set<() => void>();
let cachedRaw: string | null = null;
let cachedState: ClubsState | null = null;
let cachedStorageKey: string | null = null;
let idSequence = 0;

function nextGeneratedId(prefix: string): string {
  idSequence += 1;
  return `${prefix}-${Date.now().toString(36)}-${idSequence}`;
}

function getStorage(): Storage | null {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      return window.localStorage;
    }
    if (typeof globalThis !== "undefined" && "localStorage" in globalThis) {
      return globalThis.localStorage ?? null;
    }
  } catch {
    return null;
  }
  return null;
}

function cloneState(state: ClubsState): ClubsState {
  return {
    clubs: state.clubs.map((club) => ({
      ...club,
      milestones: club.milestones.map((ms) => ({
        ...ms,
        completedByMemberIds: [...ms.completedByMemberIds],
      })),
      threads: club.threads.map((thread) => ({
        ...thread,
        comments: thread.comments.map((comment) => ({ ...comment })),
      })),
    })),
    activities: state.activities.map((activity) => ({ ...activity })),
  };
}

function createEmptyState(): ClubsState {
  return { clubs: [], activities: [] };
}

function normalizeParsedState(rawValue: unknown): ClubsState | null {
  if (!rawValue || typeof rawValue !== "object" || Array.isArray(rawValue)) {
    return null;
  }
  const candidate = rawValue as Partial<ClubsState>;
  if (!Array.isArray(candidate.clubs) || !Array.isArray(candidate.activities)) {
    return null;
  }
  return cloneState({
    clubs: candidate.clubs.filter(
      (club) => Boolean(club && typeof club.id === "string" && !LEGACY_SEEDED_CLUB_IDS.has(club.id))
    ),
    activities: candidate.activities.filter(
      (act) => Boolean(act && typeof act.id === "string" && !LEGACY_SEEDED_ACTIVITY_IDS.has(act.id))
    ),
  });
}

function notifySubscribers(): void {
  listeners.forEach((listener) => listener());
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(CLUBS_UPDATED_EVENT));
  }
}

function persistState(nextState: ClubsState): ClubsState {
  const normalized = cloneState(nextState);
  const serialized = JSON.stringify(normalized);
  cachedRaw = serialized;
  cachedState = normalized;

  const storageKey = getUserScopedStorageKey(CLUBS_STORAGE_KEY);
  cachedStorageKey = storageKey;
  const storage = getStorage();
  if (storage && storageKey) {
    try {
      storage.setItem(storageKey, serialized);
    } catch {
      // Ignore storage quota errors
    }
  }

  notifySubscribers();
  return normalized;
}

export function getServerClubsState(): ClubsState {
  return EMPTY_CLUBS_STATE;
}

export function getClubsState(): ClubsState {
  const storageKey = getUserScopedStorageKey(CLUBS_STORAGE_KEY);
  if (!storageKey) {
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
        if (cachedRaw === null && cachedState !== null) {
          return cachedState;
        }
        cachedRaw = null;
        cachedState = createEmptyState();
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
      // Fall through to clean empty fallback on malformed storage
    }
  }

  if (cachedState === null) {
    cachedState = createEmptyState();
  }
  return cachedState;
}

export function hydrateClubsState(nextState: ClubsState): ClubsState {
  return persistState(nextState);
}

export function resetClubsState(): ClubsState {
  const fresh = createEmptyState();
  cachedRaw = null;
  cachedState = fresh;
  const storageKey = getUserScopedStorageKey(CLUBS_STORAGE_KEY);
  cachedStorageKey = storageKey;
  const storage = getStorage();
  if (storage && storageKey) {
    try {
      storage.removeItem(storageKey);
    } catch {
      // Ignore storage cleanup errors
    }
  }
  notifySubscribers();
  return fresh;
}

export function isCommentSpoilerProtected(
  comment: Pick<ClubComment, "hasSpoiler" | "chapterNumber">,
  userCurrentChapter: number
): boolean {
  return Boolean(comment.hasSpoiler || comment.chapterNumber > userCurrentChapter);
}

export function getClubMilestoneProgress(
  club: BookClub,
  memberId: string = CURRENT_MEMBER_ID
): { completedCount: number; totalMilestones: number; percentage: number } {
  const totalMilestones = club.milestones.length;
  if (totalMilestones === 0) {
    return { completedCount: 0, totalMilestones: 0, percentage: 0 };
  }
  const completedCount = club.milestones.filter((milestone) =>
    milestone.completedByMemberIds.includes(memberId)
  ).length;
  return {
    completedCount,
    totalMilestones,
    percentage: Math.round((completedCount / totalMilestones) * 100),
  };
}

export function createDefaultMilestones(totalChapters: number): ClubMilestone[] {
  const safeTotal = Math.max(1, Math.round(totalChapters || 12));
  if (safeTotal <= 4) {
    return [
      {
        id: nextGeneratedId("ms"),
        label: "First half check-in",
        chapterRange: `Chapters 1-${Math.max(1, Math.ceil(safeTotal / 2))}`,
        targetDate: "Week 1",
        completedByMemberIds: [],
      },
      {
        id: nextGeneratedId("ms"),
        label: "Final closing circle",
        chapterRange: `Chapters ${Math.max(1, Math.ceil(safeTotal / 2) + 1)}-${safeTotal}`,
        targetDate: "Week 2",
        completedByMemberIds: [],
      },
    ];
  }

  const firstEnd = Math.max(2, Math.floor(safeTotal / 3));
  const secondEnd = Math.max(firstEnd + 2, Math.floor((safeTotal * 2) / 3));
  return [
    {
      id: nextGeneratedId("ms"),
      label: "Opening Act",
      chapterRange: `Chapters 1-${firstEnd}`,
      targetDate: "Week 1",
      completedByMemberIds: [],
    },
    {
      id: nextGeneratedId("ms"),
      label: "Middle Movement",
      chapterRange: `Chapters ${firstEnd + 1}-${secondEnd}`,
      targetDate: "Week 2",
      completedByMemberIds: [],
    },
    ...(secondEnd < safeTotal
      ? [
          {
            id: nextGeneratedId("ms"),
            label: "Closing Pages",
            chapterRange: `Chapters ${secondEnd + 1}-${safeTotal}`,
            targetDate: "Week 3",
            completedByMemberIds: [],
          },
        ]
      : []),
  ];
}

export function toggleClubMembership(clubId: string): ClubsState {
  const current = getClubsState();
  const nextClubs = current.clubs.map((club) => {
    if (club.id !== clubId) return club;
    const nextJoined = !club.joined;
    const nextMemberCount = nextJoined
      ? club.memberCount + 1
      : Math.max(0, club.memberCount - 1);
    return {
      ...club,
      joined: nextJoined,
      memberCount: nextMemberCount,
    };
  });

  return persistState({
    ...current,
    clubs: nextClubs,
  });
}

export function updateClubProgressChapter(clubId: string, chapter: number): ClubsState {
  const current = getClubsState();
  const nextClubs = current.clubs.map((club) => {
    if (club.id !== clubId) return club;
    const numeric = Number.isFinite(chapter) ? Math.round(chapter) : club.userCurrentChapter;
    const clamped = Math.max(0, Math.min(club.totalChapters, numeric));
    return {
      ...club,
      userCurrentChapter: clamped,
    };
  });

  return persistState({
    ...current,
    clubs: nextClubs,
  });
}

export function toggleClubMilestone(
  clubId: string,
  milestoneId: string,
  memberId: string = CURRENT_MEMBER_ID
): ClubsState {
  const current = getClubsState();
  const nextClubs = current.clubs.map((club) => {
    if (club.id !== clubId) return club;
    return {
      ...club,
      milestones: club.milestones.map((milestone) => {
        if (milestone.id !== milestoneId) return milestone;
        const alreadyDone = milestone.completedByMemberIds.includes(memberId);
        const nextMembers = alreadyDone
          ? milestone.completedByMemberIds.filter((id) => id !== memberId)
          : [...milestone.completedByMemberIds, memberId];
        return {
          ...milestone,
          completedByMemberIds: nextMembers,
        };
      }),
    };
  });

  return persistState({
    ...current,
    clubs: nextClubs,
  });
}

export function createBookClub(input: CreateBookClubInput): BookClub {
  const cleanName = input.name.trim();
  const cleanTitle = input.bookTitle.trim();
  if (!cleanName || !cleanTitle) {
    throw new Error("Club name and book title are required.");
  }

  const safeTotalChapters = Math.max(1, Math.min(200, Math.round(input.totalChapters || 12)));
  const milestones: ClubMilestone[] =
    input.milestones && input.milestones.length > 0
      ? input.milestones.map((ms) => ({
          id: nextGeneratedId("ms"),
          label: ms.label.trim() || "Reading Milestone",
          chapterRange: ms.chapterRange.trim() || `Chapters 1-${safeTotalChapters}`,
          targetDate: ms.targetDate.trim() || "Upcoming",
          completedByMemberIds: [],
        }))
      : createDefaultMilestones(safeTotalChapters);

  const newClub: BookClub = {
    id: input.id || nextGeneratedId("club"),
    name: cleanName,
    tagline: input.tagline?.trim() || "Synchronized buddy read with chapter-gated notes.",
    bookTitle: cleanTitle,
    bookAuthor: input.bookAuthor.trim() || "Unknown Author",
    linkedBookId: input.linkedBookId,
    coverUrl: input.coverUrl,
    memberCount: 1,
    joined: true,
    isOwner: true,
    isPublic: input.isPublic ?? true,
    inviteCode: input.inviteCode,
    userCurrentChapter: 0,
    totalChapters: safeTotalChapters,
    nextMeetingLabel: input.nextMeetingLabel?.trim() || "Open discussion",
    milestones,
    threads: [],
  };

  const current = getClubsState();
  persistState({
    clubs: [newClub, ...current.clubs],
    activities: [
      {
        id: nextGeneratedId("act"),
        friendName: "You",
        friendHandle: "reader",
        actionType: "milestone",
        bookTitle: cleanTitle,
        bookAuthor: newClub.bookAuthor,
        excerpt: `Opened buddy read: ${cleanName}`,
        createdAt: new Date().toISOString(),
        likedByMe: false,
      },
      ...current.activities,
    ],
  });

  return newClub;
}

export function deleteBookClub(clubId: string): ClubsState {
  const current = getClubsState();
  return persistState({
    ...current,
    clubs: current.clubs.filter((club) => club.id !== clubId),
  });
}

export function addClubThread(clubId: string, input: AddClubThreadInput): ClubThread | null {
  const title = input.title.trim();
  const initialBody = (input.initialBody ?? "").trim();
  if (!title || !initialBody) {
    return null;
  }

  const current = getClubsState();
  const targetClub = current.clubs.find((club) => club.id === clubId);
  if (!targetClub) return null;

  const safeChapter = Math.max(
    1,
    Math.min(targetClub.totalChapters, Math.round(input.chapterNumber || 1))
  );
  const safePage =
    typeof input.pageNumber === "number" && input.pageNumber > 0
      ? Math.round(input.pageNumber)
      : undefined;
  const nowIso = new Date().toISOString();
  const threadId = input.id || nextGeneratedId("thread");
  const authorName = input.authorName?.trim() || "You";
  const authorHandle = input.authorHandle?.trim() || "reader";

  const createdThread: ClubThread = {
    id: threadId,
    clubId,
    title,
    chapterNumber: safeChapter,
    pageNumber: safePage,
    authorName,
    createdAt: nowIso,
    comments: [
      {
        id: nextGeneratedId("comment"),
        authorName,
        authorHandle,
        chapterNumber: safeChapter,
        pageNumber: safePage,
        hasSpoiler: Boolean(input.hasSpoiler),
        body: initialBody,
        createdAt: nowIso,
        isOwn: true,
      },
    ],
  };

  persistState({
    ...current,
    clubs: current.clubs.map((club) =>
      club.id === clubId ? { ...club, threads: [createdThread, ...club.threads] } : club
    ),
  });

  return createdThread;
}

export function addThreadComment(
  clubId: string,
  threadId: string,
  input: AddThreadCommentInput
): ClubComment | null {
  const body = input.body.trim();
  if (!body) return null;

  const current = getClubsState();
  const targetClub = current.clubs.find((club) => club.id === clubId);
  const targetThread = targetClub?.threads.find((thread) => thread.id === threadId);
  if (!targetClub || !targetThread) return null;

  const safeChapter = Math.max(
    1,
    Math.min(targetClub.totalChapters, Math.round(input.chapterNumber || targetThread.chapterNumber))
  );
  const safePage =
    typeof input.pageNumber === "number" && input.pageNumber > 0
      ? Math.round(input.pageNumber)
      : undefined;

  const newComment: ClubComment = {
    id: input.id || nextGeneratedId("comment"),
    authorName: input.authorName?.trim() || "You",
    authorHandle: input.authorHandle?.trim() || "reader",
    chapterNumber: safeChapter,
    pageNumber: safePage,
    hasSpoiler: Boolean(input.hasSpoiler),
    body,
    createdAt: new Date().toISOString(),
    isOwn: input.isOwn ?? true,
  };

  persistState({
    ...current,
    clubs: current.clubs.map((club) => {
      if (club.id !== clubId) return club;
      return {
        ...club,
        threads: club.threads.map((thread) =>
          thread.id === threadId
            ? { ...thread, comments: [...thread.comments, newComment] }
            : thread
        ),
      };
    }),
  });

  return newComment;
}

export function toggleActivityLike(activityId: string): ClubsState {
  const current = getClubsState();
  const nextActivities = current.activities.map((item) =>
    item.id === activityId ? { ...item, likedByMe: !item.likedByMe } : item
  );

  return persistState({
    ...current,
    activities: nextActivities,
  });
}

export function subscribeClubsState(cb: () => void): () => void {
  listeners.add(cb);
  if (typeof window !== "undefined") {
    const onStorage = (event: StorageEvent) => {
      if (
        event.key === getUserScopedStorageKey(CLUBS_STORAGE_KEY) ||
        event.key === null
      ) {
        cachedRaw = null;
        cachedState = null;
        cb();
      }
    };
    const onScopeChange = () => {
      cachedRaw = null;
      cachedState = null;
      cb();
    };
    window.addEventListener("storage", onStorage);
    window.addEventListener(LOCAL_USER_SCOPE_EVENT, onScopeChange);
    return () => {
      listeners.delete(cb);
      window.removeEventListener("storage", onStorage);
      window.removeEventListener(LOCAL_USER_SCOPE_EVENT, onScopeChange);
    };
  }
  return () => {
    listeners.delete(cb);
  };
}

import {
  getUserScopedStorageKey,
  LOCAL_USER_SCOPE_EVENT,
} from "@/lib/local-user-scope";

export const CLUBS_STORAGE_KEY = "pageturn-clubs-v1";
export const CLUBS_UPDATED_EVENT = "pageturn:clubs-updated";
export const CURRENT_MEMBER_ID = "me";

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
  milestones?: Array<{
    label: string;
    chapterRange: string;
    targetDate: string;
  }>;
}

export interface AddClubThreadInput {
  title: string;
  chapterNumber: number;
  pageNumber?: number;
  authorName?: string;
  authorHandle?: string;
  initialBody?: string;
  hasSpoiler?: boolean;
}

export interface AddThreadCommentInput {
  authorName?: string;
  authorHandle?: string;
  chapterNumber: number;
  pageNumber?: number;
  hasSpoiler: boolean;
  body: string;
  isOwn?: boolean;
}

const SEEDED_CLUBS: BookClub[] = [
  {
    id: "club-slow-fiction",
    name: "Quiet Hours Slow Fiction",
    tagline:
      "Unhurried close reading of contemporary literary fiction, two chapters each Sunday evening.",
    bookTitle: "The Rings of Saturn",
    bookAuthor: "W. G. Sebald",
    memberCount: 18,
    joined: true,
    userCurrentChapter: 4,
    totalChapters: 10,
    nextMeetingLabel: "Sunday, 18:00 UTC",
    milestones: [
      {
        id: "ms-saturn-1",
        label: "Opening Pilgrimage",
        chapterRange: "Chapters 1-3",
        targetDate: "Oct 12",
        completedByMemberIds: [CURRENT_MEMBER_ID, "clara", "marcus", "sora"],
      },
      {
        id: "ms-saturn-2",
        label: "Coastal Echoes and Silk",
        chapterRange: "Chapters 4-6",
        targetDate: "Oct 19",
        completedByMemberIds: ["clara", "sora"],
      },
      {
        id: "ms-saturn-3",
        label: "The Weaver's Archive",
        chapterRange: "Chapters 7-10",
        targetDate: "Oct 26",
        completedByMemberIds: [],
      },
    ],
    threads: [
      {
        id: "thread-saturn-rembrandt",
        clubId: "club-slow-fiction",
        title: "Rembrandt's anatomy lesson and the gaze of the observer",
        chapterNumber: 2,
        pageNumber: 38,
        authorName: "Clara Vance",
        createdAt: "2026-10-08T14:20:00.000Z",
        comments: [
          {
            id: "cmt-saturn-1",
            authorName: "Clara Vance",
            authorHandle: "@claravance",
            chapterNumber: 2,
            pageNumber: 34,
            hasSpoiler: false,
            body: "Notice how Sebald shifts from walking the Suffolk coast straight into seventeenth-century Amsterdam without a seam. The archival stillness makes every museum detail feel personal.",
            createdAt: "2026-10-08T14:24:00.000Z",
          },
          {
            id: "cmt-saturn-2",
            authorName: "Marcus Chen",
            authorHandle: "@mchen",
            chapterNumber: 3,
            pageNumber: 61,
            hasSpoiler: false,
            body: "Read this section aloud once to hear the cadence. The long sentences do not hurry you; they let the marsh mist settle before moving onward.",
            createdAt: "2026-10-09T09:10:00.000Z",
          },
          {
            id: "cmt-saturn-3",
            authorName: "Sora Takahashi",
            authorHandle: "@sora_reads",
            chapterNumber: 6,
            pageNumber: 152,
            hasSpoiler: true,
            body: "Wait until Chapter 6 when the silk weavers of Norwich return through the nineteenth-century pattern books. That callback completely reframes the Rembrandt passage.",
            createdAt: "2026-10-10T18:45:00.000Z",
          },
        ],
      },
      {
        id: "thread-saturn-orfordness",
        clubId: "club-slow-fiction",
        title: "Later chapters: memory, ruins, and the Orfordness crossing",
        chapterNumber: 8,
        pageNumber: 214,
        authorName: "Julian Mercer",
        createdAt: "2026-10-11T11:05:00.000Z",
        comments: [
          {
            id: "cmt-saturn-4",
            authorName: "Julian Mercer",
            authorHandle: "@jmercer",
            chapterNumber: 7,
            pageNumber: 192,
            hasSpoiler: false,
            body: "By the seventh chapter the archival photographs act less as evidence and more like fading postcards left inside a borrowed book.",
            createdAt: "2026-10-11T11:12:00.000Z",
          },
          {
            id: "cmt-saturn-5",
            authorName: "Clara Vance",
            authorHandle: "@claravance",
            chapterNumber: 10,
            pageNumber: 288,
            hasSpoiler: true,
            body: "The final pages on mourning silk and Sir Thomas Browne close the loop so quietly that I sat with the volume shut for ten minutes.",
            createdAt: "2026-10-12T16:40:00.000Z",
          },
        ],
      },
    ],
  },
  {
    id: "club-classic-essays",
    name: "The Essayist's Table",
    tagline:
      "Weekly salons on classic essays, sharp prose rhythms, and personal notebook craft.",
    bookTitle: "Slouching Towards Bethlehem",
    bookAuthor: "Joan Didion",
    memberCount: 24,
    joined: true,
    userCurrentChapter: 2,
    totalChapters: 8,
    nextMeetingLabel: "Wednesday, 19:30 UTC",
    milestones: [
      {
        id: "ms-didion-1",
        label: "Life Styles in the Golden Land",
        chapterRange: "Essays 1-3",
        targetDate: "Oct 15",
        completedByMemberIds: [CURRENT_MEMBER_ID, "elena"],
      },
      {
        id: "ms-didion-2",
        label: "Personals and Notebooks",
        chapterRange: "Essays 4-6",
        targetDate: "Oct 22",
        completedByMemberIds: ["elena"],
      },
      {
        id: "ms-didion-3",
        label: "Seven Places of the Mind",
        chapterRange: "Essays 7-8",
        targetDate: "Oct 29",
        completedByMemberIds: [],
      },
    ],
    threads: [
      {
        id: "thread-didion-notebook",
        clubId: "club-classic-essays",
        title: "On keeping a notebook versus keeping a diary",
        chapterNumber: 1,
        pageNumber: 14,
        authorName: "Elena Rostova",
        createdAt: "2026-10-09T17:30:00.000Z",
        comments: [
          {
            id: "cmt-didion-1",
            authorName: "Elena Rostova",
            authorHandle: "@erostova",
            chapterNumber: 1,
            pageNumber: 18,
            hasSpoiler: false,
            body: "Her distinction between objective record and remembered feeling explains why old margins mean something entirely different five years later.",
            createdAt: "2026-10-09T17:35:00.000Z",
          },
          {
            id: "cmt-didion-2",
            authorName: "Marcus Chen",
            authorHandle: "@mchen",
            chapterNumber: 5,
            pageNumber: 132,
            hasSpoiler: true,
            body: "In 'On Self-Respect', that closing definition about accepting responsibility for one's own life lands even harder right after the Haight-Ashbury reporting.",
            createdAt: "2026-10-10T20:15:00.000Z",
          },
        ],
      },
    ],
  },
  {
    id: "club-translated-novella",
    name: "Translated Novellas Folio",
    tagline:
      "Compact works in translation savored across ten quiet autumn evenings.",
    bookTitle: "The Housekeeper and the Professor",
    bookAuthor: "Yoko Ogawa",
    memberCount: 15,
    joined: false,
    userCurrentChapter: 0,
    totalChapters: 11,
    nextMeetingLabel: "Friday, 20:00 UTC",
    milestones: [
      {
        id: "ms-ogawa-1",
        label: "Eighty Minutes of Memory",
        chapterRange: "Chapters 1-4",
        targetDate: "Oct 17",
        completedByMemberIds: ["sora"],
      },
      {
        id: "ms-ogawa-2",
        label: "Prime Numbers and Baseball",
        chapterRange: "Chapters 5-8",
        targetDate: "Oct 24",
        completedByMemberIds: [],
      },
      {
        id: "ms-ogawa-3",
        label: "Euler's Identity",
        chapterRange: "Chapters 9-11",
        targetDate: "Oct 31",
        completedByMemberIds: [],
      },
    ],
    threads: [
      {
        id: "thread-ogawa-hospitality",
        clubId: "club-translated-novella",
        title: "Amicable numbers and quiet hospitality",
        chapterNumber: 2,
        pageNumber: 29,
        authorName: "Sora Takahashi",
        createdAt: "2026-10-07T12:00:00.000Z",
        comments: [
          {
            id: "cmt-ogawa-1",
            authorName: "Sora Takahashi",
            authorHandle: "@sora_reads",
            chapterNumber: 2,
            pageNumber: 27,
            hasSpoiler: false,
            body: "Ogawa uses mathematics as an emotional vocabulary. Even the shoe-size exchange on the doorstep feels tender rather than eccentric.",
            createdAt: "2026-10-07T12:08:00.000Z",
          },
          {
            id: "cmt-ogawa-2",
            authorName: "Elena Rostova",
            authorHandle: "@erostova",
            chapterNumber: 10,
            pageNumber: 164,
            hasSpoiler: true,
            body: "The baseball card revelation in Chapter 10 moved me more than any plot twist I have read all year.",
            createdAt: "2026-10-10T21:10:00.000Z",
          },
        ],
      },
    ],
  },
];

const SEEDED_ACTIVITIES: FriendActivityItem[] = [
  {
    id: "act-1",
    friendName: "Clara Vance",
    friendHandle: "@claravance",
    actionType: "milestone",
    bookTitle: "The Rings of Saturn",
    bookAuthor: "W. G. Sebald",
    chapterLabel: "Chapters 4-6",
    excerpt: "Checked off Coastal Echoes and Silk ahead of Sunday's salon.",
    createdAt: "2026-10-12T15:20:00.000Z",
    likedByMe: false,
  },
  {
    id: "act-2",
    friendName: "Marcus Chen",
    friendHandle: "@mchen",
    actionType: "reviewed",
    bookTitle: "Piranesi",
    bookAuthor: "Susanna Clarke",
    rating: 5,
    hasSpoiler: true,
    chapterLabel: "Part VI",
    excerpt:
      "Once you realize the House's tides align with the missing journal entries, every earlier statue carries a second meaning.",
    createdAt: "2026-10-11T19:45:00.000Z",
    likedByMe: false,
  },
  {
    id: "act-3",
    friendName: "Sora Takahashi",
    friendHandle: "@sora_reads",
    actionType: "finished",
    bookTitle: "Orbital",
    bookAuthor: "Samantha Harvey",
    rating: 5,
    excerpt: "Sixteen sunrises in one quiet volume. Best read late at night in a single sitting.",
    createdAt: "2026-10-10T22:10:00.000Z",
    likedByMe: true,
  },
  {
    id: "act-4",
    friendName: "Elena Rostova",
    friendHandle: "@erostova",
    actionType: "quoted",
    bookTitle: "Slouching Towards Bethlehem",
    bookAuthor: "Joan Didion",
    chapterLabel: "On Keeping a Notebook",
    excerpt: "Remember what it was to be me: that is always the point.",
    createdAt: "2026-10-09T18:05:00.000Z",
    likedByMe: false,
  },
  {
    id: "act-5",
    friendName: "Julian Mercer",
    friendHandle: "@jmercer",
    actionType: "reviewed",
    bookTitle: "The Remains of the Day",
    bookAuthor: "Kazuo Ishiguro",
    rating: 5,
    hasSpoiler: false,
    excerpt:
      "Every understated apology hides a lifetime spent looking carefully in the other direction.",
    createdAt: "2026-10-08T13:30:00.000Z",
    likedByMe: false,
  },
];

const SERVER_CLUBS_STATE: ClubsState = {
  clubs: SEEDED_CLUBS,
  activities: SEEDED_ACTIVITIES,
};

const listeners = new Set<() => void>();
let cachedRaw: string | null = null;
let cachedState: ClubsState | null = null;
let cachedStorageKey: string | null = null;
let idCounter = 0;

function nextGeneratedId(prefix: string): string {
  idCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${idCounter}`;
}

function getStorage(): Storage | null {
  try {
    if (typeof globalThis !== "undefined" && "localStorage" in globalThis && globalThis.localStorage) {
      return globalThis.localStorage;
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

function cloneSeedState(): ClubsState {
  return cloneState(SERVER_CLUBS_STATE);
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
    clubs: candidate.clubs,
    activities: candidate.activities,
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
  return SERVER_CLUBS_STATE;
}

export function getClubsState(): ClubsState {
  const storageKey = getUserScopedStorageKey(CLUBS_STORAGE_KEY);
  if (!storageKey) {
    // Without a signed-in scope there is no storage key. Return a cached
    // seed snapshot so useSyncExternalStore sees a stable reference.
    if (cachedStorageKey !== null || cachedState === null) {
      cachedStorageKey = null;
      cachedRaw = null;
      cachedState = cloneSeedState();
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
        cachedState = cloneSeedState();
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
      // Fall through to seeded fallback on malformed data
    }
  }

  if (cachedState === null) {
    cachedState = cloneSeedState();
  }
  return cachedState;
}

export function resetClubsState(): ClubsState {
  const fresh = cloneSeedState();
  cachedRaw = null;
  cachedState = fresh;
  const storageKey = getUserScopedStorageKey(CLUBS_STORAGE_KEY);
  cachedStorageKey = storageKey;
  const storage = getStorage();
  if (storage && storageKey) {
    try {
      storage.removeItem(storageKey);
    } catch {
      // Ignore storage removal errors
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
  club: Pick<BookClub, "milestones">,
  memberId: string = CURRENT_MEMBER_ID
): { completedCount: number; totalMilestones: number; percentage: number } {
  const totalMilestones = club.milestones.length;
  if (totalMilestones === 0) {
    return { completedCount: 0, totalMilestones: 0, percentage: 0 };
  }
  const completedCount = club.milestones.filter((milestone) =>
    milestone.completedByMemberIds.includes(memberId)
  ).length;
  const percentage = Math.round((completedCount / totalMilestones) * 100);
  return { completedCount, totalMilestones, percentage };
}

export function createDefaultMilestones(totalChapters: number): ClubMilestone[] {
  const safeChapters = Math.max(1, Math.round(totalChapters));
  if (safeChapters <= 2) {
    return [
      {
        id: nextGeneratedId("ms"),
        label: "Complete Volume",
        chapterRange: safeChapters === 1 ? "Chapter 1" : "Chapters 1-2",
        targetDate: "Week 1",
        completedByMemberIds: [],
      },
    ];
  }

  const firstEnd = Math.max(1, Math.floor(safeChapters / 3));
  const secondEnd = Math.max(firstEnd + 1, Math.floor((safeChapters * 2) / 3));

  const formatRange = (start: number, end: number) =>
    start === end ? `Chapter ${start}` : `Chapters ${start}-${end}`;

  return [
    {
      id: nextGeneratedId("ms"),
      label: "Opening Chapters",
      chapterRange: formatRange(1, firstEnd),
      targetDate: "Week 1",
      completedByMemberIds: [],
    },
    {
      id: nextGeneratedId("ms"),
      label: "Middle Turning",
      chapterRange: formatRange(firstEnd + 1, Math.min(secondEnd, safeChapters)),
      targetDate: "Week 2",
      completedByMemberIds: [],
    },
    ...(secondEnd < safeChapters
      ? [
          {
            id: nextGeneratedId("ms"),
            label: "Final Reading",
            chapterRange: formatRange(secondEnd + 1, safeChapters),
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
      : Math.max(1, club.memberCount - 1);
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
  const current = getClubsState();
  const safeTotalChapters = Math.max(
    1,
    Math.min(500, Number.isFinite(input.totalChapters) ? Math.round(input.totalChapters) : 12)
  );
  const clubId = nextGeneratedId("club");

  const milestones: ClubMilestone[] =
    input.milestones && input.milestones.length > 0
      ? input.milestones.map((ms) => ({
          id: nextGeneratedId("ms"),
          label: ms.label.trim() || "Reading Checkpoint",
          chapterRange: ms.chapterRange.trim() || `Chapters 1-${safeTotalChapters}`,
          targetDate: ms.targetDate.trim() || "Upcoming",
          completedByMemberIds: [],
        }))
      : createDefaultMilestones(safeTotalChapters);

  const newClub: BookClub = {
    id: clubId,
    name: input.name.trim() || "Untitled Salon",
    tagline:
      input.tagline?.trim() ||
      "Shared reading pace with chapter-gated spoiler protection.",
    bookTitle: input.bookTitle.trim() || "Untitled Volume",
    bookAuthor: input.bookAuthor.trim() || "Unknown Author",
    linkedBookId: input.linkedBookId?.trim() || undefined,
    coverUrl: input.coverUrl?.trim() || undefined,
    memberCount: 1,
    joined: true,
    userCurrentChapter: 0,
    totalChapters: safeTotalChapters,
    nextMeetingLabel: input.nextMeetingLabel?.trim() || "Thursday, 19:00 UTC",
    milestones,
    threads: [],
  };

  persistState({
    ...current,
    clubs: [newClub, ...current.clubs],
  });

  return newClub;
}

export function addClubThread(
  clubId: string,
  input: AddClubThreadInput
): ClubThread | null {
  const trimmedTitle = input.title.trim();
  if (!trimmedTitle) return null;

  const current = getClubsState();
  const targetClub = current.clubs.find((club) => club.id === clubId);
  if (!targetClub) return null;

  const clampedChapter = Math.max(
    1,
    Math.min(
      targetClub.totalChapters,
      Number.isFinite(input.chapterNumber) ? Math.round(input.chapterNumber) : 1
    )
  );
  const cleanPage =
    input.pageNumber !== undefined &&
    Number.isFinite(input.pageNumber) &&
    input.pageNumber > 0
      ? Math.round(input.pageNumber)
      : undefined;

  const createdAt = new Date().toISOString();
  const authorName = input.authorName?.trim() || "You";
  const authorHandle = input.authorHandle?.trim() || "@reader";
  const initialBody = input.initialBody?.trim();

  const comments: ClubComment[] = initialBody
    ? [
        {
          id: nextGeneratedId("cmt"),
          authorName,
          authorHandle,
          chapterNumber: clampedChapter,
          pageNumber: cleanPage,
          hasSpoiler: Boolean(input.hasSpoiler),
          body: initialBody,
          createdAt,
          isOwn: true,
        },
      ]
    : [];

  const newThread: ClubThread = {
    id: nextGeneratedId("thread"),
    clubId,
    title: trimmedTitle,
    chapterNumber: clampedChapter,
    pageNumber: cleanPage,
    authorName,
    createdAt,
    comments,
  };

  const nextClubs = current.clubs.map((club) =>
    club.id === clubId
      ? {
          ...club,
          threads: [newThread, ...club.threads],
        }
      : club
  );

  persistState({
    ...current,
    clubs: nextClubs,
  });

  return newThread;
}

export function addThreadComment(
  clubId: string,
  threadId: string,
  input: AddThreadCommentInput
): ClubComment | null {
  const trimmedBody = input.body.trim();
  if (!trimmedBody) return null;

  const current = getClubsState();
  const targetClub = current.clubs.find((club) => club.id === clubId);
  if (!targetClub) return null;

  const targetThread = targetClub.threads.find((thread) => thread.id === threadId);
  if (!targetThread) return null;

  const clampedChapter = Math.max(
    1,
    Math.min(
      targetClub.totalChapters,
      Number.isFinite(input.chapterNumber) ? Math.round(input.chapterNumber) : 1
    )
  );
  const cleanPage =
    input.pageNumber !== undefined &&
    Number.isFinite(input.pageNumber) &&
    input.pageNumber > 0
      ? Math.round(input.pageNumber)
      : undefined;

  const newComment: ClubComment = {
    id: nextGeneratedId("cmt"),
    authorName: input.authorName?.trim() || "You",
    authorHandle: input.authorHandle?.trim() || "@reader",
    chapterNumber: clampedChapter,
    pageNumber: cleanPage,
    hasSpoiler: Boolean(input.hasSpoiler),
    body: trimmedBody,
    createdAt: new Date().toISOString(),
    isOwn: input.isOwn ?? true,
  };

  const nextClubs = current.clubs.map((club) => {
    if (club.id !== clubId) return club;
    return {
      ...club,
      threads: club.threads.map((thread) =>
        thread.id === threadId
          ? {
              ...thread,
              comments: [...thread.comments, newComment],
            }
          : thread
      ),
    };
  });

  persistState({
    ...current,
    clubs: nextClubs,
  });

  return newComment;
}

export function toggleActivityLike(activityId: string): ClubsState {
  const current = getClubsState();
  const nextActivities = current.activities.map((item) =>
    item.id === activityId
      ? {
          ...item,
          likedByMe: !item.likedByMe,
        }
      : item
  );

  return persistState({
    ...current,
    activities: nextActivities,
  });
}

export function subscribeClubsState(cb: () => void): () => void {
  listeners.add(cb);

  if (typeof window === "undefined") {
    return () => {
      listeners.delete(cb);
    };
  }

  const handleStorage = (event: StorageEvent) => {
    if (event.key === getUserScopedStorageKey(CLUBS_STORAGE_KEY) || event.key === null) {
      cachedRaw = null;
      cachedState = null;
      cb();
    }
  };

  const handleScopeChange = () => {
    cachedRaw = null;
    cachedState = null;
    cachedStorageKey = getUserScopedStorageKey(CLUBS_STORAGE_KEY);
    cb();
  };

  const handleCustomEvent = () => {
    cb();
  };

  window.addEventListener("storage", handleStorage);
  window.addEventListener(CLUBS_UPDATED_EVENT, handleCustomEvent);
  window.addEventListener(LOCAL_USER_SCOPE_EVENT, handleScopeChange);

  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", handleStorage);
    window.removeEventListener(CLUBS_UPDATED_EVENT, handleCustomEvent);
    window.removeEventListener(LOCAL_USER_SCOPE_EVENT, handleScopeChange);
  };
}

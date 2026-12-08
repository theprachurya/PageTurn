"use server";

import { requireUser } from "@/lib/supabase/require-user";
import { isMissingSchemaError } from "@/lib/supabase/schema-fallback";
import {
  CURRENT_MEMBER_ID,
  createDefaultMilestones,
  type AddClubThreadInput,
  type AddThreadCommentInput,
  type BookClub,
  type ClubsState,
  type ClubThread,
  type CreateBookClubInput,
  type FriendActivityItem,
} from "@/lib/clubs-store";

interface RawClubRow {
  id: string;
  owner_id: string;
  name: string;
  description: string | null;
  book_title: string;
  book_author: string | null;
  linked_book_id: string | null;
  total_chapters: number | null;
  next_session_at: string | null;
  is_public: boolean | null;
  invite_code: string | null;
  created_at: string;
}

interface RawMemberRow {
  club_id: string;
  user_id: string;
  current_chapter: number | null;
}

interface RawMilestoneRow {
  id: string;
  club_id: string;
  label: string;
  chapter_range: string | null;
  target_date: string | null;
  sort_order: number | null;
}

interface RawThreadRow {
  id: string;
  club_id: string;
  author_id: string;
  author_name: string;
  title: string;
  chapter_number: number | null;
  page_number: number | null;
  created_at: string;
}

interface RawCommentRow {
  id: string;
  thread_id: string;
  author_id: string;
  author_name: string;
  author_handle: string | null;
  chapter_number: number | null;
  page_number: number | null;
  has_spoiler: boolean | null;
  body: string;
  created_at: string;
}

interface RawActivityRow {
  id: string;
  club_id: string | null;
  actor_id: string;
  actor_name: string;
  actor_handle: string | null;
  action_type: FriendActivityItem["actionType"];
  book_title: string;
  book_author: string | null;
  rating: number | null;
  chapter_label: string | null;
  has_spoiler: boolean | null;
  excerpt: string | null;
  created_at: string;
}

function generateInviteCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let suffix = "";
  for (let i = 0; i < 6; i += 1) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `PT-${suffix}`;
}

export async function fetchCloudClubsState(): Promise<{
  supported: boolean;
  state: ClubsState | null;
}> {
  const { supabase, user } = await requireUser();

  const { data: clubRows, error: clubsErr } = await supabase
    .from("reading_clubs")
    .select(
      "id, owner_id, name, description, book_title, book_author, linked_book_id, total_chapters, next_session_at, is_public, invite_code, created_at"
    )
    .order("created_at", { ascending: false });

  if (clubsErr) {
    if (isMissingSchemaError(clubsErr)) {
      return { supported: false, state: null };
    }
    throw new Error(clubsErr.message);
  }

  const clubs = (clubRows ?? []) as RawClubRow[];
  const clubIds = clubs.map((c) => c.id);

  if (clubIds.length === 0) {
    return { supported: true, state: { clubs: [], activities: [] } };
  }

  const [membersRes, milestonesRes, progressRes, threadsRes, activitiesRes] =
    await Promise.all([
      supabase
        .from("club_members")
        .select("club_id, user_id, current_chapter")
        .in("club_id", clubIds),
      supabase
        .from("club_milestones")
        .select("id, club_id, label, chapter_range, target_date, sort_order")
        .in("club_id", clubIds)
        .order("sort_order", { ascending: true }),
      supabase
        .from("club_milestone_progress")
        .select("milestone_id")
        .eq("user_id", user.id),
      supabase
        .from("club_threads")
        .select(
          "id, club_id, author_id, author_name, title, chapter_number, page_number, created_at"
        )
        .in("club_id", clubIds)
        .order("created_at", { ascending: false }),
      supabase
        .from("club_activities")
        .select(
          "id, club_id, actor_id, actor_name, actor_handle, action_type, book_title, book_author, rating, chapter_label, has_spoiler, excerpt, created_at"
        )
        .order("created_at", { ascending: false })
        .limit(40),
    ]);

  const threadRows = (threadsRes.data ?? []) as RawThreadRow[];
  const threadIds = threadRows.map((t) => t.id);

  const activityRows = (activitiesRes.data ?? []) as RawActivityRow[];
  const activityIds = activityRows.map((a) => a.id);

  const [commentsRes, likesRes] = await Promise.all([
    threadIds.length > 0
      ? supabase
          .from("club_comments")
          .select(
            "id, thread_id, author_id, author_name, author_handle, chapter_number, page_number, has_spoiler, body, created_at"
          )
          .in("thread_id", threadIds)
          .order("created_at", { ascending: true })
      : Promise.resolve({ data: [] }),
    activityIds.length > 0
      ? supabase
          .from("club_activity_likes")
          .select("activity_id, user_id")
          .in("activity_id", activityIds)
      : Promise.resolve({ data: [] }),
  ]);

  const membersByClub = new Map<string, Set<string>>();
  const chapterByClub = new Map<string, number>();
  for (const row of (membersRes.data ?? []) as RawMemberRow[]) {
    const existing = membersByClub.get(row.club_id) ?? new Set<string>();
    existing.add(row.user_id);
    membersByClub.set(row.club_id, existing);
    if (row.user_id === user.id && typeof row.current_chapter === "number") {
      chapterByClub.set(row.club_id, row.current_chapter);
    }
  }

  const completedMilestoneIds = new Set(
    ((progressRes.data ?? []) as Array<{ milestone_id: string }>).map(
      (p) => p.milestone_id
    )
  );

  const milestonesByClub = new Map<string, BookClub["milestones"]>();
  for (const m of (milestonesRes.data ?? []) as RawMilestoneRow[]) {
    const list = milestonesByClub.get(m.club_id) ?? [];
    list.push({
      id: m.id,
      label: m.label,
      chapterRange: m.chapter_range ?? "",
      targetDate: m.target_date ?? "",
      completedByMemberIds: completedMilestoneIds.has(m.id)
        ? [CURRENT_MEMBER_ID]
        : [],
    });
    milestonesByClub.set(m.club_id, list);
  }

  const commentsByThread = new Map<string, ClubThread["comments"]>();
  for (const c of (commentsRes.data ?? []) as RawCommentRow[]) {
    const list = commentsByThread.get(c.thread_id) ?? [];
    list.push({
      id: c.id,
      authorName: c.author_name,
      authorHandle: c.author_handle ?? "",
      chapterNumber: c.chapter_number ?? 1,
      pageNumber: c.page_number ?? undefined,
      hasSpoiler: Boolean(c.has_spoiler),
      body: c.body,
      createdAt: c.created_at,
      isOwn: c.author_id === user.id,
    });
    commentsByThread.set(c.thread_id, list);
  }

  const threadsByClub = new Map<string, ClubThread[]>();
  for (const t of threadRows) {
    const list = threadsByClub.get(t.club_id) ?? [];
    list.push({
      id: t.id,
      clubId: t.club_id,
      title: t.title,
      chapterNumber: t.chapter_number ?? 1,
      pageNumber: t.page_number ?? undefined,
      authorName: t.author_name,
      createdAt: t.created_at,
      comments: commentsByThread.get(t.id) ?? [],
    });
    threadsByClub.set(t.club_id, list);
  }

  const mappedClubs: BookClub[] = clubs.map((row) => {
    const memberSet = membersByClub.get(row.id) ?? new Set<string>();
    return {
      id: row.id,
      name: row.name,
      tagline: row.description ?? "",
      bookTitle: row.book_title,
      bookAuthor: row.book_author ?? "",
      linkedBookId: row.linked_book_id ?? undefined,
      memberCount: memberSet.size,
      joined: memberSet.has(user.id),
      isOwner: row.owner_id === user.id,
      inviteCode: row.invite_code ?? undefined,
      isPublic: row.is_public ?? true,
      userCurrentChapter: chapterByClub.get(row.id) ?? 0,
      totalChapters: Math.max(1, row.total_chapters ?? 12),
      nextMeetingLabel: row.next_session_at ?? "Open schedule",
      milestones: milestonesByClub.get(row.id) ?? [],
      threads: threadsByClub.get(row.id) ?? [],
    };
  });

  const likedByMe = new Set(
    ((likesRes.data ?? []) as Array<{ activity_id: string; user_id: string }>)
      .filter((row) => row.user_id === user.id)
      .map((row) => row.activity_id)
  );

  const mappedActivities: FriendActivityItem[] = activityRows.map((a) => ({
    id: a.id,
    friendName: a.actor_name,
    friendHandle: a.actor_handle ?? "",
    actionType: a.action_type,
    bookTitle: a.book_title,
    bookAuthor: a.book_author ?? "",
    rating: a.rating ?? undefined,
    chapterLabel: a.chapter_label ?? undefined,
    hasSpoiler: Boolean(a.has_spoiler),
    excerpt: a.excerpt ?? undefined,
    createdAt: a.created_at,
    likedByMe: likedByMe.has(a.id),
  }));

  return {
    supported: true,
    state: {
      clubs: mappedClubs,
      activities: mappedActivities,
    },
  };
}

export async function createCloudClub(
  input: CreateBookClubInput & {
    authorName: string;
    authorHandle?: string;
    isPublic?: boolean;
  }
): Promise<{ supported: boolean; clubId?: string; inviteCode?: string }> {
  const { supabase, user } = await requireUser();
  const inviteCode = generateInviteCode();
  const safeTotalChapters = Math.max(1, Math.min(200, Math.round(input.totalChapters || 12)));

  const { data: clubRow, error: clubErr } = await supabase
    .from("reading_clubs")
    .insert({
      owner_id: user.id,
      name: input.name.trim(),
      description: input.tagline?.trim() ?? "",
      book_title: input.bookTitle.trim(),
      book_author: input.bookAuthor?.trim() ?? "",
      linked_book_id: input.linkedBookId || null,
      total_chapters: safeTotalChapters,
      next_session_at: input.nextMeetingLabel?.trim() || "Open schedule",
      is_public: input.isPublic ?? true,
      invite_code: inviteCode,
    })
    .select("id, invite_code")
    .single();

  if (clubErr) {
    if (isMissingSchemaError(clubErr)) {
      return { supported: false };
    }
    throw new Error(clubErr.message);
  }

  await supabase.from("club_members").insert({
    club_id: clubRow.id,
    user_id: user.id,
    role: "owner",
    current_chapter: 0,
  });

  const milestones =
    input.milestones && input.milestones.length > 0
      ? input.milestones
      : createDefaultMilestones(safeTotalChapters);

  if (milestones.length > 0) {
    await supabase.from("club_milestones").insert(
      milestones.map((m, idx) => ({
        club_id: clubRow.id,
        label: m.label,
        chapter_range: m.chapterRange,
        target_date: m.targetDate,
        sort_order: idx + 1,
      }))
    );
  }

  await supabase.from("club_activities").insert({
    club_id: clubRow.id,
    actor_id: user.id,
    actor_name: input.authorName,
    actor_handle: input.authorHandle ?? "",
    action_type: "milestone",
    book_title: input.bookTitle.trim(),
    book_author: input.bookAuthor?.trim() ?? "",
    excerpt: `Opened buddy read: ${input.name.trim()}`,
  });

  return {
    supported: true,
    clubId: clubRow.id,
    inviteCode: clubRow.invite_code,
  };
}

export async function toggleCloudClubMembership(
  clubId: string,
  join: boolean
): Promise<{ supported: boolean }> {
  const { supabase, user } = await requireUser();
  const res = join
    ? await supabase
        .from("club_members")
        .upsert({ club_id: clubId, user_id: user.id, role: "member" })
    : await supabase
        .from("club_members")
        .delete()
        .eq("club_id", clubId)
        .eq("user_id", user.id);

  if (res.error) {
    if (isMissingSchemaError(res.error)) return { supported: false };
    throw new Error(res.error.message);
  }
  return { supported: true };
}

export async function updateCloudClubChapter(
  clubId: string,
  chapter: number
): Promise<{ supported: boolean }> {
  const { supabase, user } = await requireUser();
  const safeChapter = Math.max(0, Math.round(chapter || 0));
  const { error } = await supabase
    .from("club_members")
    .update({ current_chapter: safeChapter })
    .eq("club_id", clubId)
    .eq("user_id", user.id);

  if (error) {
    if (isMissingSchemaError(error)) return { supported: false };
    throw new Error(error.message);
  }
  return { supported: true };
}

export async function joinClubByInviteCodeAction(
  inviteCode: string
): Promise<{ supported: boolean; clubId: string | null }> {
  const { supabase } = await requireUser();
  const cleanCode = inviteCode.trim().toUpperCase();
  if (!cleanCode) return { supported: true, clubId: null };

  const { data, error } = await supabase.rpc("join_club_by_invite_code", {
    p_invite_code: cleanCode,
  });

  if (error) {
    if (isMissingSchemaError(error)) return { supported: false, clubId: null };
    throw new Error(error.message);
  }
  return { supported: true, clubId: (data as string | null) ?? null };
}

export async function toggleCloudMilestone(
  milestoneId: string,
  completed: boolean
): Promise<{ supported: boolean }> {
  const { supabase, user } = await requireUser();
  const res = completed
    ? await supabase
        .from("club_milestone_progress")
        .upsert({ milestone_id: milestoneId, user_id: user.id })
    : await supabase
        .from("club_milestone_progress")
        .delete()
        .eq("milestone_id", milestoneId)
        .eq("user_id", user.id);

  if (res.error) {
    if (isMissingSchemaError(res.error)) return { supported: false };
    throw new Error(res.error.message);
  }
  return { supported: true };
}

export async function addCloudClubThread(
  clubId: string,
  input: AddClubThreadInput
): Promise<{ supported: boolean; threadId?: string }> {
  const { supabase, user } = await requireUser();
  const authorName = input.authorName?.trim() || "Reader";
  const authorHandle = input.authorHandle?.trim() || "member";
  const chapterNumber = Math.max(0, Math.round(input.chapterNumber || 0));

  const { data, error } = await supabase
    .from("club_threads")
    .insert({
      club_id: clubId,
      author_id: user.id,
      author_name: authorName,
      title: input.title.trim(),
      chapter_number: chapterNumber,
      page_number: input.pageNumber && input.pageNumber > 0 ? Math.round(input.pageNumber) : null,
    })
    .select("id")
    .single();

  if (error) {
    if (isMissingSchemaError(error)) return { supported: false };
    throw new Error(error.message);
  }

  if (input.initialBody?.trim()) {
    await supabase.from("club_comments").insert({
      thread_id: data.id,
      author_id: user.id,
      author_name: authorName,
      author_handle: authorHandle,
      chapter_number: chapterNumber,
      page_number: input.pageNumber && input.pageNumber > 0 ? Math.round(input.pageNumber) : null,
      has_spoiler: Boolean(input.hasSpoiler),
      body: input.initialBody.trim(),
    });
  }

  return { supported: true, threadId: data.id };
}

export async function addCloudThreadComment(
  threadId: string,
  input: AddThreadCommentInput
): Promise<{ supported: boolean; commentId?: string }> {
  const { supabase, user } = await requireUser();
  const { data, error } = await supabase
    .from("club_comments")
    .insert({
      thread_id: threadId,
      author_id: user.id,
      author_name: input.authorName?.trim() || "Reader",
      author_handle: input.authorHandle?.trim() || "member",
      chapter_number: Math.max(0, Math.round(input.chapterNumber || 0)),
      page_number: input.pageNumber && input.pageNumber > 0 ? Math.round(input.pageNumber) : null,
      has_spoiler: Boolean(input.hasSpoiler),
      body: input.body.trim(),
    })
    .select("id")
    .single();

  if (error) {
    if (isMissingSchemaError(error)) return { supported: false };
    throw new Error(error.message);
  }

  return { supported: true, commentId: data.id };
}

export async function toggleCloudActivityLike(
  activityId: string,
  liked: boolean
): Promise<{ supported: boolean }> {
  const { supabase, user } = await requireUser();
  const res = liked
    ? await supabase
        .from("club_activity_likes")
        .upsert({ activity_id: activityId, user_id: user.id })
    : await supabase
        .from("club_activity_likes")
        .delete()
        .eq("activity_id", activityId)
        .eq("user_id", user.id);

  if (res.error) {
    if (isMissingSchemaError(res.error)) return { supported: false };
    throw new Error(res.error.message);
  }
  return { supported: true };
}

export async function deleteCloudClub(clubId: string): Promise<{ supported: boolean }> {
  const { supabase, user } = await requireUser();
  const { error } = await supabase
    .from("reading_clubs")
    .delete()
    .eq("id", clubId)
    .eq("owner_id", user.id);

  if (error) {
    if (isMissingSchemaError(error)) return { supported: false };
    throw new Error(error.message);
  }
  return { supported: true };
}

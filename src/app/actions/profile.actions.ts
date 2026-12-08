"use server";

import { requireUser } from "@/lib/supabase/require-user";
import { isMissingSchemaError } from "@/lib/supabase/schema-fallback";
import type {
  PinQuoteInput,
  PinnedQuote,
  ProfileIdentity,
  ReaderProfileState,
} from "@/lib/profile-store";

interface RawProfileRow {
  display_name?: string | null;
  handle?: string | null;
  bio?: string | null;
  favorite_genre?: string | null;
  yearly_book_goal?: number | null;
}

interface RawPinnedBookRow {
  book_id: string;
  position: number;
}

interface RawPinnedQuoteRow {
  id: string;
  book_id: string | null;
  quote_text: string;
  book_title: string;
  author_name: string | null;
  note: string | null;
  created_at: string;
}

export async function fetchCloudProfileState(): Promise<{
  supported: boolean;
  profile: Partial<ReaderProfileState> | null;
  yearlyBookGoal?: number;
}> {
  const { supabase, user } = await requireUser();

  const { data: profData, error: profErr } = await supabase
    .from("profiles")
    .select("display_name, handle, bio, favorite_genre, yearly_book_goal")
    .eq("id", user.id)
    .maybeSingle();

  if (profErr) {
    if (isMissingSchemaError(profErr)) {
      return { supported: false, profile: null };
    }
    throw new Error(profErr.message);
  }

  const [booksRes, quotesRes] = await Promise.all([
    supabase
      .from("profile_pinned_books")
      .select("book_id, position")
      .eq("user_id", user.id)
      .order("position", { ascending: true }),
    supabase
      .from("profile_pinned_quotes")
      .select("id, book_id, quote_text, book_title, author_name, note, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
  ]);

  if (booksRes.error && isMissingSchemaError(booksRes.error)) {
    return { supported: false, profile: null };
  }
  if (quotesRes.error && isMissingSchemaError(quotesRes.error)) {
    return { supported: false, profile: null };
  }

  const row = (profData ?? {}) as RawProfileRow;
  const pinnedBookIds = ((booksRes.data ?? []) as RawPinnedBookRow[]).map(
    (entry) => entry.book_id
  );
  const pinnedQuotes: PinnedQuote[] = (
    (quotesRes.data ?? []) as RawPinnedQuoteRow[]
  ).map((q) => ({
    id: q.id,
    text: q.quote_text,
    bookTitle: q.book_title,
    author: q.author_name ?? "",
    note: q.note ?? undefined,
    createdAt: q.created_at,
  }));

  return {
    supported: true,
    yearlyBookGoal:
      typeof row.yearly_book_goal === "number" ? row.yearly_book_goal : undefined,
    profile: {
      displayName: row.display_name ?? "",
      handle: row.handle ?? "",
      bio: row.bio ?? "",
      favoriteGenre: row.favorite_genre ?? "",
      pinnedBookIds,
      pinnedQuotes,
    },
  };
}

export async function saveCloudProfileIdentity(
  identity: Partial<ProfileIdentity>
): Promise<{ supported: boolean }> {
  const { supabase, user } = await requireUser();
  const payload: Record<string, string | null> = {};

  if (identity.displayName !== undefined) {
    payload.display_name = identity.displayName.trim().slice(0, 60);
  }
  if (identity.handle !== undefined) {
    const normalizedHandle = identity.handle
      .trim()
      .replace(/^@+/, "")
      .replace(/[^a-zA-Z0-9._-]/g, "")
      .slice(0, 32);
    payload.handle = normalizedHandle || null;
  }
  if (identity.bio !== undefined) {
    payload.bio = identity.bio.trim().slice(0, 320);
  }
  if (identity.favoriteGenre !== undefined) {
    payload.favorite_genre = identity.favoriteGenre.trim().slice(0, 60);
  }

  const { error } = await supabase
    .from("profiles")
    .update(payload)
    .eq("id", user.id);

  if (error) {
    if (isMissingSchemaError(error)) return { supported: false };
    throw new Error(error.message);
  }
  return { supported: true };
}

export async function saveCloudTopFiveBooks(
  bookIds: string[]
): Promise<{ supported: boolean }> {
  const { supabase, user } = await requireUser();
  const uniqueIds = Array.from(new Set(bookIds.filter(Boolean))).slice(0, 5);

  const { error: delErr } = await supabase
    .from("profile_pinned_books")
    .delete()
    .eq("user_id", user.id);

  if (delErr) {
    if (isMissingSchemaError(delErr)) return { supported: false };
    throw new Error(delErr.message);
  }

  if (uniqueIds.length === 0) {
    return { supported: true };
  }

  const { error: insErr } = await supabase.from("profile_pinned_books").insert(
    uniqueIds.map((bookId, index) => ({
      user_id: user.id,
      book_id: bookId,
      position: index + 1,
    }))
  );

  if (insErr) {
    if (isMissingSchemaError(insErr)) return { supported: false };
    throw new Error(insErr.message);
  }
  return { supported: true };
}

export async function saveCloudPinnedQuote(
  input: PinQuoteInput & { bookId?: string }
): Promise<{ supported: boolean; quote?: PinnedQuote }> {
  const { supabase, user } = await requireUser();
  const cleanText = input.text.trim();
  const cleanTitle = input.bookTitle.trim();
  if (!cleanText || !cleanTitle) {
    return { supported: true };
  }

  const { data, error } = await supabase
    .from("profile_pinned_quotes")
    .insert({
      user_id: user.id,
      book_id: input.bookId || null,
      quote_text: cleanText,
      book_title: cleanTitle,
      author_name: input.author?.trim() ?? "",
      note: input.note?.trim() ?? "",
    })
    .select("id, book_id, quote_text, book_title, author_name, note, created_at")
    .single();

  if (error) {
    if (isMissingSchemaError(error)) return { supported: false };
    throw new Error(error.message);
  }

  return {
    supported: true,
    quote: {
      id: data.id,
      text: data.quote_text,
      bookTitle: data.book_title,
      author: data.author_name ?? "",
      note: data.note ?? undefined,
      createdAt: data.created_at,
    },
  };
}

export async function deleteCloudPinnedQuote(
  quoteId: string
): Promise<{ supported: boolean }> {
  const { supabase, user } = await requireUser();
  const { error } = await supabase
    .from("profile_pinned_quotes")
    .delete()
    .eq("id", quoteId)
    .eq("user_id", user.id);

  if (error) {
    if (isMissingSchemaError(error)) return { supported: false };
    throw new Error(error.message);
  }
  return { supported: true };
}

export async function saveCloudYearlyGoal(
  goal: number
): Promise<{ supported: boolean }> {
  const { supabase, user } = await requireUser();
  const safe = Math.max(1, Math.min(365, Math.round(goal) || 24));

  const { error } = await supabase
    .from("profiles")
    .update({ yearly_book_goal: safe })
    .eq("id", user.id);

  if (error) {
    if (isMissingSchemaError(error)) return { supported: false };
    throw new Error(error.message);
  }
  return { supported: true };
}

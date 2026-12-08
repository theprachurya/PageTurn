"use server";

import { requireUser } from "@/lib/supabase/require-user";
import {
  isConstraintMismatchError,
  isMissingSchemaError,
} from "@/lib/supabase/schema-fallback";
import type { BookDossierRecord, BookReviewEntry } from "@/lib/book-dossier";

interface RawReviewRow {
  id: string;
  rating: number | null;
  milestone_label: string | null;
  body: string;
  contains_spoilers: boolean | null;
  created_at: string;
}

export async function fetchCloudBookDossier(bookId: string): Promise<{
  supported: boolean;
  patch?: Partial<BookDossierRecord>;
}> {
  const { supabase, user } = await requireUser();

  const [bookRes, userBookRes, reviewsRes] = await Promise.all([
    supabase
      .from("books")
      .select("publisher, published_year, isbn, genre, pages_total")
      .eq("id", bookId)
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase
      .from("user_books")
      .select("status, rating, current_page")
      .eq("book_id", bookId)
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase
      .from("book_reviews")
      .select("id, rating, milestone_label, body, contains_spoilers, created_at")
      .eq("book_id", bookId)
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
  ]);

  if (
    isMissingSchemaError(bookRes.error) ||
    isMissingSchemaError(userBookRes.error) ||
    isMissingSchemaError(reviewsRes.error)
  ) {
    return { supported: false };
  }

  const bookData = bookRes.data as {
    publisher?: string | null;
    published_year?: string | null;
    isbn?: string | null;
    genre?: string | null;
    pages_total?: number | null;
  } | null;

  const userBookData = userBookRes.data as {
    status?: string | null;
    rating?: number | null;
    current_page?: number | null;
  } | null;

  const reviews: BookReviewEntry[] = ((reviewsRes.data ?? []) as RawReviewRow[]).map(
    (r) => ({
      id: r.id,
      authorName: "You",
      authorHandle: "personal-note",
      rating: r.rating ?? 5,
      body: r.body,
      hasSpoiler: Boolean(r.contains_spoilers),
      chapterLabel: r.milestone_label || undefined,
      createdAt: r.created_at,
      isOwn: true,
    })
  );

  return {
    supported: true,
    patch: {
      dnf: userBookData?.status === "dnf",
      rating: typeof userBookData?.rating === "number" ? userBookData.rating : 0,
      pagesTotal: typeof bookData?.pages_total === "number" ? bookData.pages_total : 0,
      publisher: bookData?.publisher ?? "",
      publishedYear: bookData?.published_year ?? "",
      isbn: bookData?.isbn ?? "",
      genre: bookData?.genre ?? "",
      reviews,
    },
  };
}

export async function syncBookDossierMeta(
  bookId: string,
  patch: {
    rating?: number | null;
    dnf?: boolean;
    pagesTotal?: number | null;
    currentPage?: number;
    publisher?: string;
    publishedYear?: string;
    isbn?: string;
    genre?: string;
  }
): Promise<{ supported: boolean }> {
  const { supabase, user } = await requireUser();

  const bookUpdates: Record<string, string | number | null> = {};
  if (patch.publisher !== undefined) bookUpdates.publisher = patch.publisher.trim() || null;
  if (patch.publishedYear !== undefined) bookUpdates.published_year = patch.publishedYear.trim() || null;
  if (patch.isbn !== undefined) bookUpdates.isbn = patch.isbn.trim() || null;
  if (patch.genre !== undefined) bookUpdates.genre = patch.genre.trim() || null;
  if (patch.pagesTotal !== undefined) {
    bookUpdates.pages_total =
      patch.pagesTotal && patch.pagesTotal > 0 ? Math.round(patch.pagesTotal) : null;
  }

  if (Object.keys(bookUpdates).length > 0) {
    const { error } = await supabase
      .from("books")
      .update(bookUpdates)
      .eq("id", bookId)
      .eq("user_id", user.id);

    if (error && isMissingSchemaError(error)) {
      return { supported: false };
    }
  }

  const userBookUpdates: Record<string, string | number | null> = {};
  if (patch.rating !== undefined) {
    userBookUpdates.rating =
      patch.rating && patch.rating >= 1 && patch.rating <= 5
        ? Math.round(patch.rating)
        : null;
  }
  if (patch.currentPage !== undefined) {
    userBookUpdates.current_page = Math.max(0, Math.round(patch.currentPage));
  }
  if (patch.dnf === true) {
    userBookUpdates.status = "dnf";
  }

  if (Object.keys(userBookUpdates).length > 0) {
    const { error } = await supabase
      .from("user_books")
      .update(userBookUpdates)
      .eq("book_id", bookId)
      .eq("user_id", user.id);

    if (error && (isMissingSchemaError(error) || isConstraintMismatchError(error))) {
      return { supported: false };
    }
  }

  return { supported: true };
}

export async function createCloudBookReview(
  bookId: string,
  review: {
    rating: number;
    chapterLabel?: string;
    body: string;
    hasSpoiler: boolean;
  }
): Promise<{ supported: boolean; review?: BookReviewEntry }> {
  const { supabase, user } = await requireUser();
  const cleanBody = review.body.trim();
  if (!cleanBody) return { supported: true };

  const { data, error } = await supabase
    .from("book_reviews")
    .insert({
      user_id: user.id,
      book_id: bookId,
      rating: Math.max(1, Math.min(5, Math.round(review.rating))),
      milestone_label: review.chapterLabel?.trim() ?? "",
      body: cleanBody,
      contains_spoilers: Boolean(review.hasSpoiler),
    })
    .select("id, rating, milestone_label, body, contains_spoilers, created_at")
    .single();

  if (error) {
    if (isMissingSchemaError(error)) return { supported: false };
    throw new Error(error.message);
  }

  return {
    supported: true,
    review: {
      id: data.id,
      authorName: "You",
      authorHandle: "personal-note",
      rating: data.rating ?? 5,
      body: data.body,
      hasSpoiler: Boolean(data.contains_spoilers),
      chapterLabel: data.milestone_label || undefined,
      createdAt: data.created_at,
      isOwn: true,
    },
  };
}

export async function deleteCloudBookReview(
  reviewId: string
): Promise<{ supported: boolean }> {
  const { supabase, user } = await requireUser();
  const { error } = await supabase
    .from("book_reviews")
    .delete()
    .eq("id", reviewId)
    .eq("user_id", user.id);

  if (error) {
    if (isMissingSchemaError(error)) return { supported: false };
    throw new Error(error.message);
  }
  return { supported: true };
}

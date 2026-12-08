"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type FormEvent,
} from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  BookCheck,
  Bookmark,
  Clock,
  Flame,
  Pencil,
  RefreshCw,
  Settings,
  TrendingUp,
} from "lucide-react";
import {
  fetchCloudProfileState,
  saveCloudProfileIdentity,
} from "@/app/actions/profile.actions";
import { getStats, type StatsData } from "@/app/actions/stats.actions";
import {
  PinnedQuotes,
  type SavedHighlightOption,
} from "@/components/profile/pinned-quotes";
import {
  TopFiveBooks,
  type ProfileVaultBook,
} from "@/components/profile/top-five-books";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import {
  Skeleton,
  SkeletonBlock,
  SkeletonCover,
  SkeletonLine,
} from "@/components/ui/skeleton";
import {
  getAllBookDossiers,
  subscribeBookDossiers,
  type BookDossierRecord,
} from "@/lib/book-dossier";
import { formatHoursMinutes } from "@/lib/chronicle-helpers";
import {
  getProfileState,
  getServerProfileState,
  hydrateProfileState,
  subscribeProfileState,
  updateProfileIdentity,
} from "@/lib/profile-store";
import { createClient } from "@/lib/supabase/client";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

interface UserBookQueryRow {
  book_id: string;
  status: string | null;
  books:
    | {
        id: string;
        title?: string | null;
        author?: string | null;
        cover_url?: string | null;
      }
    | Array<{
        id: string;
        title?: string | null;
        author?: string | null;
        cover_url?: string | null;
      }>
    | null;
}

interface HighlightQueryRow {
  id: string;
  book_id: string;
  text: string | null;
  note: string | null;
  color: string | null;
  created_at: string | null;
  books:
    | {
        id: string;
        title?: string | null;
        author?: string | null;
      }
    | Array<{
        id: string;
        title?: string | null;
        author?: string | null;
      }>
    | null;
}

function unwrapSingle<T>(value: T | T[] | null | undefined): T | null {
  if (!value) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

function deriveFallbackIdentity(
  email: string | null,
  metadata: Record<string, unknown> | null | undefined
): { name: string; handle: string } {
  const fullName =
    typeof metadata?.full_name === "string"
      ? metadata.full_name.trim()
      : typeof metadata?.name === "string"
        ? metadata.name.trim()
        : "";
  const emailPrefix = email ? email.split("@")[0]?.trim() || "" : "";

  const name = fullName || emailPrefix || "PageTurn Reader";
  const handleBase = (emailPrefix || fullName || "reader")
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "");

  return {
    name,
    handle: handleBase || "reader",
  };
}

function ProfileSkeleton() {
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-10 py-6 lg:py-10 space-y-8">
      <Card variant="surface" padding="lg" className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Skeleton rounded="full" className="size-16 shrink-0" />
            <div className="space-y-2 w-48 sm:w-64">
              <SkeletonLine width="1/2" height="sm" />
              <SkeletonLine width="full" height="lg" />
              <SkeletonLine width="2/3" height="sm" />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Skeleton className="h-9 w-28" rounded="md" />
            <Skeleton className="h-9 w-28" rounded="md" />
          </div>
        </div>
        <SkeletonBlock lines={2} />
      </Card>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {Array.from({ length: 4 }).map((_, index) => (
          <SkeletonBlock key={index} className="h-28" />
        ))}
      </div>

      <div className="space-y-4">
        <SkeletonLine width="1/4" height="lg" />
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          {Array.from({ length: 5 }).map((_, index) => (
            <div key={index} className="space-y-2">
              <SkeletonCover size="full" />
              <SkeletonLine width="3/4" height="sm" />
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <SkeletonBlock className="h-44" />
        <SkeletonBlock className="h-44" />
      </div>
    </div>
  );
}

const LINK_BUTTON_STANDARD = cn(
  "inline-flex min-h-9 items-center justify-center gap-1.5 rounded-[var(--r-2)] border border-[var(--hairline-strong,var(--border-subtle))]",
  "bg-[var(--bg-surface,var(--surface))] px-3.5 py-1.5 text-[length:var(--step--1)] font-medium text-[var(--text-primary,var(--ink-1))]",
  "hover:bg-[var(--bg-subtle,var(--surface-raised))] hover:border-[var(--ink-3)] transition-colors",
  "focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-[var(--accent-primary)]"
);

interface StudyPayload {
  userEmail: string | null;
  userMeta: Record<string, unknown> | null;
  stats: StatsData | null;
  vaultBooks: ProfileVaultBook[];
  savedHighlights: SavedHighlightOption[];
  dossiers: Record<string, BookDossierRecord>;
  loadError: string | null;
}

async function fetchStudyPayload(): Promise<StudyPayload> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const localDossiers = getAllBookDossiers();

  if (!user) {
    return {
      userEmail: null,
      userMeta: null,
      stats: null,
      vaultBooks: [],
      savedHighlights: [],
      dossiers: localDossiers,
      loadError: null,
    };
  }

  const userMeta =
    user.user_metadata && typeof user.user_metadata === "object"
      ? (user.user_metadata as Record<string, unknown>)
      : null;

  const [statsResult, booksResult, highlightsResult] = await Promise.allSettled([
    getStats("all"),
    supabase
      .from("user_books")
      .select("book_id, status, books (id, title, author, cover_url)")
      .eq("user_id", user.id)
      .order("last_read_at", { ascending: false, nullsFirst: false }),
    supabase
      .from("highlights")
      .select("id, book_id, text, note, color, created_at, books (id, title, author)")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
  ]);

  let vaultBooks: ProfileVaultBook[] = [];
  if (booksResult.status === "fulfilled" && !booksResult.value.error) {
    const rows = (booksResult.value.data ?? []) as unknown as UserBookQueryRow[];
    vaultBooks = rows.flatMap((row) => {
      const book = unwrapSingle(row.books);
      if (!book?.title) return [];
      return [
        {
          bookId: row.book_id,
          title: book.title,
          author: book.author ?? null,
          coverUrl: book.cover_url ?? null,
          status: row.status,
        },
      ];
    });
  }

  let savedHighlights: SavedHighlightOption[] = [];
  if (highlightsResult.status === "fulfilled" && !highlightsResult.value.error) {
    const rows = (highlightsResult.value.data ?? []) as unknown as HighlightQueryRow[];
    savedHighlights = rows.map((row) => {
      const book = unwrapSingle(row.books);
      return {
        id: row.id,
        bookId: row.book_id,
        text: row.text ?? "",
        note: row.note,
        color: row.color,
        bookTitle: book?.title || "Untitled Book",
        bookAuthor: book?.author ?? null,
        createdAt: row.created_at,
      };
    });
  }

  const allRejected =
    statsResult.status === "rejected" &&
    booksResult.status === "rejected" &&
    highlightsResult.status === "rejected";

  return {
    userEmail: user.email ?? null,
    userMeta,
    stats: statsResult.status === "fulfilled" ? statsResult.value : null,
    vaultBooks,
    savedHighlights,
    dossiers: localDossiers,
    loadError: allRejected ? "Unable to reach your cloud library right now." : null,
  };
}

export default function ProfilePage() {
  const profile = useSyncExternalStore(
    subscribeProfileState,
    getProfileState,
    getServerProfileState
  );

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [userMeta, setUserMeta] = useState<Record<string, unknown> | null>(null);
  const [stats, setStats] = useState<StatsData | null>(null);
  const [vaultBooks, setVaultBooks] = useState<ProfileVaultBook[]>([]);
  const [savedHighlights, setSavedHighlights] = useState<SavedHighlightOption[]>([]);
  const [dossiers, setDossiers] = useState<Record<string, BookDossierRecord>>({});

  const [editingIdentity, setEditingIdentity] = useState(false);
  const [draftName, setDraftName] = useState("");
  const [draftHandle, setDraftHandle] = useState("");
  const [draftGenre, setDraftGenre] = useState("");
  const [draftBio, setDraftBio] = useState("");

  const applyStudyPayload = useCallback((payload: StudyPayload) => {
    setUserEmail(payload.userEmail);
    setUserMeta(payload.userMeta);
    setStats(payload.stats);
    setVaultBooks(payload.vaultBooks);
    setSavedHighlights(payload.savedHighlights);
    setDossiers(payload.dossiers);
    setLoadError(payload.loadError);
  }, []);

  const refreshStudyData = useCallback(async () => {
    const [payload, cloudProfile] = await Promise.all([
      fetchStudyPayload(),
      fetchCloudProfileState().catch(() => ({ supported: false, profile: null })),
    ]);
    applyStudyPayload(payload);
    if (cloudProfile.supported && cloudProfile.profile) {
      hydrateProfileState(cloudProfile.profile);
    }
  }, [applyStudyPayload]);

  useEffect(() => {
    let cancelled = false;

    async function run() {
      try {
        const [payload, cloudProfile] = await Promise.all([
          fetchStudyPayload(),
          fetchCloudProfileState().catch(() => ({ supported: false, profile: null })),
        ]);
        if (!cancelled) {
          applyStudyPayload(payload);
          if (cloudProfile.supported && cloudProfile.profile) {
            hydrateProfileState(cloudProfile.profile);
          }
        }
      } catch (err) {
        console.error("Failed to load Reader's Study profile:", err);
        if (!cancelled) {
          setLoadError("Unable to load your Reader's Study profile right now.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void run();

    return () => {
      cancelled = true;
    };
  }, [applyStudyPayload]);

  useEffect(() => {
    return subscribeBookDossiers(() => {
      setDossiers(getAllBookDossiers());
    });
  }, []);

  const fallbackIdentity = useMemo(
    () => deriveFallbackIdentity(userEmail, userMeta),
    [userEmail, userMeta]
  );

  const resolvedName = profile.displayName || fallbackIdentity.name;
  const resolvedHandle = profile.handle || fallbackIdentity.handle;
  const monogram = resolvedName.charAt(0).toUpperCase() || "P";

  const activeDaysCount = useMemo(() => {
    if (!stats?.dailyStats) return 0;
    return stats.dailyStats.filter((day) => day.minutes > 0).length;
  }, [stats]);

  const startEditingIdentity = () => {
    setDraftName(profile.displayName || fallbackIdentity.name);
    setDraftHandle(profile.handle || fallbackIdentity.handle);
    setDraftGenre(profile.favoriteGenre);
    setDraftBio(profile.bio);
    setEditingIdentity(true);
  };

  const handleSaveIdentity = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const updated = updateProfileIdentity({
      displayName: draftName,
      handle: draftHandle,
      favoriteGenre: draftGenre,
      bio: draftBio,
    });
    void saveCloudProfileIdentity({
      displayName: updated.displayName,
      handle: updated.handle,
      favoriteGenre: updated.favoriteGenre,
      bio: updated.bio,
    }).catch(() => {});
    setEditingIdentity(false);
    toast.success("Study identity updated");
  };

  if (loading) {
    return <ProfileSkeleton />;
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-10 py-6 lg:py-10 space-y-8">
      {/* Study Identity Card */}
      <Card variant="elevated" padding="lg" className="space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-5">
          <div className="flex items-start gap-4 sm:gap-5 min-w-0">
            <div
              aria-hidden="true"
              className="flex size-16 sm:size-20 shrink-0 items-center justify-center rounded-full border-2 border-[var(--accent-primary)] bg-[var(--accent-soft)] font-editorial text-2xl sm:text-3xl font-semibold text-[var(--accent-primary)] shadow-sm"
            >
              {monogram}
            </div>

            <div className="min-w-0 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-[var(--accent-primary)]">
                  Reader&apos;s Study
                </span>
                {profile.favoriteGenre ? (
                  <Badge tone="accent" size="sm">
                    {profile.favoriteGenre}
                  </Badge>
                ) : (
                  <Badge tone="outline" size="sm">
                    No genre set
                  </Badge>
                )}
              </div>

              <div className="space-y-0.5">
                <h1 className="font-editorial text-[length:var(--step-4)] font-medium tracking-tight leading-[1.08] text-[var(--text-primary)] break-words">
                  {resolvedName}
                </h1>
                <p className="font-mono text-xs text-[var(--text-secondary)]">
                  @{resolvedHandle}
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {!editingIdentity ? (
              <Button
                variant="standard"
                size="sm"
                icon={<Pencil />}
                onClick={startEditingIdentity}
              >
                Edit Identity
              </Button>
            ) : null}

            <Link href="/chronicle" className={LINK_BUTTON_STANDARD}>
              <TrendingUp className="size-4 text-[var(--accent-primary)]" aria-hidden="true" />
              <span>The Chronicle</span>
            </Link>

            <Link href="/settings" className={LINK_BUTTON_STANDARD}>
              <Settings className="size-4 text-[var(--text-secondary)]" aria-hidden="true" />
              <span>Settings</span>
            </Link>
          </div>
        </div>

        {editingIdentity ? (
          <form
            onSubmit={handleSaveIdentity}
            className="rounded-[var(--r-2)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4 sm:p-5 space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <Input
                label="Display Name"
                placeholder="Your reader name"
                value={draftName}
                onChange={(event) => setDraftName(event.target.value)}
                maxLength={80}
              />
              <Input
                label="Handle"
                placeholder="reader"
                value={draftHandle}
                onChange={(event) => setDraftHandle(event.target.value)}
                hint="Shown as @handle in your study"
                maxLength={40}
              />
              <Input
                label="Favorite Genre"
                placeholder="e.g. Literary Fiction"
                value={draftGenre}
                onChange={(event) => setDraftGenre(event.target.value)}
                maxLength={60}
              />
            </div>

            <Textarea
              label="Reading Motto or Bio"
              placeholder="Share what draws you to the page, your current reading obsession, or a personal motto..."
              rows={3}
              value={draftBio}
              onChange={(event) => setDraftBio(event.target.value)}
              maxLength={320}
            />

            <div className="flex items-center justify-end gap-2">
              <Button
                variant="quiet"
                size="sm"
                onClick={() => setEditingIdentity(false)}
              >
                Cancel
              </Button>
              <Button type="submit" variant="strong" size="sm">
                Save Identity
              </Button>
            </div>
          </form>
        ) : (
          <div className="border-t border-[var(--border-subtle)] pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            {profile.bio ? (
              <p className="font-editorial italic text-[length:var(--step-1)] leading-relaxed text-[var(--text-primary)] max-w-[65ch]">
                {profile.bio}
              </p>
            ) : (
              <p className="text-[length:var(--step--1)] text-[var(--text-secondary)]">
                Add a short reading motto, favorite genre, and curate your All-Time Top 5 shelf below.
              </p>
            )}
            <span className="font-mono text-[11px] uppercase tracking-[0.1em] text-[var(--ink-3)] shrink-0">
              {vaultBooks.length} {vaultBooks.length === 1 ? "volume" : "volumes"} in Vault
            </span>
          </div>
        )}
      </Card>

      {loadError ? (
        <Card
          variant="subtle"
          padding="sm"
          className="flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5 text-sm text-[var(--text-secondary)]">
            <AlertTriangle className="size-4 text-[var(--ochre)] shrink-0" aria-hidden="true" />
            <span>{loadError}</span>
          </div>
          <Button
            variant="standard"
            size="sm"
            icon={<RefreshCw />}
            onClick={() => {
              setLoading(true);
              setLoadError(null);
              refreshStudyData()
                .catch((err) => {
                  console.error("Failed to reload Reader's Study profile:", err);
                  setLoadError("Unable to load your Reader's Study profile right now.");
                })
                .finally(() => setLoading(false));
            }}
          >
            Retry
          </Button>
        </Card>
      ) : null}

      {/* Reading Stats Summary Strip (click opens /chronicle) */}
      <section aria-labelledby="study-stats-heading" className="space-y-3">
        <Link
          href="/chronicle"
          className="group block rounded-[var(--r-3)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent-primary)]"
        >
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="space-y-0.5">
              <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[var(--accent-primary)]">
                Reading Ledger
              </p>
              <h2
                id="study-stats-heading"
                className="font-editorial text-[length:var(--step-2)] font-medium tracking-tight text-[var(--text-primary)]"
              >
                Lifetime Summary
              </h2>
            </div>

            <span className="inline-flex items-center gap-1 font-mono text-xs font-medium text-[var(--text-secondary)] group-hover:text-[var(--accent-primary)] transition-colors">
              <span>Open The Chronicle</span>
              <ArrowUpRight className="size-4" aria-hidden="true" />
            </span>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <Card
              variant="surface"
              padding="md"
              interactive
              className="space-y-2 group-hover:border-[var(--hairline-strong)]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="pt-small-caps text-xs text-[var(--text-secondary)]">
                  Books Finished
                </span>
                <BookCheck
                  className="size-4 text-[var(--accent-sage)] shrink-0"
                  aria-hidden="true"
                />
              </div>
              <p className="font-editorial text-[length:var(--step-3)] font-medium leading-none text-[var(--text-primary)] tabular-nums">
                {stats?.booksCompleted ?? 0}
              </p>
              <p className="text-xs text-[var(--text-secondary)]">
                Completed across your Vault
              </p>
            </Card>

            <Card
              variant="surface"
              padding="md"
              interactive
              className="space-y-2 group-hover:border-[var(--hairline-strong)]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="pt-small-caps text-xs text-[var(--text-secondary)]">
                  Hours Read
                </span>
                <Clock
                  className="size-4 text-[var(--accent-primary)] shrink-0"
                  aria-hidden="true"
                />
              </div>
              <p className="font-editorial text-[length:var(--step-3)] font-medium leading-none text-[var(--text-primary)] tabular-nums">
                {formatHoursMinutes(stats?.totalMinutes ?? 0)}
              </p>
              <p className="text-xs text-[var(--text-secondary)]">
                Logged in reading sessions
              </p>
            </Card>

            <Card
              variant="surface"
              padding="md"
              interactive
              className="space-y-2 group-hover:border-[var(--hairline-strong)]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="pt-small-caps text-xs text-[var(--text-secondary)]">
                  Highlights Kept
                </span>
                <Bookmark
                  className="size-4 text-[var(--ochre)] shrink-0"
                  aria-hidden="true"
                />
              </div>
              <p className="font-editorial text-[length:var(--step-3)] font-medium leading-none text-[var(--text-primary)] tabular-nums">
                {savedHighlights.length}
              </p>
              <p className="text-xs text-[var(--text-secondary)]">
                Passages saved in marginalia
              </p>
            </Card>

            <Card
              variant="surface"
              padding="md"
              interactive
              className="space-y-2 group-hover:border-[var(--hairline-strong)]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="pt-small-caps text-xs text-[var(--text-secondary)]">
                  Active Streak
                </span>
                <Flame
                  className="size-4 text-[var(--accent-primary)] shrink-0"
                  aria-hidden="true"
                />
              </div>
              <p className="font-editorial text-[length:var(--step-3)] font-medium leading-none text-[var(--text-primary)] tabular-nums">
                {stats?.currentStreak ?? 0}{" "}
                <span className="text-base font-normal text-[var(--text-secondary)]">
                  days
                </span>
              </p>
              <p className="text-xs text-[var(--text-secondary)] tabular-nums">
                {activeDaysCount} active {activeDaysCount === 1 ? "day" : "days"} logged
              </p>
            </Card>
          </div>
        </Link>
      </section>

      {/* All-Time Top 5 Books */}
      <TopFiveBooks
        pinnedBookIds={profile.pinnedBookIds}
        books={vaultBooks}
        dossiers={dossiers}
      />

      {/* Pinned Quotes */}
      <PinnedQuotes
        quotes={profile.pinnedQuotes}
        highlights={savedHighlights}
      />
    </div>
  );
}

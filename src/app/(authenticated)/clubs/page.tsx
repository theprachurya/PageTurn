"use client";

import {
  useEffect,
  useId,
  useMemo,
  useState,
  useSyncExternalStore,
  type FormEvent,
} from "react";
import { BookPlus, Plus, Search, Users } from "lucide-react";
import {
  addCloudClubThread,
  addCloudThreadComment,
  createCloudClub,
  fetchCloudClubsState,
  joinClubByInviteCodeAction,
  toggleCloudActivityLike,
  toggleCloudClubMembership,
  toggleCloudMilestone,
  updateCloudClubChapter,
} from "@/app/actions/social.actions";
import { ClubCard } from "@/components/clubs/club-card";
import { FriendsActivityFeed } from "@/components/clubs/friends-activity-feed";
import { SpoilerThreadPanel } from "@/components/clubs/spoiler-thread-panel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Select } from "@/components/ui/input";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { Pill } from "@/components/ui/pill";
import { SkeletonBlock, SkeletonCover, SkeletonLine } from "@/components/ui/skeleton";
import { Tabs, type TabOption } from "@/components/ui/tabs";
import {
  CURRENT_MEMBER_ID,
  addClubThread,
  addThreadComment,
  createBookClub,
  getClubsState,
  getServerClubsState,
  hydrateClubsState,
  subscribeClubsState,
  toggleActivityLike,
  toggleClubMembership,
  toggleClubMilestone,
  updateClubProgressChapter,
  type AddClubThreadInput,
  type AddThreadCommentInput,
} from "@/lib/clubs-store";
import { createClient } from "@/lib/supabase/client";
import { toast } from "@/lib/toast";

interface VaultBookOption {
  book_id: string;
  title: string;
  author: string | null;
  cover_url: string | null;
}

interface UserBookRelationRow {
  book_id: string;
  books:
    | {
        id: string;
        title: string | null;
        author: string | null;
        cover_url: string | null;
      }
    | Array<{
        id: string;
        title: string | null;
        author: string | null;
        cover_url: string | null;
      }>
    | null;
}

type ClubFilterMode = "all" | "joined";
type MobileSalonTab = "clubs" | "discussion" | "friends";

function unwrapRelation<T>(value: T | T[] | null | undefined): T | null {
  if (!value) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

function deriveReaderIdentity(user: {
  email?: string | null;
  user_metadata?: Record<string, unknown> | null;
}): { name: string; handle: string } {
  const fullName =
    typeof user.user_metadata?.full_name === "string"
      ? user.user_metadata.full_name.trim()
      : typeof user.user_metadata?.name === "string"
        ? user.user_metadata.name.trim()
        : "";
  const emailPrefix =
    typeof user.email === "string" && user.email.includes("@")
      ? user.email.split("@")[0] ?? "reader"
      : "reader";
  const cleanHandle =
    emailPrefix.toLowerCase().replace(/[^a-z0-9_]/g, "") || "reader";

  return {
    name: fullName || emailPrefix || "Reader",
    handle: `@${cleanHandle}`,
  };
}

export default function ClubsPage() {
  const pageId = useId();
  const clubsState = useSyncExternalStore(
    subscribeClubsState,
    getClubsState,
    getServerClubsState
  );

  const [vaultBooks, setVaultBooks] = useState<VaultBookOption[]>([]);
  const [readerIdentity, setReaderIdentity] = useState({
    name: "Reader",
    handle: "@reader",
  });
  const [loading, setLoading] = useState(true);

  const [selectedClubId, setSelectedClubId] = useState<string>("");
  const [clubFilter, setClubFilter] = useState<ClubFilterMode>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [mobileTab, setMobileTab] = useState<MobileSalonTab>("clubs");

  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [selectedVaultBookId, setSelectedVaultBookId] = useState("");
  const [draftName, setDraftName] = useState("");
  const [draftTagline, setDraftTagline] = useState("");
  const [draftBookTitle, setDraftBookTitle] = useState("");
  const [draftBookAuthor, setDraftBookAuthor] = useState("");
  const [draftTotalChapters, setDraftTotalChapters] = useState("12");
  const [draftNextMeeting, setDraftNextMeeting] = useState("Thursday, 19:00 UTC");
  const [createError, setCreateError] = useState<string | null>(null);
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [inviteCodeInput, setInviteCodeInput] = useState("");
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [joiningInvite, setJoiningInvite] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function loadSalonContext() {
      try {
        const supabase = createClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (cancelled) return;
        if (!user) {
          setVaultBooks([]);
          return;
        }

        setReaderIdentity(deriveReaderIdentity(user));

        const [booksRes, cloudRes] = await Promise.all([
          supabase
            .from("user_books")
            .select("book_id, books (id, title, author, cover_url)")
            .eq("user_id", user.id)
            .order("last_read_at", { ascending: false, nullsFirst: false }),
          fetchCloudClubsState().catch(() => ({ supported: false, state: null })),
        ]);

        if (cancelled) return;

        const mapped: VaultBookOption[] = [];
        for (const row of (booksRes.data as unknown as UserBookRelationRow[] | null) ?? []) {
          const book = unwrapRelation(row.books);
          if (!book?.title) continue;
          mapped.push({
            book_id: row.book_id,
            title: book.title,
            author: book.author ?? null,
            cover_url: book.cover_url ?? null,
          });
        }
        setVaultBooks(mapped);

        if (cloudRes.supported && cloudRes.state) {
          hydrateClubsState(cloudRes.state);
        }
      } catch {
        if (!cancelled) {
          setVaultBooks([]);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadSalonContext();
    return () => {
      cancelled = true;
    };
  }, []);

  const filteredClubs = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return clubsState.clubs.filter((club) => {
      if (clubFilter === "joined" && !club.joined) return false;
      if (!query) return true;
      return (
        club.name.toLowerCase().includes(query) ||
        club.bookTitle.toLowerCase().includes(query) ||
        club.bookAuthor.toLowerCase().includes(query)
      );
    });
  }, [clubsState.clubs, clubFilter, searchQuery]);

  const activeClub = useMemo(() => {
    if (selectedClubId) {
      const exact = clubsState.clubs.find((club) => club.id === selectedClubId);
      if (exact) return exact;
    }
    return filteredClubs[0] ?? clubsState.clubs[0] ?? null;
  }, [clubsState.clubs, filteredClubs, selectedClubId]);

  const joinedCount = useMemo(
    () => clubsState.clubs.filter((club) => club.joined).length,
    [clubsState.clubs]
  );

  const mobileTabs: readonly TabOption<MobileSalonTab>[] = useMemo(
    () => [
      {
        value: "clubs",
        label: `Buddy Reads (${filteredClubs.length})`,
        panelId: `${pageId}-panel-clubs`,
      },
      {
        value: "discussion",
        label: "Discussion",
        panelId: `${pageId}-panel-discussion`,
      },
      {
        value: "friends",
        label: `Friends (${clubsState.activities.length})`,
        panelId: `${pageId}-panel-friends`,
      },
    ],
    [clubsState.activities.length, filteredClubs.length, pageId]
  );

  const vaultSelectOptions = useMemo(
    () => [
      { value: "", label: "Enter book details manually" },
      ...vaultBooks.map((book) => ({
        value: book.book_id,
        label: book.author ? `${book.title} - ${book.author}` : book.title,
      })),
    ],
    [vaultBooks]
  );

  const clubSwitcherOptions = useMemo(
    () =>
      clubsState.clubs.map((club) => ({
        value: club.id,
        label: `${club.name} (${club.bookTitle})`,
      })),
    [clubsState.clubs]
  );

  const handleSelectClub = (clubId: string, switchMobile = false) => {
    setSelectedClubId(clubId);
    if (switchMobile) {
      setMobileTab("discussion");
    }
  };

  const handleToggleMembership = (clubId: string) => {
    const target = clubsState.clubs.find((club) => club.id === clubId);
    const willJoin = target ? !target.joined : true;
    toggleClubMembership(clubId);
    void toggleCloudClubMembership(clubId, willJoin).catch(() => {});
    if (target) {
      toast.show(
        willJoin ? `Joined ${target.name}.` : `Left ${target.name}.`,
        { type: willJoin ? "success" : "info" }
      );
    }
  };

  const handleUpdateChapter = (clubId: string, chapter: number) => {
    updateClubProgressChapter(clubId, chapter);
    void updateCloudClubChapter(clubId, chapter).catch(() => {});
  };

  const handleToggleMilestone = (clubId: string, milestoneId: string) => {
    const targetClub = clubsState.clubs.find((c) => c.id === clubId);
    const ms = targetClub?.milestones.find((m) => m.id === milestoneId);
    const nextDone = ms ? !ms.completedByMemberIds.includes(CURRENT_MEMBER_ID) : true;
    toggleClubMilestone(clubId, milestoneId);
    void toggleCloudMilestone(milestoneId, nextDone).catch(() => {});
  };

  const handleAddThread = (clubId: string, input: AddClubThreadInput) => {
    const created = addClubThread(clubId, input);
    if (created) {
      void addCloudClubThread(clubId, input).catch(() => {});
      toast.success("Thread opened in the salon.");
    }
  };

  const handleAddComment = (
    clubId: string,
    threadId: string,
    input: AddThreadCommentInput
  ) => {
    const created = addThreadComment(clubId, threadId, input);
    if (created) {
      void addCloudThreadComment(threadId, input).catch(() => {});
      toast.success("Comment posted.");
    }
  };

  const handleToggleActivityLike = (activityId: string) => {
    const item = clubsState.activities.find((a) => a.id === activityId);
    const nextLiked = item ? !item.likedByMe : true;
    toggleActivityLike(activityId);
    void toggleCloudActivityLike(activityId, nextLiked).catch(() => {});
  };

  const resetCreateForm = () => {
    setSelectedVaultBookId("");
    setDraftName("");
    setDraftTagline("");
    setDraftBookTitle("");
    setDraftBookAuthor("");
    setDraftTotalChapters("12");
    setDraftNextMeeting("Thursday, 19:00 UTC");
    setCreateError(null);
  };

  const handleVaultSelectionChange = (bookId: string) => {
    setSelectedVaultBookId(bookId);
    setCreateError(null);

    if (!bookId) {
      return;
    }

    const picked = vaultBooks.find((book) => book.book_id === bookId);
    if (!picked) return;

    setDraftBookTitle(picked.title);
    setDraftBookAuthor(picked.author ?? "");
    if (!draftName.trim()) {
      setDraftName(`${picked.title} Buddy Read`);
    }
  };

  const handleCreateClubSubmit = (event: FormEvent) => {
    event.preventDefault();
    const cleanName = draftName.trim();
    const cleanTitle = draftBookTitle.trim();
    const cleanAuthor = draftBookAuthor.trim();
    const parsedChapters = Number.parseInt(draftTotalChapters, 10);

    if (!cleanName || !cleanTitle || !cleanAuthor) {
      setCreateError("Provide a salon name, book title, and author.");
      return;
    }

    if (!Number.isFinite(parsedChapters) || parsedChapters < 1) {
      setCreateError("Chapter count must be at least 1.");
      return;
    }

    const linkedVaultBook = selectedVaultBookId
      ? vaultBooks.find((book) => book.book_id === selectedVaultBookId)
      : undefined;

    const created = createBookClub({
      name: cleanName,
      tagline: draftTagline.trim() || undefined,
      bookTitle: cleanTitle,
      bookAuthor: cleanAuthor,
      linkedBookId: linkedVaultBook?.book_id,
      coverUrl: linkedVaultBook?.cover_url ?? undefined,
      totalChapters: parsedChapters,
      nextMeetingLabel: draftNextMeeting.trim() || "Thursday, 19:00 UTC",
    });

    setSelectedClubId(created.id);
    setClubFilter("all");
    setSearchQuery("");
    setMobileTab("discussion");
    setCreateModalOpen(false);
    resetCreateForm();
    toast.success(`"${created.name}" is now open in The Salon.`);

    void createCloudClub({
      name: cleanName,
      tagline: draftTagline.trim() || undefined,
      bookTitle: cleanTitle,
      bookAuthor: cleanAuthor,
      linkedBookId: linkedVaultBook?.book_id,
      totalChapters: parsedChapters,
      nextMeetingLabel: draftNextMeeting.trim() || "Thursday, 19:00 UTC",
      authorName: readerIdentity.name,
      authorHandle: readerIdentity.handle,
    })
      .then(async (res) => {
        if (res.supported && res.clubId) {
          const synced = await fetchCloudClubsState().catch(() => null);
          if (synced?.supported && synced.state) {
            hydrateClubsState(synced.state);
            setSelectedClubId(res.clubId);
          }
        }
      })
      .catch(() => {});
  };

  const handleJoinInviteSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const cleanCode = inviteCodeInput.trim().toUpperCase();
    if (!cleanCode) {
      setInviteError("Enter an invite code such as PT-A8K2M4.");
      return;
    }

    setJoiningInvite(true);
    setInviteError(null);
    try {
      const res = await joinClubByInviteCodeAction(cleanCode);
      if (!res.supported) {
        setInviteError("Invite joining requires the v2 Supabase schema migration.");
        return;
      }
      if (!res.clubId) {
        setInviteError("No reading club matches that invite code.");
        return;
      }
      const synced = await fetchCloudClubsState();
      if (synced.supported && synced.state) {
        hydrateClubsState(synced.state);
      }
      setSelectedClubId(res.clubId);
      setClubFilter("all");
      setMobileTab("discussion");
      setInviteModalOpen(false);
      setInviteCodeInput("");
      toast.success("Joined buddy read by invite code.");
    } catch (err) {
      setInviteError(err instanceof Error ? err.message : "Could not join club.");
    } finally {
      setJoiningInvite(false);
    }
  };

  const hasActiveClubFilters = clubFilter !== "all" || Boolean(searchQuery.trim());

  const renderClubDirectory = (switchMobileOnSelect: boolean) => (
    <section aria-label="Active Buddy Reads" className="space-y-4">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="space-y-0.5">
            <p className="pt-small-caps text-[length:var(--step--1)] font-medium text-[var(--ink-3)]">
              Buddy Reads
            </p>
            <h2 className="font-editorial text-[length:var(--step-2)] font-medium text-[var(--text-primary)]">
              Active Salons
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter salons">
            <Pill
              active={clubFilter === "all"}
              onClick={() => setClubFilter("all")}
            >
              All ({clubsState.clubs.length})
            </Pill>
            <Pill
              active={clubFilter === "joined"}
              onClick={() => setClubFilter("joined")}
            >
              Joined ({joinedCount})
            </Pill>
          </div>
        </div>

        <Input
          aria-label="Search salons or books"
          value={searchQuery}
          onChange={(event) => setSearchQuery(event.target.value)}
          placeholder="Search salons, titles, or authors..."
          leadingIcon={<Search />}
          surface="surface"
        />
      </div>

      {filteredClubs.length === 0 ? (
        <Card variant="surface" padding="sm">
          <EmptyState
            sentence={
              hasActiveClubFilters
                ? "No reading salons match your current filter."
                : "No buddy reads are active yet. Gather readers around a book from your Vault."
            }
            action={
              hasActiveClubFilters ? (
                <Button
                  type="button"
                  variant="standard"
                  size="sm"
                  onClick={() => {
                    setClubFilter("all");
                    setSearchQuery("");
                  }}
                >
                  Clear Filters
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="strong"
                  size="sm"
                  icon={<Plus />}
                  onClick={() => setCreateModalOpen(true)}
                >
                  Start a Buddy Read
                </Button>
              )
            }
          />
        </Card>
      ) : (
        <div className="space-y-3.5">
          {filteredClubs.map((club) => (
            <ClubCard
              key={club.id}
              club={club}
              isSelected={activeClub?.id === club.id}
              onSelect={(clubId) => handleSelectClub(clubId, switchMobileOnSelect)}
              onToggleMembership={handleToggleMembership}
            />
          ))}
        </div>
      )}
    </section>
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-6 lg:py-10 space-y-6">
      {/* Salon Masthead */}
      <div
        role="banner"
        className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[var(--border-subtle)] pb-5"
      >
        <div className="min-w-0 space-y-1.5">
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--ink-3)]">
            The Salon
          </p>
          <h1 className="font-editorial text-[length:var(--step-4)] font-medium leading-[1.1] tracking-tight text-[var(--text-primary)]">
            Book Clubs &amp; Buddy Reads
          </h1>
          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <Badge tone="neutral" size="sm" icon={<Users />}>
              {clubsState.clubs.length} active {clubsState.clubs.length === 1 ? "salon" : "salons"}
            </Badge>
            <Badge tone="sage" size="sm" dot>
              {joinedCount} joined
            </Badge>
            {!loading ? (
              <span className="font-mono text-xs text-[var(--ink-3)]">
                Reading as {readerIdentity.name}
              </span>
            ) : null}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
          <Button
            type="button"
            variant="standard"
            size="md"
            icon={<Users />}
            onClick={() => {
              setInviteError(null);
              setInviteCodeInput("");
              setInviteModalOpen(true);
            }}
            className="flex-1 sm:flex-initial justify-center"
          >
            Join with Code
          </Button>
          <Button
            type="button"
            variant="strong"
            size="md"
            icon={<BookPlus />}
            onClick={() => {
              resetCreateForm();
              setCreateModalOpen(true);
            }}
            className="flex-1 sm:flex-initial justify-center"
          >
            Start a Buddy Read
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 space-y-4">
            {[0, 1].map((idx) => (
              <Card key={idx} variant="surface" padding="sm" className="space-y-3">
                <div className="flex items-start gap-3.5">
                  <SkeletonCover size="sm" className="w-16 shrink-0" />
                  <div className="flex-1 space-y-2">
                    <SkeletonLine width="3/4" height="lg" />
                    <SkeletonLine width="1/2" height="sm" />
                    <SkeletonLine width="full" height="sm" />
                  </div>
                </div>
                <SkeletonLine width="full" height="sm" />
              </Card>
            ))}
          </div>
          <div className="lg:col-span-7 space-y-4">
            <SkeletonBlock lines={4} />
            <SkeletonBlock lines={5} />
          </div>
        </div>
      ) : (
        <>
          {/* Mobile & Tablet (< lg) Tabbed Workspace */}
          <div className="lg:hidden space-y-5">
            <Tabs
              ariaLabel="Salon sections"
              tabs={mobileTabs}
              value={mobileTab}
              onValueChange={setMobileTab}
              variant="pills"
              className="w-full"
              tabClassName="flex-1"
            />

            {mobileTab === "clubs" ? (
              <div
                id={`${pageId}-panel-clubs`}
                role="tabpanel"
                aria-label="Buddy Reads"
              >
                {renderClubDirectory(true)}
              </div>
            ) : null}

            {mobileTab === "discussion" ? (
              <div
                id={`${pageId}-panel-discussion`}
                role="tabpanel"
                aria-label="Discussion and Milestones"
                className="space-y-4"
              >
                {clubsState.clubs.length > 1 && activeClub ? (
                  <Select
                    label="Active salon"
                    value={activeClub.id}
                    options={clubSwitcherOptions}
                    onChange={(event) => handleSelectClub(event.target.value, false)}
                  />
                ) : null}

                {activeClub ? (
                  <SpoilerThreadPanel
                    key={activeClub.id}
                    club={activeClub}
                    onUpdateChapter={handleUpdateChapter}
                    onToggleMilestone={handleToggleMilestone}
                    onAddThread={handleAddThread}
                    onAddComment={handleAddComment}
                    readerName={readerIdentity.name}
                    readerHandle={readerIdentity.handle}
                  />
                ) : (
                  <EmptyState
                    sentence="Select or create a buddy read to open its discussion threads."
                    action={
                      <Button
                        type="button"
                        variant="strong"
                        icon={<Plus />}
                        onClick={() => setCreateModalOpen(true)}
                      >
                        Start a Buddy Read
                      </Button>
                    }
                  />
                )}
              </div>
            ) : null}

            {mobileTab === "friends" ? (
              <div
                id={`${pageId}-panel-friends`}
                role="tabpanel"
                aria-label="Friends Activity"
              >
                <FriendsActivityFeed
                  activities={clubsState.activities}
                  onToggleLike={handleToggleActivityLike}
                />
              </div>
            ) : null}
          </div>

          {/* Desktop (lg+: 1024px & 1440px) Split Editorial Workspace */}
          <div className="hidden lg:grid lg:grid-cols-12 lg:gap-6 lg:items-start">
            <div className="lg:col-span-5 space-y-6">
              {renderClubDirectory(false)}
              <FriendsActivityFeed
                activities={clubsState.activities}
                onToggleLike={handleToggleActivityLike}
              />
            </div>

            <div className="lg:col-span-7">
              {activeClub ? (
                <SpoilerThreadPanel
                  key={activeClub.id}
                  club={activeClub}
                  onUpdateChapter={handleUpdateChapter}
                  onToggleMilestone={handleToggleMilestone}
                  onAddThread={handleAddThread}
                  onAddComment={handleAddComment}
                  readerName={readerIdentity.name}
                  readerHandle={readerIdentity.handle}
                />
              ) : (
                <Card variant="surface" padding="lg">
                  <EmptyState
                    sentence="No salon is selected yet. Pick a buddy read on the left or start a new one."
                    action={
                      <Button
                        type="button"
                        variant="strong"
                        icon={<Plus />}
                        onClick={() => setCreateModalOpen(true)}
                      >
                        Start a Buddy Read
                      </Button>
                    }
                  />
                </Card>
              )}
            </div>
          </div>
        </>
      )}

      {/* Start a Buddy Read Modal */}
      <ModalDialog
        open={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        title="Start a Buddy Read"
        description="Link a volume from your Vault or enter any edition to open a synchronized salon."
        size="md"
      >
        <form onSubmit={handleCreateClubSubmit} className="space-y-4">
          {vaultBooks.length > 0 ? (
            <Select
              label="Link a book from your Vault (optional)"
              value={selectedVaultBookId}
              options={vaultSelectOptions}
              description="Selecting a book links its dossier and cover directly into the salon."
              onChange={(event) => handleVaultSelectionChange(event.target.value)}
            />
          ) : null}

          <Input
            label="Salon name"
            required
            value={draftName}
            placeholder="e.g. Late Autumn Nocturnes"
            onChange={(event) => {
              setDraftName(event.target.value);
              if (createError) setCreateError(null);
            }}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <Input
              label="Book title"
              required
              value={draftBookTitle}
              placeholder="e.g. Invisible Cities"
              onChange={(event) => {
                setDraftBookTitle(event.target.value);
                if (createError) setCreateError(null);
              }}
            />
            <Input
              label="Author"
              required
              value={draftBookAuthor}
              placeholder="e.g. Italo Calvino"
              onChange={(event) => {
                setDraftBookAuthor(event.target.value);
                if (createError) setCreateError(null);
              }}
            />
          </div>

          <Input
            label="Salon tagline (optional)"
            value={draftTagline}
            placeholder="e.g. Reading two chapters together each Sunday evening."
            onChange={(event) => setDraftTagline(event.target.value)}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <Input
              label="Total chapters"
              type="number"
              min={1}
              max={500}
              required
              value={draftTotalChapters}
              onChange={(event) => {
                setDraftTotalChapters(event.target.value);
                if (createError) setCreateError(null);
              }}
            />
            <Input
              label="Next gathering"
              value={draftNextMeeting}
              placeholder="e.g. Thursday, 19:00 UTC"
              onChange={(event) => setDraftNextMeeting(event.target.value)}
            />
          </div>

          {createError ? (
            <p
              role="alert"
              className="text-[length:var(--step--1)] font-medium text-[var(--danger)]"
            >
              {createError}
            </p>
          ) : null}

          <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[var(--border-subtle)] pt-4">
            <Button
              type="button"
              variant="standard"
              size="md"
              onClick={() => setCreateModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="strong" size="md" icon={<BookPlus />}>
              Launch Buddy Read
            </Button>
          </div>
        </form>
      </ModalDialog>

      <ModalDialog
        open={inviteModalOpen}
        onClose={() => {
          if (!joiningInvite) setInviteModalOpen(false);
        }}
        title="Join a Reading Club"
        description="Enter a buddy read invite code shared by another reader."
        size="sm"
        preventClose={joiningInvite}
      >
        <form onSubmit={(event) => void handleJoinInviteSubmit(event)} className="space-y-4">
          <Input
            label="Invite Code"
            required
            placeholder="e.g. PT-A8K2M4"
            value={inviteCodeInput}
            onChange={(event) => {
              setInviteCodeInput(event.target.value);
              if (inviteError) setInviteError(null);
            }}
            error={inviteError ?? undefined}
          />
          <div className="flex justify-end gap-2.5 border-t border-[var(--border-subtle)] pt-3">
            <Button
              type="button"
              variant="quiet"
              size="md"
              disabled={joiningInvite}
              onClick={() => setInviteModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="strong" size="md" loading={joiningInvite}>
              Join Club
            </Button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}

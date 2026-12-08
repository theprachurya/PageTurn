"use client";

import { useId, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  BookOpen,
  Calendar,
  Check,
  Eye,
  EyeOff,
  MessageSquarePlus,
  Minus,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Users,
} from "lucide-react";
import { BookCover } from "@/components/books/book-cover";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Textarea } from "@/components/ui/input";
import { ProgressRing } from "@/components/ui/progress-ring";
import { Switch } from "@/components/ui/switch";
import {
  CURRENT_MEMBER_ID,
  getClubMilestoneProgress,
  isCommentSpoilerProtected,
  type AddClubThreadInput,
  type AddThreadCommentInput,
  type BookClub,
} from "@/lib/clubs-store";
import { cn } from "@/lib/utils";

export interface SpoilerThreadPanelProps {
  club: BookClub;
  onUpdateChapter: (clubId: string, chapter: number) => void;
  onToggleMilestone: (clubId: string, milestoneId: string) => void;
  onAddThread: (clubId: string, input: AddClubThreadInput) => void;
  onAddComment: (clubId: string, threadId: string, input: AddThreadCommentInput) => void;
  readerName?: string;
  readerHandle?: string;
}

interface CommentComposerDraft {
  body: string;
  chapterNumber: string;
  pageNumber: string;
  hasSpoiler: boolean;
  error?: string;
}

function formatShortDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Recently";
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

export function SpoilerThreadPanel({
  club,
  onUpdateChapter,
  onToggleMilestone,
  onAddThread,
  onAddComment,
  readerName = "You",
  readerHandle = "@reader",
}: SpoilerThreadPanelProps) {
  const baseId = useId();

  const [revealAllSpoilers, setRevealAllSpoilers] = useState(false);
  const [revealedCommentIds, setRevealedCommentIds] = useState<Set<string>>(() => new Set());
  const [newThreadOpen, setNewThreadOpen] = useState(false);

  const [threadTitle, setThreadTitle] = useState("");
  const [threadChapter, setThreadChapter] = useState(() =>
    String(Math.max(1, club.userCurrentChapter || 1))
  );
  const [threadPage, setThreadPage] = useState("");
  const [threadBody, setThreadBody] = useState("");
  const [threadSpoiler, setThreadSpoiler] = useState(false);
  const [threadError, setThreadError] = useState<string | null>(null);

  const [openComposerThreadId, setOpenComposerThreadId] = useState<string | null>(
    () => club.threads[0]?.id ?? null
  );
  const [commentDrafts, setCommentDrafts] = useState<Record<string, CommentComposerDraft>>({});

  const milestoneProgress = useMemo(() => getClubMilestoneProgress(club), [club]);
  const totalComments = useMemo(
    () => club.threads.reduce((acc, thread) => acc + thread.comments.length, 0),
    [club.threads]
  );

  const getDraftForThread = (threadId: string, fallbackChapter: number): CommentComposerDraft => {
    return (
      commentDrafts[threadId] ?? {
        body: "",
        chapterNumber: String(Math.max(1, club.userCurrentChapter || fallbackChapter)),
        pageNumber: "",
        hasSpoiler: false,
      }
    );
  };

  const updateThreadDraft = (
    threadId: string,
    fallbackChapter: number,
    patch: Partial<CommentComposerDraft>
  ) => {
    setCommentDrafts((prev) => {
      const current = prev[threadId] ?? {
        body: "",
        chapterNumber: String(Math.max(1, club.userCurrentChapter || fallbackChapter)),
        pageNumber: "",
        hasSpoiler: false,
      };
      return {
        ...prev,
        [threadId]: {
          ...current,
          ...patch,
        },
      };
    });
  };

  const toggleRevealComment = (commentId: string) => {
    setRevealedCommentIds((prev) => {
      const next = new Set(prev);
      if (next.has(commentId)) next.delete(commentId);
      else next.add(commentId);
      return next;
    });
  };

  const handleToggleRevealAll = () => {
    if (revealAllSpoilers) {
      setRevealAllSpoilers(false);
      setRevealedCommentIds(new Set());
    } else {
      setRevealAllSpoilers(true);
    }
  };

  const handleCreateThreadSubmit = (event: FormEvent) => {
    event.preventDefault();
    const trimmedTitle = threadTitle.trim();
    if (!trimmedTitle) {
      setThreadError("Enter a discussion topic title.");
      return;
    }

    const parsedChapter = Number.parseInt(threadChapter, 10);
    const chapterNumber = Number.isFinite(parsedChapter)
      ? Math.max(1, Math.min(club.totalChapters, parsedChapter))
      : Math.max(1, club.userCurrentChapter || 1);

    const parsedPage = threadPage.trim() ? Number.parseInt(threadPage, 10) : undefined;
    const pageNumber =
      parsedPage !== undefined && Number.isFinite(parsedPage) && parsedPage > 0
        ? parsedPage
        : undefined;

    onAddThread(club.id, {
      title: trimmedTitle,
      chapterNumber,
      pageNumber,
      authorName: readerName,
      authorHandle: readerHandle,
      initialBody: threadBody.trim() || undefined,
      hasSpoiler: threadSpoiler,
    });

    setThreadTitle("");
    setThreadChapter(String(Math.max(1, club.userCurrentChapter || 1)));
    setThreadPage("");
    setThreadBody("");
    setThreadSpoiler(false);
    setThreadError(null);
    setNewThreadOpen(false);
  };

  const handleCommentSubmit = (
    event: FormEvent,
    threadId: string,
    fallbackChapter: number
  ) => {
    event.preventDefault();
    const draft = getDraftForThread(threadId, fallbackChapter);
    const trimmedBody = draft.body.trim();
    if (!trimmedBody) {
      updateThreadDraft(threadId, fallbackChapter, {
        error: "Write a comment before posting.",
      });
      return;
    }

    const parsedChapter = Number.parseInt(draft.chapterNumber, 10);
    const chapterNumber = Number.isFinite(parsedChapter)
      ? Math.max(1, Math.min(club.totalChapters, parsedChapter))
      : Math.max(1, club.userCurrentChapter || fallbackChapter);

    const parsedPage = draft.pageNumber.trim()
      ? Number.parseInt(draft.pageNumber, 10)
      : undefined;
    const pageNumber =
      parsedPage !== undefined && Number.isFinite(parsedPage) && parsedPage > 0
        ? parsedPage
        : undefined;

    onAddComment(club.id, threadId, {
      authorName: readerName,
      authorHandle: readerHandle,
      chapterNumber,
      pageNumber,
      hasSpoiler: draft.hasSpoiler,
      body: trimmedBody,
      isOwn: true,
    });

    setCommentDrafts((prev) => ({
      ...prev,
      [threadId]: {
        body: "",
        chapterNumber: String(chapterNumber),
        pageNumber: "",
        hasSpoiler: false,
      },
    }));
  };

  return (
    <div className="space-y-6">
      {/* Active Salon Overview & Chapter Checkpoint */}
      <Card variant="surface" padding="md" className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start gap-4">
          <div className="w-20 sm:w-24 shrink-0">
            <BookCover
              title={club.bookTitle}
              author={club.bookAuthor}
              coverUrl={club.coverUrl}
              showRibbon={club.joined}
              size="md"
            />
          </div>

          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <p className="pt-small-caps text-[length:var(--step--1)] font-medium text-[var(--ink-3)]">
                Active Salon
              </p>
              {club.joined ? (
                <Badge tone="sage" size="sm" dot>
                  Member
                </Badge>
              ) : (
                <Badge tone="neutral" size="sm">
                  Previewing
                </Badge>
              )}
            </div>

            <h2 className="font-editorial text-[length:var(--step-3)] font-medium leading-tight tracking-tight text-[var(--text-primary)]">
              {club.name}
            </h2>

            <p className="text-[length:var(--step-0)] text-[var(--text-secondary)]">
              Reading{" "}
              <span className="font-medium text-[var(--text-primary)]">
                {club.bookTitle}
              </span>{" "}
              by {club.bookAuthor}
            </p>

            <p className="text-[length:var(--step--1)] leading-relaxed text-[var(--ink-3)]">
              {club.tagline}
            </p>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Badge tone="neutral" size="sm" icon={<Users />}>
                {club.memberCount} {club.memberCount === 1 ? "reader" : "readers"}
              </Badge>
              {club.inviteCode ? (
                <Badge tone="outline" size="sm">
                  Invite: {club.inviteCode}
                </Badge>
              ) : null}
              <Badge tone="outline" size="sm" icon={<Calendar />}>
                {club.nextMeetingLabel}
              </Badge>
              {club.linkedBookId ? (
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href={`/book/${club.linkedBookId}`}
                    className="inline-flex min-h-8 items-center gap-1 rounded-[var(--r-1)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-1 text-[length:var(--step--1)] font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--hairline-strong)]"
                  >
                    <BookOpen className="size-3.5" aria-hidden="true" />
                    <span>Dossier</span>
                  </Link>
                  <Link
                    href={`/read/${club.linkedBookId}`}
                    className="inline-flex min-h-8 items-center gap-1 rounded-[var(--r-1)] border border-[var(--accent-primary)] bg-[var(--accent-primary)] px-2.5 py-1 text-[length:var(--step--1)] font-medium text-[var(--accent-ink)] transition-colors hover:bg-[var(--accent-hover)]"
                  >
                    <span>Open Reader</span>
                  </Link>
                </div>
              ) : null}
            </div>
          </div>
        </div>

        {/* Chapter Checkpoint Slider & Stepper */}
        <div className="rounded-[var(--r-2)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <label
                htmlFor={`${baseId}-chapter-range`}
                className="block text-[length:var(--step--1)] font-medium text-[var(--text-primary)]"
              >
                Your Chapter Checkpoint
              </label>
              <p className="text-[length:var(--step--1)] text-[var(--text-secondary)]">
                Comments marked as spoilers or beyond Chapter {club.userCurrentChapter} stay blurred.
              </p>
            </div>

            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="standard"
                size="sm"
                aria-label="Decrease current chapter"
                disabled={club.userCurrentChapter <= 0}
                onClick={() =>
                  onUpdateChapter(club.id, Math.max(0, club.userCurrentChapter - 1))
                }
                icon={<Minus />}
                className="px-2.5"
              />
              <Badge tone="accent" size="md">
                Ch. {club.userCurrentChapter} / {club.totalChapters}
              </Badge>
              <Button
                type="button"
                variant="standard"
                size="sm"
                aria-label="Increase current chapter"
                disabled={club.userCurrentChapter >= club.totalChapters}
                onClick={() =>
                  onUpdateChapter(
                    club.id,
                    Math.min(club.totalChapters, club.userCurrentChapter + 1)
                  )
                }
                icon={<Plus />}
                className="px-2.5"
              />
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="font-mono text-xs text-[var(--ink-3)] tabular-nums">0</span>
            <input
              id={`${baseId}-chapter-range`}
              type="range"
              min={0}
              max={club.totalChapters}
              step={1}
              value={club.userCurrentChapter}
              aria-label="Current chapter checkpoint"
              onChange={(event) =>
                onUpdateChapter(club.id, Number.parseInt(event.target.value, 10) || 0)
              }
              className="h-2 w-full cursor-pointer accent-[var(--accent-primary)]"
            />
            <span className="font-mono text-xs text-[var(--ink-3)] tabular-nums">
              {club.totalChapters}
            </span>
          </div>
        </div>
      </Card>

      {/* Synchronized Milestones Checklist */}
      <Card variant="surface">
        <CardHeader className="border-b border-[var(--border-subtle)] pb-4">
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0 space-y-1">
              <p className="pt-small-caps text-[length:var(--step--1)] font-medium text-[var(--ink-3)]">
                Reading Pace
              </p>
              <CardTitle as="h3">Synchronized Milestones</CardTitle>
              <CardDescription>
                {milestoneProgress.completedCount} of {milestoneProgress.totalMilestones}{" "}
                checkpoints checked off with your circle.
              </CardDescription>
            </div>
            <ProgressRing
              value={milestoneProgress.percentage}
              size={52}
              strokeWidth={4}
              tone="sage"
              ariaLabel="Club milestone completion"
            />
          </div>
        </CardHeader>

        <CardContent className="pt-4">
          <ul className="space-y-2.5" aria-label="Club reading milestones">
            {club.milestones.map((milestone) => {
              const isCompleted = milestone.completedByMemberIds.includes(CURRENT_MEMBER_ID);
              return (
                <li key={milestone.id}>
                  <button
                    type="button"
                    aria-pressed={isCompleted}
                    onClick={() => onToggleMilestone(club.id, milestone.id)}
                    className={cn(
                      "flex w-full min-h-11 items-center justify-between gap-3 rounded-[var(--r-2)] border px-3.5 py-2.5 text-left transition-colors cursor-pointer",
                      "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]",
                      isCompleted
                        ? "border-[color-mix(in_oklab,var(--accent-sage)_40%,transparent)] bg-[color-mix(in_oklab,var(--accent-sage)_9%,var(--bg-surface))]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)]"
                    )}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        aria-hidden="true"
                        className={cn(
                          "inline-flex size-5 shrink-0 items-center justify-center rounded-full border transition-colors",
                          isCompleted
                            ? "border-[var(--accent-sage)] bg-[var(--accent-sage)] text-[var(--accent-ink)]"
                            : "border-[var(--hairline-strong)] bg-[var(--bg-surface)]"
                        )}
                      >
                        {isCompleted ? <Check className="size-3" /> : null}
                      </span>
                      <div className="min-w-0">
                        <p
                          className={cn(
                            "text-[length:var(--step-0)] font-medium leading-snug",
                            isCompleted
                              ? "text-[var(--text-primary)]"
                              : "text-[var(--text-primary)]"
                          )}
                        >
                          {milestone.label}
                        </p>
                        <p className="font-mono text-xs text-[var(--ink-3)] tabular-nums">
                          {milestone.chapterRange} - Target {milestone.targetDate}
                        </p>
                      </div>
                    </div>

                    <Badge tone={isCompleted ? "sage" : "neutral"} size="sm">
                      {milestone.completedByMemberIds.length} synced
                    </Badge>
                  </button>
                </li>
              );
            })}
          </ul>
        </CardContent>
      </Card>

      {/* Spoiler-Safe Discussion Threads */}
      <Card variant="surface">
        <CardHeader className="border-b border-[var(--border-subtle)] pb-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <p className="pt-small-caps text-[length:var(--step--1)] font-medium text-[var(--ink-3)]">
                Spoiler-Safe Discussion
              </p>
              <CardTitle as="h3">
                Salon Threads ({club.threads.length})
              </CardTitle>
              <CardDescription className="font-mono text-xs tabular-nums">
                {totalComments} {totalComments === 1 ? "comment" : "comments"} anchored by chapter and page
              </CardDescription>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant={revealAllSpoilers ? "secondary" : "standard"}
                size="sm"
                aria-pressed={revealAllSpoilers}
                icon={revealAllSpoilers ? <ShieldCheck /> : <Eye />}
                onClick={handleToggleRevealAll}
              >
                {revealAllSpoilers ? "Enforce Spoiler Shield" : "Reveal All"}
              </Button>

              <Button
                type="button"
                variant={newThreadOpen ? "standard" : "strong"}
                size="sm"
                aria-expanded={newThreadOpen}
                icon={newThreadOpen ? undefined : <MessageSquarePlus />}
                onClick={() => {
                  setNewThreadOpen((prev) => !prev);
                  setThreadError(null);
                }}
              >
                {newThreadOpen ? "Cancel" : "New Thread"}
              </Button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="pt-5 space-y-5">
          {newThreadOpen ? (
            <form
              onSubmit={handleCreateThreadSubmit}
              className="rounded-[var(--r-2)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4 space-y-4"
            >
              <div className="flex items-center justify-between gap-2">
                <h4 className="font-editorial text-[length:var(--step-1)] font-medium text-[var(--text-primary)]">
                  Open a Discussion Thread
                </h4>
                <Badge tone="neutral" size="sm">
                  Up to Ch. {club.totalChapters}
                </Badge>
              </div>

              <Input
                label="Thread topic"
                required
                surface="surface"
                value={threadTitle}
                error={threadError ?? undefined}
                placeholder="e.g. Recurring motif of winter windows in Part II"
                onChange={(event) => {
                  setThreadTitle(event.target.value);
                  if (threadError) setThreadError(null);
                }}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input
                  label="Chapter number"
                  type="number"
                  min={1}
                  max={club.totalChapters}
                  required
                  surface="surface"
                  value={threadChapter}
                  onChange={(event) => setThreadChapter(event.target.value)}
                />
                <Input
                  label="Page number (optional)"
                  type="number"
                  min={1}
                  surface="surface"
                  value={threadPage}
                  placeholder="e.g. 142"
                  onChange={(event) => setThreadPage(event.target.value)}
                />
              </div>

              <Textarea
                label="Opening note (optional)"
                surface="surface"
                rows={3}
                value={threadBody}
                placeholder="Share an observation, question, or passage reference..."
                onChange={(event) => setThreadBody(event.target.value)}
              />

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <Switch
                  checked={threadSpoiler}
                  onCheckedChange={setThreadSpoiler}
                  label="Spoiler shield"
                  description="Blur opening note until a reader clicks to reveal."
                  className="py-0"
                />

                <Button type="submit" variant="strong" size="md">
                  Post Thread
                </Button>
              </div>
            </form>
          ) : null}

          {club.threads.length === 0 ? (
            <EmptyState
              sentence="No threads have been opened for this salon yet. Start the first chapter conversation."
              action={
                <Button
                  type="button"
                  variant="strong"
                  size="md"
                  icon={<MessageSquarePlus />}
                  onClick={() => setNewThreadOpen(true)}
                >
                  Start First Thread
                </Button>
              }
            />
          ) : (
            <div className="space-y-4">
              {club.threads.map((thread) => {
                const isComposerOpen = openComposerThreadId === thread.id;
                const draft = getDraftForThread(thread.id, thread.chapterNumber);
                const composerPanelId = `${baseId}-composer-${thread.id}`;

                return (
                  <article
                    key={thread.id}
                    className="rounded-[var(--r-2)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5 space-y-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge tone="accent" size="sm">
                            Chapter {thread.chapterNumber}
                          </Badge>
                          {thread.pageNumber ? (
                            <Badge tone="outline" size="sm">
                              Page {thread.pageNumber}
                            </Badge>
                          ) : null}
                          <span className="font-mono text-[11px] text-[var(--ink-3)] tabular-nums">
                            Started by {thread.authorName} on {formatShortDate(thread.createdAt)}
                          </span>
                        </div>
                        <h4 className="font-editorial text-[length:var(--step-1)] font-medium leading-snug text-[var(--text-primary)]">
                          {thread.title}
                        </h4>
                      </div>

                      <Button
                        type="button"
                        variant={isComposerOpen ? "secondary" : "standard"}
                        size="sm"
                        aria-expanded={isComposerOpen}
                        aria-controls={composerPanelId}
                        onClick={() =>
                          setOpenComposerThreadId((prev) =>
                            prev === thread.id ? null : thread.id
                          )
                        }
                      >
                        {isComposerOpen ? "Hide Composer" : "Add Comment"}
                      </Button>
                    </div>

                    {/* Comments inside Thread */}
                    {thread.comments.length > 0 ? (
                      <div className="space-y-3 border-t border-[var(--border-subtle)] pt-3.5">
                        {thread.comments.map((comment) => {
                          const isProtected = isCommentSpoilerProtected(
                            comment,
                            club.userCurrentChapter
                          );
                          const isRevealed =
                            revealAllSpoilers || revealedCommentIds.has(comment.id);
                          const isBlurred = isProtected && !isRevealed;
                          const bodyId = `${baseId}-cmt-body-${comment.id}`;

                          return (
                            <div
                              key={comment.id}
                              className="rounded-[var(--r-2)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/60 p-3.5 space-y-2.5"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-2 min-w-0">
                                  <span className="font-medium text-[length:var(--step--1)] text-[var(--text-primary)]">
                                    {comment.authorName}
                                  </span>
                                  <span className="font-mono text-[11px] text-[var(--ink-3)]">
                                    {comment.authorHandle}
                                  </span>
                                  {comment.isOwn ? (
                                    <Badge tone="sage" size="sm">
                                      You
                                    </Badge>
                                  ) : null}
                                </div>

                                <div className="flex flex-wrap items-center gap-1.5">
                                  <Badge tone="neutral" size="sm">
                                    Chapter {comment.chapterNumber}
                                  </Badge>
                                  {comment.pageNumber ? (
                                    <Badge tone="outline" size="sm">
                                      Page {comment.pageNumber}
                                    </Badge>
                                  ) : null}
                                  <span className="font-mono text-[11px] text-[var(--ink-3)] tabular-nums">
                                    {formatShortDate(comment.createdAt)}
                                  </span>
                                </div>
                              </div>

                              {isProtected ? (
                                <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--r-1)] border border-[color-mix(in_oklab,var(--ochre)_35%,transparent)] bg-[color-mix(in_oklab,var(--ochre)_10%,var(--bg-surface))] px-3 py-2">
                                  <span className="inline-flex items-center gap-1.5 text-[length:var(--step--1)] font-medium text-[var(--ochre)]">
                                    <ShieldAlert className="size-3.5 shrink-0" aria-hidden="true" />
                                    <span>
                                      {comment.chapterNumber > club.userCurrentChapter
                                        ? `Ahead of Chapter ${club.userCurrentChapter}`
                                        : "Marked as spoiler"}
                                    </span>
                                  </span>

                                  <Button
                                    type="button"
                                    variant="standard"
                                    size="sm"
                                    aria-expanded={isRevealed}
                                    aria-controls={bodyId}
                                    icon={isRevealed ? <EyeOff /> : <Eye />}
                                    onClick={() => toggleRevealComment(comment.id)}
                                  >
                                    {isRevealed
                                      ? "Hide spoiler"
                                      : `Chapter ${comment.chapterNumber} spoiler - Reveal comment`}
                                  </Button>
                                </div>
                              ) : null}

                              <div
                                id={bodyId}
                                aria-hidden={isBlurred ? "true" : undefined}
                                className={cn(
                                  "transition-[filter,opacity] duration-[var(--dur-2)] [transition-timing-function:var(--ease-paper)] motion-reduce:transition-none",
                                  isBlurred &&
                                    "blur-sm select-none pointer-events-none opacity-65"
                                )}
                              >
                                <p className="text-[length:var(--step-0)] leading-relaxed text-[var(--text-primary)] whitespace-pre-line break-words">
                                  {comment.body}
                                </p>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="border-t border-[var(--border-subtle)] pt-3 text-[length:var(--step--1)] text-[var(--ink-3)]">
                        No comments in this thread yet. Add the first chapter note below.
                      </p>
                    )}

                    {/* Inline Comment Composer */}
                    {isComposerOpen ? (
                      <form
                        id={composerPanelId}
                        onSubmit={(event) =>
                          handleCommentSubmit(event, thread.id, thread.chapterNumber)
                        }
                        className="rounded-[var(--r-2)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5 space-y-3"
                      >
                        <Textarea
                          label="Add comment"
                          required
                          surface="surface"
                          rows={2}
                          value={draft.body}
                          error={draft.error}
                          placeholder="Write your reply anchored to a chapter..."
                          onChange={(event) =>
                            updateThreadDraft(thread.id, thread.chapterNumber, {
                              body: event.target.value,
                              error: undefined,
                            })
                          }
                        />

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <Input
                            label="Chapter"
                            type="number"
                            min={1}
                            max={club.totalChapters}
                            required
                            surface="surface"
                            value={draft.chapterNumber}
                            onChange={(event) =>
                              updateThreadDraft(thread.id, thread.chapterNumber, {
                                chapterNumber: event.target.value,
                              })
                            }
                          />
                          <Input
                            label="Page (optional)"
                            type="number"
                            min={1}
                            surface="surface"
                            value={draft.pageNumber}
                            placeholder="Optional"
                            onChange={(event) =>
                              updateThreadDraft(thread.id, thread.chapterNumber, {
                                pageNumber: event.target.value,
                              })
                            }
                          />
                        </div>

                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <Switch
                            checked={draft.hasSpoiler}
                            onCheckedChange={(checked) =>
                              updateThreadDraft(thread.id, thread.chapterNumber, {
                                hasSpoiler: checked,
                              })
                            }
                            label="Has spoiler"
                            description="Blur this comment by default."
                            className="py-0"
                          />

                          <Button type="submit" variant="strong" size="sm">
                            Post Comment
                          </Button>
                        </div>
                      </form>
                    ) : null}
                  </article>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

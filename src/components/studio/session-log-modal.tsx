"use client";

import { useState, type FormEvent } from "react";
import { BookOpen, CheckCircle2, Clock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { appEvents } from "@/lib/app-events";
import {
  bumpProgressByPages,
  updateBookDossier,
  type ExtendedBookStatus,
} from "@/lib/book-dossier";
import { enqueue } from "@/lib/offline-queue";
import { toast } from "@/lib/toast";

export interface StudioBook {
  id: string;
  book_id: string;
  title: string;
  author: string | null;
  cover_url: string | null;
  status: string;
  effectiveStatus: ExtendedBookStatus;
  progress_percentage: number;
  current_cfi: string | null;
  last_read_at: string | null;
  pagesTotal: number;
  currentPage: number;
}

export interface SessionLogModalProps {
  open: boolean;
  onClose: () => void;
  book: StudioBook;
  defaultMinutes: number;
  sessionStartedAt: Date | null;
  onSessionLogged: (result: {
    bookId: string;
    minutesRead: number;
    pagesRead: number;
    nextPage: number;
    nextProgressPct: number;
  }) => void;
}

export function SessionLogModal({
  open,
  onClose,
  book,
  defaultMinutes,
  sessionStartedAt,
  onSessionLogged,
}: SessionLogModalProps) {
  const normalizedDefaultMinutes = Math.max(1, Math.round(defaultMinutes || 25));

  const [prevOpen, setPrevOpen] = useState(open);
  const [prevBookId, setPrevBookId] = useState(book.book_id);
  const [minutesDraft, setMinutesDraft] = useState(String(normalizedDefaultMinutes));
  const [pagesDraft, setPagesDraft] = useState("10");
  const [chapterDraft, setChapterDraft] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (open !== prevOpen || book.book_id !== prevBookId) {
    setPrevOpen(open);
    setPrevBookId(book.book_id);
    if (open) {
      setMinutesDraft(String(normalizedDefaultMinutes));
      setPagesDraft("10");
      setChapterDraft("");
      setErrorMsg(null);
      setSubmitting(false);
    }
  }

  const parsedMinutes = Number(minutesDraft);
  const safeMinutes = Number.isFinite(parsedMinutes) ? Math.max(0, Math.round(parsedMinutes)) : 0;

  const parsedPages = Number(pagesDraft);
  const safePages = Number.isFinite(parsedPages) ? Math.max(0, Math.round(parsedPages)) : 0;

  const projected = bumpProgressByPages(
    book.progress_percentage,
    safePages,
    book.pagesTotal
  );

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setErrorMsg(null);

    if (!minutesDraft.trim() || !Number.isFinite(parsedMinutes) || parsedMinutes < 1) {
      setErrorMsg("Enter at least 1 minute for this reading session.");
      return;
    }

    if (pagesDraft.trim() && (!Number.isFinite(parsedPages) || parsedPages < 0)) {
      setErrorMsg("Pages read must be 0 or greater.");
      return;
    }

    const durationMinutes = Math.min(1440, Math.max(1, Math.round(parsedMinutes)));
    const pagesRead = pagesDraft.trim() ? Math.min(5000, Math.max(0, Math.round(parsedPages))) : 0;
    const trimmedChapter = chapterDraft.trim();

    const endTime = new Date();
    const endIso = endTime.toISOString();
    const useTrackedStart =
      sessionStartedAt &&
      Math.abs((endTime.getTime() - sessionStartedAt.getTime()) / 60000 - durationMinutes) <= 2;
    const startTime = useTrackedStart
      ? sessionStartedAt
      : new Date(endTime.getTime() - durationMinutes * 60_000);

    const progressUpdate = bumpProgressByPages(
      book.progress_percentage,
      pagesRead,
      book.pagesTotal
    );

    setSubmitting(true);
    try {
      if (pagesRead > 0) {
        updateBookDossier(book.book_id, { currentPage: progressUpdate.nextPage });
        await enqueue({
          type: "syncProgress",
          args: {
            bookId: book.book_id,
            cfi: book.current_cfi || "",
            progressPercentage: progressUpdate.nextProgressPct,
            clientUpdatedAt: endIso,
          },
        });
      }

      await enqueue({
        type: "logSession",
        args: {
          bookId: book.book_id,
          startTime: startTime.toISOString(),
          endTime: endIso,
          durationMinutes,
          chapterName: trimmedChapter || null,
          wordsRead: pagesRead * 250,
        },
      });

      appEvents.notifyProgressUpdated();

      toast.success(
        pagesRead > 0
          ? `Logged ${durationMinutes}m and ${pagesRead} pages for "${book.title}"`
          : `Logged ${durationMinutes}m reading session for "${book.title}"`
      );

      onSessionLogged({
        bookId: book.book_id,
        minutesRead: durationMinutes,
        pagesRead,
        nextPage: progressUpdate.nextPage,
        nextProgressPct: progressUpdate.nextProgressPct,
      });
      onClose();
    } catch (err) {
      console.error("Failed to log studio session:", err);
      toast.error("Could not save reading session right now");
      setErrorMsg("Could not save session. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalDialog
      open={open}
      onClose={() => {
        if (!submitting) onClose();
      }}
      title="Complete & Log Session"
      description="Record your reading time and advance your progress in the Chronicle."
      size="md"
      preventClose={submitting}
    >
      <form onSubmit={(event) => void handleSubmit(event)} className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--r-2)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-4 py-3">
          <div className="min-w-0 space-y-0.5">
            <p className="font-editorial text-[length:var(--step-1)] font-medium text-[var(--text-primary)] truncate">
              {book.title}
            </p>
            <p className="text-[length:var(--step--1)] text-[var(--text-secondary)] truncate">
              {book.author || "Unattributed"}
            </p>
          </div>
          <Badge tone="neutral" size="md" className="shrink-0">
            Page {book.currentPage} of {book.pagesTotal} ({Math.round(book.progress_percentage)}%)
          </Badge>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Minutes read"
            type="number"
            min={1}
            max={1440}
            step={1}
            required
            value={minutesDraft}
            onChange={(event) => setMinutesDraft(event.target.value)}
            leadingIcon={<Clock className="size-4" />}
            hint={safeMinutes > 0 ? `Est. ${safePages * 250} words at 250 w/page` : undefined}
            disabled={submitting}
          />

          <div className="space-y-2">
            <Input
              label="Pages read"
              type="number"
              min={0}
              max={5000}
              step={1}
              value={pagesDraft}
              onChange={(event) => setPagesDraft(event.target.value)}
              leadingIcon={<BookOpen className="size-4" />}
              hint={
                safePages > 0
                  ? `Advances to Page ${projected.nextPage} of ${book.pagesTotal} (${projected.nextProgressPct}%)`
                  : "Leave at 0 to log reading time only"
              }
              disabled={submitting}
            />
            <div className="flex flex-wrap gap-1.5">
              {[0, 5, 10, 20, 35].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  disabled={submitting}
                  onClick={() => setPagesDraft(String(preset))}
                  className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-1 font-mono text-[11px] font-medium text-[var(--text-secondary)] hover:border-[var(--hairline-strong)] hover:text-[var(--text-primary)] transition-colors cursor-pointer disabled:opacity-50"
                >
                  {preset === 0 ? "0p" : `+${preset}p`}
                </button>
              ))}
            </div>
          </div>
        </div>

        <Input
          label="Chapter or section (optional)"
          type="text"
          value={chapterDraft}
          onChange={(event) => setChapterDraft(event.target.value)}
          placeholder="e.g. Chapter 4: The Winter Study"
          disabled={submitting}
        />

        {errorMsg ? (
          <p role="alert" className="text-[length:var(--step--1)] font-medium text-[var(--danger)]">
            {errorMsg}
          </p>
        ) : null}

        <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[var(--border-subtle)] pt-4">
          <Button
            type="button"
            variant="standard"
            size="md"
            disabled={submitting}
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            variant="strong"
            size="md"
            loading={submitting}
            icon={<CheckCircle2 className="size-4" />}
          >
            Save Session
          </Button>
        </div>
      </form>
    </ModalDialog>
  );
}

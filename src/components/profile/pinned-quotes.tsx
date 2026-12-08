"use client";

import { useMemo, useState, type FormEvent } from "react";
import { Check, Copy, PinOff, Plus, Quote, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Textarea } from "@/components/ui/input";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { Tabs, type TabOption } from "@/components/ui/tabs";
import { formatQuoteCitation } from "@/lib/export-markdown";
import {
  deleteCloudPinnedQuote,
  saveCloudPinnedQuote,
} from "@/app/actions/profile.actions";
import { pinQuote, unpinQuote, type PinnedQuote } from "@/lib/profile-store";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

export interface SavedHighlightOption {
  id: string;
  bookId: string;
  text: string;
  note?: string | null;
  color?: string | null;
  bookTitle: string;
  bookAuthor: string | null;
  createdAt?: string | null;
}

export interface PinnedQuotesProps {
  quotes: PinnedQuote[];
  highlights: SavedHighlightOption[];
  className?: string;
}

type QuoteModalTab = "highlights" | "custom";

export function PinnedQuotes({ quotes, highlights, className }: PinnedQuotesProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<QuoteModalTab>("highlights");
  const [highlightSearch, setHighlightSearch] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [customText, setCustomText] = useState("");
  const [customTitle, setCustomTitle] = useState("");
  const [customAuthor, setCustomAuthor] = useState("");
  const [customNote, setCustomNote] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const validHighlights = useMemo(
    () => highlights.filter((item) => item.text.trim().length > 0),
    [highlights]
  );

  const filteredHighlights = useMemo(() => {
    const q = highlightSearch.trim().toLowerCase();
    if (!q) return validHighlights;
    return validHighlights.filter((hl) => {
      const hay = `${hl.text} ${hl.note ?? ""} ${hl.bookTitle} ${hl.bookAuthor ?? ""}`.toLowerCase();
      return hay.includes(q);
    });
  }, [validHighlights, highlightSearch]);

  const modalTabs: readonly TabOption<QuoteModalTab>[] = useMemo(
    () => [
      {
        value: "highlights",
        label: `Saved Highlights (${validHighlights.length})`,
        panelId: "pinned-quotes-highlights-panel",
      },
      {
        value: "custom",
        label: "Custom Passage",
        panelId: "pinned-quotes-custom-panel",
      },
    ],
    [validHighlights.length]
  );

  const isHighlightAlreadyPinned = (hl: SavedHighlightOption): boolean => {
    const cleanText = hl.text.trim().toLowerCase();
    const cleanTitle = hl.bookTitle.trim().toLowerCase();
    return quotes.some(
      (quote) =>
        quote.sourceHighlightId === hl.id ||
        (quote.text.trim().toLowerCase() === cleanText &&
          quote.bookTitle.trim().toLowerCase() === cleanTitle)
    );
  };

  const openModal = () => {
    setActiveTab(validHighlights.length > 0 ? "highlights" : "custom");
    setHighlightSearch("");
    setCustomText("");
    setCustomTitle("");
    setCustomAuthor("");
    setCustomNote("");
    setFormError(null);
    setModalOpen(true);
  };

  const handlePinHighlight = (hl: SavedHighlightOption) => {
    if (isHighlightAlreadyPinned(hl)) return;
    const input = {
      text: hl.text,
      bookTitle: hl.bookTitle,
      author: hl.bookAuthor ?? "Unknown Author",
      note: hl.note ?? undefined,
      sourceHighlightId: hl.id,
    };
    pinQuote(input);
    void saveCloudPinnedQuote(input).catch(() => {});
    toast.success("Passage pinned to your Study");
    setModalOpen(false);
  };

  const handleSubmitCustomQuote = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    const text = customText.trim();
    const bookTitle = customTitle.trim();
    const author = customAuthor.trim();

    if (!text) {
      setFormError("Please enter the passage you want to pin.");
      return;
    }
    if (!bookTitle) {
      setFormError("Please enter the book title for attribution.");
      return;
    }

    const beforeCount = quotes.length;
    const input = {
      text,
      bookTitle,
      author: author || "Unknown Author",
      note: customNote.trim() || undefined,
    };
    const nextState = pinQuote(input);

    if (nextState.pinnedQuotes.length === beforeCount) {
      setFormError("That exact passage from this book is already pinned.");
      return;
    }
    void saveCloudPinnedQuote(input).catch(() => {});

    toast.success("Passage pinned to your Study");
    setModalOpen(false);
  };

  const handleCopyCitation = async (quote: PinnedQuote) => {
    const citation = formatQuoteCitation({
      text: quote.text,
      title: quote.bookTitle,
      author: quote.author,
      note: quote.note,
    });
    if (!citation) return;

    try {
      await navigator.clipboard.writeText(citation);
      setCopiedId(quote.id);
      toast.success("Citation copied");
      setTimeout(() => {
        setCopiedId((current) => (current === quote.id ? null : current));
      }, 2000);
    } catch {
      toast.error("Unable to copy citation");
    }
  };

  const handleUnpin = (quote: PinnedQuote) => {
    unpinQuote(quote.id);
    void deleteCloudPinnedQuote(quote.id).catch(() => {});
    toast.success("Quote removed from Study");
  };

  return (
    <section aria-labelledby="pinned-quotes-heading" className={cn("space-y-4", className)}>
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="space-y-1">
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[var(--accent-primary)]">
            Commonplace Book
          </p>
          <h2
            id="pinned-quotes-heading"
            className="font-editorial text-[length:var(--step-2)] font-medium tracking-tight text-[var(--text-primary)]"
          >
            Pinned Quotes
          </h2>
          <p className="text-[length:var(--step--1)] text-[var(--text-secondary)]">
            Passages kept close at hand from your saved highlights and reading notes.
          </p>
        </div>

        <Button
          variant="strong"
          size="sm"
          icon={<Plus />}
          onClick={openModal}
        >
          Pin a Quote
        </Button>
      </div>

      {quotes.length === 0 ? (
        <Card variant="surface" padding="md">
          <EmptyState
            sentence="Keep your favorite lines in view by pinning a saved highlight or recording a passage from your desk."
            action={
              <Button variant="strong" icon={<Quote />} onClick={openModal}>
                Pin a Quote
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {quotes.map((quote) => {
            const isCopied = copiedId === quote.id;

            return (
              <Card
                key={quote.id}
                variant="surface"
                padding="md"
                className="flex flex-col justify-between gap-4 border-l-2 border-l-[var(--accent-primary)]"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <Quote
                      className="size-4 text-[var(--accent-primary)] opacity-80"
                      aria-hidden="true"
                    />
                    {quote.sourceHighlightId ? (
                      <Badge tone="neutral" size="sm">
                        From Marginalia
                      </Badge>
                    ) : null}
                  </div>

                  <blockquote className="pt-pull-quote font-editorial italic text-[length:var(--step-1)] leading-relaxed text-[var(--text-primary)]">
                    &ldquo;{quote.text}&rdquo;
                  </blockquote>

                  {quote.note ? (
                    <p className="rounded-[var(--r-1)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                      {quote.note}
                    </p>
                  ) : null}
                </div>

                <div className="flex items-end justify-between gap-3 border-t border-[var(--border-subtle)] pt-3">
                  <div className="min-w-0">
                    <p className="pt-small-caps text-[length:var(--step--1)] font-medium text-[var(--text-primary)] truncate">
                      {quote.bookTitle}
                    </p>
                    <p className="pt-small-caps text-xs text-[var(--text-secondary)] truncate">
                      {quote.author}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <Button
                      variant="quiet"
                      size="sm"
                      icon={isCopied ? <Check /> : <Copy />}
                      onClick={() => handleCopyCitation(quote)}
                      aria-label={`Copy citation from ${quote.bookTitle}`}
                    >
                      {isCopied ? "Copied" : "Cite"}
                    </Button>
                    <button
                      type="button"
                      onClick={() => handleUnpin(quote)}
                      aria-label={`Unpin quote from ${quote.bookTitle}`}
                      title="Unpin quote"
                      className="inline-flex min-h-8 min-w-8 items-center justify-center rounded-[var(--r-1)] border border-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--danger)] cursor-pointer"
                    >
                      <PinOff className="size-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <ModalDialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Pin a Quote"
        description="Select a passage from your saved highlights or enter a favorite quotation manually."
        size="md"
      >
        <div className="space-y-4">
          <Tabs
            tabs={modalTabs}
            value={activeTab}
            onValueChange={setActiveTab}
            variant="pills"
            ariaLabel="Quote source"
          />

          {activeTab === "highlights" ? (
            <div
              id="pinned-quotes-highlights-panel"
              role="tabpanel"
              className="space-y-3"
            >
              {validHighlights.length === 0 ? (
                <div className="rounded-[var(--r-2)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-5 text-center space-y-3">
                  <p className="font-editorial text-base text-[var(--text-primary)]">
                    No saved text highlights found yet.
                  </p>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Highlight passages inside any EPUB book or enter a custom quote right here.
                  </p>
                  <Button
                    variant="standard"
                    size="sm"
                    onClick={() => setActiveTab("custom")}
                  >
                    Write a Custom Passage
                  </Button>
                </div>
              ) : (
                <>
                  <Input
                    leadingIcon={<Search />}
                    placeholder="Filter saved highlights by quote, book, or note..."
                    aria-label="Filter saved highlights"
                    value={highlightSearch}
                    onChange={(event) => setHighlightSearch(event.target.value)}
                  />

                  {filteredHighlights.length === 0 ? (
                    <p className="py-6 text-center text-sm text-[var(--text-secondary)]">
                      No highlights match &quot;{highlightSearch.trim()}&quot;.
                    </p>
                  ) : (
                    <div className="max-h-72 overflow-y-auto space-y-2.5 pr-1">
                      {filteredHighlights.map((hl) => {
                        const alreadyPinned = isHighlightAlreadyPinned(hl);
                        return (
                          <div
                            key={hl.id}
                            className="rounded-[var(--r-2)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 space-y-2.5"
                          >
                            <p className="font-editorial italic text-sm leading-relaxed text-[var(--text-primary)] line-clamp-4">
                              &ldquo;{hl.text}&rdquo;
                            </p>
                            {hl.note ? (
                              <p className="text-xs text-[var(--text-secondary)] line-clamp-2">
                                Note: {hl.note}
                              </p>
                            ) : null}
                            <div className="flex items-center justify-between gap-3 pt-1">
                              <div className="min-w-0">
                                <p className="pt-small-caps text-xs font-medium text-[var(--text-primary)] truncate">
                                  {hl.bookTitle}
                                </p>
                                <p className="text-[11px] text-[var(--text-secondary)] truncate">
                                  {hl.bookAuthor || "Unknown Author"}
                                </p>
                              </div>

                              {alreadyPinned ? (
                                <Badge tone="sage" size="sm">
                                  Pinned
                                </Badge>
                              ) : (
                                <Button
                                  variant="standard"
                                  size="sm"
                                  onClick={() => handlePinHighlight(hl)}
                                >
                                  Pin Quote
                                </Button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </>
              )}
            </div>
          ) : (
            <form
              id="pinned-quotes-custom-panel"
              role="tabpanel"
              onSubmit={handleSubmitCustomQuote}
              className="space-y-4"
            >
              <Textarea
                label="Passage"
                required
                rows={4}
                placeholder="Write or paste a memorable line..."
                value={customText}
                onChange={(event) => setCustomText(event.target.value)}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input
                  label="Book Title"
                  required
                  placeholder="e.g. Invisible Cities"
                  value={customTitle}
                  onChange={(event) => setCustomTitle(event.target.value)}
                />
                <Input
                  label="Author"
                  placeholder="e.g. Italo Calvino"
                  value={customAuthor}
                  onChange={(event) => setCustomAuthor(event.target.value)}
                />
              </div>

              <Input
                label="Margin Note (optional)"
                placeholder="Context, chapter, or personal reflection"
                value={customNote}
                onChange={(event) => setCustomNote(event.target.value)}
              />

              {formError ? (
                <p className="text-xs font-medium text-[var(--danger)]" role="alert">
                  {formError}
                </p>
              ) : null}

              <div className="flex items-center justify-end gap-2 border-t border-[var(--border-subtle)] pt-3">
                <Button variant="quiet" onClick={() => setModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="strong">
                  Pin Quote
                </Button>
              </div>
            </form>
          )}
        </div>
      </ModalDialog>
    </section>
  );
}

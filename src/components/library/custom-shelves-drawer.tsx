"use client";

import { useMemo, useState } from "react";
import { Check, Folder, Plus, Search, Trash2 } from "lucide-react";
import {
  addBookToShelf,
  createShelf,
  deleteShelf,
  removeBookFromShelf,
} from "@/app/actions/library.actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet } from "@/components/ui/sheet";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import type { VaultBookItem } from "./vault-grid-view";

export interface CustomShelfRecord {
  id: string;
  name: string;
  description: string | null;
}

export interface CustomShelvesDrawerProps {
  open: boolean;
  onClose: () => void;
  shelves: CustomShelfRecord[];
  books: VaultBookItem[];
  activeShelfId: string | null;
  onSelectShelf: (shelfId: string | null) => void;
  onShelvesChanged: () => void;
}

export function CustomShelvesDrawer({
  open,
  onClose,
  shelves,
  books,
  activeShelfId,
  onSelectShelf,
  onShelvesChanged,
}: CustomShelvesDrawerProps) {
  const [newShelfName, setNewShelfName] = useState("");
  const [creating, setCreating] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [bookSearch, setBookSearch] = useState("");
  const [togglingBookId, setTogglingBookId] = useState<string | null>(null);
  const [focusedShelfId, setFocusedShelfId] = useState<string | null>(null);

  const selectedShelfId = useMemo(() => {
    if (activeShelfId && shelves.some((s) => s.id === activeShelfId)) {
      return activeShelfId;
    }
    if (focusedShelfId && shelves.some((s) => s.id === focusedShelfId)) {
      return focusedShelfId;
    }
    return shelves[0]?.id ?? null;
  }, [activeShelfId, focusedShelfId, shelves]);

  const selectedShelf = useMemo(
    () => shelves.find((s) => s.id === selectedShelfId) ?? null,
    [shelves, selectedShelfId]
  );

  const shelfCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const book of books) {
      for (const shelf of book.shelves) {
        counts.set(shelf.id, (counts.get(shelf.id) ?? 0) + 1);
      }
    }
    return counts;
  }, [books]);

  const filteredBooksForToggle = useMemo(() => {
    const query = bookSearch.trim().toLowerCase();
    if (!query) return books;
    return books.filter(
      (b) =>
        b.title.toLowerCase().includes(query) ||
        (b.author && b.author.toLowerCase().includes(query))
    );
  }, [books, bookSearch]);

  const handleCreateShelf = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = newShelfName.trim();
    if (!trimmed) return;

    setCreating(true);
    try {
      const created = await createShelf(trimmed);
      setNewShelfName("");
      setFocusedShelfId(created.id);
      toast.success(`Created shelf "${created.name}"`);
      onShelvesChanged();
    } catch (err) {
      console.error("Failed to create shelf", err);
      toast.error("Failed to create shelf");
    } finally {
      setCreating(false);
    }
  };

  const handleConfirmDeleteShelf = async (shelf: CustomShelfRecord) => {
    setDeletingId(shelf.id);
    try {
      await deleteShelf(shelf.id);
      if (activeShelfId === shelf.id) {
        onSelectShelf(null);
      }
      if (focusedShelfId === shelf.id) {
        setFocusedShelfId(null);
      }
      setConfirmDeleteId(null);
      toast.success(`Deleted shelf "${shelf.name}"`);
      onShelvesChanged();
    } catch (err) {
      console.error("Failed to delete shelf", err);
      toast.error("Failed to delete shelf");
    } finally {
      setDeletingId(null);
    }
  };

  const handleToggleBookInShelf = async (book: VaultBookItem, shelfId: string) => {
    const isInShelf = book.shelves.some((s) => s.id === shelfId);
    setTogglingBookId(book.book_id);
    try {
      if (isInShelf) {
        await removeBookFromShelf(book.book_id, shelfId);
      } else {
        await addBookToShelf(book.book_id, shelfId);
      }
      onShelvesChanged();
    } catch (err) {
      console.error("Failed to update shelf membership", err);
      toast.error("Failed to update shelf membership");
    } finally {
      setTogglingBookId(null);
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      variant="responsive"
      snapPoints={[0.55, 0.92]}
      initialSnapPoint={0.92}
      title="Custom Shelves"
      description="Create named shelves, filter The Vault, and toggle volumes in or out."
    >
      <div className="space-y-6 py-3">
        <form onSubmit={handleCreateShelf} className="space-y-2">
          <div className="flex flex-col sm:flex-row sm:items-end gap-2">
            <Input
              label="New Shelf"
              surface="subtle"
              placeholder="e.g. Autumn Essays"
              value={newShelfName}
              onChange={(e) => setNewShelfName(e.target.value)}
              disabled={creating}
              containerClassName="min-w-0 flex-1"
            />
            <Button
              type="submit"
              variant="strong"
              size="md"
              loading={creating}
              disabled={!newShelfName.trim()}
              icon={<Plus />}
              className="w-full sm:w-auto shrink-0"
            >
              Create
            </Button>
          </div>
        </form>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-[var(--ink-3)]">
              Your Shelves ({shelves.length})
            </p>
            {activeShelfId && (
              <button
                type="button"
                onClick={() => onSelectShelf(null)}
                className="font-mono text-xs text-[var(--accent-primary)] hover:underline cursor-pointer"
              >
                Show all volumes
              </button>
            )}
          </div>

          {shelves.length === 0 ? (
            <div className="rounded-[var(--r-2)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-4 py-6 text-center text-sm text-[var(--text-secondary)]">
              No custom shelves yet. Create one above to group volumes across statuses.
            </div>
          ) : (
            <div className="space-y-2">
              {shelves.map((shelf) => {
                const isFiltering = activeShelfId === shelf.id;
                const isFocused = selectedShelfId === shelf.id;
                const count = shelfCounts.get(shelf.id) ?? 0;
                const isConfirming = confirmDeleteId === shelf.id;

                return (
                  <div
                    key={shelf.id}
                    className={cn(
                      "rounded-[var(--r-2)] border transition-colors",
                      isFiltering
                        ? "border-[var(--accent-primary)] bg-[var(--accent-soft)]"
                        : isFocused
                          ? "border-[var(--hairline-strong)] bg-[var(--bg-subtle)]"
                          : "border-[var(--border-subtle)] bg-[var(--bg-surface)]"
                    )}
                  >
                    <div className="flex items-center gap-2 p-2">
                      <button
                        type="button"
                        onClick={() => {
                          setFocusedShelfId(shelf.id);
                          onSelectShelf(isFiltering ? null : shelf.id);
                        }}
                        aria-pressed={isFiltering}
                        className="flex min-h-10 min-w-0 flex-1 items-center gap-2.5 rounded-[var(--r-1)] px-2 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
                      >
                        <Folder
                          className={cn(
                            "size-4 shrink-0",
                            isFiltering
                              ? "text-[var(--accent-primary)]"
                              : "text-[var(--text-secondary)]"
                          )}
                          aria-hidden="true"
                        />
                        <span className="truncate text-sm font-medium text-[var(--text-primary)]">
                          {shelf.name}
                        </span>
                        <Badge tone={isFiltering ? "accent" : "neutral"} size="sm" className="ml-auto">
                          {count}
                        </Badge>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setConfirmDeleteId((prev) => (prev === shelf.id ? null : shelf.id))
                        }
                        aria-label={`Delete shelf ${shelf.name}`}
                        aria-expanded={isConfirming}
                        className="inline-flex min-h-10 min-w-10 shrink-0 items-center justify-center rounded-[var(--r-1)] text-[var(--ink-3)] hover:bg-[color-mix(in_oklab,var(--danger)_10%,transparent)] hover:text-[var(--danger)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--danger)] cursor-pointer"
                      >
                        <Trash2 className="size-4" aria-hidden="true" />
                      </button>
                    </div>

                    {isConfirming && (
                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] px-3 py-2.5 bg-[var(--bg-surface)] rounded-b-[var(--r-2)]">
                        <p className="min-w-0 flex-1 text-xs text-[var(--text-secondary)]">
                          Remove &ldquo;{shelf.name}&rdquo;? Books stay in The Vault.
                        </p>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <Button
                            variant="quiet"
                            size="sm"
                            onClick={() => setConfirmDeleteId(null)}
                            disabled={deletingId === shelf.id}
                          >
                            Cancel
                          </Button>
                          <Button
                            variant="danger"
                            size="sm"
                            loading={deletingId === shelf.id}
                            onClick={() => void handleConfirmDeleteShelf(shelf)}
                          >
                            Delete
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {selectedShelf && books.length > 0 && (
          <div className="space-y-3 border-t border-[var(--border-subtle)] pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                <h3 className="font-editorial text-[length:var(--step-1)] font-medium text-[var(--text-primary)] truncate">
                  Volumes in {selectedShelf.name}
                </h3>
                <p className="text-xs text-[var(--text-secondary)]">
                  Tap any volume to add or remove it from this shelf.
                </p>
              </div>
              {shelves.length > 1 && (
                <select
                  aria-label="Choose shelf to organize"
                  value={selectedShelf.id}
                  onChange={(e) => setFocusedShelfId(e.target.value)}
                  className="w-full sm:w-auto max-w-full rounded-[var(--r-1)] border border-[var(--hairline-strong)] bg-[var(--bg-surface)] px-2.5 py-2 sm:py-1.5 text-[length:max(1rem,var(--step--1))] sm:text-xs text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--accent-primary)]"
                >
                  {shelves.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {books.length > 5 && (
              <Input
                surface="subtle"
                placeholder="Filter volumes..."
                aria-label="Filter volumes in shelf organizer"
                leadingIcon={<Search />}
                value={bookSearch}
                onChange={(e) => setBookSearch(e.target.value)}
              />
            )}

            <div className="space-y-1.5 max-h-72 overflow-y-auto pr-0.5">
              {filteredBooksForToggle.map((book) => {
                const inShelf = book.shelves.some((s) => s.id === selectedShelf.id);
                const busy = togglingBookId === book.book_id;

                return (
                  <button
                    key={book.book_id}
                    type="button"
                    aria-pressed={inShelf}
                    disabled={busy}
                    onClick={() => void handleToggleBookInShelf(book, selectedShelf.id)}
                    className={cn(
                      "flex w-full min-h-11 items-center justify-between gap-3 rounded-[var(--r-2)] border px-3 py-2 text-left transition-colors cursor-pointer",
                      "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]",
                      "disabled:opacity-60",
                      inShelf
                        ? "border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--text-primary)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                    )}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-[var(--text-primary)]">
                        {book.title}
                      </p>
                      <p className="truncate text-xs text-[var(--text-secondary)]">
                        {book.author || "Author unknown"}
                      </p>
                    </div>
                    <span
                      aria-hidden="true"
                      className={cn(
                        "inline-flex size-5 shrink-0 items-center justify-center rounded-full border",
                        inShelf
                          ? "border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-ink)]"
                          : "border-[var(--hairline-strong)] bg-[var(--bg-subtle)]"
                      )}
                    >
                      {inShelf && <Check className="size-3" />}
                    </span>
                  </button>
                );
              })}
              {filteredBooksForToggle.length === 0 && (
                <p className="py-4 text-center text-xs text-[var(--text-secondary)]">
                  No volumes match &ldquo;{bookSearch}&rdquo;.
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </Sheet>
  );
}

"use client";

import { useEffect, useState } from "react";
import { Check, Folder, Loader2, Plus, Trash2 } from "lucide-react";
import {
  addBookToShelf,
  applyTagToBook,
  createShelf,
  createTag,
  deleteTag,
  removeBookFromShelf,
  removeTagFromBook,
} from "@/app/actions/library.actions";
import type { BookShelf, BookTag } from "@/components/books/book-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { Tabs, type TabOption } from "@/components/ui/tabs";
import { createClient } from "@/lib/supabase/client";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

interface TagRecord {
  id: string;
  name: string;
  color: string;
}

interface ShelfRecord {
  id: string;
  name: string;
}

export interface ManageCollectionsDialogProps {
  bookId: string;
  bookTitle: string;
  initialTags: BookTag[];
  initialShelves: BookShelf[];
  onClose: () => void;
  onUpdate: () => void;
}

const TAG_PALETTE = [
  "#9E3B2E",
  "#4A6B5D",
  "#805212",
  "#3B6588",
  "#6D4C7D",
  "#C46D3B",
] as const;

const COLLECTION_TABS: readonly TabOption<"tags" | "shelves">[] = [
  { value: "tags", label: "Tags", panelId: "collections-tags-panel" },
  { value: "shelves", label: "Shelves", panelId: "collections-shelves-panel" },
];

export function ManageCollectionsDialog({
  bookId,
  bookTitle,
  initialTags,
  initialShelves,
  onClose,
  onUpdate,
}: ManageCollectionsDialogProps) {
  const [activeTab, setActiveTab] = useState<"tags" | "shelves">("tags");

  const [allTags, setAllTags] = useState<TagRecord[]>([]);
  const [allShelves, setAllShelves] = useState<ShelfRecord[]>([]);

  const [bookTags, setBookTags] = useState<Set<string>>(
    () => new Set(initialTags.map((t) => t.id))
  );
  const [bookShelves, setBookShelves] = useState<Set<string>>(
    () => new Set(initialShelves.map((s) => s.id))
  );

  const [loading, setLoading] = useState(true);
  const [newItemName, setNewItemName] = useState("");
  const [selectedColor, setSelectedColor] = useState<string>(TAG_PALETTE[0]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmDeleteTagId, setConfirmDeleteTagId] = useState<string | null>(null);

  useEffect(() => {
    let ignore = false;

    async function loadCollections() {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user || ignore) {
        if (!ignore) setLoading(false);
        return;
      }

      const [tagsRes, shelvesRes] = await Promise.all([
        supabase.from("tags").select("id, name, color").eq("user_id", user.id).order("name"),
        supabase.from("shelves").select("id, name").eq("user_id", user.id).order("name"),
      ]);

      if (ignore) return;
      if (tagsRes.data) setAllTags(tagsRes.data);
      if (shelvesRes.data) setAllShelves(shelvesRes.data);
      setLoading(false);
    }

    void loadCollections();
    return () => {
      ignore = true;
    };
  }, []);

  const handleToggleTag = async (tagId: string) => {
    setIsSubmitting(true);
    try {
      if (bookTags.has(tagId)) {
        await removeTagFromBook(bookId, tagId);
        setBookTags((prev) => {
          const next = new Set(prev);
          next.delete(tagId);
          return next;
        });
      } else {
        await applyTagToBook(bookId, tagId);
        setBookTags((prev) => new Set(prev).add(tagId));
      }
      onUpdate();
    } catch (err) {
      console.error("Failed to toggle tag", err);
      toast.error("Failed to update tag");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleShelf = async (shelfId: string) => {
    setIsSubmitting(true);
    try {
      if (bookShelves.has(shelfId)) {
        await removeBookFromShelf(bookId, shelfId);
        setBookShelves((prev) => {
          const next = new Set(prev);
          next.delete(shelfId);
          return next;
        });
      } else {
        await addBookToShelf(bookId, shelfId);
        setBookShelves((prev) => new Set(prev).add(shelfId));
      }
      onUpdate();
    } catch (err) {
      console.error("Failed to toggle shelf", err);
      toast.error("Failed to update shelf");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCreate = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = newItemName.trim();
    if (!trimmed) return;

    setIsSubmitting(true);
    try {
      if (activeTab === "tags") {
        const newTag = await createTag(trimmed, selectedColor);
        setAllTags((prev) => [...prev, newTag].sort((a, b) => a.name.localeCompare(b.name)));
        await applyTagToBook(bookId, newTag.id);
        setBookTags((prev) => new Set(prev).add(newTag.id));
      } else {
        const newShelf = await createShelf(trimmed);
        setAllShelves((prev) =>
          [...prev, newShelf].sort((a, b) => a.name.localeCompare(b.name))
        );
        await addBookToShelf(bookId, newShelf.id);
        setBookShelves((prev) => new Set(prev).add(newShelf.id));
      }

      setNewItemName("");
      onUpdate();
    } catch (err) {
      console.error("Failed to create item", err);
      toast.error("Failed to create item");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmDeleteTag = async (tagId: string, tagName: string) => {
    setIsSubmitting(true);
    try {
      await deleteTag(tagId);
      setAllTags((prev) => prev.filter((t) => t.id !== tagId));
      setBookTags((prev) => {
        const next = new Set(prev);
        next.delete(tagId);
        return next;
      });
      setConfirmDeleteTagId(null);
      onUpdate();
      toast.success(`Deleted tag "${tagName}"`);
    } catch (err) {
      console.error("Failed to delete tag", err);
      toast.error("Failed to delete tag");
    } finally {
      setIsSubmitting(false);
    }
  };

  const pendingDeleteTag = confirmDeleteTagId
    ? allTags.find((t) => t.id === confirmDeleteTagId) ?? null
    : null;

  return (
    <ModalDialog
      open={true}
      onClose={onClose}
      preventClose={isSubmitting}
      size="md"
      title="Organize Volume"
      description={bookTitle}
    >
      <div className="space-y-4">
        <Tabs
          ariaLabel="Collection type"
          tabs={COLLECTION_TABS}
          value={activeTab}
          onValueChange={(next) => {
            setActiveTab(next);
            setConfirmDeleteTagId(null);
          }}
        />

        <div className="space-y-3 border-b border-[var(--border-subtle)] pb-4">
          <form onSubmit={handleCreate} className="flex items-center gap-2">
            <Input
              surface="subtle"
              placeholder={`Create new ${activeTab === "tags" ? "tag" : "shelf"}...`}
              aria-label={`New ${activeTab === "tags" ? "tag" : "shelf"} name`}
              value={newItemName}
              onChange={(event) => setNewItemName(event.target.value)}
              disabled={isSubmitting}
              containerClassName="flex-1"
            />
            <Button
              type="submit"
              variant="strong"
              size="md"
              loading={isSubmitting}
              disabled={!newItemName.trim()}
              aria-label={`Add ${activeTab === "tags" ? "tag" : "shelf"}`}
              icon={<Plus />}
            >
              Add
            </Button>
          </form>

          {activeTab === "tags" && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--ink-3)]">
                Ink
              </span>
              <div className="flex items-center gap-2">
                {TAG_PALETTE.map((hex) => {
                  const selected = selectedColor === hex;
                  return (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setSelectedColor(hex)}
                      aria-label={`Select tag color ${hex}`}
                      aria-pressed={selected}
                      className={cn(
                        "size-5 rounded-full border-2 transition-transform cursor-pointer",
                        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]",
                        selected
                          ? "scale-110 border-[var(--text-primary)]"
                          : "border-transparent opacity-80 hover:opacity-100"
                      )}
                      style={{ backgroundColor: hex }}
                    />
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div
          id={activeTab === "tags" ? "collections-tags-panel" : "collections-shelves-panel"}
          role="tabpanel"
          className="max-h-64 overflow-y-auto pr-0.5"
        >
          {loading ? (
            <div className="flex justify-center py-6">
              <Loader2 className="size-5 animate-spin text-[var(--accent-primary)]" />
            </div>
          ) : activeTab === "tags" ? (
            allTags.length === 0 ? (
              <p className="py-5 text-center text-xs text-[var(--ink-3)]">
                No tags created yet.
              </p>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  {allTags.map((tag) => {
                    const isActive = bookTags.has(tag.id);
                    return (
                      <div
                        key={tag.id}
                        className={cn(
                          "inline-flex items-center rounded-full border transition-colors",
                          isActive
                            ? "border-[var(--accent-primary)] bg-[var(--accent-soft)] font-medium text-[var(--accent-primary)]"
                            : "border-[var(--hairline-strong)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                        )}
                      >
                        <button
                          type="button"
                          onClick={() => void handleToggleTag(tag.id)}
                          disabled={isSubmitting}
                          aria-pressed={isActive}
                          className="flex min-h-9 items-center gap-1.5 rounded-l-full py-1 pl-3 pr-2 text-xs cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
                        >
                          <span
                            aria-hidden="true"
                            className="size-2 rounded-full"
                            style={{ backgroundColor: tag.color || "var(--accent-primary)" }}
                          />
                          {isActive && <Check className="size-3" aria-hidden="true" />}
                          <span>{tag.name}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmDeleteTagId((prev) => (prev === tag.id ? null : tag.id))
                          }
                          disabled={isSubmitting}
                          aria-label={`Delete tag ${tag.name}`}
                          aria-expanded={confirmDeleteTagId === tag.id}
                          className="inline-flex min-h-9 items-center rounded-r-full py-1 pl-1 pr-2.5 text-[var(--ink-3)] hover:text-[var(--danger)] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--danger)]"
                        >
                          <Trash2 className="size-3" aria-hidden="true" />
                        </button>
                      </div>
                    );
                  })}
                </div>

                {pendingDeleteTag && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--r-2)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2.5">
                    <p className="text-xs text-[var(--text-secondary)]">
                      Delete tag &ldquo;{pendingDeleteTag.name}&rdquo; from all volumes?
                    </p>
                    <div className="flex items-center gap-1.5">
                      <Button
                        variant="quiet"
                        size="sm"
                        onClick={() => setConfirmDeleteTagId(null)}
                        disabled={isSubmitting}
                      >
                        Cancel
                      </Button>
                      <Button
                        variant="danger"
                        size="sm"
                        loading={isSubmitting}
                        onClick={() =>
                          void handleConfirmDeleteTag(pendingDeleteTag.id, pendingDeleteTag.name)
                        }
                      >
                        Delete
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )
          ) : allShelves.length === 0 ? (
            <p className="py-5 text-center text-xs text-[var(--ink-3)]">
              No shelves created yet.
            </p>
          ) : (
            <div className="space-y-1.5">
              {allShelves.map((shelf) => {
                const isActive = bookShelves.has(shelf.id);
                return (
                  <button
                    key={shelf.id}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => void handleToggleShelf(shelf.id)}
                    disabled={isSubmitting}
                    className={cn(
                      "flex min-h-11 w-full items-center gap-2.5 rounded-[var(--r-2)] border px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer",
                      "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]",
                      isActive
                        ? "border-[var(--accent-primary)] bg-[var(--accent-soft)] font-semibold text-[var(--accent-primary)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                    )}
                  >
                    <Folder className="size-4 shrink-0" aria-hidden="true" />
                    <span className="flex-1 text-left truncate">{shelf.name}</span>
                    {isActive && <Check className="size-4 shrink-0" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex justify-end border-t border-[var(--border-subtle)] pt-4">
          <Button variant="standard" size="sm" onClick={onClose}>
            Done
          </Button>
        </div>
      </div>
    </ModalDialog>
  );
}

"use client";

import { useState, useEffect } from "react";
import { X, Plus, Tag as TagIcon, Folder, Loader2, Trash2, Check } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  createTag,
  deleteTag,
  applyTagToBook,
  removeTagFromBook,
  createShelf,
  addBookToShelf,
  removeBookFromShelf,
} from "@/app/actions/library.actions";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import type { BookTag, BookShelf } from "@/components/books/book-card";

interface Tag {
  id: string;
  name: string;
  color: string;
}
interface Shelf {
  id: string;
  name: string;
}

interface ManageCollectionsDialogProps {
  bookId: string;
  bookTitle: string;
  initialTags: BookTag[];
  initialShelves: BookShelf[];
  onClose: () => void;
  onUpdate: () => void;
}

const TAG_PALETTE = ["#b24327", "#2b6750", "#9a6922", "#3b6588", "#6d4c7d", "#c46d3b"];

export function ManageCollectionsDialog({
  bookId,
  bookTitle,
  initialTags,
  initialShelves,
  onClose,
  onUpdate,
}: ManageCollectionsDialogProps) {
  const [activeTab, setActiveTab] = useState<"tags" | "shelves">("tags");

  const [allTags, setAllTags] = useState<Tag[]>([]);
  const [allShelves, setAllShelves] = useState<Shelf[]>([]);

  const [bookTags, setBookTags] = useState<Set<string>>(new Set(initialTags.map((t) => t.id)));
  const [bookShelves, setBookShelves] = useState<Set<string>>(
    new Set(initialShelves.map((s) => s.id))
  );

  const [loading, setLoading] = useState(true);
  const [newItemName, setNewItemName] = useState("");
  const [selectedColor, setSelectedColor] = useState(TAG_PALETTE[0]);
  const [isSubmitting, setIsSubmitting] = useState(false);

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
        supabase.from("tags").select("*").eq("user_id", user.id).order("name"),
        supabase.from("shelves").select("*").eq("user_id", user.id).order("name"),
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
        const next = new Set(bookTags);
        next.delete(tagId);
        setBookTags(next);
      } else {
        await applyTagToBook(bookId, tagId);
        const next = new Set(bookTags);
        next.add(tagId);
        setBookTags(next);
      }
      onUpdate();
    } catch (e) {
      console.error(e);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleShelf = async (shelfId: string) => {
    setIsSubmitting(true);
    try {
      if (bookShelves.has(shelfId)) {
        await removeBookFromShelf(bookId, shelfId);
        const next = new Set(bookShelves);
        next.delete(shelfId);
        setBookShelves(next);
      } else {
        await addBookToShelf(bookId, shelfId);
        const next = new Set(bookShelves);
        next.add(shelfId);
        setBookShelves(next);
      }
      onUpdate();
    } catch (e) {
      console.error(e);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newItemName.trim()) return;

    setIsSubmitting(true);
    try {
      if (activeTab === "tags") {
        const newTag = await createTag(newItemName.trim(), selectedColor);
        setAllTags((prev) => [...prev, newTag].sort((a, b) => a.name.localeCompare(b.name)));
        await applyTagToBook(bookId, newTag.id);
        setBookTags((prev) => new Set(prev).add(newTag.id));
      } else {
        const newShelf = await createShelf(newItemName.trim());
        setAllShelves((prev) => [...prev, newShelf].sort((a, b) => a.name.localeCompare(b.name)));
        await addBookToShelf(bookId, newShelf.id);
        setBookShelves((prev) => new Set(prev).add(newShelf.id));
      }

      setNewItemName("");
      onUpdate();
    } catch (e) {
      console.error(e);
      toast.error("Failed to create item");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteTag = async (tagId: string, tagName: string) => {
    if (!confirm(`Delete tag "${tagName}" from all books?`)) return;
    setIsSubmitting(true);
    try {
      await deleteTag(tagId);
      setAllTags((prev) => prev.filter((t) => t.id !== tagId));
      setBookTags((prev) => {
        const next = new Set(prev);
        next.delete(tagId);
        return next;
      });
      onUpdate();
      toast.success(`Deleted tag "${tagName}"`);
    } catch (e) {
      console.error(e);
      toast.error("Failed to delete tag");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <ModalDialog
      open={true}
      onClose={onClose}
      ariaLabelledBy="manage-collections-title"
      className="max-w-md overflow-hidden"
    >
      <div className="bg-[var(--pt-surface)] text-[var(--pt-ink)] max-h-[calc(100dvh-2rem)] overflow-y-auto">
        <div className="p-4 border-b border-[var(--pt-border)] flex items-center justify-between">
          <div className="min-w-0 pr-3">
            <h2 id="manage-collections-title" className="font-editorial text-lg font-medium">
              Organize Volume
            </h2>
            <p className="text-xs text-[var(--pt-ink-muted)] truncate">{bookTitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)] hover:bg-[var(--pt-surface-raised)] rounded-lg cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-4 pt-3 border-b border-[var(--pt-border)] flex gap-5">
          <button
            type="button"
            onClick={() => setActiveTab("tags")}
            className={cn(
              "pb-2.5 text-xs font-medium border-b-2 transition-colors cursor-pointer flex items-center gap-1.5",
              activeTab === "tags"
                ? "border-[var(--pt-accent)] text-[var(--pt-accent)] font-semibold"
                : "border-transparent text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]"
            )}
          >
            <TagIcon className="w-3.5 h-3.5" />
            <span>Tags</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("shelves")}
            className={cn(
              "pb-2.5 text-xs font-medium border-b-2 transition-colors cursor-pointer flex items-center gap-1.5",
              activeTab === "shelves"
                ? "border-[var(--pt-accent)] text-[var(--pt-accent)] font-semibold"
                : "border-transparent text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]"
            )}
          >
            <Folder className="w-3.5 h-3.5" />
            <span>Shelves</span>
          </button>
        </div>

        <div className="p-4 border-b border-[var(--pt-border)] space-y-2.5">
          <form onSubmit={handleCreate} className="flex gap-2">
            <input
              type="text"
              placeholder={`Create new ${activeTab === "tags" ? "tag" : "shelf"}...`}
              value={newItemName}
              onChange={(e) => setNewItemName(e.target.value)}
              className="flex-1 px-3 py-2 rounded-xl bg-[var(--pt-bg)] border border-[var(--pt-border)] text-sm text-[var(--pt-ink)] focus:outline-none focus:border-[var(--pt-accent)] placeholder:text-[var(--pt-ink-subtle)]"
              disabled={isSubmitting}
            />
            <button
              type="submit"
              disabled={isSubmitting || !newItemName.trim()}
              aria-label={`Add ${activeTab === "tags" ? "tag" : "shelf"}`}
              className="px-3.5 py-2 bg-[var(--pt-accent)] text-[var(--pt-accent-ink)] rounded-xl hover:bg-[var(--pt-accent-hover)] disabled:opacity-50 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
            </button>
          </form>

          {activeTab === "tags" && (
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-mono text-[var(--pt-ink-subtle)]">Ink:</span>
              <div className="flex items-center gap-1.5">
                {TAG_PALETTE.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setSelectedColor(hex)}
                    aria-label={`Select tag color ${hex}`}
                    className={cn(
                      "w-4 h-4 rounded-full border-2 transition-transform cursor-pointer",
                      selectedColor === hex
                        ? "scale-110 border-[var(--pt-ink)]"
                        : "border-transparent opacity-75 hover:opacity-100"
                    )}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="p-4 max-h-64 overflow-y-auto">
          {loading ? (
            <div className="flex justify-center p-4">
              <Loader2 className="w-5 h-5 animate-spin text-[var(--pt-accent)]" />
            </div>
          ) : activeTab === "tags" ? (
            allTags.length === 0 ? (
              <p className="text-center text-xs text-[var(--pt-ink-subtle)] py-4">
                No tags created yet.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {allTags.map((tag) => {
                  const isActive = bookTags.has(tag.id);
                  return (
                    <div
                      key={tag.id}
                      className={cn(
                        "inline-flex items-center rounded-full border transition-colors",
                        isActive
                          ? "bg-[var(--pt-accent-soft)] border-[var(--pt-accent)] text-[var(--pt-accent)] font-medium"
                          : "bg-[var(--pt-bg)] border-[var(--pt-border)] text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]"
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => handleToggleTag(tag.id)}
                        disabled={isSubmitting}
                        className="pl-3 pr-2 py-1.5 text-xs cursor-pointer flex items-center gap-1.5"
                      >
                        <span
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: tag.color || "#b24327" }}
                        />
                        {isActive && <Check className="w-3 h-3" />}
                        <span>{tag.name}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteTag(tag.id, tag.name)}
                        disabled={isSubmitting}
                        aria-label={`Delete tag ${tag.name}`}
                        className="pr-2.5 pl-1 py-1.5 text-[var(--pt-ink-subtle)] hover:text-red-500 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )
          ) : allShelves.length === 0 ? (
            <p className="text-center text-xs text-[var(--pt-ink-subtle)] py-4">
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
                    onClick={() => handleToggleShelf(shelf.id)}
                    disabled={isSubmitting}
                    className={cn(
                      "w-full px-3.5 py-2.5 rounded-xl text-xs font-medium border transition-colors cursor-pointer flex items-center gap-2.5",
                      isActive
                        ? "bg-[var(--pt-accent-soft)] border-[var(--pt-accent)] text-[var(--pt-accent)] font-semibold"
                        : "bg-[var(--pt-bg)] border-[var(--pt-border)] text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]"
                    )}
                  >
                    <Folder className="w-4 h-4 shrink-0" />
                    <span className="flex-1 text-left">{shelf.name}</span>
                    {isActive && <Check className="w-4 h-4 shrink-0" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="p-4 border-t border-[var(--pt-border)] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-full bg-[var(--pt-surface-raised)] border border-[var(--pt-border)] text-xs font-medium text-[var(--pt-ink)] hover:border-[var(--pt-border-strong)] cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </ModalDialog>
  );
}

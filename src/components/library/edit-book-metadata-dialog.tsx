"use client";

import { useState } from "react";
import { BookOpen, ImageIcon, Loader2, Save, X } from "lucide-react";
import { updateBookMetadata, type BookMetadata } from "@/app/actions/library.actions";
import { ModalDialog } from "@/components/ui/modal-dialog";

interface EditBookMetadataDialogProps {
  bookId: string;
  initialMetadata: BookMetadata;
  onClose: () => void;
  onSaved: (metadata: BookMetadata) => void;
}

export function EditBookMetadataDialog({
  bookId,
  initialMetadata,
  onClose,
  onSaved,
}: EditBookMetadataDialogProps) {
  const [metadata, setMetadata] = useState<BookMetadata>(initialMetadata);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const setField = (field: keyof BookMetadata, value: string) => {
    setMetadata((current) => ({ ...current, [field]: value }));
  };

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError(null);

    try {
      await updateBookMetadata(bookId, metadata);
      onSaved({
        title: metadata.title.trim(),
        author: metadata.author.trim(),
        description: metadata.description.trim(),
        cover_url: metadata.cover_url.trim(),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update book metadata");
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalDialog
      open={true}
      onClose={onClose}
      preventClose={saving}
      ariaLabelledBy="edit-metadata-title"
      className="max-w-lg overflow-hidden"
    >
      <div className="bg-[var(--pt-surface)] text-[var(--pt-ink)] max-h-[calc(100dvh-2rem)] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-[var(--pt-border)] px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--pt-accent-soft)] text-[var(--pt-accent)]">
              <BookOpen className="h-4 w-4" />
            </div>
            <div>
              <h2 id="edit-metadata-title" className="font-editorial text-lg font-medium">
                Edit Book Details
              </h2>
              <p className="text-xs text-[var(--pt-ink-muted)]">
                Update how this volume appears across your shelves.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="rounded-lg p-2 text-[var(--pt-ink-muted)] hover:bg-[var(--pt-surface-raised)] hover:text-[var(--pt-ink)] disabled:opacity-50 cursor-pointer"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-4 p-5">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[var(--pt-ink-muted)]">
              Title *
            </label>
            <input
              required
              value={metadata.title}
              onChange={(event) => setField("title", event.target.value)}
              className="w-full rounded-xl border border-[var(--pt-border)] bg-[var(--pt-bg)] px-3.5 py-2.5 text-sm text-[var(--pt-ink)] outline-none placeholder:text-[var(--pt-ink-subtle)] focus:border-[var(--pt-accent)]"
              placeholder="Book title"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[var(--pt-ink-muted)]">
              Author
            </label>
            <input
              value={metadata.author}
              onChange={(event) => setField("author", event.target.value)}
              className="w-full rounded-xl border border-[var(--pt-border)] bg-[var(--pt-bg)] px-3.5 py-2.5 text-sm text-[var(--pt-ink)] outline-none placeholder:text-[var(--pt-ink-subtle)] focus:border-[var(--pt-accent)]"
              placeholder="Author name"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[var(--pt-ink-muted)]">
              Description
            </label>
            <textarea
              value={metadata.description}
              onChange={(event) => setField("description", event.target.value)}
              rows={4}
              className="w-full resize-none rounded-xl border border-[var(--pt-border)] bg-[var(--pt-bg)] px-3.5 py-2.5 text-sm text-[var(--pt-ink)] outline-none placeholder:text-[var(--pt-ink-subtle)] focus:border-[var(--pt-accent)]"
              placeholder="Book description"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[var(--pt-ink-muted)]">
              Cover Image URL
            </label>
            <div className="relative">
              <ImageIcon className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--pt-ink-subtle)]" />
              <input
                type="url"
                value={metadata.cover_url}
                onChange={(event) => setField("cover_url", event.target.value)}
                className="w-full rounded-xl border border-[var(--pt-border)] bg-[var(--pt-bg)] py-2.5 pl-10 pr-3.5 text-sm text-[var(--pt-ink)] outline-none placeholder:text-[var(--pt-ink-subtle)] focus:border-[var(--pt-accent)]"
                placeholder="https://example.com/cover.jpg"
              />
            </div>
          </div>

          {error && (
            <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-[var(--pt-danger)]">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2 border-t border-[var(--pt-border)] pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="rounded-full border border-[var(--pt-border)] px-4 py-2 text-xs font-medium text-[var(--pt-ink-muted)] hover:bg-[var(--pt-surface-raised)] disabled:opacity-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || !metadata.title.trim()}
              className="inline-flex items-center gap-2 rounded-full bg-[var(--pt-accent)] px-5 py-2 text-xs font-semibold text-[var(--pt-accent-ink)] transition-colors hover:bg-[var(--pt-accent-hover)] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
            >
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              <span>{saving ? "Saving..." : "Save Details"}</span>
            </button>
          </div>
        </form>
      </div>
    </ModalDialog>
  );
}

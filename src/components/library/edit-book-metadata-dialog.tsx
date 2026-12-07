"use client";

import { useState } from "react";
import { ImageIcon, Save } from "lucide-react";
import { updateBookMetadata, type BookMetadata } from "@/app/actions/library.actions";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { ModalDialog } from "@/components/ui/modal-dialog";

export interface EditBookMetadataDialogProps {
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
      size="md"
      title="Edit Book Details"
      description="Update how this volume appears across your shelves."
    >
      <form onSubmit={handleSave} className="space-y-4">
        <Input
          label="Title"
          required
          surface="subtle"
          value={metadata.title}
          onChange={(event) => setField("title", event.target.value)}
          placeholder="Book title"
          disabled={saving}
        />

        <Input
          label="Author"
          surface="subtle"
          value={metadata.author}
          onChange={(event) => setField("author", event.target.value)}
          placeholder="Author name"
          disabled={saving}
        />

        <Textarea
          label="Description"
          surface="subtle"
          value={metadata.description}
          onChange={(event) => setField("description", event.target.value)}
          rows={4}
          placeholder="Book synopsis or editorial note"
          disabled={saving}
        />

        <Input
          label="Cover Image URL"
          type="url"
          surface="subtle"
          leadingIcon={<ImageIcon />}
          value={metadata.cover_url}
          onChange={(event) => setField("cover_url", event.target.value)}
          placeholder="https://example.com/cover.jpg"
          disabled={saving}
        />

        {error && (
          <p
            role="alert"
            className="rounded-[var(--r-2)] border border-[color-mix(in_oklab,var(--danger)_35%,transparent)] bg-[color-mix(in_oklab,var(--danger)_10%,var(--bg-surface))] px-3.5 py-2.5 text-xs text-[var(--danger)]"
          >
            {error}
          </p>
        )}

        <div className="flex flex-wrap justify-end gap-2 border-t border-[var(--border-subtle)] pt-4">
          <Button
            type="button"
            variant="standard"
            size="sm"
            onClick={onClose}
            disabled={saving}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            variant="strong"
            size="sm"
            loading={saving}
            disabled={!metadata.title.trim()}
            icon={<Save />}
          >
            {saving ? "Saving..." : "Save Details"}
          </Button>
        </div>
      </form>
    </ModalDialog>
  );
}

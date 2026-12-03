"use client";

import { useState, useEffect } from "react";
import { Folder, Plus, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { createShelf, deleteShelf } from "@/app/actions/library.actions";
import { cn } from "@/lib/utils";

export interface Shelf {
  id: string;
  name: string;
  description: string | null;
}

interface ShelvesSidebarProps {
  activeShelfId: string | null;
  onSelectShelf: (id: string | null) => void;
  refreshKey?: number;
  onShelvesLoaded?: (shelves: Shelf[]) => void;
}

export function ShelvesSidebar({
  activeShelfId,
  onSelectShelf,
  refreshKey = 0,
  onShelvesLoaded,
}: ShelvesSidebarProps) {
  const [shelves, setShelves] = useState<Shelf[]>([]);
  const [loading, setLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [newShelfName, setNewShelfName] = useState("");

  useEffect(() => {
    let ignore = false;

    async function loadShelves() {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user || ignore) {
        if (!ignore) setLoading(false);
        return;
      }

      const { data } = await supabase
        .from("shelves")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at");
      if (ignore) return;
      if (data) {
        setShelves(data);
        onShelvesLoaded?.(data);
      }
      setLoading(false);
    }

    void loadShelves();
    return () => {
      ignore = true;
    };
  }, [refreshKey, onShelvesLoaded]);

  const handleCreateShelf = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newShelfName.trim()) return;

    try {
      const newShelf = await createShelf(newShelfName.trim());
      setShelves((prev) => {
        const next = [...prev, newShelf];
        onShelvesLoaded?.(next);
        return next;
      });
      setNewShelfName("");
      setIsCreating(false);
    } catch (e) {
      console.error(e);
    }
  };

  const handleDeleteShelf = async (id: string, name: string) => {
    if (!confirm(`Delete the shelf "${name}"? Books inside will remain in your library.`)) return;

    try {
      await deleteShelf(id);
      setShelves((prev) => {
        const next = prev.filter((s) => s.id !== id);
        onShelvesLoaded?.(next);
        return next;
      });
      if (activeShelfId === id) {
        onSelectShelf(null);
      }
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-2.5 px-2">
        <p className="text-xs font-mono uppercase tracking-[0.12em] text-[var(--pt-ink-subtle)]">
          Shelves
        </p>
        <button
          type="button"
          onClick={() => setIsCreating(!isCreating)}
          aria-label="Create shelf"
          className="p-1 rounded-md text-[var(--pt-ink-muted)] hover:bg-[var(--pt-surface-raised)] hover:text-[var(--pt-accent)] transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>

      <div className="space-y-1">
        {isCreating && (
          <form onSubmit={handleCreateShelf} className="px-1 py-1.5">
            <input
              autoFocus
              type="text"
              placeholder="New shelf name..."
              value={newShelfName}
              onChange={(e) => setNewShelfName(e.target.value)}
              className="w-full text-xs px-3 py-2 bg-[var(--pt-bg)] border border-[var(--pt-border)] rounded-xl text-[var(--pt-ink)] focus:outline-none focus:border-[var(--pt-accent)]"
              onBlur={() => {
                if (!newShelfName) setIsCreating(false);
              }}
            />
          </form>
        )}

        {loading ? (
          <div className="px-2 py-2 text-xs font-mono text-[var(--pt-ink-subtle)]">
            Loading shelves...
          </div>
        ) : shelves.length === 0 && !isCreating ? (
          <div className="px-2 py-2 text-xs text-[var(--pt-ink-subtle)] italic">
            No custom shelves.
          </div>
        ) : (
          shelves.map((shelf) => {
            const active = activeShelfId === shelf.id;
            return (
              <div key={shelf.id} className="group relative">
                <button
                  type="button"
                  onClick={() => onSelectShelf(active ? null : shelf.id)}
                  className={cn(
                    "w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer text-left",
                    active
                      ? "bg-[var(--pt-accent-soft)] text-[var(--pt-accent)]"
                      : "text-[var(--pt-ink-muted)] hover:bg-[var(--pt-surface-raised)] hover:text-[var(--pt-ink)]"
                  )}
                >
                  <Folder
                    className={cn(
                      "w-4 h-4 shrink-0",
                      active ? "text-[var(--pt-accent)]" : "text-[var(--pt-ink-subtle)]"
                    )}
                  />
                  <span className="truncate pr-6">{shelf.name}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleDeleteShelf(shelf.id, shelf.name)}
                  aria-label={`Delete shelf ${shelf.name}`}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[var(--pt-ink-subtle)] hover:text-red-500 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

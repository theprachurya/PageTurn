"use client";

import { useState, useEffect } from "react";
import { X, Plus, Tag as TagIcon, Folder, Loader2, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { 
  createTag, deleteTag, applyTagToBook, removeTagFromBook,
  createShelf, addBookToShelf, removeBookFromShelf
} from "@/app/actions/library.actions";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import type { BookTag, BookShelf } from "@/components/books/book-card";

interface Tag { id: string; name: string; color: string; }
interface Shelf { id: string; name: string; }

interface ManageCollectionsDialogProps {
  bookId: string;
  bookTitle: string;
  initialTags: BookTag[];
  initialShelves: BookShelf[];
  onClose: () => void;
  onUpdate: () => void;
}

export function ManageCollectionsDialog({ bookId, bookTitle, initialTags, initialShelves, onClose, onUpdate }: ManageCollectionsDialogProps) {
  const [activeTab, setActiveTab] = useState<"tags" | "shelves">("tags");
  
  const [allTags, setAllTags] = useState<Tag[]>([]);
  const [allShelves, setAllShelves] = useState<Shelf[]>([]);
  
  const [bookTags, setBookTags] = useState<Set<string>>(new Set(initialTags.map(t => t.id)));
  const [bookShelves, setBookShelves] = useState<Set<string>>(new Set(initialShelves.map(s => s.id)));
  
  const [loading, setLoading] = useState(true);
  const [newItemName, setNewItemName] = useState("");
  const [selectedColor, setSelectedColor] = useState("#d7f36a");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const TAG_PALETTE = ["#d7f36a", "#60a5fa", "#34d399", "#f472b6", "#a78bfa", "#fbbf24"];

  useEffect(() => {
    let ignore = false;

    async function loadCollections() {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user || ignore) {
        if (!ignore) setLoading(false);
        return;
      }

      const [tagsRes, shelvesRes] = await Promise.all([
        supabase.from("tags").select("*").eq("user_id", user.id).order("name"),
        supabase.from("shelves").select("*").eq("user_id", user.id).order("name")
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
        setAllTags(prev => [...prev, newTag].sort((a, b) => a.name.localeCompare(b.name)));
        await applyTagToBook(bookId, newTag.id);
        setBookTags(prev => new Set(prev).add(newTag.id));
      } else {
        const newShelf = await createShelf(newItemName.trim());
        setAllShelves(prev => [...prev, newShelf].sort((a, b) => a.name.localeCompare(b.name)));
        await addBookToShelf(bookId, newShelf.id);
        setBookShelves(prev => new Set(prev).add(newShelf.id));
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-in fade-in">
      <div className="bg-[#111113] border border-[#1f1f23] rounded-2xl w-full max-w-md overflow-hidden shadow-2xl shadow-black/60 animate-in zoom-in-95 text-zinc-100">
        <div className="p-4 border-b border-zinc-800/40 flex items-center justify-between bg-[#0c0c0e]/60">
          <h2 className="font-semibold text-zinc-100">
            Organize Book
          </h2>
          <button onClick={onClose} className="p-1.5 text-zinc-500 hover:text-zinc-200 hover:bg-zinc-800/60 rounded-lg">
            <X className="w-5 h-5" />
          </button>
        </div>
        
        <div className="px-4 pt-4 bg-[#0c0c0e]/30 border-b border-zinc-800/40">
          <p className="text-sm text-zinc-500 mb-4 truncate">
            Managing: <span className="font-medium text-zinc-200">{bookTitle}</span>
          </p>
          
          <div className="flex gap-4">
            <button 
              onClick={() => setActiveTab("tags")}
              className={cn("pb-2 text-sm font-medium border-b-2 transition-colors", activeTab === "tags" ? "border-gold-500 text-gold-400 font-semibold" : "border-transparent text-zinc-500 hover:text-zinc-200")}
            >
              <span className="flex items-center gap-1.5"><TagIcon className="w-3.5 h-3.5" /> Tags</span>
            </button>
            <button 
              onClick={() => setActiveTab("shelves")}
              className={cn("pb-2 text-sm font-medium border-b-2 transition-colors", activeTab === "shelves" ? "border-gold-500 text-gold-400 font-semibold" : "border-transparent text-zinc-500 hover:text-zinc-200")}
            >
              <span className="flex items-center gap-1.5"><Folder className="w-3.5 h-3.5" /> Shelves</span>
            </button>
          </div>
        </div>

        <div className="p-4 bg-[#111113] border-b border-zinc-800/40 space-y-2.5">
          <form onSubmit={handleCreate} className="flex gap-2">
            <input
              type="text"
              placeholder={`Create new ${activeTab === "tags" ? "tag" : "shelf"}...`}
              value={newItemName}
              onChange={(e) => setNewItemName(e.target.value)}
              className="flex-1 px-3 py-2 rounded-lg bg-[#08080a] border border-[#1f1f23] text-sm text-zinc-100 focus:outline-none focus:border-gold-500/40 placeholder-zinc-600"
              disabled={isSubmitting}
            />
            <button 
              type="submit"
              disabled={isSubmitting || !newItemName.trim()}
              className="px-3 py-2 bg-gold-500 text-zinc-950 rounded-lg hover:bg-gold-400 disabled:opacity-50 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
            </button>
          </form>
          {activeTab === "tags" && (
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-mono text-zinc-500">Color:</span>
              <div className="flex items-center gap-1.5">
                {TAG_PALETTE.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setSelectedColor(hex)}
                    aria-label={`Select tag color ${hex}`}
                    className={cn(
                      "w-4 h-4 rounded-full border-2 transition-transform cursor-pointer",
                      selectedColor === hex ? "scale-110 border-white" : "border-transparent opacity-70 hover:opacity-100"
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
            <div className="flex justify-center p-4"><Loader2 className="w-5 h-5 animate-spin text-gold-500" /></div>
          ) : activeTab === "tags" ? (
            allTags.length === 0 ? (
              <p className="text-center text-sm text-zinc-600 py-4">No tags created yet.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {allTags.map((tag) => {
                  const isActive = bookTags.has(tag.id);
                  return (
                    <div
                      key={tag.id}
                      className={cn(
                        "inline-flex items-center rounded-full border transition-colors",
                        isActive ? "bg-gold-500/10 border-gold-500/20 text-gold-400 font-semibold" : "bg-zinc-800/60 border-zinc-700/60 text-zinc-400 hover:border-zinc-600 hover:text-zinc-200"
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => handleToggleTag(tag.id)}
                        disabled={isSubmitting}
                        className="pl-3 pr-2 py-1.5 text-xs font-medium cursor-pointer flex items-center gap-1.5"
                      >
                        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: tag.color || "#d7f36a" }} />
                        {isActive && <CheckIcon className="w-3 h-3 text-gold-500" />}
                        {tag.name}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteTag(tag.id, tag.name)}
                        disabled={isSubmitting}
                        title={`Delete tag ${tag.name}`}
                        aria-label={`Delete tag ${tag.name}`}
                        className="pr-2.5 pl-1 py-1.5 text-zinc-500 hover:text-red-400 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )
          ) : (
            allShelves.length === 0 ? (
              <p className="text-center text-sm text-zinc-600 py-4">No shelves created yet.</p>
            ) : (
              <div className="space-y-1.5">
                {allShelves.map((shelf) => {
                  const isActive = bookShelves.has(shelf.id);
                  return (
                    <button
                      key={shelf.id}
                      onClick={() => handleToggleShelf(shelf.id)}
                      disabled={isSubmitting}
                      className={cn(
                        "w-full px-3 py-2.5 rounded-lg text-sm font-medium border transition-colors cursor-pointer flex items-center gap-2",
                        isActive ? "bg-gold-500/8 border-gold-500/15 text-gold-400 font-semibold" : "bg-zinc-800/40 border-zinc-700/40 text-zinc-400 hover:border-zinc-600 hover:text-zinc-200"
                      )}
                    >
                      <Folder className={cn("w-4 h-4", isActive ? "fill-current text-gold-500" : "text-zinc-600")} />
                      <span className="flex-1 text-left">{shelf.name}</span>
                      {isActive && <CheckIcon className="w-4 h-4 text-gold-500" />}
                    </button>
                  );
                })}
              </div>
            )
          )}
        </div>
        
        <div className="p-4 border-t border-zinc-800/40 bg-[#0c0c0e]/40 flex justify-end">
          <button 
            onClick={onClose}
            className="px-5 py-2 bg-zinc-800/60 text-zinc-200 border border-zinc-700/60 rounded-lg text-sm font-medium hover:bg-zinc-700/60 cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

function CheckIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
    </svg>
  );
}

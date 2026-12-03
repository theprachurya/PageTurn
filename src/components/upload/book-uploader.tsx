"use client";

import { useState, useRef, useEffect } from "react";
import { Upload, X, BookOpen, Loader2, AlertTriangle, ShieldCheck, FileText } from "lucide-react";
import { extractEpubMetadata, type ExtractedBookData } from "@/lib/epub-utils";
import {
  uploadBookToSupabase,
  validateEpubFile,
  checkForDrm,
  type UploadProgress,
  type UploadStage,
} from "@/lib/upload-book";
import { createClient } from "@/lib/supabase/client";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

interface BookUploaderProps {
  onUploadComplete?: () => void;
  isOpenExternally?: boolean;
  onCloseExternal?: () => void;
}

const STAGE_LABELS: Record<UploadStage, string> = {
  validating: "Validating EPUB structure...",
  uploading_epub: "Uploading EPUB file...",
  uploading_cover: "Processing cover artwork...",
  saving_metadata: "Syncing library record...",
  done: "Import complete",
};

export function BookUploader({
  onUploadComplete,
  isOpenExternally,
  onCloseExternal,
}: BookUploaderProps) {
  const [isOpenInternal, setIsOpenInternal] = useState(false);
  const isModalOpen = isOpenExternally !== undefined ? isOpenExternally : isOpenInternal;

  const [isDragging, setIsDragging] = useState(false);
  const [bookData, setBookData] = useState<ExtractedBookData | null>(null);
  const [coverPreview, setCoverPreview] = useState<string | null>(null);
  const [isExtracting, setIsExtracting] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<UploadProgress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const reset = () => {
    if (coverPreview) {
      URL.revokeObjectURL(coverPreview);
    }
    setBookData(null);
    setCoverPreview(null);
    setError(null);
    setIsExtracting(false);
    setIsUploading(false);
    setUploadProgress(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleClose = () => {
    if (isUploading || isExtracting) return;
    reset();
    if (onCloseExternal) {
      onCloseExternal();
    } else {
      setIsOpenInternal(false);
    }
  };

  const handleFile = async (file: File) => {
    setError(null);

    const validationError = validateEpubFile(file);
    if (validationError) {
      setError(validationError);
      toast.error(validationError, "Invalid File");
      return;
    }

    setIsExtracting(true);
    try {
      const isDrm = await checkForDrm(file);
      if (isDrm) {
        const msg =
          "This EPUB appears to be DRM-protected. PageTurn supports DRM-free EPUB files.";
        setError(msg);
        toast.error(msg, "DRM Protected");
        setIsExtracting(false);
        return;
      }
    } catch {
      // Continue
    }

    try {
      const extracted = await extractEpubMetadata(file);
      setBookData(extracted);

      if (extracted.coverBlob) {
        if (coverPreview) {
          URL.revokeObjectURL(coverPreview);
        }
        setCoverPreview(URL.createObjectURL(extracted.coverBlob));
      }
    } catch {
      const msg = "Could not parse EPUB structure. The file may be damaged.";
      setError(msg);
      toast.error(msg, "Parse Error");
    } finally {
      setIsExtracting(false);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) void handleFile(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) void handleFile(file);
  };

  const handleUpload = async () => {
    if (!bookData) return;

    setIsUploading(true);
    setError(null);

    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) throw new Error("Not authenticated");

      await uploadBookToSupabase(bookData, user.id, setUploadProgress);
      await new Promise((resolve) => setTimeout(resolve, 450));

      toast.success(`"${bookData.title}" added to your library.`, "Import Complete");
      setIsUploading(false);
      reset();
      if (onCloseExternal) {
        onCloseExternal();
      } else {
        setIsOpenInternal(false);
      }
      onUploadComplete?.();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Upload failed. Please try again.";
      setError(msg);
      toast.error(msg, "Upload Failed");
      setIsUploading(false);
    }
  };

  useEffect(() => {
    return () => {
      if (coverPreview) {
        URL.revokeObjectURL(coverPreview);
      }
    };
  }, [coverPreview]);

  return (
    <>
      {isOpenExternally === undefined && (
        <button
          type="button"
          onClick={() => setIsOpenInternal(true)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[var(--pt-accent)] hover:bg-[var(--pt-accent-hover)] text-[var(--pt-accent-ink)] font-semibold text-xs transition-colors cursor-pointer shadow-xs"
        >
          <Upload className="w-3.5 h-3.5" />
          <span>Import EPUB</span>
        </button>
      )}

      <ModalDialog
        open={isModalOpen}
        onClose={handleClose}
        preventClose={isUploading || isExtracting}
        ariaLabelledBy="upload-modal-title"
        className="max-w-lg overflow-hidden"
      >
        <div className="p-6 bg-[var(--pt-surface)] text-[var(--pt-ink)] max-h-[calc(100dvh-2rem)] overflow-y-auto">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 id="upload-modal-title" className="font-editorial text-xl font-medium">
                Import EPUB Volume
              </h2>
              <p className="text-xs text-[var(--pt-ink-muted)] mt-0.5">
                DRM-free EPUB up to 100 MB, cached locally for offline reading.
              </p>
            </div>
            <button
              type="button"
              onClick={handleClose}
              disabled={isUploading || isExtracting}
              aria-label="Close dialog"
              className="p-1.5 rounded-lg hover:bg-[var(--pt-surface-raised)] text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)] transition-colors cursor-pointer disabled:opacity-40"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {!bookData ? (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={cn(
                "relative border-2 border-dashed rounded-2xl p-9 text-center transition-all",
                isDragging
                  ? "border-[var(--pt-accent)] bg-[var(--pt-accent-soft)]"
                  : "border-[var(--pt-border-strong)] bg-[var(--pt-bg)] hover:border-[var(--pt-accent)]"
              )}
            >
              {isExtracting ? (
                <div className="flex flex-col items-center gap-3 py-4">
                  <Loader2 className="w-8 h-8 text-[var(--pt-accent)] animate-spin" />
                  <div>
                    <p className="text-xs font-mono uppercase tracking-wider text-[var(--pt-accent)]">
                      Inspecting EPUB
                    </p>
                    <p className="text-xs text-[var(--pt-ink-muted)] mt-1">
                      Reading metadata and extracting cover artwork...
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center">
                  <div className="w-12 h-12 rounded-2xl bg-[var(--pt-surface)] border border-[var(--pt-border)] flex items-center justify-center text-[var(--pt-accent)] mb-4">
                    <FileText className="w-5 h-5" />
                  </div>
                  <p className="text-sm font-medium text-[var(--pt-ink)] mb-1">
                    Drop an EPUB file here
                  </p>
                  <p className="text-xs text-[var(--pt-ink-subtle)] mb-5">
                    Or browse from your device
                  </p>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-5 py-2 rounded-full bg-[var(--pt-surface-raised)] hover:border-[var(--pt-border-strong)] border border-[var(--pt-border)] text-xs font-medium text-[var(--pt-ink)] transition-colors cursor-pointer"
                  >
                    Choose EPUB File
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".epub"
                    onChange={handleFileSelect}
                    className="hidden"
                  />

                  <div className="mt-6 pt-4 border-t border-[var(--pt-border)] w-full flex items-center justify-center gap-4 text-[11px] font-mono text-[var(--pt-ink-subtle)]">
                    <span className="inline-flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-[var(--pt-sage)]" />
                      Private cloud sync
                    </span>
                    <span>Offline ready</span>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex gap-4 p-4 rounded-2xl bg-[var(--pt-bg)] border border-[var(--pt-border)]">
                <div className="w-20 h-28 rounded-lg overflow-hidden bg-[var(--pt-surface-raised)] border border-[var(--pt-border)] shrink-0 shadow-sm">
                  {coverPreview ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={coverPreview}
                      alt="Cover preview"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-[var(--pt-ink-subtle)]">
                      <BookOpen className="w-6 h-6" />
                    </div>
                  )}
                </div>
                <div className="flex-1 min-w-0 flex flex-col justify-between">
                  <div>
                    <h3 className="font-editorial text-lg font-medium text-[var(--pt-ink)] truncate">
                      {bookData.title}
                    </h3>
                    <p className="text-xs text-[var(--pt-ink-muted)] truncate mt-0.5">
                      {bookData.author || "Author unknown"}
                    </p>
                    {bookData.description && (
                      <p className="text-xs text-[var(--pt-ink-subtle)] line-clamp-2 mt-1.5 leading-relaxed">
                        {bookData.description}
                      </p>
                    )}
                  </div>
                  <div className="flex gap-2 mt-3">
                    <button
                      type="button"
                      onClick={reset}
                      disabled={isUploading}
                      className="px-3.5 py-1.5 rounded-full border border-[var(--pt-border)] text-xs font-medium text-[var(--pt-ink-muted)] hover:bg-[var(--pt-surface-raised)] transition-colors cursor-pointer disabled:opacity-40"
                    >
                      Change
                    </button>
                    <button
                      type="button"
                      onClick={handleUpload}
                      disabled={isUploading}
                      className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-1.5 rounded-full bg-[var(--pt-accent)] hover:bg-[var(--pt-accent-hover)] text-[var(--pt-accent-ink)] text-xs font-semibold disabled:opacity-40 transition-colors cursor-pointer"
                    >
                      {isUploading ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Upload className="w-3.5 h-3.5" />
                      )}
                      <span>{isUploading ? "Importing..." : "Add to Library"}</span>
                    </button>
                  </div>
                </div>
              </div>

              {uploadProgress && isUploading && (
                <div className="space-y-2 p-3.5 rounded-xl bg-[var(--pt-bg)] border border-[var(--pt-border)]">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[var(--pt-ink-muted)]">
                      {STAGE_LABELS[uploadProgress.stage]}
                    </span>
                    <span className="font-mono text-[var(--pt-accent)] font-semibold tabular-nums">
                      {uploadProgress.percentage}%
                    </span>
                  </div>
                  <div className="h-1.5 bg-[var(--pt-surface-raised)] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[var(--pt-accent)] transition-all duration-300 ease-out rounded-full"
                      style={{ width: `${uploadProgress.percentage}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {error && (
            <div className="mt-4 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-[var(--pt-danger)] flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span className="leading-relaxed">{error}</span>
            </div>
          )}
        </div>
      </ModalDialog>
    </>
  );
}

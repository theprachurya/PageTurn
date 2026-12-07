import type { ReaderTheme } from "./reader-settings";

export interface ReaderCommandHandlers {
  onToggleTheme: (theme: ReaderTheme) => void;
  onToggleTTS: () => void;
  onToggleBookmark: () => void;
  onToggleSidebar: () => void;
  onToggleDistractionFree: () => void;
  onToggleReadingRuler?: () => void;
  toc?: Array<{ id: string; label: string; href: string }>;
  onNavigateChapter?: (href: string) => void;
}

type AppEventListener = () => void;
type ReaderHandlersListener = (handlers: ReaderCommandHandlers | null) => void;

const openCommandPaletteListeners = new Set<AppEventListener>();
const openUploaderListeners = new Set<AppEventListener>();
const bookUploadedListeners = new Set<AppEventListener>();
const progressUpdatedListeners = new Set<AppEventListener>();
const readerHandlersListeners = new Set<ReaderHandlersListener>();

let currentReaderHandlers: ReaderCommandHandlers | null = null;

export const appEvents = {
  openCommandPalette() {
    openCommandPaletteListeners.forEach((fn) => fn());
  },
  onOpenCommandPalette(fn: AppEventListener) {
    openCommandPaletteListeners.add(fn);
    return () => {
      openCommandPaletteListeners.delete(fn);
    };
  },
  openUploader() {
    openUploaderListeners.forEach((fn) => fn());
  },
  onOpenUploader(fn: AppEventListener) {
    openUploaderListeners.add(fn);
    return () => {
      openUploaderListeners.delete(fn);
    };
  },
  notifyBookUploaded() {
    bookUploadedListeners.forEach((fn) => fn());
  },
  onBookUploaded(fn: AppEventListener) {
    bookUploadedListeners.add(fn);
    return () => {
      bookUploadedListeners.delete(fn);
    };
  },
  notifyProgressUpdated() {
    progressUpdatedListeners.forEach((fn) => fn());
  },
  onProgressUpdated(fn: AppEventListener) {
    progressUpdatedListeners.add(fn);
    return () => {
      progressUpdatedListeners.delete(fn);
    };
  },
  setReaderHandlers(handlers: ReaderCommandHandlers | null) {
    currentReaderHandlers = handlers;
    readerHandlersListeners.forEach((fn) => fn(handlers));
  },
  getReaderHandlers(): ReaderCommandHandlers | null {
    return currentReaderHandlers;
  },
  onReaderHandlersChange(fn: ReaderHandlersListener) {
    readerHandlersListeners.add(fn);
    fn(currentReaderHandlers);
    return () => {
      readerHandlersListeners.delete(fn);
    };
  },
};

export const triggerUploadModal = () => appEvents.openUploader();

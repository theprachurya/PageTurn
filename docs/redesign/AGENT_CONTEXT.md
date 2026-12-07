# PageTurn Local Codebase Audit (`AGENT_CONTEXT.md`)

Generated in Phase 0 from verified inspection of `/home/tsuki/Work/PageTurn`.

## 1. Exact Tech Stack & Package Manager

- **Package Manager**: `npm` (`package-lock.json`)
- **Framework**: Next.js `16.3.0` (App Router, `next dev --webpack`, `next build --webpack`, `src/proxy.ts` convention replacing `middleware.ts`)
- **UI Library**: React `19.2.8` / `react-dom` `19.2.8`
- **Language**: TypeScript `^5` (`strict: true`, path alias `@/*` -> `./src/*`)
- **Styling**: Tailwind CSS v4 (`tailwindcss@^4`, `@tailwindcss/postcss@^4`, `@import "tailwindcss";` + `@theme inline` in `src/app/globals.css`)
- **Typography**: `Newsreader`, `Plus_Jakarta_Sans`, `JetBrains_Mono` via `next/font/google` (`src/app/layout.tsx`), plus self-hosted lazy `OpenDyslexic` (`public/fonts/opendyslexic.css` + `src/lib/fonts/opendyslexic.ts`)
- **Icons & Visualization**: `lucide-react@^1.31.0`, `recharts@^3.10.1`
- **EPUB & Media**: `epubjs@^0.3.93`, `browser-image-compression@^2.0.2`
- **Backend / Auth / Storage**: `@supabase/ssr@^0.12.4`, `@supabase/supabase-js@^2.112.2`
  - Tables (RLS scoped to `auth.uid()`): `profiles`, `books`, `user_books`, `reading_sessions`, `highlights`, `bookmarks`, `tags`, `book_tags`, `shelves`, `shelf_books`
  - Storage buckets: `epubs` (private), `covers` (public SELECT)
- **Offline / PWA**: `localforage@^1.10.0`, `@serwist/next@^9.5.12`, `serwist@^9.5.12` (`src/app/sw.ts` -> `public/sw.js` regenerated during `npm run build`)
- **Utilities**: `date-fns@^4.4.0`, `clsx@^2.1.1`, `tailwind-merge@^3.6.0`
- **Verification Scripts**:
  - `npm run lint` (`eslint`)
  - `npx tsc --noEmit`
  - `npm test` (`node --import tsx --test 'tests/**/*.test.ts'`)
  - `npm run guard` (`node scripts/guard-copy.mjs && node scripts/contrast-check.mjs`)
  - `npm run build` (`next build --webpack`)

## 2. Existing API Endpoints, Server Actions & Data Hooks

### Server Auth & Proxy (`src/proxy.ts`, `src/lib/supabase/`, `src/app/auth/`)
- `proxy(request: NextRequest): Promise<NextResponse>` -> delegates to `updateSession(request)`
- `updateSession(request: NextRequest): Promise<NextResponse>` (`src/lib/supabase/proxy.ts`)
- `createClient()` (`src/lib/supabase/client.ts` browser singleton; `src/lib/supabase/server.ts` async server client)
- `requireUser(): Promise<{ supabase: SupabaseClient; user: User }>` (`src/lib/supabase/require-user.ts`)
- `GET(request: Request): Promise<NextResponse>` (`src/app/auth/callback/route.ts`) -> exchanges OAuth `code` for session, upserts `profiles`, redirects to safe `next` (default `/shelf`) or `/?error=auth_callback_error`

### Server Actions (`src/app/actions/`)
- `src/app/actions/library.actions.ts`:
  - `export type BookStatus = "plan_to_read" | "reading" | "completed";`
  - `export interface BookMetadata { title: string; author: string; description: string; cover_url: string; }`
  - `updateBookMetadata(bookId: string, metadata: BookMetadata): Promise<{ success: true }>`
  - `updateReadingStatus(bookId: string, status: BookStatus): Promise<{ success: true }>`
  - `createTag(name: string, color?: string): Promise<TagRow>`
  - `deleteTag(tagId: string): Promise<{ success: true }>`
  - `applyTagToBook(bookId: string, tagId: string): Promise<{ success: true }>`
  - `removeTagFromBook(bookId: string, tagId: string): Promise<{ success: true }>`
  - `createShelf(name: string, description?: string): Promise<ShelfRow>`
  - `deleteShelf(shelfId: string): Promise<{ success: true }>`
  - `addBookToShelf(bookId: string, shelfId: string): Promise<{ success: true }>`
  - `removeBookFromShelf(bookId: string, shelfId: string): Promise<{ success: true }>`
  - `deleteBook(bookId: string): Promise<{ success: true }>`
- `src/app/actions/reader.actions.ts`:
  - `syncProgress(bookId: string, cfi: string, progressPercentage: number, clientUpdatedAt?: string): Promise<void>`
  - `logReadingSession(bookId: string, startTime: string, endTime: string, durationMinutes: number, chapterName: string | null, wordsRead?: number): Promise<void>`
  - `addBookmark(bookId: string, cfi: string, label: string, id?: string, createdAt?: string): Promise<BookmarkRow>`
  - `removeBookmark(bookmarkId: string): Promise<void>`
  - `getBookmarks(bookId: string): Promise<BookmarkRow[]>`
  - `addHighlight(bookId: string, cfiRange: string, color: string, note: string | null, id?: string, text?: string, createdAt?: string): Promise<HighlightRow>`
  - `updateHighlight(highlightId: string, updates: { color?: string; note?: string | null }): Promise<{ success: true }>`
  - `removeHighlight(highlightId: string): Promise<void>`
  - `getHighlights(bookId: string): Promise<HighlightRow[]>`
- `src/app/actions/stats.actions.ts`:
  - `export type StatsRange = "30" | "90" | "year" | "all";`
  - `getStats(range?: StatsRange): Promise<StatsData>`
  - `exportAllUserData(): Promise<Record<string, unknown>>`

### Client Hooks, Offline Storage & Domain Helpers (`src/lib/`)
- `useHighlights(bookId: string)` (`src/lib/hooks/use-highlights.ts`) -> `{ highlights, loading, addHighlight, removeHighlight, updateHighlight }`
- `src/lib/offline-queue.ts` -> `enqueue`, `flushQueue`, `pendingCount`, `getQueue`, `clearQueue`, `saveLocalReadingPosition`, `getLocalReadingPosition`, `clearLocalReadingPosition`, `saveLocalBookmark`, `getLocalBookmarks`, `removeLocalBookmark`, `saveLocalHighlight`, `getLocalHighlights`, `updateLocalHighlight`, `removeLocalHighlight`, `purgeBookOfflineData`, `resolveConflict`, `resolveProgressConflict`, `initOfflineSync`
- `src/lib/epub-cache.ts` -> `getCachedEpub(bookId)`, `cacheEpub(bookId, data)`, `removeCachedEpub(bookId)`, `clearEpubCache()`, `getCacheStats()`
- `src/lib/reader-settings.ts` -> `getReaderSettings()`, `saveReaderSettings(settings)`, `sanitizeReaderSettings(input, base?)`
- `src/lib/theme.ts` -> `getStoredColorScheme()`, `getResolvedColorScheme(pref?)`, `applyColorScheme(pref)`, `subscribeColorScheme(onChange)`, `getThemeColor(resolved)`
- `src/lib/upload-book.ts` & `src/lib/epub-utils.ts` -> `validateEpubFile(file)`, `checkForDrm(file)`, `uploadBookToSupabase(extractedData, userId, onProgress?)`, `extractEpubMetadata(file)`
- `src/lib/export-markdown.ts` -> `formatQuoteCitation(input)`, `formatAnnotationsMarkdown(payload)`
- `src/lib/reading-analytics.ts` -> `computeGoalSummary(dailyStats, dailyGoalMinutes)`
- `src/lib/dictionary.ts` -> `lookupWord(word)`
- `src/lib/app-events.ts` -> `appEvents`, `triggerUploadModal`
- `src/lib/toast.ts` -> `toast`
- `src/lib/ui/whisper-store.ts` -> `whisper`, `createWhisperStore`
- `src/lib/ui/anchor.ts` -> `calculateAnchorPosition`
- `src/lib/ui/carousel-loop.ts` -> infinite loop helpers for `BookCarousel`

### Existing UI Primitives (`src/components/ui/` & `src/components/books/`)
- Existing in `src/components/ui/`: `Button`, `IconButton`, `ModalDialog`, `Sheet`, `Slip`, `Field`, `Select`, `Pill`, `Segmented`, `Switch`, `Tabs`, `SkeletonLine`, `SkeletonBlock`, `SkeletonCover`, `EmptyState`, `DropVeil`, `Hairline`, `Rule`, `Kbd`, `Whisper`, `ToastContainer`, `CommandPalette`.
- Missing from requested primitive suite (to add in Phase 1B): `Card`, `Badge`, `Input`, `Toast` wrapper/re-export, `ProgressRing` in `src/components/ui/` (or unified with `src/components/books/progress-ring.tsx`), `BookCover` re-export / unified props.

## 3. Route Map (`Old Route -> New Redesigned Route`)

| Old Route | New Redesigned Route | Status & Role |
|---|---|---|
| `/` (`src/app/page.tsx`) | `/` (`src/app/page.tsx`) | Redesigned public Editorial Atelier entry + live reader specimen + auth CTAs (redirects authenticated users to `/shelf`) |
| `(new)` | `/login` (`src/app/login/page.tsx`) | Editorial split-screen Login (Google OAuth + Email/Password via Supabase Auth) |
| `(new)` | `/register` (`src/app/register/page.tsx`) | Editorial split-screen Register (Google OAuth + Email/Password via Supabase Auth) |
| `/auth/callback` | `/auth/callback` | Unchanged OAuth exchange & profile upsert |
| `/shelf` | `/shelf` (plus `/home` -> `/shelf` redirect) | **Home / "The Literary Salon"**: Currently Reading hero (+progress bump, time remaining), Mood & Curated Shelves carousels, Daily Quote pull-quote card |
| `/library` | `/library` | **Personal Library / "The Vault"**: Editorial Grid, Tactile Spine Shelf, Compact Sortable Table; Status tabs (All, Reading, Want to Read, Finished, DNF), tag pills, local search, Custom Shelves drawer |
| `(new)` | `/book/[bookId]` | **Book Detail / "The Dossier"**: Responsive split-pane with cover, status, 5-star rating, progress tracker, Read CTA, synopsis, metadata strip, Marginalia highlights, spoiler-blurred notes/reviews |
| `/read/[bookId]` | `/read/[bookId]` | Upgraded EPUB Reader: Paper/Sepia/Midnight/E-Ink themes, font-size/line-height/measure controls, distraction-free fullscreen mode, embedded Reading Session Timer HUD |
| `(new)` | `/studio` | **Focus Studio & Reading Companion**: Book selector, Pomodoro/Stopwatch session timer, live session logger (`logReadingSession`), on-the-fly quote capture (`addHighlight`), launch into `/read/[bookId]` |
| `/history`, `/stats` | `/chronicle` (with redirects from `/history` & `/stats`) | **Reading Analytics / "The Chronicle"**: Yearly Reading Challenge ring, Reading Activity Heatmap, Genre/Tag & Pages/Minutes charts, Shareable Reader Snapshot card, recent sessions |
| `(new)` | `/clubs` | **Book Clubs & Social / "The Salon"**: Active Buddy Reads with synchronized milestones, Spoiler-Safe Discussion Threads (chapter/page blurred until clicked), friends activity feed |
| `/highlights` | `/highlights` | Restyled Cross-Book Marginalia Archive (accessible from Command Palette & Dossier) |
| `(new)` | `/profile` | **Reader's Study Profile**: All-Time Top 5 pinned books, reading stats summary, pinned quotes |
| `/settings` | `/settings` | Redesigned Settings: appearance (Archival Light, Midnight Study, Sepia, System), typography preference, daily/yearly reading goals, offline vault, JSON/Markdown backups, sign out |

## 4. Styling Approach & Guardrails

- **Tailwind CSS v4** (`@import "tailwindcss";` + `@theme inline` in `src/app/globals.css`).
- **Design Tokens**:
  - Expose Section 3 tokens (`--bg-canvas`, `--bg-surface`, `--bg-subtle`, `--text-primary`, `--text-secondary`, `--accent-primary`, `--accent-sage`, `--border-subtle`) across Archival Light (`light`), Midnight Study (`dark`), and `sepia` themes via `light-dark()` + `:root[data-theme="..."]` + inline `<script>` in `src/app/layout.tsx` for zero FOUC.
  - Keep existing `--paper`, `--surface`, `--surface-raised`, `--ink-1..3`, `--accent`, `--sage`, `--hairline`, and `--pt-*` aliases synchronized so all existing components (`BookCarousel`, `EpubReader`, `ReaderToolbar`, `src/components/ui/*`) stay visually unified.
- **Repository Guardrails (`npm run guard`)**:
  - `scripts/guard-copy.mjs`: forbids em dashes (`U+2014`), en dashes (`U+2013`), emojis, and raw `<header>` / `<footer>` JSX elements in `src/app/` and `src/components/` (use `<div role="banner">` / `<nav>` / `<aside>` instead of `<header>`/`<footer>`, and leave `src/lib/export-markdown.ts` + its tests intact).
  - `scripts/contrast-check.mjs`: validates contrast thresholds in `scripts/contrast-tokens.json`.

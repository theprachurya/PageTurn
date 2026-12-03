# PageTurn Repository Reality (Phase 0 Cartography)

Verified snapshot of `/home/tsuki/Work/PageTurn` prior to Phase 1 redesign work.

## 1. Routes, Layouts, and Proxy / Auth

### 1.1 `src/app/` Tree
No `loading.tsx`, `error.tsx`, or `not-found.tsx` files exist under `src/app/`.

| Path | File | Protection | Key Dependencies and Data Access |
|---|---|---|---|
| Root layout | `src/app/layout.tsx` | Wrapper | `Newsreader`, `Plus_Jakarta_Sans`, `JetBrains_Mono`, `globals.css`, inline `COLOR_SCHEME_INIT_SCRIPT` reading `localStorage.getItem("color-scheme")` |
| Web manifest | `src/app/manifest.ts` | Public | `start_url: "/shelf"`, `display: "standalone"`, `theme_color: "#b24327"`, `background_color: "#f6f1e7"` |
| Service Worker | `src/app/sw.ts` | Worker | `@serwist/next/worker` (`defaultCache`), `Serwist` (`skipWaiting`, `clientsClaim`, `navigationPreload`) |
| `/` | `src/app/page.tsx` (`LandingPage`, client) | Public (proxy redirects authed users to `/shelf`) | `createClient`, `BookCarousel`, `BookCover`, `ProgressRing`, `@/lib/theme`, hardcoded `SPECIMEN_VOLUMES` and `CRAFT_PILLARS` |
| `/auth/callback` | `src/app/auth/callback/route.ts` (`GET`) | Public | Exchanges `code` via `exchangeCodeForSession`, upserts `profiles`, redirects to safe `next` (default `"/shelf"`) or `"/?error=auth_callback_error"` |
| `(authenticated)` layout | `src/app/(authenticated)/layout.tsx` | Protected wrapper | Renders `AppShell` (`@/components/layout/app-shell`) |
| `/shelf` | `src/app/(authenticated)/shelf/page.tsx` (`ShelfPage`, client) | Protected | Client queries on `user_books`, `book_tags`, `shelf_books`; calls `updateReadingStatus`, `deleteBook`, `removeCachedEpub`, `purgeBookOfflineData` |
| `/library` | `src/app/(authenticated)/library/page.tsx` (`LibraryPage`, client) | Protected | Client queries on `user_books`, `book_tags`, `tags`, `shelf_books`; calls `updateReadingStatus`, `deleteBook`; uses `ShelvesSidebar`, `BookCard`, `BookCarousel`, `ModalDialog`, dynamic `BookUploader` |
| `/highlights` | `src/app/(authenticated)/highlights/page.tsx` (`HighlightsPage`, client) | Protected | Client query on `highlights` + `books`; calls `removeHighlight`, `removeLocalHighlight`, `formatAnnotationsMarkdown`, `formatQuoteCitation`; imports `HIGHLIGHT_COLORS` from `highlight-popover.tsx` |
| `/history` | `src/app/(authenticated)/history/page.tsx` (`HistoryPage`, client) | Protected | Client queries on `profiles`, `reading_sessions`, `user_books`; uses `StreakHeatmap`, `DailyGoalRing`, `date-fns` |
| `/stats` | `src/app/(authenticated)/stats/page.tsx` (`StatsPage`, client) | Protected | Calls `getStats` (`stats.actions.ts`), `computeGoalSummary` (`@/lib/reading-analytics`), `recharts` (`BarChart`, `LineChart`) |
| `/settings` | `src/app/(authenticated)/settings/page.tsx` (`SettingsPage`, client) | Protected | Reads/upserts `profiles.daily_goal_minutes`, `signOut()`; calls `exportAllUserData`, `clearEpubCache`, `getCacheStats`, `clearQueue`, `flushQueue`, `pendingCount`, `formatAnnotationsMarkdown`, `@/lib/theme` |
| `/read/[bookId]` | `src/app/(authenticated)/read/[bookId]/page.tsx` (`ReadPage`, client) | Protected (+ client `router.replace("/")` if `!user`) | `getCachedEpub`, `cacheEpub`, `getLocalReadingPosition`, `resolveConflict`, `user_books`, `books`, storage bucket `epubs`, renders `EpubReader`; error button navigates to `/shelf` |

### 1.2 Proxy and Supabase Clients
- `src/proxy.ts`: Exports `proxy(request: NextRequest)` -> `updateSession(request)`. Matcher: `"/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"`.
- `src/lib/supabase/proxy.ts` (`updateSession`):
  - Inline `protectedPaths = ["/shelf", "/library", "/highlights", "/read", "/history", "/stats", "/settings"]` matched with `startsWith`.
  - If `NEXT_PUBLIC_SUPABASE_URL` or `NEXT_PUBLIC_SUPABASE_ANON_KEY` is missing, protected routes redirect to `/` and other routes continue.
  - Wraps `supabase.auth.getUser()` in `try/catch`; transient failures allow the request through cleanly.
  - Unauthenticated on protected route -> redirect `/`; authenticated on `/` -> redirect `/shelf`.
- `src/lib/supabase/client.ts`: Browser singleton `createBrowserClient` (fresh instance when `window` is undefined).
- `src/lib/supabase/server.ts`: Async `createServerClient` using `await cookies()`.
- `src/lib/supabase/require-user.ts`: `"use server"` helper `requireUser()` returning `{ supabase, user }` or throwing `Error("Not authenticated")`.

## 2. Server Actions (`src/app/actions/`)

Every exported action calls `await requireUser()` and filters queries/mutations by `user.id`.

- **`src/app/actions/library.actions.ts`**:
  - `updateBookMetadata(bookId, metadata)` -> updates `books`, returns `{ success: true }`.
  - `updateReadingStatus(bookId, status)` -> updates `user_books`, returns `{ success: true }`.
  - `createTag(name, color)` -> inserts `tags`, returns row; `deleteTag(tagId)` -> deletes `tags`, returns `{ success: true }`.
  - `applyTagToBook(bookId, tagId)` / `removeTagFromBook(bookId, tagId)` -> `book_tags`, returns `{ success: true }`.
  - `createShelf(name, description)` -> inserts `shelves`, returns row; `deleteShelf(shelfId)` -> deletes `shelves`, returns `{ success: true }`.
  - `addBookToShelf(bookId, shelfId)` / `removeBookFromShelf(bookId, shelfId)` -> `shelf_books`, returns `{ success: true }`.
  - `deleteBook(bookId)` -> cascades deletes across `reading_sessions`, `bookmarks`, `highlights`, `book_tags`, `shelf_books`, `user_books`, `books`, and best-effort removes files from `"epubs"` and `"covers"` storage buckets; returns `{ success: true }`.
- **`src/app/actions/reader.actions.ts`**:
  - `syncProgress(bookId, cfi, progressPercentage, clientUpdatedAt?)` -> LWW check on `user_books.last_read_at`, updates `user_books`.
  - `logReadingSession(bookId, startTime, endTime, durationMinutes, chapterName, wordsRead)` -> inserts `reading_sessions` (`yyyy-MM-dd`), updates `user_books.last_read_at`.
  - `addBookmark(bookId, cfi, label, id?, createdAt?)`, `removeBookmark(bookmarkId)`, `getBookmarks(bookId)`.
  - `addHighlight(bookId, cfiRange, color, note, id?, text?, createdAt?)`, `updateHighlight(highlightId, updates)`, `removeHighlight(highlightId)`, `getHighlights(bookId)`.
- **`src/app/actions/stats.actions.ts`**:
  - `getStats(range = "30")` -> aggregates `reading_sessions`, `user_books` completed count, `profiles.daily_goal_minutes`.
  - `exportAllUserData()` -> exports `profiles`, `books`, `user_books`, `reading_sessions`, `bookmarks`, `highlights`, `tags`, `book_tags`, `shelves`, `shelf_books` (consumed by `/settings` JSON and Markdown export).

## 3. Components and Retire-Only Inventory

### 3.1 Active Shared / Shell / Reader / Books Components
- `src/components/layout/app-shell.tsx`: Hosts `NavDock`, `CommandPalette`, dynamic `BookUploader`, `ToastContainer`; binds `Cmd/Ctrl+K`, `g` + `s/l/n/t/h/,`, `u` (upload), and reader `t` (TTS), `b` (bookmark), `m` (sidebar).
- `src/components/layout/nav-dock.tsx`: 768px `md:` responsive split; links to `/shelf`, `/library`, `/highlights`, `/history`, `/stats`, `/settings`.
- `src/components/ui/modal-dialog.tsx`: Native `<dialog>` wrapper without size variants (`sm`/`md`/`full`).
- `src/components/ui/command-palette.tsx`: Standard palette without prefix modes (`>`, `/`, `#`, `"`, `@`).
- `src/components/ui/toast-container.tsx`: Toast stack renderer.
- `src/components/upload/book-uploader.tsx`: Props `{ onUploadComplete?, isOpenExternally?, onCloseExternal? }`.
- `src/components/books/book-cover.tsx`: Cover renderer without `view-transition-name`.
- `src/components/books/book-carousel.tsx`: Horizontal carousel used on `/`, `/shelf`, `/library`.
- `src/components/books/progress-ring.tsx`: SVG progress ring used on `/`, `/shelf`, `book-card.tsx`.
- `src/components/reader/epub-reader.tsx`: Main EPUB reading workspace.
- `src/components/reader/reader-toolbar.tsx`: Current floating/top reader toolbar.
- `src/components/reader/highlight-popover.tsx`: 5 colors (`yellow`, `green`, `blue`, `purple`, `red`) with flat SVG/swatch fills; `HIGHLIGHT_COLORS` is also imported by `/highlights`.
- `src/components/reader/dictionary-popover.tsx`: Word lookup popover.

### 3.2 Retire-Only Components (safe to delete in Batch 2.5 with legacy routes)
- `src/components/history/daily-goal-ring.tsx` (used only by `/history`)
- `src/components/history/streak-heatmap.tsx` (used only by `/history`)
- `src/components/library/shelves-sidebar.tsx` (used only by `/library`)
- `src/components/library/edit-book-metadata-dialog.tsx` (used only by `/shelf` and `/library`)
- `src/components/library/manage-collections-dialog.tsx` (used only by `/shelf` and `/library`)
- `src/components/books/book-card.tsx` (used only by `/shelf` and `/library`; links to `/read/[bookId]`)

## 4. CSS, Fonts, and Theme

- `src/app/globals.css`: Tailwind CSS v4 (`@import "tailwindcss"`, `@theme inline`).
  - Uses `--pt-*` tokens (`--pt-bg: #f6f1e7 / #12100e`, `--pt-surface: #fffdf8 / #1b1815`, `--pt-ink: #1a1714 / #f2ede4`, `--pt-accent: #a33b20 / #e47d5d`).
  - Theme switching relies on `meta[name="color-scheme"]` + CSS `:has(...)` selectors rather than `[data-theme]` or `meta[name="theme-color"]`.
  - Missing redesign tokens: `--paper`, `--surface`, `--ink-1..3`, `--hairline`, `--accent`, `--mark-*`, `--step-*`, `--measure-*`, `--dur-*`, `--ease-*`.
  - Contains `.pt-glass` blur stacks, radial-gradient `.pt-paper-grain`, and `.library-book-grid` (used only on `/library`).
  - Reader canvas dark background `#141210` differs from iframe `#0f0f12` and wrapper `#0e0c0a`.
  - No `OpenDyslexic` `@font-face` rule is present.
- `src/app/layout.tsx`: Loads `Newsreader`, `Plus_Jakarta_Sans`, and `JetBrains_Mono` via `next/font/google` (`display: "swap"`).
- `src/lib/theme.ts`: Manages `"color-scheme"` in `localStorage` and `meta[name="color-scheme"]` without `data-theme` or `theme-color`.

## 5. Reader and Supporting Libraries (`src/lib/`)

- `src/lib/reader-settings.ts`: Persists `ReaderSettings` (`theme`, `fontSize`, `fontFamily`, `disablePublisherCSS`, `readingMode`, `spreadMode`, `pageWidth`, `readingRuler`, `lineHeight`, `ttsRate`). Uses `pageWidth: "narrow" | "balanced" | "wide"` and lacks `measure`, `reentryEnabled`, `shortcutsEnabled`, `defaultMark`, `resurfaceEnabled`.
- `src/lib/offline-queue.ts`: IndexedDB (`localforage`) queue with 7 action kinds, `deduplicateQueue` (coalesces `syncProgress` per `bookId`), `appliedStore`, `withQueueLock`, `isTransientError`, `calculateBackoffMs`, `resolveConflict`, `purgeBookOfflineData`.
- `src/lib/epub-cache.ts`: IndexedDB cache with `MAX_CACHED_BOOKS = 10`, ZIP magic signature check, monotonic `accessLog`, `getCacheStats`, `getCachedEpub`, `cacheEpub`, `removeCachedEpub`, `clearEpubCache`.
- `src/lib/export-markdown.ts`: `formatQuoteCitation` and `formatAnnotationsMarkdown` (intentionally emits em dashes; protected by R3 allowlist).
- `src/lib/app-events.ts`, `src/lib/toast.ts`, `src/lib/utils.ts`, `src/lib/reading-analytics.ts`, `src/components/reader/hooks/use-highlights.ts` (or `src/lib/use-highlights.ts` - verify exact path when editing).

## 6. Database Schema, RLS, Storage, and Edge Functions

- **Migration files (`supabase/`)**:
  - Legacy scripts: `migration.sql`, `phase1.sql`, `phase2.sql`, `phase3.sql`.
  - CLI migrations: `supabase/migrations/20260811151900_add_highlight_text.sql`, `supabase/migrations/20260811153000_analytics_wpm.sql`.
- **Tables** (RLS enabled on all, scoped by `auth.uid() = user_id` or `id`):
  - `profiles`, `books`, `user_books` (Supabase Realtime enabled), `reading_sessions` (SELECT/INSERT only), `highlights`, `bookmarks`, `tags`, `book_tags`, `shelves`, `shelf_books`.
- **Storage buckets**: `epubs` (private), `covers` (public SELECT).
- **Edge Function**: `supabase/functions/streak-reminders/index.ts`.

## 7. Tests and Benchmark

- `npm test` runs `node --import tsx --test 'tests/**/*.test.ts'`:
  - **47 tests** across **13 suites**:
    - `tests/offline-sync.test.ts`: 39 tests
    - `tests/export-markdown.test.ts`: 2 tests (protected by R3)
    - `tests/reader-enhancements.test.ts`: 6 tests (protected by R3)
- `npm run bench` runs `node --import tsx tests/benchmark.ts`.

## 8. Build, Service Worker, and Tooling Config

- `package.json`: `next: "16.3.0"`, `react: "19.2.8"`, `@serwist/next: "^9.5.12"`, `epubjs: "^0.3.93"`, `recharts: "^3.10.1"`, `localforage: "^1.10.0"`, `date-fns: "^4.4.0"`, `lucide-react: "^1.31.0"`, `browser-image-compression: "^2.0.2"`. `jszip` is NOT listed as a direct dependency.
- `next.config.ts`: Wraps config with `withSerwistInit({ swSrc: "src/app/sw.ts", swDest: "public/sw.js", disable: process.env.NODE_ENV === "development" })`. Does NOT set `experimental.viewTransition` and has no redirects yet.
- `public/sw.js`: Git-tracked and regenerated by `npm run build` (`next build --webpack`).
- `eslint.config.mjs`: Ignores `.next/**`, `out/**`, `build/**`, `next-env.d.ts`, `public/sw.js`, `*.mjs`, `supabase/functions/**`.
- Browser tooling: Global mise `playwright` 1.65.2 and `/usr/bin/chromium` exist on host, but Playwright is not currently in `package.json` devDependencies.

## 9. Deviations from `DESIGN_VISION.md`

1. **`jszip` not a direct dependency**: Part B and H5 assume `jszip` is installed directly. In reality, `package.json` lists only `epubjs` (`^0.3.93`). Resolution: verify whether `src/workers/epub-unpack.worker.ts` needs `jszip` added as a direct dependency in Batch 4.2 or can reuse the bundled dependency; record in `DECISIONS.md`.
2. **Next `experimental.viewTransition` not enabled**: D4 notes checking Next config before using experimental integrations. `next.config.ts` does not enable `experimental.viewTransition`. Resolution: follow D-05 and implement manual `src/lib/motion/view-transition.ts` with `document.startViewTransition` feature detection.
3. **`src/lib/supabase/routes.ts` does not exist**: F3 references extracting `classifyRoute` from an existing structure, whereas `protectedPaths` is currently hardcoded inline in `src/lib/supabase/proxy.ts`. Resolution: create `src/lib/supabase/routes.ts` in Batch 2.1 with tests covering legacy and new routes.
4. **Hardcoded `/shelf` destinations in 4 places**: Besides `src/lib/supabase/proxy.ts`, `/shelf` is hardcoded in `src/app/auth/callback/route.ts` (default `next`), `src/app/manifest.ts` (`start_url`), and `src/app/(authenticated)/read/[bookId]/page.tsx` (error back button). All 4 must update to `/desk` in Batch 2.1.
5. **No `loading.tsx`, `error.tsx`, or `not-found.tsx` files exist**: Must be created fresh for the new route segments.
6. **Theme mechanism differs**: Current CSS uses `meta[name="color-scheme"]` + `:has(...)` and `--pt-*` tokens, with no `[data-theme]` or `meta[name="theme-color"]`. Batch 1.1 must bridge `--pt-*` compat aliases to new tokens and add `[data-theme]` + `theme-color` updates.
7. **Reader theme background mismatch**: Reader canvas dark background (`#141210`), iframe (`#0f0f12`), and wrapper (`#0e0c0a`) currently differ. Phase 1.1/4.3 must unify reader surface tokens inside reader scope.
8. **`OpenDyslexic` font has no `@font-face` yet**: D2 specifies lazy loading `OpenDyslexic` only when selected, but no font asset or `@font-face` currently exists in `globals.css` / `public/`.
9. **`highlight-popover.tsx` cross-route coupling**: `HIGHLIGHT_COLORS` is imported by `/highlights` (`src/app/(authenticated)/highlights/page.tsx`) as well as the reader. Legacy `/highlights` must retire in Batch 2.5 before refactoring `HighlightPopover` colors/shapes in Batch 5.5.
10. **`stats.actions.ts` shared by Backup**: `exportAllUserData()` lives in `src/app/actions/stats.actions.ts` and is consumed by `/settings` (and future Backup tab). Do not delete `stats.actions.ts` during Batch 2.5 even after `/stats` is retired (matches H8).
11. **`reader-settings.ts` naming**: Currently stores `pageWidth: "narrow" | "balanced" | "wide"` rather than `measure`, and lacks `reentryEnabled`, `shortcutsEnabled`, `defaultMark`, `resurfaceEnabled`. Batch 2.3 must add these fields with backward-compatible sanitization/migration.
12. **AppShell keybindings conflict with F5**: `src/components/layout/app-shell.tsx` currently binds `t` to `onToggleTTS` and `m` to `onToggleSidebar` inside `/read/`, and `g` chords for `s/l/n/t/h/,`. Batch 2.2 and 4.5 must migrate to F5 (`g+d`, `g+c`, `,`, `?`, `t` = Typography, `r` = Read aloud, `f` = Focus ruler/loupe).
13. **CLI migration naming convention**: `supabase/migrations/` uses `YYYYMMDDHHMMSS_<snake_case>.sql` (whereas legacy root files used `phase1.sql` etc.). All new migrations must use `supabase/migrations/YYYYMMDDHHMMSS_<snake_case>.sql`.
14. **Playwright not in `package.json`**: Global mise `playwright` exists, not local `devDependencies`. Per Q-05, install Playwright as a devDependency if needed for automated QA screenshots in Batch 1.3.

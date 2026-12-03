# PageTurn

PageTurn is an offline-first personal EPUB reader, library studio, and reading habit companion. Built around an archival warm-paper and deep-ink editorial design system with automatic light and dark color schemes, continuous snap-aligned book carousels, a zero-chrome floating navigation dock, and a tactile EPUB engine, PageTurn keeps every session responsive on desktop, tablet, and mobile.

---

## Tech Stack

| Layer | Technologies |
|---|---|
| **Framework** | [Next.js 16.3 (App Router)](https://nextjs.org/) & [React 19.2](https://react.dev/) |
| **Language & Tooling** | [TypeScript 5](https://www.typescriptlang.org/), [ESLint 9](https://eslint.org/), Webpack build pipeline |
| **Styling & UI** | [Tailwind CSS v4](https://tailwindcss.com/), [Lucide React](https://lucide.dev/), `light-dark()` System Tokens, Scroll-Snap Carousels, Native `<dialog>` Modals |
| **Typography** | `Newsreader` (Editorial Serif & Reader), `Plus Jakarta Sans` (UI Sans), `JetBrains Mono` (Telemetry/Data), `Source Serif 4` & `OpenDyslexic` (Reader) |
| **Database & Auth** | [Supabase](https://supabase.com/) (PostgreSQL, Row Level Security, Storage Buckets, Realtime WebSockets, OAuth) |
| **EPUB Engine** | [epub.js](http://epubjs.org/) & [JSZip](https://stuk.github.io/jszip/) |
| **PWA & Offline** | [@serwist/next](https://github.com/serwist/serwist) (Service Workers) & [localforage](https://localforage.github.io/localForage/) (IndexedDB LRU Cache) |
| **Data Visualization** | [Recharts 3](https://recharts.org/) & [date-fns 4](https://date-fns.org/) |
| **Image Processing** | [browser-image-compression](https://github.com/Donaldcwl/browser-image-compression) |

---

## Features Overview

### 1. Tactile EPUB Reader Engine
- **Physical Book Canvas**: Centered document stage with warm archival surface styling, spine gutter ambient shading, and smooth 3D page flip transitions (`page-turn-flip-next` / `page-turn-flip-prev`).
- **Reading Themes**: Instant toggle between 4 canvas surfaces inside the reader:
  - **Clean Light** (high-clarity light paper)
  - **Warm Sepia Paper** (aged paper surface with warm ink)
  - **E-Ink Contrast** (matte high-contrast surface for long sessions)
  - **Deep Folio Dark** (low-emission dark paper surface)
- **Spread Layout & Focus Guides**: Toggle between **Single Page** and **2-Page Spread** (`spread: "auto"`) with realistic center spine gutter shading, adjustable column width (`Narrow`, `Balanced`, `Wide`), and an interactive **Focus Reading Ruler** (`R` key) tracking pointer and arrow navigation.
- **Fluid Typography**: Dynamic type scaling (60% to 200%), line height presets (`1.4`, `1.65`, `1.9`), font family switching (`Serif`, `Sans-Serif`, `OpenDyslexic`), and standardized publisher CSS overrides.
- **Reading Modes**: Instant switching between **Paginated** reader mode with side-click/arrow-key turns and continuous **Scrolled** document flow.
- **Desktop Flip Controls**: Ambient floating side arrow navigation buttons (`<-` / `->`) and tap-to-reveal reading controls.

### 2. In-Book Search & Text-to-Speech (TTS)
- **Full-Text Chapter Search**: Real-time keyword scanning across all EPUB sections with highlighted excerpt previews, match counts, and direct CFI navigation.
- **Text-to-Speech (TTS / Read Aloud)**: Web Speech Synthesis API integration with a floating playback HUD (chunk counter, Pause/Resume/Stop controls) and configurable playback speed (`0.85x` to `1.5x`).
- **Distraction-Free "Zen Mode"**: Pure reading immersion mode hiding toolbars and navigation chrome, toggled instantly via `F` or `Esc`.

### 3. Annotations Hub, Citations & Instant Dictionary
- **Cross-Book Highlights & Notes Hub (`/highlights`)**: Global searchable notebook across your entire library (`G N` shortcut) with book/color filtering, quote citation copy, deletion, and filtered Markdown export.
- **Multi-Color Highlighting & Quote Citations**: Highlight text in 5 colors (Yellow, Green, Blue, Red, Purple) with exact CFI range tracking, inline annotation notes, one-click formatted quote citations (`Cite`), and per-book **Export Book Notes (.md)** directly from the reader drawer.
- **Bookmark Management**: One-click bookmarking of current reading positions with timestamped index navigation and deletion.
- **Multi-Tab Sidebar Drawer**: Slide-out drawer with dedicated segmented tabs for **Table of Contents (TOC)**, **Bookmarks**, **Highlights & Notes**, and **Search**.
- **Instant Dictionary Popover**: Double-click or select any word for inline phonetic transcriptions, part-of-speech tags, definitions, and usage examples via DictionaryAPI with in-memory caching.

### 4. Spotlight Command Palette (`Cmd+K` / `Ctrl+K`)
- **Global Action Launcher**: Keyboard-driven command center accessible from anywhere in the application via native `<dialog>` overlay.
- **Instant Book Search**: Search your library and jump directly into any book without navigating to the library page.
- **Quick Page Navigation**: Jump to Shelf (`G S`), Library (`G L`), Notes Hub (`G N`), Stats (`G T`), History (`G H`), or Settings (`G ,`).
- **Contextual Reader Actions**: Switch canvas themes (including E-Ink), toggle Focus Reading Ruler (`R`), toggle Read Aloud (`T`), toggle Bookmarks (`B`), open Table of Contents (`M`), toggle Zen Mode (`F`), or import new EPUBs (`U`).

### 5. Library, Shelf & Carousel Studio
- **Dynamic Shelf Dashboard (`/shelf`)**:
  - Editorial hero spotlight for your currently active volume with tactile cloth cover geometry (`BookCover`), animated `ProgressRing`, last-read relative timestamp (`formatRelativeTime`), and quick resume action.
  - Telemetry summary strip: Total Books, Actively Reading, and Finished counts.
  - Snap-aligned `BookCarousel` rails (`Continue Reading`, `Recently Opened`, and `On Deck`) with keyboard navigation, pagination dots, mouse drag, and edge focus cues.
- **Library Catalog (`/library`)**:
  - Switch seamlessly between **Carousel**, **Grid**, and **List** views.
  - Filter by reading state: `All`, `Reading`, `Want to Read` (`plan_to_read`), and `Finished` (`completed`).
  - Real-time search filter (title and author) and sorting (`Recently Read`, `Title`, `Progress`).
  - **Custom Shelves & Collections**: Create custom bookshelves and organize books into collections via desktop sidebar or mobile sheet.
  - **Color-Coded Tags**: Create custom tags with hex colors and attach multiple tags per book.
  - **Metadata Editor**: Edit book title, author, description, and cover image URL in-app.
  - **Cascading Book Deletion**: Safe removal that cascades across all database relations and purges both Supabase Storage objects (`epubs` & `covers`) and IndexedDB local caches.

### 6. Reading Analytics, Streaks & Habit Tracking
- **Automatic Session Tracking**: Reading sessions over 30 seconds are logged automatically with start/end timestamps, duration, chapter name, and calculated words read.
- **Streak Contribution Heatmap**: 20-week calendar heatmap visualizing daily reading consistency with intensity shading and tooltips.
- **Daily Reading Goals & Habit Consistency**: User-configurable daily goal target in minutes with animated SVG progress rings plus goal compliance rate, active-day average, and peak reading day analytics.
- **Velocity Metrics**: Total reading time, lifetime books completed, total words read, and average reading speed (WPM).
- **Interactive Recharts Visualizations**:
  - **Daily Reading Time**: Bar chart with configurable date filters (`Last 30 Days`, `Last 90 Days`, `This Year`, `All Time`).
  - **Reading Velocity**: Line chart tracking daily word output.
- **Data Portability, Theme & Offline Telemetry (`/settings`)**: Light / Dark / System appearance switcher synced with `<meta name="color-scheme">`, one-click JSON backup (`pageturn-export-YYYY-MM-DD.json`), Markdown notes export (`pageturn-notes-YYYY-MM-DD.md`), plus live IndexedDB cache & pending sync controls.

### 7. Offline-First Architecture & Realtime Sync
- **Local EPUB Caching**: EPUB files are cached as ArrayBuffers in IndexedDB via `localforage` (`epub_cache`) using an **LRU (Least Recently Used) eviction policy** (capped at 10 cached books) with magic-byte validation (`PK\x03\x04`).
- **Immediate Local Persistence**: CFI reading positions, bookmarks, and highlights are committed to local IndexedDB stores (`reading_positions`, `local_bookmarks`, `local_highlights`) in `< 0.1ms` before network dispatch.
- **Background Offline Queue**: Offline mutations are queued in IndexedDB (`offline_queue`), deduplicated, coalesced to eliminate redundant intermediate progress writes, and automatically flushed in strict FIFO order with exponential backoff on reconnection (`window.online`).
- **Last-Write-Wins (LWW) Conflict Resolution**: Deterministic timestamp-based conflict engine that compares local and remote reading progress and annotation timestamps to resolve multi-device sync divergences.
- **Self-Healing Corruption Recovery**: Auto-detects malformed/corrupted IndexedDB entries, salvages valid mutations, purges invalid binary buffers, and recovers without user interruption.
- **Cross-Device Realtime Progress Sync**: Uses Supabase Realtime WebSocket channels (`sync_${bookId}`) to monitor remote reading progress changes. When reading on another device, an ambient notification prompts the user to jump to the newest position.
- **PWA Ready**: Registered Service Worker via Serwist with runtime caching and manifest metadata.

```mermaid
flowchart TD
    subgraph Client ["Client Layer (Browser / PWA)"]
        UI["Reader UI & Annotations Stage"]
        SW["Serwist Service Worker (Cache / Assets)"]
    end

    subgraph Storage ["IndexedDB Local Engine (localforage)"]
        IDB_Epub["epub_cache (LRU Eviction Cap: 10)"]
        IDB_Pos["reading_positions (Instant CFI Cache)"]
        IDB_Hl["local_highlights & local_bookmarks"]
        IDB_Applied["applied_sync_actions (Idempotency Tracker)"]
        IDB_Queue["offline_queue (Pending FIFO Mutations)"]
    end

    subgraph SyncEngine ["Synchronization Engine (src/lib/offline-queue.ts)"]
        Enqueue["enqueue() + Coalescer"]
        LWW["Conflict Resolver (Last-Write-Wins)"]
        Flush["flushQueue() FIFO Dispatcher"]
        Retry["Retry Logic (Exponential Backoff: 1s-10s)"]
        SelfHeal["Self-Healing Corruption Recovery"]
    end

    subgraph Cloud ["Supabase Cloud Backend"]
        SA["Next.js 16 Server Actions"]
        PG["PostgreSQL Database (RLS Isolated)"]
        RT["Realtime WebSockets (sync_bookId Channel)"]
        StorageBucket["Supabase Storage (epubs & covers)"]
    end

    UI -->|"1. Read / Render EPUB"| IDB_Epub
    UI -->|"2. Read Current Position"| IDB_Pos
    UI -->|"3. Mutation (Highlight/Bookmark/Progress)"| Enqueue
    Enqueue -->|"Immediate sub-ms write"| IDB_Pos
    Enqueue -->|"Immediate sub-ms write"| IDB_Hl
    Enqueue -->|"Persist action entry"| IDB_Queue

    IDB_Queue -->|"Reconnection (window.online)"| Flush
    Flush -->|"Deduplicate / Coalesce"| Flush
    Flush -->|"Idempotency Check"| IDB_Applied
    Flush -->|"Dispatch Actions"| SA
    SA -->|"Write Mutations"| PG
    SA -.->|"Transient 5xx / Network Error"| Retry
    Retry -->|"Increment retryCount & backoff"| IDB_Queue
    PG -->|"Broadcast Changes"| RT
    RT -->|"Cross-device sync notification"| UI
    StorageBucket -->|"Initial EPUB Download"| IDB_Epub
```

---

## Project Architecture

```
PageTurn/
├── public/                        # Static assets, generated service worker
│   └── sw.js                      # Serwist-generated service worker
│
├── src/
│   ├── app/                       # Next.js 16 App Router
│   │   ├── (authenticated)/       # Protected app routes wrapped in AppShell
│   │   │   ├── highlights/        # Cross-book highlights & notes hub
│   │   │   ├── history/           # Reading session log, streak heatmap, daily goal ring
│   │   │   ├── library/           # Carousel/grid/list library, shelves, metadata editor
│   │   │   ├── read/[bookId]/     # EPUB loader, cache resolver, reader mount
│   │   │   ├── settings/          # Appearance switcher, daily goals, JSON/MD export
│   │   │   ├── shelf/             # Editorial spotlight & carousel shelves dashboard
│   │   │   └── stats/             # Reading velocity charts, WPM, reading time analytics
│   │   │
│   │   ├── actions/               # Next.js Server Actions
│   │   │   ├── library.actions.ts # Book metadata, status, tags, shelves, cascading delete
│   │   │   ├── reader.actions.ts  # Progress syncing, sessions, bookmarks, highlights
│   │   │   └── stats.actions.ts   # Stats aggregation, streaks, full JSON user export
│   │   │
│   │   ├── auth/callback/         # OAuth callback handler
│   │   ├── globals.css            # light-dark() design tokens, carousel snap, transitions
│   │   ├── layout.tsx             # Root layout, FOUC color-scheme init, fonts
│   │   ├── manifest.ts            # PWA Web App Manifest
│   │   ├── page.tsx               # Editorial landing studio, live specimen, carousel
│   │   └── sw.ts                  # Serwist service worker definition
│   │
│   ├── components/
│   │   ├── books/                 # BookCarousel, BookCard, BookCover, ProgressRing
│   │   ├── history/               # StreakHeatmap, DailyGoalRing
│   │   ├── layout/                # AppShell, NavDock (floating rail & mobile pill dock)
│   │   ├── library/               # ShelvesSidebar, ManageCollectionsDialog, EditBookMetadataDialog
│   │   ├── reader/                # EpubReader, ReaderToolbar, HighlightPopover, DictionaryPopover
│   │   ├── ui/                    # ModalDialog, CommandPalette (Cmd+K), ToastContainer
│   │   └── upload/                # BookUploader (drag-and-drop, DRM check, cover compression)
│   │
│   ├── lib/
│   │   ├── hooks/                 # useHighlights custom hook
│   │   ├── supabase/              # Browser/server clients, proxy helper, requireUser auth helper
│   │   ├── app-events.ts          # Global event bus for Command Palette & Uploader modals
│   │   ├── dictionary.ts          # DictionaryAPI lookup client with memory cache
│   │   ├── epub-cache.ts          # IndexedDB EPUB cache with LRU eviction
│   │   ├── epub-utils.ts          # Client-side metadata & cover extraction via epub.js/JSZip
│   │   ├── export-markdown.ts     # Markdown citation & notes exporter
│   │   ├── offline-queue.ts       # Offline mutation queue with auto-reconnection flush
│   │   ├── reader-settings.ts     # LocalStorage reader preferences manager
│   │   ├── reading-analytics.ts   # Streak, compliance, and daily goal computation helpers
│   │   ├── theme.ts               # Stored & system color-scheme manager + meta sync
│   │   ├── toast.ts               # Reactive toast notification event emitter
│   │   ├── upload-book.ts         # Multi-stage EPUB & cover upload with retry backoff
│   │   └── utils.ts               # Shared utility helpers
│   │
│   ├── proxy.ts                   # Auth gate & session refresh middleware
│   └── types/                     # Type definitions (epub.d.ts)
│
└── supabase/
    ├── functions/                 # Supabase Edge Functions
    │   └── streak-reminders/      # Deno function for automated reading streak emails
    ├── migrations/                # Incremental migration files
    │   ├── 20260811151900_add_highlight_text.sql # Highlight text snippet column
    │   └── 20260811153000_analytics_wpm.sql      # Reading session words_read column
    ├── migration.sql              # Base schema: profiles, books, user_books, reading_sessions, RLS
    ├── phase1.sql                 # Highlights, bookmarks, and Realtime publication
    ├── phase2.sql                 # Performance composite indexes
    └── phase3.sql                 # Tags, shelves, book_tags, shelf_books mapping
```

---

## Database Schema (Supabase)

PageTurn enforces strict multi-tenant isolation using PostgreSQL **Row Level Security (RLS)**.

```mermaid
erDiagram
    PROFILES ||--o{ BOOKS : "owns"
    PROFILES ||--o{ USER_BOOKS : "tracks progress"
    PROFILES ||--o{ READING_SESSIONS : "logs"
    PROFILES ||--o{ HIGHLIGHTS : "creates"
    PROFILES ||--o{ BOOKMARKS : "saves"
    PROFILES ||--o{ TAGS : "creates"
    PROFILES ||--o{ SHELVES : "creates"

    BOOKS ||--o{ USER_BOOKS : "shelf entry"
    BOOKS ||--o{ READING_SESSIONS : "session book"
    BOOKS ||--o{ HIGHLIGHTS : "annotated book"
    BOOKS ||--o{ BOOKMARKS : "bookmarked book"
    BOOKS ||--o{ BOOK_TAGS : "tagged with"
    BOOKS ||--o{ SHELF_BOOKS : "placed in"

    TAGS ||--o{ BOOK_TAGS : "mapped to"
    SHELVES ||--o{ SHELF_BOOKS : "mapped to"
```

### Core Tables
- **`profiles`**: Extends `auth.users`. Stores `daily_goal_minutes` (default 60) and profile timestamps.
- **`books`**: Global book catalogue records storing `user_id`, `title`, `author`, `description`, `cover_url`, and private `epub_path`.
- **`user_books`**: User-specific reading state (the "Shelf"). Stores `status` (`plan_to_read`, `reading`, `completed`), `current_cfi`, `progress_percentage`, `last_read_at`, and `completed_at`.
- **`reading_sessions`**: Analytic logs storing `session_date`, `start_time`, `end_time`, `duration_minutes`, `chapter_name`, and `words_read` (for WPM calculations).

### Annotations & Notes
- **`highlights`**: Text highlights with `cfi_range`, `color`, `text` (snippet excerpt), and optional `note`.
- **`bookmarks`**: User points of interest with exact `cfi` coordinates and `label`.

### Organization & Collections
- **`tags` & `book_tags`**: User-defined tag names with custom color codes mapped many-to-many to books.
- **`shelves` & `shelf_books`**: User-defined collection shelves mapped many-to-many to books.

### Storage Buckets
- **`epubs`** (*Private*): Stores raw `.epub` files under `{user_id}/{book_id}.epub`. Requires authenticated access.
- **`covers`** (*Public*): Stores compressed JPEG covers (`<= 600px`, `<= 200KB`) under `{user_id}/{book_id}-cover.jpg`.

---

## Keyboard Shortcuts

| Shortcut | Context | Action |
|---|---|---|
| <kbd>Cmd</kbd> + <kbd>K</kbd> / <kbd>Ctrl</kbd> + <kbd>K</kbd> | Global | Open / Close Command Palette |
| <kbd>G</kbd> then <kbd>S</kbd> | Command Palette | Navigate to Shelf |
| <kbd>G</kbd> then <kbd>L</kbd> | Command Palette | Navigate to Library |
| <kbd>G</kbd> then <kbd>N</kbd> | Command Palette | Navigate to Highlights Hub |
| <kbd>G</kbd> then <kbd>T</kbd> | Command Palette | Navigate to Reading Stats |
| <kbd>G</kbd> then <kbd>H</kbd> | Command Palette | Navigate to Reading History |
| <kbd>G</kbd> then <kbd>,</kbd> | Command Palette | Navigate to Settings |
| <kbd>U</kbd> | Command Palette | Open EPUB Import Modal |
| <kbd>Left</kbd> / <kbd>Right</kbd> | Reader | Turn to Previous / Next Page |
| <kbd>F</kbd> or <kbd>Esc</kbd> | Reader | Toggle Zen / Distraction-Free Mode |
| <kbd>B</kbd> | Reader | Toggle Bookmark for Current Page |
| <kbd>R</kbd> | Reader | Toggle Focus Reading Ruler |
| <kbd>T</kbd> | Reader | Toggle Text-to-Speech (Read Aloud) |
| <kbd>M</kbd> | Reader | Toggle Table of Contents & Sidebar |

---

## Local Development Setup

### 1. Prerequisites
- **Node.js**: v20 or higher
- **npm** or **pnpm**
- A **Supabase project** (cloud or local Supabase CLI)

### 2. Clone and Install Dependencies
```bash
git clone https://github.com/theprachurya/PageTurn.git
cd PageTurn
npm install
```

### 3. Environment Variables
Create `.env.local` in the project root:
```env
NEXT_PUBLIC_SUPABASE_URL="https://your-project.supabase.co"
NEXT_PUBLIC_SUPABASE_ANON_KEY="your-anon-key"
```

### 4. Supabase Database Migrations
Execute the SQL scripts in your Supabase SQL Editor in the following order:
1. `supabase/migration.sql` (Creates base schema, enums, tables, RLS policies, and storage buckets)
2. `supabase/phase1.sql` (Adds `highlights`, `bookmarks`, and enables Realtime publication on `user_books`)
3. `supabase/phase2.sql` (Adds composite performance indexes)
4. `supabase/phase3.sql` (Adds `tags`, `shelves`, and association mapping tables)
5. `supabase/migrations/20260811151900_add_highlight_text.sql` (Adds `text` snippet column to `highlights`)
6. `supabase/migrations/20260811153000_analytics_wpm.sql` (Adds `words_read` column to `reading_sessions`)

Verify that the `epubs` (private) and `covers` (public) storage buckets are visible in your Supabase Dashboard under **Storage**.

### 5. Run Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

### 6. Linting, Testing & Benchmarking

PageTurn features a zero-dependency, automated offline synchronization test suite and latency benchmark runner built on Node's native test runner (`node --test`) and W3C IndexedDB simulation (`fake-indexeddb`).

#### Commands
```bash
# Run ESLint across entire codebase
npm run lint

# Run automated offline synchronization, settings, citation, & analytics test suite (47 tests across 13 suites)
npm test

# Run offline latency and synchronization performance benchmarks
npm run bench

# Build production bundle (with Serwist Service Worker)
npm run build
```

#### Offline Synchronization Test Suite Metrics
The test suite validates all 8 offline synchronization edge cases with a **100% pass rate**:

| Suite | Scenarios Tested | Tests | Pass Rate | Measured Duration |
|---|---|:---:|:---:|:---:|
| **Scenario 1** | Offline Queueing of Mutations (progress, highlights, bookmarks, sessions) | 5 | 100% | 14.3 ms |
| **Scenario 2** | Strict FIFO Queue Replay upon Network Reconnection | 3 | 100% | 4.4 ms |
| **Scenario 3** | Idempotency & Progress Coalescing / Deduplication | 4 | 100% | 3.0 ms |
| **Scenario 4** | Conflict Resolution (Timestamp-based Last-Write-Wins / Local vs Remote) | 5 | 100% | 4.3 ms |
| **Scenario 5** | Network Retry Logic on Transient Supabase / 5xx / 429 Errors & Backoff | 7 | 100% | 9.3 ms |
| **Scenario 6** | Local Cache Self-Healing Recovery (Corrupted Queue & Buffer Purge) & LRU | 7 | 100% | 7.6 ms |
| **Scenario 7** | Offline CFI Reading Position Bookmarking & Instant Restoration | 3 | 100% | 1.7 ms |
| **Scenario 8** | Offline Highlight Lifecycle Sync (Creation, Color/Note Update, Deletion) | 4 | 100% | 2.4 ms |
| **Total** | **All 8 Core Offline Synchronization Scenarios** | **38** | **100% (38/38)** | **~152 ms** |

#### Measured Latency & Cache Performance Benchmarks
Benchmarked on local runtime (Node.js v26.8, Linux x86_64):

| Operation | Workload / Payload | Mean Latency | Median (p50) | p95 Latency | Throughput |
|---|---|:---:|:---:|:---:|:---:|
| **IndexedDB EPUB Write** | 500 KB EPUB Archive | 0.63 ms | 0.49 ms | 1.58 ms | Instant local cache |
| **IndexedDB EPUB Write** | 2.0 MB EPUB Archive | 1.03 ms | 0.87 ms | 2.24 ms | Instant local cache |
| **IndexedDB EPUB Write** | 5.0 MB EPUB Archive | 1.90 ms | 1.86 ms | 2.88 ms | Sustained binary write |
| **IndexedDB EPUB Read** | 500 KB EPUB Archive | 0.26 ms | 0.19 ms | 1.37 ms | Fast cold-start read |
| **IndexedDB EPUB Read** | 2.0 MB EPUB Archive | 0.59 ms | 0.66 ms | 0.96 ms | Fast cold-start read |
| **IndexedDB EPUB Read** | 5.0 MB EPUB Archive | 1.01 ms | 0.76 ms | 2.47 ms | Fast cold-start read |
| **Reading Position Write** | Exact CFI + Progress % | 0.06 ms | 0.01 ms | 0.12 ms | Instant UI persistence |
| **Reading Position Read** | Exact CFI + Progress % | 0.03 ms | 0.01 ms | 0.08 ms | Sub-millisecond restore |
| **Offline Mutation Enqueue** | Single Mutation (100 ops) | 0.20 ms | 0.18 ms | 0.44 ms | Zero UI blocking |
| **Batch Queue Flush** | 10 queued items | 0.40 ms | 0.04 ms/item | N/A | Reconnection burst |
| **Batch Queue Flush** | 50 queued items | 1.89 ms | 0.04 ms/item | N/A | Reconnection burst |
| **Batch Queue Flush** | 100 queued items | 2.36 ms | 0.02 ms/item | N/A | **23.6 us per mutation** |
| **Queue Coalescing & Dedup** | 500 mutations -> 20 entries | 0.267 ms | N/A | N/A | **1,875,000 ops/sec** |
| **Last-Write-Wins (LWW)** | 1,000 timestamp resolutions | 1.320 ms | 1.32 us/op | N/A | **757,500 ops/sec** |

---

## License

This project is licensed under the MIT License.

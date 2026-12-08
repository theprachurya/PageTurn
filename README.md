# PageTurn

PageTurn is an offline-first EPUB reading studio and personal commonplace archive built with Next.js 16, React 19, Tailwind CSS v4, `epub.js`, IndexedDB (`localforage`), Serwist PWA caching, and Supabase.

## Overview

![PageTurn Landing Workspace (Archival Light)](img/01-landing-archival.png)

PageTurn treats digital books like physical print volumes stored in a personal study:

- **Offline EPUB Reader**: Reads DRM-free `.epub` books locally out of IndexedDB with zero network requirement once cached, preserving exact EPUB CFI locations across sessions via Last-Write-Wins timestamp resolution and a background mutation sync queue.
- **Tactile Reading Controls**: Adjustable font stacks (`Newsreader`, `Plus Jakarta Sans`, `JetBrains Mono`, lazy-loaded `OpenDyslexic`), line height, measure width, focus reading ruler, Web Speech read-aloud, bilingual/English word lookup, and 4 reading surfaces (`Archival Light`, `Sepia`, `Nocturnal Dark`, `E-Ink Contrast`).
- **Commonplace Marginalia & Markdown Export**: Color-and-shape passage highlights, anchored notes, location bookmarks, and clean plain-text Markdown export compatible with Obsidian or Notion.
- **Personal Library Vault**: Grid, tactile cloth-spine shelf, and sortable catalog table views with custom tags, curated shelves, edition metadata, ratings, DNF tracking, and personal spoiler-protected reflections.
- **Focus Studio & Chronicle**: Pomodoro / stopwatch reading timer that logs word-count and duration sessions, paired with a weekly calendar heatmap and Recharts volume breakdowns.
- **Reading Clubs (The Salon)**: Create or join shared buddy reads using invite codes, track chapter-gated milestones, and discuss books in spoiler-blurred threads without fake starter clubs or placeholder social feeds.

## Gallery

| Landing Showcase & Classics Carousel | Midnight Study Canvas |
| --- | --- |
| ![Interactive Classics Carousel and Craft Ledger](img/02-specimen-shelf.png) | ![Midnight Study Dark Mode](img/03-landing-midnight.png) |

| Sign In Atelier | Create Account Split View | Mobile Landing (390px) | Mobile Sign In (390px) |
| --- | --- | --- | --- |
| ![Editorial Login Screen](img/04-login-atelier.png) | ![Editorial Registration Screen](img/05-register-atelier.png) | ![Responsive Mobile Layout](img/06-mobile-responsive.png) | ![Responsive Mobile Login](img/07-mobile-login.png) |

## Architecture & Directory Structure

```text
src/
  app/
    page.tsx                  # Public landing page with live specimen reader & classics carousel
    login/ & register/        # Split-screen authentication flow (email + Google OAuth)
    auth/callback/route.ts    # Supabase OAuth code exchange and safe redirect handler
    (authenticated)/
      shelf/                  # Home reading desk: currently reading volume, smart shelves, spark card
      library/                # Vault with Grid, Spine Shelf, and Table views + EPUB drop import
      book/[bookId]/          # Volume dossier: status, rating, edition metadata, marginalia, reflections
      read/[bookId]/          # Full-viewport offline-capable EPUB reading workspace
      studio/                 # Focus timer and quick quote capture
      chronicle/              # Reading heatmap, volume/pace analytics, shareable snapshot
      clubs/                  # Book clubs, invite-code joining, milestones, spoiler-safe threads
      highlights/             # Cross-book marginalia archive and search
      profile/                # Reader study profile, Top 5 pinned books, pinned quotes
      settings/               # Theme, typography, goals, offline cache & backup export
    actions/
      library.actions.ts      # Books, tags, shelves, deletion & storage cleanup
      reader.actions.ts       # CFI progress, sessions, bookmarks, highlights
      stats.actions.ts        # Reading statistics & full JSON backup export
      dossier.actions.ts      # Extended metadata, ratings, DNF, personal book reviews
      profile.actions.ts      # Profile identity, Top 5 books, pinned quotes, yearly goal
      social.actions.ts       # Reading clubs, invite codes, milestones, threads, activity
  components/                 # Feature UI modules and accessible base primitives
  lib/
    epub-cache.ts             # LRU IndexedDB binary cache for offline EPUBs
    offline-queue.ts          # Coalescing offline sync queue & LWW conflict resolver
    book-dossier.ts           # Scoped local dossier cache & reading time estimators
    clubs-store.ts            # Scoped local clubs cache with automatic Supabase hydration
    profile-store.ts          # Scoped local reader study identity, Top 5, and quotes
    supabase/                 # Browser/server SSR clients, proxy guard, schema-fallback helpers
    ui/                       # Anchor geometry, carousel loop, view transitions, whisper queue
  types/
    library.ts                # Shared BookTag, BookShelf, BookData contracts
    epub.d.ts                 # EpubJS module declarations
supabase/
  schema.sql                  # Unified v2 schema for fresh Supabase setups
  migrations/
    20261208180000_unified_v2_schema.sql  # Non-destructive upgrade from legacy v1 tables
  functions/
    streak-reminders/index.ts # Scheduled reminder Edge Function using Resend
scripts/
  guard-copy.mjs              # Enforces zero em/en dashes, zero emojis, no header/footer elements
  contrast-check.mjs          # Validates WCAG contrast ratios against contrast-tokens.json
tests/                        # Node.js native test runner suites & IndexedDB latency benchmarks
```

## Tech Stack

- **Framework**: Next.js 16.3.0 (App Router + `src/proxy.ts`), React 19.2.8, TypeScript 5
- **Styling & Typography**: Tailwind CSS v4, `Newsreader`, `Plus Jakarta Sans`, `JetBrains Mono`, self-hosted lazy `OpenDyslexic`
- **Backend & Offline**: `@supabase/ssr`, `@supabase/supabase-js`, `localforage`, `@serwist/next`
- **Reader & Charts**: `epubjs`, `browser-image-compression`, `recharts`, `date-fns`, `lucide-react`

## Local Development

1. **Install dependencies**:

   ```bash
   npm install
   ```

2. **Configure environment variables** in `.env.local`:

   ```env
   NEXT_PUBLIC_SUPABASE_URL=your-supabase-project-url
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
   ```

3. **Run the development server**:

   ```bash
   npm run dev
   ```

4. **Verification commands**:

   ```bash
   npx tsc --noEmit   # TypeScript validation
   npm run lint       # ESLint check
   npm test           # Unit & store tests (105 assertions)
   npm run guard      # Copy conventions + 75 WCAG contrast checks
   npm run bench      # IndexedDB cache & sync queue benchmarks
   npm run build      # Production webpack + Serwist PWA build
   ```

## Supabase Setup & Upgrade Instructions

### Fresh Database Setup

If you are creating a new Supabase project:

1. Open your project in the Supabase Dashboard and go to **SQL Editor**.
2. Copy the entire contents of [supabase/schema.sql](supabase/schema.sql) and execute it. This creates:
   - Core reader tables (`profiles`, `books`, `user_books`, `reading_sessions`, `highlights`, `bookmarks`, `tags`, `book_tags`, `shelves`, `shelf_books`).
   - Extended study tables (`book_reviews`, `profile_pinned_books`, `profile_pinned_quotes`).
   - Book club tables (`reading_clubs`, `club_members`, `club_milestones`, `club_milestone_progress`, `club_threads`, `club_comments`, `club_activities`, `club_activity_likes`), plus the non-recursive `is_club_member` helper and `join_club_by_invite_code` RPC.
   - Automatic `updated_at` triggers, new-user profile initialization (`on_auth_user_created`), strict Row-Level Security policies, and the `epubs` (private) and `covers` (public read) storage buckets.

### Upgrading an Existing PageTurn Database

If you already ran the older PageTurn SQL scripts (`migration.sql`, `phase1.sql` through `phase3.sql`), run [supabase/migrations/20261208180000_unified_v2_schema.sql](supabase/migrations/20261208180000_unified_v2_schema.sql) in the **Supabase SQL Editor**:

- Safely adds new profile, edition metadata, rating, and page tracking columns without dropping any user data.
- Converts `user_books.status` from the rigid v1 Postgres enum into a constrained `TEXT` column supporting `'dnf'` alongside `'reading'`, `'completed'`, and `'plan_to_read'`.
- Creates `book_reviews`, `profile_pinned_books`, `profile_pinned_quotes`, and all reading club tables/policies idempotently.
- Note: The client automatically detects if v2 tables/columns are not yet migrated and falls back cleanly to user-scoped `localStorage` until the migration runs.

### Authentication & Edge Functions

1. **Google OAuth & Auth URLs**: Under **Authentication > URL Configuration**, add your local (`http://localhost:3000/auth/callback`) and production (`https://<your-domain>/auth/callback`) callback URLs to **Redirect URLs**. Enable **Google** (and Email/Password) under **Authentication > Providers**.
2. **Optional Reminder Edge Function**: [supabase/functions/streak-reminders/index.ts](supabase/functions/streak-reminders/index.ts) checks yesterday vs. today `reading_sessions` and dispatches email reminders through Resend when `RESEND_API_KEY` is configured in Edge Function Secrets.

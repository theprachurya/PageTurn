# PageTurn Redesign Decisions and Deviations Log

## 1. Core Architectural Decisions (Appendix A: D-01 to D-14)

| Id | Decision | Rationale |
|---|---|---|
| D-01 | Add `/book/[bookId]` Title Page | Gives phones a dedicated home for secondary actions, replaces table menus, and hosts the non-gamified colophon. |
| D-02 | Reader seam extraction before feature work | Keeps `epub-reader.tsx` stable and makes Phase 4+ lanes parallelizable without merge conflicts. |
| D-03 | On-device TF-IDF / BM25 similarity index | Zero model download, zero network dependency, small footprint; behind `SimilarityIndex` interface for future swap. |
| D-04 | Highlights use color plus mark shape | Color-blind safe and legible in grayscale print issues. |
| D-05 | Manual `startViewTransition` helper | `next.config.ts` does not enable `experimental.viewTransition`; manual helper avoids coupling to unstable Next internals. |
| D-06 | Companion pane collapses to single pane with switch below `md` | Two readable EPUB columns do not fit on phone viewports. |
| D-07 | Keep `streak-reminders` backend untouched; remove only UI | Deleting a deployed Edge Function or tables is an explicit human decision in final handoff. |
| D-08 | Keep session write path; remove WPM, heatmap, and goal displays | Preserves date history for the Book Colophon without surveillance or gamification UI. |
| D-09 | Redirects are temporary (`permanent: false`) until Phase 9 | Provides safe rollback during the redesign; permanence decided with the human in Batch 9.5. |
| D-10 | Dual-write `highlights` table and `annotation_ops` log | Keeps existing queries working and preserves reversibility until post-5.5 human sign-off. |
| D-11 | Sample reader uses a local-only adapter | Anonymous visitors on `/` never reach auth-gated Supabase actions or tables. |
| D-12 | Print output uses browser print (`@media print` / `@page`) | Zero server PDF infrastructure; keeps print output first-class. |
| D-13 | `/_design` gallery is development-only | Returns `notFound()` in production so no test harness ships to users. |
| D-14 | Single restrained accent color with muted mark tints | Preserves paper-first editorial feel and avoids SaaS dashboard visuals. |

## 2. Open Questions and Chosen Defaults (Q-01 to Q-05)

| Id | Question | Chosen Default | Status |
|---|---|---|---|
| Q-01 | Which public-domain sample book? | A verified public-domain title with genuine footnotes, stored under `public/samples/` (~1.5 MB max) with `SOURCE.md`. | Deferred to Batch 8.1 |
| Q-02 | Keep Stacks (custom shelves)? | **Skip Stretch** (per R1: skip Batches 3.5, 6.6, and 7.3). | Locked (Skip) |
| Q-03 | Final accent color choice? | `#8a2f25` light, `#e0917f` dark, verified against `--paper` and `--surface` via `scripts/contrast-check.mjs`. | Active for Batch 1.1 |
| Q-04 | Switch redirects to permanent? | Keep `permanent: false` through Batch 9.5; flag for human decision in `HANDOFF.md`. | Deferred to Batch 9.5 |
| Q-05 | Add Playwright as a devDependency for QA? | Install Playwright devDependency if needed for automated QA screenshots (permitted by R4). | Active for Batch 1.3 |

## 3. Phase 0 Deviations and Plan Adaptations

- **DEV-01 (`jszip` dependency)**: `package.json` does not list `jszip` as a direct dependency (only `epubjs`). In Batch 4.2, verify whether `epub-unpack.worker.ts` can resolve `jszip` cleanly or add `jszip` explicitly as a direct dependency (recording the choice here).
- **DEV-02 (Four hardcoded `/shelf` targets)**: `src/lib/supabase/proxy.ts`, `src/app/auth/callback/route.ts`, `src/app/manifest.ts`, and `src/app/(authenticated)/read/[bookId]/page.tsx` all point to `/shelf`. Batch 2.1 updates all four to `/desk`.
- **DEV-03 (Missing `src/lib/supabase/routes.ts`)**: Route protection currently uses an inline array in `src/lib/supabase/proxy.ts`. Batch 2.1 creates `src/lib/supabase/routes.ts` with `classifyRoute(pathname)` and `tests/routes.test.ts`.
- **DEV-04 (Theme mechanism bridge)**: `src/app/globals.css` and `src/lib/theme.ts` currently use `meta[name="color-scheme"]` + `:has(...)` and `--pt-*` tokens. Batch 1.1 adds `[data-theme]` + `light-dark()` + `meta[name="theme-color"]` while retaining `--pt-*` compat aliases until Batch 2.5.
- **DEV-05 (Reader dark canvas mismatch)**: Current reader dark canvas (`#141210`), iframe (`#0f0f12`), and wrapper (`#0e0c0a`) use mismatched hex values. Unify inside reader token scope in Phase 1.1 / 4.3.
- **DEV-06 (`highlight-popover.tsx` cross-route import)**: `/highlights` imports `HIGHLIGHT_COLORS` from `src/components/reader/highlight-popover.tsx`. Retiring `/highlights` in Batch 2.5 unblocks the Batch 5.5 four-mark shape refactor.
- **DEV-07 (`stats.actions.ts` backup dependency)**: `exportAllUserData()` is hosted in `src/app/actions/stats.actions.ts`. Keep `stats.actions.ts` intact when `/stats` is deleted in Batch 2.5 (per H8).
- **DEV-08 (`reader-settings.ts` migration)**: Existing settings persist `pageWidth` (`narrow|balanced|wide`). Batch 2.3 adds `measure`, `reentryEnabled`, `shortcutsEnabled`, `defaultMark`, and `resurfaceEnabled` additively while mapping legacy `pageWidth` values cleanly.
- **DEV-09 (Migration file naming)**: New additive migrations must use Supabase CLI timestamps `supabase/migrations/YYYYMMDDHHMMSS_<snake_case>.sql` matching existing CLI migrations, never root-level `phase*.sql`.
- **DEV-10 (`public/sw.js` build artifact)**: `public/sw.js` is git-tracked and regenerated by `npm run build` (`next build --webpack`). Never hand-edit `public/sw.js`; modify `src/app/sw.ts` and `next.config.ts` only.
- **DEV-11 (Next.js `/_design` private folder routing)**: Next.js App Router treats `_design` as a private non-routable folder unless the leading underscore is URL-encoded. Place the dev gallery under `src/app/%5Fdesign/**` so `/_design` resolves in development and returns `notFound()` in production (`process.env.NODE_ENV === "production"`).
- **DEV-12 (Graceful unapplied-migration fallback)**: Because R2 prohibits applying migrations to remote or production databases during development, runtime Supabase queries and mutations targeting new columns (`books.pinned_active`, `books.spine_metrics`, `highlights.anchor_quote_*`, `highlights.mark_kind`, `highlights.tags`) or new tables (`annotation_ops`, `threads`, `thread_passages`) must catch missing-column/missing-table errors (`42703`, `42P01`, `PGRST204`, `PGRST205`) and fall back to existing schema columns or local IndexedDB/localStorage state without breaking page loads or offline sync.

## 4. Phase 1.1 Design Token and Font Decisions

- **Fluid type scale (`--step--1` through `--step-5`)**:
  - `--step--1`: `clamp(0.8125rem, 0.79rem + 0.11vw, 0.875rem)` (UI micro, 13px to 14px)
  - `--step-0`: `clamp(0.9375rem, 0.91rem + 0.14vw, 1rem)` (UI base, 15px to 16px)
  - `--step-1`: `clamp(1.0625rem, 1rem + 0.32vw, 1.25rem)` (Lead, 17px to 20px)
  - `--step-2`: `clamp(1.25rem, 1.14rem + 0.56vw, 1.5625rem)` (Section title, 20px to 25px)
  - `--step-3`: `clamp(1.5rem, 1.32rem + 0.9vw, 2rem)` (Page title, 24px to 32px)
  - `--step-4`: `clamp(1.875rem, 1.56rem + 1.55vw, 2.75rem)` (Display on desk and landing, 30px to 44px)
  - `--step-5`: `clamp(2.25rem, 1.78rem + 2.3vw, 3.5rem)` (Landing display, 36px to 56px)
  - Every step keeps max/min <= 2.5x so browser zoom up to 200%+ remains compliant with WCAG 1.4.4.
- **Self-hosted lazy `OpenDyslexic` font**:
  - Sourced from `@fontsource/opendyslexic@5.3.0` (SIL Open Font License 1.1, Latin subset `woff2` files for 400 normal, 400 italic, 700 normal, 700 italic).
  - Stored locally under `public/fonts/` with `public/fonts/opendyslexic.css` (`font-display: swap`), injected dynamically only when `ensureOpenDyslexicLoaded()` (`src/lib/fonts/opendyslexic.ts`) is called. Zero external CDN calls at runtime.

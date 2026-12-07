# PageTurn - Master Frontend Redesign & Feature Expansion Plan

> **Target Audience:** Autonomous Coding Agents (Claude Code, Antigravity, OpenAI Codex) & Subagent Swarms.
> **Objective:** Extensively redesign and re-imagine the PageTurn frontend, expand its feature scope with new high-value pages, and enforce a cohesive, responsive, editorial-grade user experience-while preserving all existing working core features, backend APIs, and data contracts.

## 1. Agent System Directives (Non-Negotiable Rules)

1. **Preserve Core Functionality:** Existing authentication, database models, API endpoints, and core business logic **work**. Do not break or delete working backend/service layers. Wrap, adapt, or extend them cleanly.

2. **Local-First Discovery:** You MUST execute **Phase 0** before writing any application code. Never assume the framework, router, or styling library-inspect `package.json` and the local file tree first.

3. **Responsive-First Mandate:** Every component and page must be designed for 4 breakpoints:

   * **Mobile:** `360px - 639px` (touch-friendly, bottom dock nav, swipeable drawers)

   * **Tablet:** `640px - 1023px` (adaptive 2-column grids, collapsible sidebars)

   * **Desktop:** `1024px - 1439px` (editorial multi-column layouts, persistent rail)

   * **Wide:** `1440px+` (centered max-width containers `max-w-7xl` / `1440px` to prevent line-length stretching)

4. **Zero-Regression Build Gate:** After every phase, the Lead Agent must run the project's type-check, linter, and production build command. Do not proceed to the next phase if the build fails.

5. **No Orphaned Dead Code:** When replacing pre-existing pages, cleanly archive or remove unused legacy components and update all route references so there are zero broken links.

## 2. Subagent Orchestration Protocol

The **Lead Agent (Orchestrator)** is responsible for architecture, shared types, routing, and merging. The Lead Agent MUST delegate isolated workstreams to **Subagents** in parallel batches to maximize throughput and prevent context bloat.

### Rules for Spawning Subagents

* **Strict File Ownership:** Never assign two subagents to edit the same file simultaneously. Each subagent receives an explicit list of **Owned Files** and **Read-Only Reference Files**.

* **Shared Contract First:** Before spawning a parallel batch, the Lead Agent must ensure all shared TypeScript interfaces/types, API hooks/services, and UI primitives exist and are committed/saved.

* **Subagent Prompt Template:** When spawning a subagent, pass:

  1. The discovered tech stack summary from Phase 0 (`AGENT_CONTEXT.md`).

  2. The Design System tokens (Section 3).

  3. The specific Batch Task & Owned File Paths.

  4. The Verification Criteria for that task.

## 3. Creative Vision & Design System ("Editorial Literary Atelier")

PageTurn should feel like a **modern tactile reading sanctuary**-warm, intentional, and uncluttered, contrasting sharply with generic SaaS dashboards.

### Visual Identity & Color Tokens

Implement both **Archival Light (Default)** and **Midnight Study (Dark)** modes via CSS custom properties (`--bg-canvas`, `--text-primary`, etc.) and Tailwind/CSS theme configuration:

| Token | Archival Light | Midnight Study (Dark) | Usage |
| ----- | ----- | ----- | ----- |
| `--bg-canvas` | `#FAF8F5` (Warm Paper) | `#121110` (Deep Ink) | Main page background |
| `--bg-surface` | `#FFFFFF` (Crisp Card) | `#1C1A18` (Warm Charcoal) | Cards, modals, drawers |
| `--bg-subtle` | `#F2EFE9` (Linen) | `#262320` (Muted Slate) | Secondary containers, inputs |
| `--text-primary` | `#1A1918` (Charcoal Ink) | `#F4F1EA` (Cream) | Headings, primary copy |
| `--text-secondary` | `#5C5852` (Warm Gray) | `#A39E93` (Muted Sand) | Metadata, captions |
| `--accent-primary` | `#9E3B2E` (Oxblood/Terracotta) | `#E2A86B` (Warm Amber) | Primary CTAs, active indicators |
| `--accent-sage` | `#4A6B5D` (Bookmark Sage) | `#6E9B87` (Soft Sage) | Progress bars, completion states |
| `--border-subtle` | `#E6E1D8` | `#2E2A26` | Hairline editorial dividers |

### Typography Hierarchy

* **Display / Editorial Serif:** `Newsreader` or `Playfair Display` (Book titles, page headers, pull-quotes).

* **UI / Humanist Sans:** `Plus Jakarta Sans` or `Inter` (Navigation, buttons, body text, forms).

* **Data / Monospace:** `JetBrains Mono` (Page counts, ISBNs, reading streaks, timestamps).

### Motion & Tactile Details

* Subtle page-turn / fade-up entrance animations (`150ms-300ms`, `cubic-bezier(0.22, 1, 0.36, 1)`).

* Book cover cards with realistic subtle spine shadows and gentle hover elevation (`-translate-y-1`).

* Respect `prefers-reduced-motion`.

## 4. Phased Execution Plan

### PHASE 0: Local Codebase Audit & Architecture Lock

> **Executor:** Lead Agent (Sequential - Do NOT spawn subagents yet)

**Tasks:**

1. Scan the root directory, `package.json`, config files (Vite/Next.js/CRA/Tailwind/TSConfig), and source folders.

2. Map all existing routes, pages, API clients, state management (Context/Redux/Zustand/React Query), and auth flows.

3. Identify every working core feature (e.g., book search, bookshelf CRUD, reading progress, reviews, reader view, user auth).

4. Create a temporary working file `AGENT_CONTEXT.md` in the root documenting:

   * Exact Tech Stack & Package Manager

   * Existing API Endpoints / Data Hooks (with exact function signatures)

   * Route Map: `Old Route -> New Redesigned Route`

   * Styling Approach (Tailwind v3/v4, CSS Modules, etc.)

**Exit Gate:** `AGENT_CONTEXT.md` is written and verified against the actual codebase.

### PHASE 1: Design System, Theme Engine & Core UI Primitives

> **Executor:** Lead Agent + 2 Parallel Subagents (Batch 1)

**Lead Agent Prep:**

* Install required fonts (Google Fonts or `@fontsource`) and icon library (e.g., `lucide-react` if not present).

* Configure CSS variables and Tailwind theme extensions for Archival Light & Midnight Study modes.

**Batch 1 - Parallel Subagents:**

* **`Subagent-1A (Theme & Typography)`**

  * *Owned Files:* Theme provider/context, global CSS (`index.css` / `globals.css`), theme toggle component.

  * *Tasks:* Implement persistent Light/Dark/Sepia theme switching with zero flash of unstyled content (FOUC).

* **`Subagent-1B (UI Primitive Library)`**

  * *Owned Files:* `src/components/ui/*` (Button, Card, Modal/Dialog, Drawer/Sheet, Badge, Input, Tabs, Skeleton, Toast, ProgressRing).

  * *Tasks:* Build accessible, keyboard-navigable, responsive UI primitives adhering strictly to Section 3 tokens. Include a specialized `BookCover` component (handles aspect ratio `2:3`, fallback generative typographic cover if image is missing, subtle spine lighting).

**Exit Gate:** Build passes; UI primitives render cleanly in both light and dark modes.

### PHASE 2: Global Responsive Shell, Navigation & Command Palette

> **Executor:** Lead Agent + 2 Parallel Subagents (Batch 2)

**Batch 2 - Parallel Subagents:**

* **`Subagent-2A (App Shell & Navigation)`**

  * *Owned Files:* `src/components/layout/AppShell.*`, `SidebarRail.*`, `MobileBottomDock.*`, `TopHeader.*`.

  * *Tasks:*

    * **Desktop (`>=1024px`):** Collapsible left navigation rail with icons + labels, active reading mini-widget at the bottom of the rail.

    * **Mobile (`<1024px`):** Clean top header (brand + search trigger + profile avatar) and a floating/fixed **Bottom Navigation Dock** (Home, Vault, Studio, Clubs, Profile) with safe-area padding.

* **`Subagent-2B (Global Command Palette `Cmd+K`)`**

  * *Owned Files:* `src/components/layout/CommandPalette.*`.

  * *Tasks:* Build a keyboard-accessible (`Cmd+K` / `Ctrl+K`) spotlight modal for instant book search, jumping to pages, toggling themes, and quick-logging reading progress.

**Exit Gate:** Navigation works seamlessly across mobile, tablet, and desktop viewports; `Cmd+K` opens and navigates cleanly.

### PHASE 3: Core Pages Re-imagination (Replacing Legacy Views)

> **Executor:** 3 Parallel Subagents (Batch 3)

**Batch 3 - Parallel Subagents:**

* **`Subagent-3A (Home / "The Literary Salon")`**

  * *Owned Files:* `src/pages/Home.*` (and `src/components/home/*`).

  * *Tasks:* Replace the existing homepage with an editorial dashboard:

    1. **Ambient "Currently Reading" Hero:** Displays active book(s) with cover, progress bar, quick "+10 pages" / "Update Progress" button, and estimated time remaining.

    2. **Mood & Curated Shelves:** Horizontal scrollable carousels (e.g., *Atmospheric & Slow*, *Weekend Reads*, *Community Favorites*) wired to existing book data/search.

    3. **Daily Quote / Literary Spark:** Minimalist typographic pull-quote card.

* **`Subagent-3B (Personal Library / "The Vault")`**

  * *Owned Files:* `src/pages/Library.*` (and `src/components/library/*`).

  * *Tasks:* Replace basic book lists with a rich library manager:

    1. **3 View Modes:** *Editorial Grid* (default), *Tactile Spine Shelf* (visual bookshelf), and *Compact Table* (sortable by rating, pages, date).

    2. **Smart Filtering:** Status tabs (Reading, Want to Read, Finished, DNF), genre/tag pills, and instant local search.

    3. **Custom Shelves:** Create/manage custom collections via slide-over drawer.

* **`Subagent-3C (Book Detail / "The Dossier")`**

  * *Owned Files:* `src/pages/BookDetail.*` (and `src/components/book/*`).

  * *Tasks:* Replace legacy book detail page with a responsive split-pane layout:

    1. **Left Sticky Column (Desktop) / Top Hero (Mobile):** High-res cover, status selector dropdown, star rating, progress tracker, and "Start Reading Session" CTA.

    2. **Right Editorial Column:** Synopsis, metadata strip (pages, publisher, year, ISBN), personal notes/highlights ("Marginalia"), and community reviews with spoiler-blur toggles.

**Exit Gate:** All 3 core pages are wired to existing data hooks/APIs, responsive at `375px` and `1440px`, and pass type/build checks.

### PHASE 4: Scope Expansion - New High-Value Pages

> **Executor:** 3 Parallel Subagents (Batch 4)

*Note: If the backend does not yet have endpoints for a new feature (e.g., reading timer sessions or club discussions), implement clean local persistence (`localStorage` / IndexedDB) with a modular service adapter so it works immediately and can be swapped to a backend API later.*

**Batch 4 - Parallel Subagents:**

* **`Subagent-4A (Focus Studio & Reading Companion)`**

  * *Owned Files:* `src/pages/FocusStudio.*` (and `src/components/studio/*`).

  * *Tasks:*

    * If PageTurn already has an e-reader, upgrade it with font-size/line-height controls, Paper/Sepia/Midnight themes, and distraction-free fullscreen mode.

    * Also include (or build as primary if PageTurn is a tracker) a **Live Reading Session Timer**: select a book, start a Pomodoro/Stopwatch reading session, log pages read upon completion, and capture favorite quotes on the fly.

* **`Subagent-4B (Reading Analytics / "The Chronicle")`**

  * *Owned Files:* `src/pages/Chronicle.*` (and `src/components/chronicle/*`).

  * *Tasks:* Build a visual reading insights page:

    1. Yearly Reading Challenge progress ring (editable goal).

    2. GitHub-style **Reading Activity Heatmap** (days read).

    3. Genre breakdown & Pages-per-Month bar/area chart (responsive SVG or lightweight charting library).

    4. Shareable "Reader Snapshot" summary card.

* **`Subagent-4C (Book Clubs & Social / "The Salon")`**

  * *Owned Files:* `src/pages/Clubs.*` (and `src/components/clubs/*`).

  * *Tasks:* Build a community hub featuring:

    1. Active Buddy Reads / Book Clubs with synchronized reading milestones.

    2. **Spoiler-Safe Discussion Threads:** Comments tagged by chapter/page number are blurred by default until clicked.

    3. Activity feed of friends' recent finishes and reviews.

**Exit Gate:** All new routes are registered in the main router and accessible from the Navigation Shell and Command Palette.

### PHASE 5: Profile, Settings, Auth Polish & Micro-Interactions

> **Executor:** 2 Parallel Subagents (Batch 5)

**Batch 5 - Parallel Subagents:**

* **`Subagent-5A (Reader's Study Profile & Settings)`**

  * *Owned Files:* `src/pages/Profile.*`, `src/pages/Settings.*`.

  * *Tasks:*

    * Public/personal profile showcasing "All-Time Top 5" pinned books, reading stats summary, and pinned quotes.

    * Settings page for appearance (theme, font preference), reading goals, and account management.

* **`Subagent-5B (Auth Pages & Empty/Loading States)`**

  * *Owned Files:* `src/pages/Login.*`, `src/pages/Register.*` (or existing auth views), `src/components/ui/EmptyState.*`.

  * *Tasks:*

    * Redesign Login/Signup into an editorial split-screen experience (literary artwork/quote on one side, crisp form on the other).

    * Audit all pages to ensure every async view has a skeleton loader and every empty list has an inviting, actionable Empty State.

**Exit Gate:** End-to-end user journey (Auth -> Home -> Library -> Book Detail -> Focus Studio -> Chronicle -> Profile) is cohesive and visually unified.

### PHASE 6: Responsive QA, Accessibility & Final Cleanup

> **Executor:** Lead Agent + 1 QA Subagent (Sequential)

**Tasks:**

1. **`Subagent-QA`:**

   * Audit every page for horizontal overflow (`overflow-x-hidden` issues) at `360px`, `768px`, `1024px`, and `1440px`.

   * Verify keyboard navigation (Tab order, Escape to close modals/drawers, `Cmd+K` shortcut).

   * Verify color contrast ratios (WCAG AA) in both Archival Light and Midnight Study modes.

2. **Lead Agent:**

   * Remove deprecated/unused legacy page files and dead CSS.

   * Delete temporary `AGENT_CONTEXT.md` (or archive it into `docs/`).

   * Run full test suite, linter, and production build (`npm run build` / equivalent).

   * Output a concise **Final Changelog** summarizing all redesigned pages, new features, and architectural improvements.
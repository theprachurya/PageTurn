# PageTurn Redesign Progress

Branch: `redesign/active-desk`
Baseline tag: `redesign-baseline`

## Phase 0. Recon and Baseline (Complete)

| Batch | Status | Summary |
|---|---|---|
| P0.1 Cartography | DONE | Mapped routes, proxy/auth guards, server actions, components, CSS/theme tokens, reader libraries, Supabase schema/RLS, tests, and build tooling into `docs/redesign/REPO_REALITY.md` and `docs/redesign/DECISIONS.md` (10 deviations logged). |
| P0.2 Baseline | DONE | Recorded clean baseline in `docs/redesign/BASELINE.md`: lint PASS, tsc PASS, 47/47 tests across 13 suites PASS, 7 benchmark sections PASS, production build PASS (logs in `docs/redesign/logs/`). |
| P0.3 Guard Tooling | DONE | Added `scripts/guard-copy.mjs`, `scripts/contrast-check.mjs`, `scripts/contrast-tokens.json`, and `npm run guard`; tagged `redesign-baseline` on `main` and created `redesign/active-desk`. |

### Phase 0 Handoff Notes

- Guardrails verified: `npm run guard` scans `src/`, `public/` text assets, `tests/`, and `docs/redesign/` (excluding `logs/` and `shots/`), allowlisting `src/lib/export-markdown.ts`, `tests/export-markdown.test.ts`, and `tests/reader-enhancements.test.ts`.
- Pre-existing `<header>` and `<footer>` scan on `src/app/` and `src/components/` returned 0 hits on `main`, so `PRE_EXISTING_MARKUP_ALLOWLIST` is empty.
- D1 light and dark candidate palette tokens (`--paper`, `--surface`, `--ink-1..3`, `--accent` `#8a2f25` / `#e0917f`) verified against WCAG 2.1 thresholds in `scripts/contrast-tokens.json`.
- Next batch: Phase 1.1 (Tokens, fonts, global styles) on branch `redesign/active-desk`.

## Phase 1. Design System Foundation (In Progress)

| Batch | Status | Checks | Summary |
|---|---|---|---|
| P1.1 Tokens, Fonts, Global Styles | DONE | lint PASS, tsc PASS, test 47/47 PASS, guard 48/48 PASS, build PASS | Implemented D1-D4 tokens (`light-dark()`, `[data-theme]`, `--step--1..5`, `--measure-*`, `--dur-*`, `--ease-*`), `--pt-*` compat aliases, 4 mark shapes, `meta[name="theme-color"]`, self-hosted lazy `OpenDyslexic`, and `viewportFit: cover`. |

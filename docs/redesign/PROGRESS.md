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
- Next batch: Phase 1.3 (Gallery and QA harness) on branch `redesign/active-desk`.

## Phase 1. Design System Foundation (In Progress)

| Batch | Status | Checks | Summary |
|---|---|---|---|
| P1.1 Tokens, Fonts, Global Styles | DONE | lint PASS, tsc PASS, test 47/47 PASS, guard 48/48 PASS, build PASS | Implemented D1-D4 tokens (`light-dark()`, `[data-theme]`, `--step--1..5`, `--measure-*`, `--dur-*`, `--ease-*`), `--pt-*` compat aliases, 4 mark shapes, `meta[name="theme-color"]`, self-hosted lazy `OpenDyslexic`, and `viewportFit: cover`. |
| P1.2 Primitives | DONE | lint PASS, tsc PASS, all 5 test files PASS, guard 83 files and 48/48 contrast pairs PASS | Added anchored Slip, responsive Sheet and ModalDialog, form controls, buttons, tabs, keyboard hints, whisper notifications, skeletons, empty states, drop veil, and rules. Completed 2026-12-04. Visual checks move to P1.3 gallery QA. |

### Phase 1.2 Handoff Notes

- `src/lib/ui/anchor.ts` exports `calculateAnchorPosition()` with placement, flipping, and viewport clamping. `Slip` uses CSS anchor positioning when supported and retains the JS fallback.
- `Sheet` uses a native dialog with 40% and 90% snap points, keyboard resize controls, safe-area padding, and a side panel at 768px or in landscape phone posture.
- `ModalDialog` supports `sm`, `md`, and `full`; all variants use the full-screen posture below `md`.
- UI primitives are implemented in `src/components/ui/`. Lane B added `Field`, native `Select`, and `Tabs`; Lane C added `Whisper` and a tested `WhisperStore`.
- No interactive viewport walkthrough was completed in this batch. Batch 1.3 gallery QA will verify the E3 matrix in light and dark themes.
- Next batch: Phase 1.3 (Gallery and QA harness).

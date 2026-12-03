# Phase 0.2 Baseline Verification

Recorded on 2026-12-04 in `/home/tsuki/Work/PageTurn` before Phase 0.3 branching and guard setup.

## Summary of Checks

| Check | Command | Status | Duration / Notes | Log File |
|---|---|---|---|---|
| Lint | `npm run lint` | PASS | 3,483 ms wall, 0 warnings or errors | `docs/redesign/logs/baseline-lint.log` |
| Typecheck | `npx tsc --noEmit` | PASS | 1,264 ms wall, 0 errors | `docs/redesign/logs/baseline-tsc.log` |
| Unit tests | `npm test` | PASS | 247.7 ms runner (47 tests, 13 suites, 47 pass, 0 fail) | `docs/redesign/logs/baseline-test.log` |
| Benchmark | `npm run bench` | PASS | 433 ms wall, all 7 benchmark sections completed | `docs/redesign/logs/baseline-bench.log` |
| Production build | `npm run build` | PASS | Next.js 16.3.0 (`--webpack`), compile 1,714 ms, TS 1,106 ms, 12/12 static pages | `docs/redesign/logs/baseline-build.log` |

## Unit Test Breakdown

- Runner: `node --import tsx --test 'tests/**/*.test.ts'`
- Total tests: 47
- Total suites: 13
- Passed: 47
- Failed: 0
- Cancelled: 0
- Skipped: 0
- Todo: 0
- Runner duration: 247.74 ms

## Benchmark Baseline (`npm run bench`)

Executed via `node --import tsx tests/benchmark.ts` (uses `fake-indexeddb`). Note: Node emitted `ExperimentalWarning: localStorage is not available because --localstorage-file was not provided`.

### 1. IndexedDB EPUB Cache Write Latency

| Payload | Mean | p50 | p95 | Min | Max |
|---|---|---|---|---|---|
| 500 KB EPUB | 0.50 ms | 0.41 ms | 1.50 ms | 0.27 ms | 1.50 ms |
| 2.0 MB EPUB | 1.47 ms | 1.15 ms | 2.51 ms | 0.91 ms | 2.51 ms |
| 5.0 MB EPUB | 3.40 ms | 3.19 ms | 5.12 ms | 2.59 ms | 5.12 ms |

### 2. IndexedDB EPUB Cache Read Latency

| Payload | Mean | p50 | p95 | Min | Max |
|---|---|---|---|---|---|
| 500 KB EPUB | 0.28 ms | 0.30 ms | 0.68 ms | 0.16 ms | 0.68 ms |
| 2.0 MB EPUB | 1.14 ms | 1.23 ms | 3.04 ms | 0.42 ms | 3.04 ms |
| 5.0 MB EPUB | 2.04 ms | 1.86 ms | 3.39 ms | 1.04 ms | 3.39 ms |

### 3. Offline Reading Position Latency

| Operation | Mean | p50 | p95 |
|---|---|---|---|
| Write Position | 0.02 ms | 0.02 ms | 0.03 ms |
| Read Position | 0.01 ms | 0.01 ms | 0.01 ms |

### 4. Offline Queue Mutation Enqueue Latency

| Operation | Mean | p50 | p95 | Min | Max |
|---|---|---|---|---|---|
| Enqueue (100 ops) | 0.36 ms | 0.36 ms | 0.63 ms | 0.07 ms | 3.97 ms |

### 5. Offline Queue Batch Flush Latency (Reconnection)

| Batch Size | Total | Avg per item | Succeeded |
|---|---|---|---|
| 10 items | 1.08 ms | 0.11 ms | 10 |
| 50 items | 3.51 ms | 0.07 ms | 50 |
| 100 items | 4.72 ms | 0.05 ms | 100 |

### 6. Queue Coalescing and Deduplication Throughput

| Metric | Result |
|---|---|
| Coalesce 500 mutations to 20 entries | 0.372 ms (1,345,602 ops/sec) |

### 7. Last-Write-Wins (LWW) Conflict Resolution Throughput

| Metric | Result |
|---|---|
| 1,000 LWW resolutions | total 2.311 ms, avg 2.31 us/op (432,715 ops/sec) |

## Build Output and Key Route Bundle Sizes

`next build --webpack` (Next.js 16.3.0) completed with Serwist bundling `src/app/sw.ts` to `/sw.js`. Note that Next.js 16.3.0 stdout route output lists rendering mode (Static vs Dynamic) and omits a per-route First Load JS column.

Route table from `next build` output:
- `/` (Static)
- `/_not-found` (Static)
- `/auth/callback` (Dynamic)
- `/highlights` (Static)
- `/history` (Static)
- `/library` (Static)
- `/manifest.webmanifest` (Static)
- `/read/[bookId]` (Dynamic)
- `/settings` (Static)
- `/shelf` (Static)
- `/stats` (Static)
- Proxy (Middleware) active

Client JavaScript bundle sizes measured from `.next/build-manifest.json` and `.next/server/app/**/*_client-reference-manifest.js` (`.next/static/chunks/` total on disk: 2.5 MB):

- Shared root framework and polyfill chunks (`rootMainFiles` + `polyfillFiles`, 5 files): 549.2 KB raw / 167.8 KB gzip

| Route | Client Chunk Count | Route Client Chunks (Raw) | Route Client Chunks (Gzip) |
|---|---|---|---|
| `/` | 9 | 350.5 KB | 99.7 KB |
| `/shelf` | 13 | 435.0 KB | 124.1 KB |
| `/library` | 14 | 445.2 KB | 127.0 KB |
| `/highlights` | 12 | 404.8 KB | 117.1 KB |
| `/history` | 11 | 384.1 KB | 109.9 KB |
| `/stats` | 11 | 751.9 KB | 216.9 KB |
| `/settings` | 12 | 407.9 KB | 117.8 KB |
| `/read/[bookId]` | 15 | 700.3 KB | 204.3 KB |

## Working Tree Note (`public/sw.js`)

Running `npm run build` on the untouched tree modified `public/sw.js` (1 line changed by Serwist build timestamp/precache manifest). After confirming via `git diff --stat public/sw.js`, `public/sw.js` was restored with `git checkout -- public/sw.js` so the working tree remains clean prior to Phase 0.3 branching. Pre-existing `.gitignore` modification was left untouched.

## Playwright and Chromium Availability

- System Chromium binary: `/usr/bin/chromium` (`Chromium 158.0.8127.88 Omarchy`).
- Global Playwright CLI shim: `/home/tsuki/.local/share/mise/shims/playwright` (`Version 1.65.2`).
- Project `node_modules`: neither `playwright` nor `playwright-core` is installed in `PageTurn/node_modules`, and `~/.cache/ms-playwright/` is not present.
- Implication for Phase 1.3 and QA gates: `scripts/shots.mjs` can either import `playwright` / `playwright-core` if added as a devDependency or spawn/connect to `/usr/bin/chromium` (or invoke Playwright with `executablePath: "/usr/bin/chromium"` if `playwright-core` is available). No baseline browser screenshots were captured in Phase 0.2 since Playwright is not installed in the workspace yet.

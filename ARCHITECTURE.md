# Golf Practice App — Architecture & Dependency Map

Use this file to answer "what do I need to touch if X changes?" before starting any feature or refactor.

---

## Rendering Model

Next.js App Router. Default is server components (async, fetch data, no state).
Client components (`'use client'`) are used only for interactivity (forms, state, effects).

All data writes go through **server actions** (`lib/actions/`).
All data reads go through **query functions** (`lib/queries/`) called from server components.

### `force-dynamic` requirement

Every static-path page that queries data **must** export:
```ts
export const dynamic = 'force-dynamic'
```

Without this, Next.js attempts to prerender the page at build time and the sheet connection fails.
Dynamic route pages (`[blockId]`, `[drillId]`) are exempt.

### Client router cache & prefetch

`next.config.ts` sets `experimental.staleTimes` (`dynamic: 60`, `static: 300`) so visited pages stay in the client router cache and tab switches are instant. Bottom nav links use `prefetch` (full prefetch) so every tab's data is loaded in the background. Server actions call `revalidatePath`, which clears this cache after any write.

### Home-screen app (PWA)

- `public/sw.js` (registered by `components/sw-register.tsx`):
  - `/_next/static`, icons, manifest → cache-first
  - Full page loads (app launch/reload) → stale-while-revalidate: cached page shows instantly, cache refreshes in the background
  - API routes, in-app RSC navigations and POSTs → network only (not intercepted)
  - Bump `CACHE_NAME` when changing caching behaviour
  - Production only: in development `SwRegister` unregisters any worker and clears its caches (dev chunk URLs aren't hashed, so cache-first serves stale code)
- `SwRegister` calls `router.refresh()` on launch when a service worker controls the page, so a cached page catches up with fresh data.
- `components/scoring/drill-route-watcher.tsx` restores the open drill scorer after iOS kills the app (see `features/shared.md` → App relaunch).

---

## Data Layer

**Backend:** Google Sheets (one spreadsheet, one tab per logical table).
**Library:** `google-spreadsheet` + `google-auth-library` (JWT service account).
**Connection module:** `lib/sheets.ts` — all queries and actions import from here (never from `lib/db.ts`, which is removed).

### Sheet tabs

| Tab name | Logical table | Notes |
|---|---|---|
| `drills` | drills | Drill library |
| `block-templates` | block_templates | Reusable block templates |
| `block-template-drills` | block_template_drills | Junction: template ↔ drills |
| `training-blocks` | training_blocks | Active/completed block instances |
| `drill-logs` | drill_logs | Individual scored drill entries |
| `handicap-snapshots` | handicap_snapshots | GHIN handicap history |
| `rounds` | rounds | Played rounds (Play Mode + scoring-method push). Columns: id, course, date, created_at, course_name, tee, total_score |
| `round-holes` | round_holes | Per hole: id, round_id, hole_number, par, shots_to_sz, approaches_in_sz, total_putts, putts_inside_4ft, penalty, score, short_putts_missed |

**Added 2026-11-16 (Scoring Method practice cards):** `block-templates.kind` (`practice_card` = hidden), `block-template-drills.target_sessions` / `target_score` / `target_distance` (blank = use the block's target), `training-blocks.round_id`. Created by `scripts/scoring-method/push.mjs setup`.

Tab names use hyphens; the `TABS` map in `lib/sheets.ts` translates to underscore-keyed identifiers used throughout the codebase.

### Key functions in `lib/sheets.ts`

| Function | Purpose |
|---|---|
| `getCachedRows(tabKey)` | Read all rows from a tab — **use in all query files**. Returns `Record<string, string>[]`. Cached via `unstable_cache` with tag `sheets-data`. |
| `getRows(tabKey)` | Read raw `GoogleSpreadsheetRow[]` — **use in action files only** (needed for `.set()` / `.save()` / `.delete()`). Not cached. |
| `getSheet(tabKey)` | Get the sheet object — used in actions to call `.addRow()` / `.addRows()`. |
| `invalidateSheetCache()` | Busts the `sheets-data` cache tag — **call in every action after writing**. |
| `toObj(row)` | Converts a raw row to a plain `Record<string, string>`. |
| `parseBool(v)` | Case-insensitive boolean parse — handles `'true'`, `'TRUE'`, `'false'`, `'FALSE'`. |
| `nullStr(v)` / `nullNum(v)` | Convert empty string to `null` / `null` as number. |

### Caching pattern
- All reads in query files go through `getCachedRows` (Next.js data cache, tag `sheets-data`)
- Every action calls `invalidateSheetCache()` before `revalidatePath()` to bust the cache on writes
- This keeps Google Sheets API calls well within the 60 reads/minute quota

### No JOINs — in-memory joins
Google Sheets has no JOIN support. All relational queries load the needed tabs in parallel via `Promise.all` then join in JS using `Map` lookups. See `lib/queries/blocks.ts` and `lib/queries/drill-logs.ts` for examples.

### No constraints — enforced in code
Foreign key constraints and uniqueness are not enforced by Sheets. The `deleteDrill` action manually checks for existing logs before deleting. The `deleteBlock` action deletes associated drill logs first.

### All values are strings
Every cell value is a string. Parse on read: `Number(r.score)`, `parseBool(r.is_default)`, etc. Write as strings: `String(score)`, `'true'`/`'false'`.

---

## Environment Variables

| Variable | Purpose |
|---|---|
| `GOOGLE_SERVICE_ACCOUNT_EMAIL` | Service account email from Google Cloud |
| `GOOGLE_PRIVATE_KEY` | Private key (single line, `\n` as literal backslash-n) |
| `GOOGLE_SPREADSHEET_ID` | ID from the Google Sheet URL |
| `GHIN_USERNAME` / `GHIN_PASSWORD` / `GHIN_NUMBER` | Optional — GHIN handicap sync |

---

## Routes

| Path | File | Notes |
|---|---|---|
| `/` | `app/page.tsx` | Today — running block's drills (`components/today/today-client.tsx`), or block picker |
| `/history` | — | Redirects to `/progress#blocks` (`next.config.ts`) |
| `/history/:blockId` | `app/history/[blockId]/page.tsx` | Block detail (reached from Progress → Past blocks) |
| `/blocks/:blockId/drills` | `app/blocks/[blockId]/drills/page.tsx` | Redirects to `/` |
| `/blocks/:blockId/drills/:drillId` | `app/blocks/[blockId]/drills/[drillId]/page.tsx` | Single drill full-screen scorer |
| `/progress` | `app/progress/page.tsx` | Handicap, per-drill scorecards + charts, past blocks |
| `/library` | `app/library/page.tsx` | Drills · Blocks · Guides (`components/library/library-client.tsx`) |
| `/drills`, `/plan` | — | Redirect to `/library` / `/library?tab=guides` |
| `/tempo` | `app/tempo/page.tsx` | Tempo trainer — client-only (`components/tempo/tempo-page-client.tsx`), no sheet access |
| `/play`, `/play/round` | `app/play/page.tsx`, `app/play/round/page.tsx` | Play Mode — hidden: not linked from nav, reachable by URL only |
| `/api/debug` | `app/api/debug/route.ts` | Connection diagnostics — remove before production |

---

## Sheet Tabs → Files That Touch Them

### `drills` tab

| Operation | File |
|---|---|
| Read all | `lib/queries/drills.ts → getDrills()` ← `app/library/page.tsx` |
| Read one | `lib/queries/drills.ts → getDrill(id)` |
| Create / Update / Delete | `lib/actions/drills.ts` ← `components/library/library-client.tsx` |

**If you add a column:** update `rowToDrill()` in `lib/queries/drills.ts`, the `addRow` call in `lib/actions/drills.ts`, and the drill form in `components/library/drill-form.tsx`.

---

### `block-templates` + `block-template-drills` tabs

| Operation | File |
|---|---|
| Read all | `lib/queries/templates.ts → getTemplates()` ← `app/page.tsx`, `app/library/page.tsx` |
| Create / Update / Delete | `lib/actions/templates.ts` ← `components/library/library-client.tsx` |

`updateTemplate` deletes all junction rows for the template then re-inserts them — no partial update.

---

### `training-blocks` tab

| Operation | File |
|---|---|
| Read active | `lib/queries/blocks.ts → getActiveBlock()` ← `app/page.tsx` |
| Read all | `lib/queries/blocks.ts → getBlocks()` ← `app/progress/page.tsx` |
| Read one | `lib/queries/blocks.ts → getBlock(id)` ← `app/history/[blockId]/page.tsx` |
| Start / Complete / End Early / Extend / Delete | `lib/actions/blocks.ts` (`startBlock` ends any active block first — one block at a time) |

`deleteBlock` deletes all associated `drill-logs` rows first (no cascade in Sheets).

---

### `drill-logs` tab

| Operation | File |
|---|---|
| Read today's logs | `lib/queries/drill-logs.ts → getBlockDrills(blockId)` ← drill scoring pages |
| Read for comparison | `lib/queries/drill-logs.ts → getDrillComparison(blockId, drillId, score)` |
| Read for progress charts | `lib/queries/progress.ts → getProgressForAllDrills()` ← `app/progress/page.tsx` |
| Save score | `lib/actions/drill-logs.ts → saveDrillLog()` ← `components/scoring/scoring-client.tsx` |
| Skip drill | `lib/actions/drill-logs.ts → skipDrillLog()` ← `components/scoring/scoring-client.tsx` |
| Log ad-hoc | `lib/actions/drill-logs.ts → logDrillScore()` ← `components/library/library-client.tsx` |

---

## Server Actions → Page/Component Consumers

| Action | Exported functions | Used by |
|---|---|---|
| `lib/actions/blocks.ts` | `startBlock`, `completeBlock`, `endBlockEarly`, `extendBlock`, `deleteBlock` | `app/page.tsx`, block detail pages |
| `lib/actions/drill-logs.ts` | `saveDrillLog`, `skipDrillLog`, `logDrillScore` | `components/scoring/scoring-client.tsx`, `components/library/library-client.tsx` |
| `lib/actions/drills.ts` | `createDrill`, `updateDrill`, `deleteDrill` | `components/library/library-client.tsx` |
| `lib/actions/templates.ts` | `createTemplate`, `updateTemplate`, `deleteTemplate` | `components/library/library-client.tsx` |

All actions call `invalidateSheetCache()` then `revalidatePath()` after mutations.

---

## Query Functions → Page Consumers

| Query file | Functions | Used by |
|---|---|---|
| `lib/queries/blocks.ts` | `getActiveBlock`, `getActiveBlocks`, `getBlocks`, `getBlock`, `isBlockComplete` | home, history, block detail, drill scoring pages |
| `lib/queries/drill-logs.ts` | `getBlockDrills`, `getDrillComparison` | drill scoring pages |
| `lib/queries/drills.ts` | `getDrills`, `getDrill` | drills page |
| `lib/queries/progress.ts` | `getProgressForAllDrills` | progress page |
| `lib/queries/templates.ts` | `getTemplates`, `getTemplate` | home page, drills page |
| `lib/queries/handicap.ts` | `getHandicapHistory` | progress page |

---

## Feature Concepts → Files

### "Day as session"
No `sessions` table. A "day of practice" = all `drill-logs` rows with the same `log_date` for a block.
- `getBlockDrills(blockId)` returns today's already-scored drills
- Progress page groups by `log_date` for per-day chart points

### "Block completion flow"
Complete when all template drills have ≥ `target_sessions` non-skipped logs.
- `isBlockComplete(blockId)` in `lib/queries/blocks.ts` — uses raw `getRows` (not cached) since it's called immediately after a write

### "Progress charts"
Recharts is client-side only. Pattern:
- `app/progress/page.tsx` (server) fetches data → passes to `ProgressChartClient`
- `components/progress/progress-chart-client.tsx` (`'use client'`) uses `dynamic()` with `ssr: false`
- `components/progress/progress-chart.tsx` is the actual Recharts component

### "Tempo trainer"
No data layer. Settings live in `localStorage` (`tempo-settings`).
- `lib/tempo.ts` — presets (30fps frame counts), ratios, BPM helpers; pure and unit-tested
- `lib/tempo-audio.ts` — `TempoEngine`: Web Audio beeps scheduled on the audio clock; also reports swing position and rest remaining for the visual
- `components/tempo/swing-dial.tsx` — circular ring + golfer, animated from the engine via `requestAnimationFrame`; the golfer is sprite-sheet video frames drawn on a `<canvas>` over the ring (`spriteFrame` in `lib/tempo.ts`)
- `components/tempo/swing-sprites.ts` + `public/tempo/<shot>.webp` — GENERATED golfer sprites (video frames) per shot type and their layout/timing; regenerate with `python3 scripts/build-swing-sprite.py` (needs `ffmpeg`, `opencv-python`, `numpy`) from the key stills and clips in `scripts/assets/<shot>/`
- `components/tempo/tempo-page-client.tsx` — UI, wake lock, settings persistence

### "Scoring Method practice cards"
See `features/scoring-method.md`. `lib/scoring-method.ts` (pure, shared with `scripts/scoring-method/*` and the `.claude/skills/scoring-method-*` skills) builds scorecards and practice cards; `push.mjs` writes them to the sheet as a round + hidden template + active block. Per-drill session targets: `lib/block-targets.ts`, used by `getBlockDrills`, `getActiveBlocks` and `isBlockComplete`.

### "Scoring direction"
Per-drill flag (`higher_better` / `lower_better`). Used for trend color, personal best logic, and UI labels.

---

## Shared Components

| Component | Used by |
|---|---|
| `components/nav/bottom-nav.tsx` | `app/layout.tsx` |
| `components/sw-register.tsx` | `app/layout.tsx` |
| `components/scoring/drill-route-watcher.tsx` | `app/layout.tsx` |
| `components/scoring/score-input.tsx` | `components/scoring/scoring-client.tsx` |
| `components/scoring/numpad.tsx` | `components/scoring/score-input.tsx` |
| `components/scoring/comparison-overlay.tsx` | `components/scoring/scoring-client.tsx` |
| `components/ui/*` | everywhere |

---

## Known Gaps / Pending

- `/api/debug` route should be removed or protected before treating as fully production
- No auth — single user assumed
- No automatic backups — take a manual export of the Google Sheet periodically

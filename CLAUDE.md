# Golf Practice App — Claude Instructions

## Stack
- **Framework:** Next.js 15 App Router — server components by default, `'use client'` only for interactivity
- **Data layer:** Google Sheets via `google-spreadsheet` + `google-auth-library`. Connection: JWT service account auth. See `lib/sheets.ts`.
- **Deployment:** Vercel, auto-deploys `main` branch of `reidabook/golf-practice`
- See `ARCHITECTURE.md` for routes, sheet tabs, and component map. See `features/` for feature specs.

## MANDATORY: Before any data schema change
1. Note which Google Sheet tab is affected.
2. Show the user exactly what column changes are needed in the sheet and in the code before making them.
3. Get explicit confirmation before editing any data files.
4. Never delete rows or tabs without confirmation — there are no automatic backups.

## MANDATORY: Before any app change
1. Read `FEATURES.md` index, then relevant `features/*.md` file(s), and `features/shared.md`.
2. After changes, verify all touched features still work as described.
3. Call out any feature removal/alteration explicitly before proceeding.
4. Update the relevant `features/*.md` as part of the same commit.

## MANDATORY: Keep documentation current
After every change — no exceptions — update whichever of these are affected:
- `CLAUDE.md` — if the stack, env vars, or mandatory rules change
- `ARCHITECTURE.md` — if routes, sheet tabs, query/action files, or data patterns change
- `features/shared.md` — if data model, business logic, or UI patterns change
- `features/*.md` — if any feature's behaviour, layout, or data flow changes

Documentation updates must be included in the same commit as the code change. Never leave docs stale.

## Agent skills

### Scoring Method
`.claude/skills/scoring-method-scorecard` (round → digital scorecard) and `.claude/skills/scoring-method-practice-card` (scorecard → practice card → app block). Logic in `lib/scoring-method.ts`; scripts in `scripts/scoring-method/`. `push.mjs` writes to the Google Sheet only with `--write` — always dry-run and get confirmation first. See `features/scoring-method.md`.

### Issue tracker

GitHub Issues on `reidabook/golf-practice` via `gh`. See `docs/agents/issue-tracker.md`.

### Triage labels

Default five: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: root `GLOSSARY.md` + `docs/adr/`. See `docs/agents/domain.md`.

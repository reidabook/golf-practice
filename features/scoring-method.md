# Scoring Method — rounds, scorecards, practice cards

> **For Claude:** Read before changing `lib/scoring-method.ts`, `scripts/scoring-method/*`, the
> `scoring-method-*` skills, or how practice-card blocks behave.

Turns a played round into The Scoring Method (Will Robins, Level 1) scorecard and the week's
Purposeful Practice Card, then runs the card in the app as a training block.

## Pieces
| Piece | Path | Role |
|---|---|---|
| Logic | `lib/scoring-method.ts` | Pure, import-free: scorecard rows A/B/C/1/2, successes/feedback, PP, practice-card games. Shared by the app and the skills (Node runs it via type stripping — no enums/imports). Tests: `lib/__tests__/scoring-method.test.ts` |
| CLI | `scripts/scoring-method/cli.mjs` | `scorecard <round.json>` → `scorecard.json/.html`; `practice-card <dir>` → `practice-card.json/.html` |
| Renderers | `scripts/scoring-method/render.mjs` | Self-contained HTML digital cards (print-friendly, light/dark) |
| Push | `scripts/scoring-method/push.mjs` | `setup` (one-time columns + game drills), `previous-scores`, `push <dir>`. **Dry run unless `--write`.** Needs `--env-file=.env.local` |
| Skills | `.claude/skills/scoring-method-scorecard`, `.claude/skills/scoring-method-practice-card` | Conversational wrappers: gather the round, ask for missing shot counts, run the CLI, push |
| Data | `scoring-method/profile.json`, `scoring-method/rounds/<date>-<course>/` | Practice distances/go-to club; one folder per round (`round.json`, scorecard + practice card JSON/HTML) |

## Scorecard rules
- Scoring zone = inside 100 yds. Regulation shots to enter it = par − 2.
- A = shots to enter (✓ if ≤ regulation). B = score − A (✓ if ≤ 3). C = score.
- Row 1: ✗ per short putt (< 4 ft) missed, `+` for putts holed from over 4 ft. Row 2: 3+ putts = ✗.
- If only Y/N "in regulation" is known: Y assumes A = regulation exactly (marked *); N gives A ✗ and
  B ✓ only when score − regulation − 1 ≤ 3, otherwise B is unknown until the shot count is given.
- PP = all ✗ in A + B + missed short putts + 3-putts.

## Practice card
| Game (drill name) | #PP from | Default distance |
|---|---|---|
| SM · Short putts (1-putt circle) | Row 1 ✗ | 4 ft |
| SM · Long putts (2-putt circle) | Row 2 ✗ | 30 ft |
| SM · Chipping (3-shot circle) | Row B ✗ | 15 yds |
| SM · Wedges (scoring zone) | Row B ✗ | 50 yds |
| SM · Go-to club | Row A ✗ | profile go-to club avg yds, 30 yd fairway |
- A game = 10 balls; score = ✓ count (0–10, higher better). Target score = best previous + 1 (max 10), blank the first time.
- Every logged game counts toward #PP (even below target).

## In the app
- `push` writes `rounds` + `round-holes`, a hidden template (`block-templates.kind = practice_card`) with one
  template-drill per game where #PP > 0 (`target_sessions` = #PP, plus `target_score`, `target_distance`),
  then starts it as the active block (`training-blocks.round_id` = the round). Starting it ends any running block early.
- Today/scorer show `PP x/y · Target n · distance` (`TargetLine` in `components/today/today-client.tsx`);
  scorecard strips and "Target met" use the per-drill target.
- Practice-card templates are hidden from Library and the block picker (`getTemplates` filters them).
- The same round can't be pushed twice (matched on date + course).

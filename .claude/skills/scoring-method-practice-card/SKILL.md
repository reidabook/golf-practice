---
name: scoring-method-practice-card
description: Turn a Scoring Method scorecard into the week's Purposeful Practice Card (games, #PP reps, target distances, target scores) and push it to the golf practice app as a training block. Use after scoring a round, or when Reid asks for his practice plan/practice card.
---

# Scoring Method practice card

Builds `practice-card.json` + `practice-card.html` from `scorecard.json` (made by the
`scoring-method-scorecard` skill), then optionally pushes the round and card into the
app's Google Sheet so the card runs as a training block on Today.

## How the card is derived (from the Level 1 lessons)

| Game | #PP comes from | Default target | ✓ means |
|---|---|---|---|
| 1-putt circle – short putts | Row 1 ✗ (short putts missed) | 4 ft | Holed |
| 2-putt circle – long putts | Row 2 ✗ (3-putts) | 30 ft (lesson range 20–50) | Stops inside 4 ft |
| 3-shot circle – chipping | Row B ✗ | 15 yds | Inside 30 ft two-putt circle |
| Scoring zone – wedges | Row B ✗ | 50 yds, build back to 100 | On the green within 30 ft |
| Go-to club | Row A ✗ | club's average total yds, 30 yd fairway | Between the markers |

- One game = 10 balls, one at a time with a full routine. #PP = games to play before the next round.
- **Target score** = best previous score for that game + 1 (max 10). First time = blank: that
  session sets the baseline. Every logged game counts toward #PP, even below target.
- When a game reaches 9/10 consistently, move it back (longer putts, 4.5 → 5 ft short putts,
  longer chips, stronger go-to club) — update `scoring-method/profile.json`.
- Distances come from `scoring-method/profile.json` (`practice` block). Use Shot Scope's
  plain **average**, not P-Avg, for the go-to club — the game tests what you can put in play
  on a bad day.

## Steps

1. Find the round folder (`scoring-method/rounds/<date>-<course>/`). Its `scorecard.json`
   must exist; if it's not `complete`, say which holes are unresolved and that B-row PP may be
   undercounted, then continue unless Reid wants to fill them first.

2. **Previous scores** (for target scores). If the push script is set up, fetch them:
   ```bash
   node --env-file=.env.local --experimental-strip-types --no-warnings scripts/scoring-method/push.mjs previous-scores > /tmp/prev.json
   ```
   Otherwise skip `--previous` (all targets become "set baseline").

3. **Build the card** (week-of = the Monday after the round unless Reid says otherwise):
   ```bash
   node --experimental-strip-types --no-warnings scripts/scoring-method/cli.mjs practice-card scoring-method/rounds/<dir> --week-of YYYY-MM-DD [--previous /tmp/prev.json]
   ```

4. **Report**: a small table of game · #PP · target distance · target score, total games, the
   top keys to practice. Attach/open `practice-card.html`. Mention any game with #PP 0 can be skipped.

5. **Push to the app** (only when Reid agrees — it writes to his Google Sheet):
   ```bash
   # dry run first: prints every row it would write
   node --env-file=.env.local --experimental-strip-types --no-warnings scripts/scoring-method/push.mjs push scoring-method/rounds/<dir>
   # then, after he confirms:
   node --env-file=.env.local --experimental-strip-types --no-warnings scripts/scoring-method/push.mjs push scoring-method/rounds/<dir> --write
   ```
   This writes the round + holes, a hidden `practice_card` template with one drill per game
   (#PP as that drill's session target, plus target score/distance), and starts it as the
   active block. **Starting it ends any running block early** — say so before `--write`.
   The script refuses to push the same round twice.

6. Tell Reid where it shows up: Today tab → each game as a drill with "PP x/y · target · distance";
   scores land in Progress like any drill.

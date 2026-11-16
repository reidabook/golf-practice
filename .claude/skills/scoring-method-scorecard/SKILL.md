---
name: scoring-method-scorecard
description: Turn a golf round (Shot Scope screenshot, scorecard photo, or hole-by-hole notes) into a digital Scoring Method Level 1 scorecard. Use when Reid shares a round and wants it scored the Scoring Method way (entering the scoring zone, down in 3, short putts, PP).
---

# Scoring Method scorecard

Builds `scorecard.json` + `scorecard.html` from a round using the shared logic in
`lib/scoring-method.ts` (the same code the app uses). The math lives in code — never
compute checks/X's by hand.

## The method (Level 1) — what each row means
- **Scoring zone** = inside 100 yards of the hole.
- **Row A – Entering the scoring zone**: shots to get inside 100 yds. ✓ if ≤ regulation
  (par 3 → 1, par 4 → 2, par 5 → 3), else ✗.
- **Row B – Down in the scoring zone**: score − A. ✓ if ≤ 3.
- **Row C – Score** (A + B).
- **Row 1 – Putts made < 4 ft**: ✗ for each short putt missed; `+` for putts holed from over 4 ft.
- **Row 2 – Total putts**: 3+ putts is a ✗.
- **O** = lost ball / penalty.
- **PP** (purposeful practice reps) = every ✗ in rows A, B, 1, 2.

## Steps

1. **Collect what the round already gives you.** From a Shot Scope (or other) summary read
   per hole: par, score, putts. Note course, tee, date. Check per-nine totals against the
   screenshot; if a hole shows "-" for putts but the nine's total implies 0, use 0 and add a note.

2. **Ask for what it doesn't give you** — in one message, as a compact list:
   - Shots to get inside 100 yds on each hole. If Reid only knows Y/N "in regulation",
     accept that (`inRegulation`) — the code assumes exactly regulation on Y holes and
     will report which N holes still need a count.
   - Short putts (inside 4 ft) missed, and any putts made from over 4 ft.
   - Penalties / lost balls.
   If he says something like "assume no short misses" or "no penalties", use it and record the
   assumption in `notes`.

3. **Write `round.json`** at `scoring-method/rounds/<YYYY-MM-DD>-<course-slug>/round.json`:
   ```json
   {
     "player": "Reid", "course": "Sugar Creek Golf & Tennis", "tee": "White", "date": "2026-11-11",
     "holes": [
       { "par": 4, "score": 5, "putts": 2, "shotsToSZ": 3 },
       { "par": 5, "score": 6, "putts": 2, "inRegulation": true },
       { "par": 4, "score": 8, "putts": 2, "shotsToSZ": 3, "shortPuttsMissed": 1, "penalty": true }
     ],
     "notes": ["Y holes assumed to reach 100 yds in exactly regulation."]
   }
   ```
   Hole fields: `par`, `score`, `putts` (required); `shotsToSZ` or `inRegulation`;
   optional `shortPuttsMissed`, `puttsMadeOver4ft`, `penalty`. 9 or 18 holes, in order.

4. **Build the card** from the repo root:
   ```bash
   node --experimental-strip-types --no-warnings scripts/scoring-method/cli.mjs scorecard scoring-method/rounds/<dir>/round.json
   ```
   The output JSON lists `missingShotCountsForHoles`. If it isn't empty, ask Reid for the
   shots-to-100 on exactly those holes, update `round.json`, and re-run. Repeat until
   `complete: true` (or he says to leave it).

5. **Report back** briefly: score, the Successes/Feedback table (front/back/total), PP,
   the biggest leak (largest feedback row), and any assumptions. Open/attach
   `scorecard.html` — it's the digital card. Don't restate every hole.

6. Offer the next step: the `scoring-method-practice-card` skill builds this week's
   practice card from this scorecard.

## Reference
- Tests with a real round: `lib/__tests__/scoring-method.test.ts`
- Level 1 course: https://the-scoring-method.circle.so/c/level-1

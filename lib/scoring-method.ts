// The Scoring Method (Level 1) — scorecard + purposeful practice card.
// Pure functions, no imports: used by the app AND by the scoring-method skills
// (scripts/scoring-method/*.mjs run this file directly via Node type stripping),
// so keep it free of enums, namespaces, parameter properties and imports.

// ─── Inputs ────────────────────────────────────────────────────────────────

export interface HoleInput {
  par: number
  score: number
  putts: number
  /** Shots taken to get inside 100 yards (row A). Optional if `inRegulation` is given. */
  shotsToSZ?: number | null
  /** Fallback when the shot count is unknown: did the player enter the scoring zone in regulation? */
  inRegulation?: boolean | null
  /** Putts missed from inside 4 ft (row 1 ✗). Default 0. */
  shortPuttsMissed?: number
  /** Putts holed from outside 4 ft (row 1 "+"). Default 0. */
  puttsMadeOver4ft?: number
  /** Lost ball / penalty on this hole (marked O). */
  penalty?: boolean
}

export interface RoundInput {
  player: string
  course: string
  tee: string
  date: string            // YYYY-MM-DD
  holes: HoleInput[]      // 9 or 18, in hole order
  notes?: string[]        // assumptions made while gathering the data
}

// ─── Scorecard ─────────────────────────────────────────────────────────────

export type Mark = 'check' | 'x' | null

export interface HoleCard {
  hole: number
  par: number
  score: number
  regulation: number                // shots to enter SZ in regulation: par − 2
  a: number | null                  // shots to enter scoring zone (null = unknown)
  aAssumed: boolean                 // a was filled from inRegulation=true (assumed exactly regulation)
  aMark: Mark
  b: number | null                  // shots taken inside the scoring zone (score − a)
  bMark: Mark
  shortPuttsMissed: number
  puttsMadeOver4ft: number
  row1Mark: Mark                    // check = no short putt missed (and the hole had a putt)
  putts: number
  threePutt: boolean
  penalty: boolean
}

export interface NineTotals {
  par: number
  score: number
  a: number | null                  // null if any hole's a is unknown
  b: number | null
  aChecks: number; aXs: number
  bChecks: number; bXs: number; bUnknown: number
  row1Checks: number; shortPuttsMissed: number
  putts: number; threePutts: number
  penalties: number
}

export interface Scorecard {
  player: string; course: string; tee: string; date: string
  holes: HoleCard[]
  front: NineTotals
  back: NineTotals | null           // null for a 9-hole round
  total: NineTotals
  successes: { enterSZ: number; downIn3: number; shortPuttsMade: number; totalPutts: number }
  feedback: { notInSZ: number; notDownIn3: number; shortPuttsMissed: number; threePutts: number }
  pp: number                        // number of purposeful practice reps = all feedback ✗s
  keysBroken: { key: number; label: string; count: number }[]
  complete: boolean                 // every A and B mark known
  notes: string[]
}

export const TEN_KEYS = [
  { key: 1, label: 'Missed short putts', solution: 'Test yourself from your one-putt circle' },
  { key: 2, label: 'Penalty strokes', solution: 'Play away, avoid trouble at all cost' },
  { key: 3, label: 'Not getting out of trouble', solution: 'Play the safe shot to get back in play' },
  { key: 4, label: 'Three putts', solution: 'Long putts need good pace, not great reads' },
  { key: 5, label: 'Under clubbing', solution: 'Learn your carry yardage' },
  { key: 6, label: 'Playing risky shots', solution: 'Play within your comfort level' },
  { key: 7, label: 'Short siding', solution: 'Play to the long side of the flag' },
  { key: 8, label: 'Holding on to bad shots', solution: 'Put the last shot behind & focus on next shot' },
  { key: 9, label: 'Misreading the lie', solution: 'Learn what shot is possible from your lie' },
  { key: 10, label: 'Starting poorly', solution: 'Start off in first gear' },
] as const

export function regulationShots(par: number): number {
  return par - 2
}

export function buildHoleCard(h: HoleInput, holeNumber: number): HoleCard {
  const reg = regulationShots(h.par)
  let a: number | null = h.shotsToSZ ?? null
  let aAssumed = false
  if (a === null && h.inRegulation === true) { a = reg; aAssumed = true }

  let aMark: Mark = null
  if (a !== null) aMark = a <= reg ? 'check' : 'x'
  else if (h.inRegulation === false) aMark = 'x'

  const b = a !== null ? h.score - a : null
  let bMark: Mark = null
  if (b !== null) bMark = b <= 3 ? 'check' : 'x'
  // Missed regulation but shot count unknown: a ≥ reg + 1, so b ≤ score − reg − 1.
  else if (h.inRegulation === false && h.score - reg - 1 <= 3) bMark = 'check'

  const missed = h.shortPuttsMissed ?? 0
  const row1Mark: Mark = missed > 0 ? 'x' : h.putts > 0 ? 'check' : null

  return {
    hole: holeNumber, par: h.par, score: h.score, regulation: reg,
    a, aAssumed, aMark, b, bMark,
    shortPuttsMissed: missed, puttsMadeOver4ft: h.puttsMadeOver4ft ?? 0, row1Mark,
    putts: h.putts, threePutt: h.putts >= 3, penalty: h.penalty ?? false,
  }
}

export function totalsFor(holes: HoleCard[]): NineTotals {
  const sum = (f: (h: HoleCard) => number) => holes.reduce((s, h) => s + f(h), 0)
  const count = (f: (h: HoleCard) => boolean) => holes.filter(f).length
  const allA = holes.every(h => h.a !== null)
  return {
    par: sum(h => h.par),
    score: sum(h => h.score),
    a: allA ? sum(h => h.a as number) : null,
    b: allA ? sum(h => h.b as number) : null,
    aChecks: count(h => h.aMark === 'check'),
    aXs: count(h => h.aMark === 'x'),
    bChecks: count(h => h.bMark === 'check'),
    bXs: count(h => h.bMark === 'x'),
    bUnknown: count(h => h.bMark === null),
    row1Checks: count(h => h.row1Mark === 'check'),
    shortPuttsMissed: sum(h => h.shortPuttsMissed),
    putts: sum(h => h.putts),
    threePutts: count(h => h.threePutt),
    penalties: count(h => h.penalty),
  }
}

export function buildScorecard(round: RoundInput): Scorecard {
  if (round.holes.length !== 9 && round.holes.length !== 18) {
    throw new Error(`Expected 9 or 18 holes, got ${round.holes.length}`)
  }
  const holes = round.holes.map((h, i) => buildHoleCard(h, i + 1))
  const front = totalsFor(holes.slice(0, 9))
  const back = holes.length === 18 ? totalsFor(holes.slice(9)) : null
  const total = totalsFor(holes)

  const keysBroken = [
    { key: 1, label: TEN_KEYS[0].label, count: total.shortPuttsMissed },
    { key: 2, label: TEN_KEYS[1].label, count: total.penalties },
    { key: 4, label: TEN_KEYS[3].label, count: total.threePutts },
  ]

  return {
    player: round.player, course: round.course, tee: round.tee, date: round.date,
    holes, front, back, total,
    successes: {
      enterSZ: total.aChecks, downIn3: total.bChecks,
      shortPuttsMade: total.row1Checks, totalPutts: total.putts,
    },
    feedback: {
      notInSZ: total.aXs, notDownIn3: total.bXs,
      shortPuttsMissed: total.shortPuttsMissed, threePutts: total.threePutts,
    },
    pp: total.aXs + total.bXs + total.shortPuttsMissed + total.threePutts,
    keysBroken,
    complete: holes.every(h => h.aMark !== null && h.bMark !== null),
    notes: round.notes ?? [],
  }
}

/** Holes whose A/B marks can't be determined yet — ask the player for shots to reach 100 yds. */
export function missingShotCounts(card: Scorecard): number[] {
  return card.holes.filter(h => h.aMark === null || h.bMark === null).map(h => h.hole)
}

// ─── Purposeful Practice Card ──────────────────────────────────────────────

export type GameKey = 'short_putts' | 'long_putts' | 'chipping' | 'wedges' | 'go_to_club'

export interface PracticeProfile {
  /** Defaults from the Level 1 lessons; override as the player moves back. */
  shortPuttFeet?: number          // 1-putt circle, default 4
  longPuttFeet?: number           // 2-putt circle, default 30 (lesson range 20–50)
  chipYards?: number              // 3-shot circle, default 15
  wedgeYards?: number             // scoring-zone wedges, default 50 (build back to 100)
  goToClub?: string               // e.g. "5-wood"
  goToClubYards?: number          // total (carry + roll) average distance
  fairwayWidthYards?: number      // default 30
}

export interface PracticeGame {
  key: GameKey
  label: string
  feedbackRow: '1' | '2' | 'A' | 'B'
  pp: number                      // games of 10 balls to complete this week
  targetDistance: string          // e.g. "30 ft", "205 yds · 30 yd fairway"
  targetScore: number | null      // best previous score + 1 (max 10); null = first time, set a baseline
  success: string                 // what counts as a ✓
}

export interface PracticeCard {
  player: string
  date: string                    // week-of date (YYYY-MM-DD)
  sourceRound: { course: string; date: string; score: number }
  games: PracticeGame[]
  totalPP: number
  keysToPractice: string[]
  notes: string[]
}

export const GAME_INFO: Record<GameKey, { label: string; drillName: string; success: string }> = {
  short_putts: { label: '1 Putt Circle – Short Putts', drillName: 'SM · Short putts (1-putt circle)', success: 'Holed' },
  long_putts:  { label: '2 Putt Circle – Long Putts', drillName: 'SM · Long putts (2-putt circle)', success: 'Stops inside the 4 ft one-putt circle' },
  chipping:    { label: '3 Shot Circle – Chipping', drillName: 'SM · Chipping (3-shot circle)', success: 'Stops inside the 30 ft two-putt circle' },
  wedges:      { label: '3 Shot Scoring Zone – Wedges', drillName: 'SM · Wedges (scoring zone)', success: 'Stops on the green within 30 ft' },
  go_to_club:  { label: 'Go To Club', drillName: 'SM · Go-to club', success: 'Finishes inside the fairway markers' },
}

export function nextTargetScore(previousScores: number[]): number | null {
  if (previousScores.length === 0) return null
  return Math.min(10, Math.max(...previousScores) + 1)
}

export function buildPracticeCard(
  card: Scorecard,
  profile: PracticeProfile = {},
  opts: { weekOf?: string; previousScores?: Partial<Record<GameKey, number[]>> } = {},
): PracticeCard {
  const p = {
    shortPuttFeet: 4, longPuttFeet: 30, chipYards: 15, wedgeYards: 50, fairwayWidthYards: 30,
    ...profile,
  }
  const prev = opts.previousScores ?? {}
  const f = card.feedback
  const goTo = p.goToClubYards
    ? `${p.goToClubYards} yds${p.goToClub ? ` (${p.goToClub})` : ''} · ${p.fairwayWidthYards} yd fairway`
    : `${p.goToClub ?? 'go-to club'} · ${p.fairwayWidthYards} yd fairway`

  const mk = (key: GameKey, feedbackRow: PracticeGame['feedbackRow'], pp: number, targetDistance: string): PracticeGame => ({
    key, label: GAME_INFO[key].label, feedbackRow, pp, targetDistance,
    targetScore: nextTargetScore(prev[key] ?? []), success: GAME_INFO[key].success,
  })

  const games: PracticeGame[] = [
    mk('short_putts', '1', f.shortPuttsMissed, `${p.shortPuttFeet} ft`),
    mk('long_putts', '2', f.threePutts, `${p.longPuttFeet} ft`),
    mk('chipping', 'B', f.notDownIn3, `${p.chipYards} yds`),
    mk('wedges', 'B', f.notDownIn3, `${p.wedgeYards} yds`),
    mk('go_to_club', 'A', f.notInSZ, goTo),
  ]

  const ranked = [
    { n: f.notDownIn3, text: `Get down in 3 from inside 100 (${f.notDownIn3} ✗)` },
    { n: f.notInSZ, text: `Reach 100 yds in regulation (${f.notInSZ} ✗)` },
    { n: f.threePutts, text: `3-putts: long-putt pace (${f.threePutts} ✗)` },
    { n: f.shortPuttsMissed, text: `Short putts inside 4 ft (${f.shortPuttsMissed} ✗)` },
  ].filter(k => k.n > 0).sort((a, b) => b.n - a.n)

  return {
    player: card.player,
    date: opts.weekOf ?? card.date,
    sourceRound: { course: card.course, date: card.date, score: card.total.score },
    games,
    totalPP: games.reduce((s, g) => s + g.pp, 0),
    keysToPractice: ranked.slice(0, 3).map(k => k.text),
    notes: [],
  }
}

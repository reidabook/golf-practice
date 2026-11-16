import { describe, it, expect } from 'vitest'
import { buildScorecard, buildPracticeCard, missingShotCounts, nextTargetScore, type RoundInput } from '@/lib/scoring-method'

// Sugar Creek, White tees, 11/11/26 — the round the paper card was first filled from.
const par = [4, 5, 4, 5, 4, 3, 4, 4, 3, 4, 3, 4, 4, 4, 4, 4, 3, 5]
const score = [5, 6, 8, 6, 6, 3, 8, 5, 4, 5, 5, 6, 5, 8, 6, 6, 3, 9]
const putts = [2, 2, 2, 2, 1, 2, 2, 2, 3, 1, 0, 2, 2, 2, 2, 3, 1, 3]
const shotsToSZ = [3, 3, 3, 3, 2, 1, 4, 2, 1, 2, 1, 2, 3, 4, 2, 2, 1, 5]

const sugarCreek: RoundInput = {
  player: 'Reid', course: 'Sugar Creek Golf & Tennis', tee: 'White', date: '2026-11-11',
  holes: par.map((p, i) => ({ par: p, score: score[i], putts: putts[i], shotsToSZ: shotsToSZ[i] })),
}

describe('buildScorecard', () => {
  const card = buildScorecard(sugarCreek)

  it('totals score and putts by nine', () => {
    expect(card.front.score).toBe(51)
    expect(card.back!.score).toBe(53)
    expect(card.total.putts).toBe(34)
  })

  it('splits A and B like the paper card', () => {
    expect([card.front.a, card.front.b, card.back!.a, card.back!.b]).toEqual([22, 29, 22, 31])
    expect(card.successes).toEqual({ enterSZ: 12, downIn3: 9, shortPuttsMade: 17, totalPutts: 34 })
    expect(card.feedback).toEqual({ notInSZ: 6, notDownIn3: 9, shortPuttsMissed: 0, threePutts: 3 })
  })

  it('PP is the sum of every ✗', () => {
    expect(card.pp).toBe(18)
    expect(card.complete).toBe(true)
  })

  it('handles Y/N regulation answers without shot counts', () => {
    const yn = buildScorecard({
      ...sugarCreek,
      holes: sugarCreek.holes.map((h, i) => ({ ...h, shotsToSZ: null, inRegulation: shotsToSZ[i] <= par[i] - 2 })),
    })
    // hole 2 (par 5, Y): assumed a = 3 → b = 3 ✓; hole 3 (par 4, N, score 8): b unknown
    expect(yn.holes[1]).toMatchObject({ a: 3, aAssumed: true, bMark: 'check' })
    expect(yn.holes[2]).toMatchObject({ a: null, aMark: 'x', bMark: null })
    // hole 1 (par 4, N, score 5): a ≥ 3 so b ≤ 2 → ✓ even without the count
    expect(yn.holes[0].bMark).toBe('check')
    expect(missingShotCounts(yn)).toEqual([3, 7, 14, 18])
    expect(yn.complete).toBe(false)
  })

  it('rejects odd hole counts', () => {
    expect(() => buildScorecard({ ...sugarCreek, holes: sugarCreek.holes.slice(0, 5) })).toThrow()
  })
})

describe('buildPracticeCard', () => {
  const card = buildScorecard(sugarCreek)
  const pc = buildPracticeCard(card, { goToClub: '5-wood', goToClubYards: 205 }, { weekOf: '2026-11-16' })

  it('maps feedback rows to PP per game', () => {
    expect(pc.games.map(g => [g.key, g.pp])).toEqual([
      ['short_putts', 0], ['long_putts', 3], ['chipping', 9], ['wedges', 9], ['go_to_club', 6],
    ])
    expect(pc.totalPP).toBe(27)
  })

  it('uses Level 1 default distances', () => {
    expect(pc.games.map(g => g.targetDistance)).toEqual([
      '4 ft', '30 ft', '15 yds', '50 yds', '205 yds (5-wood) · 30 yd fairway',
    ])
  })

  it('target score is best + 1, or a baseline the first time', () => {
    expect(pc.games[0].targetScore).toBeNull()
    expect(nextTargetScore([6, 8, 7])).toBe(9)
    expect(nextTargetScore([10])).toBe(10)
  })

  it('ranks keys to practice by feedback count', () => {
    expect(pc.keysToPractice[0]).toMatch(/down in 3/)
    expect(pc.keysToPractice).toHaveLength(3)
  })
})

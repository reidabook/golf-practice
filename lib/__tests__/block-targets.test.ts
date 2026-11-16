import { describe, it, expect } from 'vitest'
import { drillTarget, blockTotalSessions } from '@/lib/block-targets'

describe('drillTarget', () => {
  it('falls back to the block target when blank', () => {
    expect(drillTarget('', 6)).toBe(6)
    expect(drillTarget(undefined, 6)).toBe(6)
  })
  it('uses the per-drill override', () => {
    expect(drillTarget('9', 6)).toBe(9)
    expect(drillTarget('0', 6)).toBe(0)
  })
  it('sums per-drill targets for a block', () => {
    expect(blockTotalSessions(['3', '9', '9', '6'], 9)).toBe(27)
    expect(blockTotalSessions(['', ''], 4)).toBe(8)
  })
})

// Per-drill session targets. A template-drill row may set its own target_sessions
// (practice cards: #PP per game); blank falls back to the block's target.
export function drillTarget(override: string | undefined | null, blockTarget: number): number {
  const n = Number(override)
  return override !== undefined && override !== null && override !== '' && Number.isFinite(n) ? n : blockTarget
}

/** Total scored sessions needed to finish a block. */
export function blockTotalSessions(overrides: (string | undefined | null)[], blockTarget: number): number {
  return overrides.reduce((sum: number, o) => sum + drillTarget(o, blockTarget), 0)
}

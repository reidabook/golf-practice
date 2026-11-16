#!/usr/bin/env node
// Scoring Method CLI — used by the scoring-method-scorecard and
// scoring-method-practice-card skills. Run from the repo root:
//
//   node --experimental-strip-types scripts/scoring-method/cli.mjs scorecard <round.json>
//   node --experimental-strip-types scripts/scoring-method/cli.mjs practice-card <round-dir> [--week-of YYYY-MM-DD] [--previous prev.json]
//
// Outputs land next to the input: scorecard.json/.html, practice-card.json/.html.
import { readFileSync, writeFileSync, existsSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { buildScorecard, buildPracticeCard, missingShotCounts } from '../../lib/scoring-method.ts'
import { renderScorecard, renderPracticeCard } from './render.mjs'

const [cmd, target, ...rest] = process.argv.slice(2)
const flag = name => { const i = rest.indexOf(`--${name}`); return i >= 0 ? rest[i + 1] : undefined }
const readJson = p => JSON.parse(readFileSync(p, 'utf8'))
const repoRoot = resolve(dirname(new URL(import.meta.url).pathname), '../..')
const profilePath = flag('profile') ?? join(repoRoot, 'scoring-method/profile.json')

function dirOf(p) { return existsSync(p) && statSync(p).isDirectory() ? p : dirname(p) }

if (cmd === 'scorecard') {
  const roundPath = existsSync(target) && statSync(target).isDirectory() ? join(target, 'round.json') : target
  const card = buildScorecard(readJson(roundPath))
  const out = dirOf(roundPath)
  writeFileSync(join(out, 'scorecard.json'), JSON.stringify(card, null, 2))
  writeFileSync(join(out, 'scorecard.html'), renderScorecard(card))
  const missing = missingShotCounts(card)
  console.log(JSON.stringify({
    wrote: [join(out, 'scorecard.json'), join(out, 'scorecard.html')],
    score: card.total.score, putts: card.total.putts,
    successes: card.successes, feedback: card.feedback, pp: card.pp,
    complete: card.complete, missingShotCountsForHoles: missing,
  }, null, 2))
} else if (cmd === 'practice-card') {
  const dir = dirOf(target)
  const card = readJson(join(dir, 'scorecard.json'))
  const profile = existsSync(profilePath) ? readJson(profilePath) : {}
  const previousScores = flag('previous') ? readJson(flag('previous')) : undefined
  const pc = buildPracticeCard(card, profile.practice ?? {}, { weekOf: flag('week-of'), previousScores })
  if (!card.complete) pc.notes.push('Built from an incomplete scorecard — B-row PP may be undercounted.')
  writeFileSync(join(dir, 'practice-card.json'), JSON.stringify(pc, null, 2))
  writeFileSync(join(dir, 'practice-card.html'), renderPracticeCard(pc))
  console.log(JSON.stringify({
    wrote: [join(dir, 'practice-card.json'), join(dir, 'practice-card.html')],
    games: pc.games.map(g => ({ game: g.key, pp: g.pp, target: g.targetDistance, targetScore: g.targetScore })),
    totalPP: pc.totalPP, keysToPractice: pc.keysToPractice,
  }, null, 2))
} else {
  console.error('Usage: cli.mjs scorecard <round.json|dir> | practice-card <dir> [--week-of YYYY-MM-DD] [--previous prev.json] [--profile path]')
  process.exit(1)
}

#!/usr/bin/env node
// Writes Scoring Method rounds + practice cards to the app's Google Sheet.
// DRY RUN BY DEFAULT — prints every change; pass --write to apply.
//
//   node --env-file=.env.local --experimental-strip-types --no-warnings scripts/scoring-method/push.mjs setup [--write]
//   node --env-file=.env.local --experimental-strip-types --no-warnings scripts/scoring-method/push.mjs previous-scores
//   node --env-file=.env.local --experimental-strip-types --no-warnings scripts/scoring-method/push.mjs push <round-dir> [--write]
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { GoogleSpreadsheet } from 'google-spreadsheet'
import { JWT } from 'google-auth-library'
import { GAME_INFO } from '../../lib/scoring-method.ts'

const [cmd, target, ...rest] = process.argv.slice(2)
const WRITE = process.argv.includes('--write')
const log = (...a) => console.error(...a)
const now = () => new Date().toISOString()
const readJson = p => JSON.parse(readFileSync(p, 'utf8'))
const slug = s => s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

// ─── Schema additions (approved 2026-11-16) ────────────────────────────────
const NEW_COLUMNS = {
  'block-templates':       ['kind'],
  'block-template-drills': ['target_sessions', 'target_score', 'target_distance'],
  'training-blocks':       ['round_id'],
  'rounds':                ['course_name', 'tee', 'total_score'],
  'round-holes':           ['score', 'short_putts_missed'],
}
const GAME_INSTRUCTIONS = {
  short_putts: '10 putts from the target distance, one ball at a time with your full routine, different spots around the hole. ✓ = holed. Make 9/10 consistently, then move back (4.5 ft, then 5 ft).',
  long_putts:  '10 putts from 10 different spots (20–50 ft). ✓ = finishes inside the 4 ft one-putt circle. Start with basic uphill 30-footers; at 9/10 move back and add break.',
  chipping:    '10 chips from around the green. Drop at knee height, play it as it lies, mix shots (bump-and-run, fringe, lob) and clubs. ✓ = stops inside the 30 ft two-putt circle; bonus if inside 4 ft.',
  wedges:      '10 wedge shots from the target distance. ✓ = lands and stops on the green within 30 ft of the flag. Build from 50 to 75 to 100 yds.',
  go_to_club:  '10 tee shots with your go-to club between two markers ~30 yds apart. ✓ = finishes in the "fairway". 9/10 qualifies you to move to the next club (3-wood, then driver).',
}
const gameDrillRow = key => ({
  id: randomUUID(), name: GAME_INFO[key].drillName,
  description: `${GAME_INFO[key].label} — The Scoring Method purposeful practice game. ✓ = ${GAME_INFO[key].success}.`,
  instructions: GAME_INSTRUCTIONS[key], scoring_direction: 'higher_better',
  max_score: '10', min_score: '0', unit: '/10', is_default: 'false',
  category: 'Scoring Method', source: 'scoring_method', created_at: now(),
})

// ─── Sheet helpers ─────────────────────────────────────────────────────────
async function openDoc() {
  for (const k of ['GOOGLE_SERVICE_ACCOUNT_EMAIL', 'GOOGLE_PRIVATE_KEY', 'GOOGLE_SPREADSHEET_ID']) {
    if (!process.env[k]) throw new Error(`${k} missing — run with --env-file=.env.local from the repo root`)
  }
  const auth = new JWT({
    email: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
    key: process.env.GOOGLE_PRIVATE_KEY.replace(/\\n/g, '\n'),
    scopes: ['https://www.googleapis.com/auth/spreadsheets'],
  })
  const doc = new GoogleSpreadsheet(process.env.GOOGLE_SPREADSHEET_ID, auth)
  await doc.loadInfo()
  return doc
}
function tab(doc, name) {
  const s = doc.sheetsByTitle[name]
  if (!s) throw new Error(`Sheet tab "${name}" not found`)
  return s
}
async function rows(doc, name) {
  const s = tab(doc, name)
  const rs = await s.getRows()
  return rs.map(r => ({ row: r, ...Object.fromEntries(s.headerValues.map(h => [h, r.get(h) ?? ''])) }))
}
async function addRows(doc, name, data) {
  const s = tab(doc, name)
  await s.loadHeaderRow()
  for (const r of data) {
    const unknown = Object.keys(r).filter(k => !s.headerValues.includes(k))
    if (unknown.length) throw new Error(`"${name}" is missing columns ${unknown.join(', ')} — run "setup --write" first`)
  }
  log(`\n+ ${data.length} row(s) → ${name}`)
  for (const r of data) log('  ', JSON.stringify(r))
  if (WRITE) await s.addRows(data)
}

// ─── Commands ──────────────────────────────────────────────────────────────
// Play Mode's Phase 2 tabs may not exist yet — create them with their original headers.
const BASE_TABS = {
  'rounds':      ['id', 'course', 'date', 'created_at'],
  'round-holes': ['id', 'round_id', 'hole_number', 'par', 'shots_to_sz', 'approaches_in_sz', 'total_putts', 'putts_inside_4ft', 'penalty'],
}

async function setup() {
  const doc = await openDoc()
  for (const [name, header] of Object.entries(BASE_TABS)) {
    if (doc.sheetsByTitle[name]) continue
    const full = [...header, ...NEW_COLUMNS[name]]
    log(`+ create tab "${name}" with columns [${full.join(', ')}]`)
    if (WRITE) await doc.addSheet({ title: name, headerValues: full })
  }
  for (const [name, cols] of Object.entries(NEW_COLUMNS)) {
    if (!doc.sheetsByTitle[name]) continue  // only reachable in a dry run (created above on --write)
    const s = tab(doc, name)
    await s.loadHeaderRow()
    const missing = cols.filter(c => !s.headerValues.includes(c))
    if (!missing.length) { log(`= ${name}: columns already present`); continue }
    log(`+ ${name}: add header column(s) ${missing.join(', ')} after [${s.headerValues.join(', ')}]`)
    if (WRITE) {
      const header = [...s.headerValues, ...missing]
      if (s.columnCount < header.length) await s.resize({ rowCount: s.rowCount, columnCount: header.length })
      await s.setHeaderRow(header)
    }
  }
  const drills = await rows(doc, 'drills')
  const toAdd = Object.keys(GAME_INFO).filter(k => !drills.some(d => d.name === GAME_INFO[k].drillName)).map(gameDrillRow)
  if (toAdd.length) await addRows(doc, 'drills', toAdd)
  else log('= drills: Scoring Method games already present')
  log(WRITE ? '\nDone.' : '\nDry run — nothing written. Re-run with --write to apply.')
}

async function previousScores() {
  const doc = await openDoc()
  const [drills, logs] = await Promise.all([rows(doc, 'drills'), rows(doc, 'drill-logs')])
  const out = {}
  for (const key of Object.keys(GAME_INFO)) {
    const d = drills.find(r => r.name === GAME_INFO[key].drillName)
    out[key] = d ? logs.filter(l => l.drill_id === d.id && l.skipped.toLowerCase() !== 'true' && l.score !== '').map(l => Number(l.score)) : []
  }
  console.log(JSON.stringify(out, null, 2))
}

async function push(dir) {
  const round = readJson(join(dir, 'round.json'))
  const card = readJson(join(dir, 'scorecard.json'))
  const pc = readJson(join(dir, 'practice-card.json'))
  const doc = await openDoc()
  const [roundRows, drills, blocks] = await Promise.all([rows(doc, 'rounds'), rows(doc, 'drills'), rows(doc, 'training-blocks')])

  if (roundRows.some(r => r.date === round.date && (r.course_name === round.course || r.course === slug(round.course)))) {
    throw new Error(`A round at ${round.course} on ${round.date} is already in the sheet — not pushing twice.`)
  }

  const roundId = randomUUID(), stamp = now()
  await addRows(doc, 'rounds', [{
    id: roundId, course: slug(round.course), course_name: round.course, tee: round.tee,
    date: round.date, total_score: String(card.total.score), created_at: stamp,
  }])
  await addRows(doc, 'round-holes', card.holes.map((h, i) => ({
    id: randomUUID(), round_id: roundId, hole_number: String(h.hole), par: String(h.par),
    score: String(h.score),
    shots_to_sz: h.a === null ? '' : String(h.a),
    approaches_in_sz: h.b === null ? '' : String(Math.max(0, h.b - h.putts)),
    total_putts: String(h.putts),
    putts_inside_4ft: '',
    short_putts_missed: String(h.shortPuttsMissed),
    penalty: String(h.penalty || !!round.holes[i].penalty),
  })))

  const templateId = randomUUID()
  const shortDate = new Date(round.date + 'T12:00:00').toLocaleDateString('en-US', { month: 'numeric', day: 'numeric' })
  const name = `Practice card · ${round.course.replace(/ Golf.*$/, '')} ${shortDate}`
  const games = pc.games.filter(g => g.pp > 0)
  await addRows(doc, 'block-templates', [{
    id: templateId, name,
    description: `From ${round.course} ${round.date} (${card.total.score}). Week of ${pc.date}. Keys: ${pc.keysToPractice.join('; ')}`,
    target_sessions: String(Math.max(...games.map(g => g.pp))), is_default: 'false', kind: 'practice_card', created_at: stamp,
  }])
  await addRows(doc, 'block-template-drills', games.map((g, i) => {
    const drill = drills.find(d => d.name === GAME_INFO[g.key].drillName)
    if (!drill) throw new Error(`Drill "${GAME_INFO[g.key].drillName}" missing — run "setup --write" first`)
    return {
      id: randomUUID(), template_id: templateId, drill_id: drill.id, sort_order: String(i + 1),
      target_sessions: String(g.pp), target_score: g.targetScore === null ? '' : String(g.targetScore),
      target_distance: g.targetDistance,
    }
  }))

  const active = blocks.filter(b => b.status === 'active')
  for (const b of active) {
    log(`\n~ training-blocks: end "${b.name}" early (status active → ended_early)`)
    if (WRITE) { b.row.set('status', 'ended_early'); b.row.set('completed_at', stamp); await b.row.save() }
  }
  await addRows(doc, 'training-blocks', [{
    id: randomUUID(), template_id: templateId, name, target_sessions: String(Math.max(...games.map(g => g.pp))),
    status: 'active', started_at: stamp, completed_at: '', round_id: roundId,
  }])
  log(WRITE ? '\nPushed. Open the app → Today.' : '\nDry run — nothing written. Re-run with --write to apply.')
}

try {
  if (cmd === 'setup') await setup()
  else if (cmd === 'previous-scores') await previousScores()
  else if (cmd === 'push' && target) await push(target)
  else { log('Usage: push.mjs setup [--write] | previous-scores | push <round-dir> [--write]'); process.exit(1) }
} catch (e) { log(`\nError: ${e.message}`); process.exit(1) }

// HTML renderers for the digital Scoring Method scorecard and practice card.
// Self-contained pages (inline CSS), printable, light/dark aware.

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
const fmtDate = d => new Date(d + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })
const mark = m => m === 'check' ? '<span class="ok">✓</span>' : m === 'x' ? '<span class="no">✗</span>' : '<span class="unk">?</span>'

const CSS = `
:root{--chalk:#f7f5ef;--card:#fff;--ink:#1d2320;--rough:#6b716d;--line:#d9d6cc;--fairway:#1f7a4d;--stripe:#b3261e;--flag:#e8b100;--head:#1d2320}
@media (prefers-color-scheme:dark){:root{--chalk:#121614;--card:#1a1f1c;--ink:#eef0ec;--rough:#9aa19c;--line:#2e3531;--fairway:#4cc38a;--stripe:#ff7a6e;--head:#0b0e0c}}
*{box-sizing:border-box}body{margin:0;background:var(--chalk);color:var(--ink);font:15px/1.4 system-ui,-apple-system,"Segoe UI",sans-serif;padding:24px}
.wrap{max-width:1180px;margin:0 auto}
header{display:flex;flex-wrap:wrap;gap:8px 32px;align-items:baseline;margin-bottom:16px}
h1{font-size:22px;margin:0;letter-spacing:.02em}.meta{color:var(--rough)}.meta b{color:var(--ink)}
.card{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:16px;margin-bottom:16px;overflow-x:auto}
table{border-collapse:collapse;width:100%;font-variant-numeric:tabular-nums}
th,td{border:1px solid var(--line);padding:6px 4px;text-align:center;min-width:34px}
thead th{background:var(--head);color:#fff;font-weight:600}
th.row{text-align:left;white-space:nowrap;font-weight:600;background:transparent;color:var(--ink);padding-left:8px}
td.tot{font-weight:700;background:color-mix(in srgb,var(--chalk) 60%,transparent)}
.cell{display:flex;align-items:center;justify-content:center;gap:4px}
.n{font-weight:600}.sub{font-size:11px;color:var(--rough)}
.ok{color:var(--fairway);font-weight:700}.no{color:var(--stripe);font-weight:700}.unk{color:var(--rough)}
.score{font-size:18px;font-weight:700}
.under{border-radius:50%;outline:2px solid var(--fairway);outline-offset:-2px}
.bogey{outline:1.5px solid var(--rough);outline-offset:-3px}.dbl{outline:3px double var(--stripe);outline-offset:-4px}
.pen{color:var(--stripe);font-size:11px}
.grid2{display:grid;grid-template-columns:1fr 1fr;gap:16px}@media (max-width:760px){.grid2{grid-template-columns:1fr}}
h2{font-size:13px;letter-spacing:.12em;text-transform:uppercase;margin:0 0 10px;color:var(--rough)}
.pp{font-size:28px;font-weight:800;color:var(--stripe)}
.big{font-size:20px;font-weight:700}
ul{margin:6px 0 0;padding-left:18px}.notes li{color:var(--rough)}
.boxes{display:grid;grid-template-columns:repeat(10,1fr);gap:4px}
.boxes span{border:1.5px solid var(--line);border-radius:6px;height:34px}
.game{display:grid;grid-template-columns:minmax(220px,1.3fr) 2fr auto;gap:16px;align-items:center;padding:12px 0;border-top:1px solid var(--line)}
.game:first-of-type{border-top:0}.game .label{font-weight:700}.game .dist{color:var(--rough);font-size:13px}
.chips{display:flex;gap:8px}.chip{border:1px solid var(--line);border-radius:8px;padding:4px 10px;text-align:center;min-width:64px}
.chip b{display:block;font-size:18px}.chip small{color:var(--rough);font-size:11px;text-transform:uppercase;letter-spacing:.08em}
.chip.pp b{color:var(--stripe)}.dim{opacity:.45}
@media print{body{background:#fff;padding:0}.card{break-inside:avoid}}
`

function scoreClass(score, par) {
  const d = score - par
  if (d < 0) return 'under'
  if (d === 1) return 'bogey'
  if (d >= 2) return 'dbl'
  return ''
}

function nineTable(card, holes, totals, label) {
  const h = holes
  const cells = (fn, cls = '') => h.map(x => `<td class="${cls}">${fn(x)}</td>`).join('')
  const ab = (n, m, assumed) => `<div class="cell"><span class="n">${n ?? '–'}${assumed ? '<sup class="sub">*</sup>' : ''}</span>${mark(m)}</div>`
  const r1 = x => x.putts === 0 && x.shortPuttsMissed === 0 ? '–' :
    `<div class="cell">${x.shortPuttsMissed ? `<span class="no">✗${x.shortPuttsMissed > 1 ? x.shortPuttsMissed : ''}</span>` : mark(x.row1Mark)}${x.puttsMadeOver4ft ? '<span class="ok">+</span>' : ''}</div>`
  return `
<table>
  <thead><tr><th class="row" style="background:var(--head);color:#fff">${label}</th>${h.map(x => `<th>${x.hole}</th>`).join('')}<th>Tot</th><th># ✓</th><th># ✗</th></tr></thead>
  <tbody>
    <tr><th class="row">Par</th>${cells(x => x.par)}<td class="tot">${totals.par}</td><td></td><td></td></tr>
    <tr><th class="row">A · Entering scoring zone</th>${cells(x => ab(x.a, x.aMark, x.aAssumed))}<td class="tot">${totals.a ?? '–'}</td><td class="ok">${totals.aChecks}</td><td class="no">${totals.aXs}</td></tr>
    <tr><th class="row">B · Down in scoring zone</th>${cells(x => ab(x.b, x.bMark))}<td class="tot">${totals.b ?? '–'}</td><td class="ok">${totals.bChecks}</td><td class="no">${totals.bXs}${totals.bUnknown ? ` <span class="unk">(${totals.bUnknown}?)</span>` : ''}</td></tr>
    <tr><th class="row">C · Score (A+B)</th>${cells(x => `<span class="score ${scoreClass(x.score, x.par)}" style="display:inline-block;min-width:28px;padding:1px 4px">${x.score}</span>${x.penalty ? '<div class="pen">O</div>' : ''}`)}<td class="tot score">${totals.score}</td><td></td><td></td></tr>
    <tr><th class="row">1 · Putts made &lt; 4 ft</th>${cells(r1)}<td class="tot"></td><td class="ok">${totals.row1Checks}</td><td class="no">${totals.shortPuttsMissed}</td></tr>
    <tr><th class="row">2 · Total putts</th>${cells(x => `${x.putts}${x.threePutt ? '<span class="no"> ✗</span>' : ''}`)}<td class="tot">${totals.putts}</td><td></td><td class="no">${totals.threePutts}</td></tr>
  </tbody>
</table>`
}

export function renderScorecard(card) {
  const front = card.holes.slice(0, 9), back = card.holes.slice(9)
  const toPar = card.total.score - card.total.par
  const sumRow = (label, f, b, t, cls) => `<tr><td style="text-align:left">${label}</td><td>${f}</td><td>${b ?? '–'}</td><td class="${cls}"><b>${t}</b></td></tr>`
  const F = card.front, B = card.back, T = card.total
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Scorecard · ${esc(card.course)} · ${esc(card.date)}</title><style>${CSS}</style></head><body><div class="wrap">
<header><h1>The Scoring Method · Level 1 Scorecard</h1>
<div class="meta"><b>${esc(card.player)}</b> · ${esc(card.course)} · ${esc(card.tee)} tees · ${fmtDate(card.date)}</div>
<div class="meta"><b class="big">${T.score}</b> (${toPar >= 0 ? '+' : ''}${toPar}) · ${T.putts} putts</div></header>
<div class="card">${nineTable(card, front, F, 'Front')}</div>
${B ? `<div class="card">${nineTable(card, back, B, 'Back')}</div>` : ''}
<div class="grid2">
  <div class="card"><h2>Successes · # of ✓</h2><table><thead><tr><th>Row</th><th>Front</th><th>Back</th><th>Total</th></tr></thead><tbody>
    ${sumRow('A · Entered scoring zone', F.aChecks, B?.aChecks, T.aChecks, 'ok')}
    ${sumRow('B · Down in 3', F.bChecks, B?.bChecks, T.bChecks, 'ok')}
    ${sumRow('1 · Putts made &lt; 4 ft', F.row1Checks, B?.row1Checks, T.row1Checks, 'ok')}
    ${sumRow('2 · Total putts', F.putts, B?.putts, T.putts, '')}
  </tbody></table></div>
  <div class="card"><h2>Feedback · # of ✗</h2><table><thead><tr><th>Row</th><th>Front</th><th>Back</th><th>Total PP</th></tr></thead><tbody>
    ${sumRow('A · Not in scoring zone', F.aXs, B?.aXs, T.aXs, 'no')}
    ${sumRow('B · Did not get down in 3', F.bXs, B?.bXs, T.bXs, 'no')}
    ${sumRow('1 · Putts missed &lt; 4 ft', F.shortPuttsMissed, B?.shortPuttsMissed, T.shortPuttsMissed, 'no')}
    ${sumRow('2 · 3+ putts', F.threePutts, B?.threePutts, T.threePutts, 'no')}
  </tbody></table><p style="margin:10px 0 0">Purposeful practice reps (PP): <span class="pp">${card.pp}</span></p></div>
</div>
<div class="card"><h2>10 Keys · tally</h2><ul>${card.keysBroken.map(k => `<li>${k.key}. ${esc(k.label)}: <b>${k.count}</b></li>`).join('')}</ul>
${card.complete ? '' : `<p class="no">Incomplete: holes ${card.holes.filter(h => !h.aMark || !h.bMark).map(h => h.hole).join(', ')} need shots-to-100 counts.</p>`}
${card.notes?.length ? `<h2 style="margin-top:14px">Notes</h2><ul class="notes">${card.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
<p class="sub">✓ success · ✗ unsuccessful · O lost ball/penalty · + putt made over 4 ft · * assumed exactly regulation</p></div>
</div></body></html>`
}

export function renderPracticeCard(pc) {
  const games = pc.games.map(g => `
<div class="game ${g.pp === 0 ? 'dim' : ''}">
  <div><div class="label">${esc(g.label)}</div><div class="dist">Target: ${esc(g.targetDistance)} · ✓ = ${esc(g.success)}</div></div>
  <div class="boxes">${'<span></span>'.repeat(10)}</div>
  <div class="chips"><div class="chip"><small>Total</small><b>&nbsp;</b></div><div class="chip"><small>Target</small><b>${g.targetScore ?? '—'}</b></div><div class="chip pp"><small>#PP · ${g.feedbackRow}</small><b>${g.pp}</b></div></div>
</div>`).join('')
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Practice Card · week of ${esc(pc.date)}</title><style>${CSS}</style></head><body><div class="wrap">
<header><h1>The Scoring Method · Purposeful Practice Card</h1>
<div class="meta"><b>${esc(pc.player)}</b> · week of ${fmtDate(pc.date)}</div>
<div class="meta">From ${esc(pc.sourceRound.course)} · ${fmtDate(pc.sourceRound.date)} · ${pc.sourceRound.score}</div></header>
<div class="card"><p class="sub" style="margin-top:0">Each game = 10 balls, one at a time with your full routine. #PP = how many games to play before your next round. Target = your best + 1 (blank = first session sets your baseline).</p>${games}
<p style="margin:12px 0 0">Total games this week: <span class="pp">${pc.totalPP}</span></p></div>
<div class="grid2">
  <div class="card"><h2>Specific keys to practice</h2><ol>${pc.keysToPractice.map(k => `<li>${esc(k)}</li>`).join('')}</ol></div>
  <div class="card"><h2>Train hard, play easy</h2><p class="sub">Commitment level this week: ______</p>${pc.notes?.length ? `<ul class="notes">${pc.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}</div>
</div></div></body></html>`
}

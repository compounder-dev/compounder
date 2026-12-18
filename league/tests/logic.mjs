import assert from 'node:assert/strict'
import * as g from '../cache/modules/game.js'
let state = g.initial()
const all = Object.keys(g.tape.series)
assert.equal(g.catalog.length, 34)
assert.equal(new Set(g.catalog.map((c) => c.id)).size, g.catalog.length)
for (const x of g.catalog)
  for (const m of x.marks || []) assert(g.isDate(m.date) && g.okUrl(m.source) && m.value > 0)
for (const x of all)
  assert(
    g.tape.series[x].length === g.tape.days.length &&
      g.tape.series[x].every((a) => a.length === 2 && a.every((v) => v > 0)),
  )
let seed = 41375
function random() {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
  return seed / 4294967296
}
function randomPick(items) {
  return items[Math.floor(random() * items.length)]
}
for (let board of g.boards.filter((r) => !r.live)) {
  const entries = g.universe(board)
  assert(entries.length >= 15)
  assert(g.tape.days.includes(board.to) && g.tape.days.includes(board.from))
  assert(
    g
      .newMatch('practice', board.id)
      .funds.slice(1)
      .every((f) => g.validFund(f, board.id)),
  )
  for (let run = 0; run < 45; run++) {
    const n = run % 2 === 0 ? 3 : 2
    let m = g.newMatch(run % 3 === 0 ? 'blind' : 'snake', board.id, ['A', 'B', 'C'].slice(0, n))
    assert.throws(() => g.rank(m, board.from, state))
    const order = []
    for (let i = 0; i < n * 5; i++) {
      const seat = g.activeSeat(m)
      order.push(seat)
      let id = randomPick(entries.filter((c) => g.canAdd(m, seat, c.id))).id
      m = g.toggle(m, seat, id)
      if (m.mode === 'blind' && m.funds[seat].ids.length === 5) {
        m = g.edit(m, seat, { lead: Math.floor(random() * 6) - 1 })
        m = g.lock(m, seat, state)
      }
    }
    if (m.mode === 'snake') {
      assert.equal(new Set(m.funds.flatMap((f) => f.ids)).size, 5 * n)
      assert.deepEqual(
        order,
        n === 3 ? [0, 1, 2, 2, 1, 0, 0, 1, 2, 2, 1, 0, 0, 1, 2] : [0, 1, 1, 0, 0, 1, 1, 0, 0, 1],
      )
    }
    assert(g.done(m))
    assert.throws(() => g.toggle(m, 0, m.funds[0].ids[0]))
    const frames = g.film(m, state),
      first = frames[0],
      last = frames.at(-1)
    assert(first.standings.every((r) => r.value === g.capital && r.place === 1))
    assert(last.standings[0].value >= last.standings[1].value)
    const [lead, second] = last.standings
    assert.equal(
      g.difference(lead.parts, second.parts).reduce((a, p) => a + p.delta, 0),
      lead.value - second.value,
    )
    let moment = g.turningPoint(frames)
    if (moment) {
      const ix = frames.findIndex((f) => f.day === moment.day)
      assert(frames.slice(ix).every((v) => v.standings[0].seat === lead.seat && v.standings[1].place > 1))
    }
    let swap = g.makeSwap(m, lead.seat, 'guest')
    assert.throws(() => g.lock(swap, 0, state))
    const alternative = entries.find((c) => !swap.funds[1].ids.includes(c.id))
    swap = g.replace(swap, 0, 2, alternative.id)
    swap = g.lock(swap, 0, state)
    const [a, b] = g.rank(swap, board.to, state)
    assert.equal(a.value - b.value, a.parts[2].value - b.parts[2].value)
  }
  console.log('45 simulated matches ·', board.title, '·', entries.length, 'choices')
}
let custom = g.makePitch(
  state,
  'Test Studio',
  'Chips for the edge',
  80,
  '2026-12-02',
  'https://example.org/round1',
  'Mia',
)
state.pitches.push(custom)
assert(g.universe(g.board('today'), state.pitches).some((c) => c.name === 'Test Studio'))
assert(!g.universe(g.board('boom'), state.pitches).some((c) => c.id === custom.id))
const ids = ['NVDA', 'PLTR', 'TSLA', 'AMD', custom.id]
let m = g.newMatch('season', 'today', ['Ali', 'Sam'])
for (let i = 0; i < 2; i++) {
  for (const id of ids) m = g.toggle(m, i, id, state.pitches)
  m = g.lock(m, i, state)
}
assert(g.rank(m, g.current, state).every((x) => x.value === 1e6 && x.place === 1))
state = g.addMark(state, custom, 120, '2026-12-07', 'https://example.org/round2', 'Ali')
assert(g.rank(m, g.current, state).every((x) => x.value === 1.1e6 && x.place === 1))
for (const ratio of [0, NaN, Infinity, -500])
  assert.throws(() => g.addMark(state, custom, ratio, '2026-12-10', 'https://example.org/round3', 'Sam'))
for (const d of ['2031-06-15', '2026-12-06', '2026-12-07', '2026-13-16'])
  assert.throws(() => g.addMark(state, custom, 120, d, 'https://example.org/round3', 'Sam'))
for (const url of ['javascript:alert(1)', 'http://example.org', 'https://example.org/round2'])
  assert.throws(() => g.addMark(state, custom, 113, '2026-12-12', url, 'Sam'))
assert.equal(g.mark(g.getCompany('ANTH'), '2025-12-31').value, 183000)
assert.equal(g.mark(g.getCompany('ANTH'), '2026-06-30').value, 965000)
assert.equal(g.mark(g.getCompany('ELVN'), '2026-11-30').value, 11000)
assert.equal(g.tradable(g.getCompany('ANTH'), g.board('today')), false)
assert.equal(g.tradable(g.getCompany('EKA'), g.board('boom')), false)
console.log('Private pitch, timing, equal entry, mark updates, tie and date checks passed')

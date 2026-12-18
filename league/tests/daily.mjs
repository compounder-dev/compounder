import assert from 'node:assert/strict'
import * as g from '../cache/modules/game.js'
import * as f from '../cache/modules/five.js'
import * as daily from '../cache/modules/day.js'
import * as ops from '../cache/modules/operator.js'
import * as deal from '../cache/modules/deals.js'
import * as club from '../cache/modules/club.js'
import * as mem from '../cache/modules/memory.js'
import * as wallet from '../cache/modules/assets.js'
import * as routes from '../cache/modules/quote.js'
import { readChart } from '../api/market.mjs'
import { statements } from '../api/earnings.mjs'

const time = Date.parse,
  day = '2026-12-17',
  now = time('2026-12-17T12:00Z')
const sample = (...days) => ({ days, through: days.at(-1), series: {} })
const SPY = sample('2026-12-16')
assert.equal(g.isoDay(time('2026-12-17T21:59:59Z')), day)
assert.equal(g.isoDay(time('2026-12-17T22:00Z')), '2026-12-18')
assert(daily.marketReady(SPY, now))
assert(!daily.marketReady(sample('2026-12-15'), now))
assert(!daily.marketReady(sample('2026-12-17'), now))
assert.equal(daily.sessionStart(SPY, time(day + 'T14:29Z')), SPY.through)
assert.equal(daily.sessionStart(SPY, time(day + 'T14:30Z')), day)
assert.equal(daily.sessionStart(sample('2027-06-02'), time('2027-06-03T13:30Z')), '2027-06-03')
assert.equal(daily.sessionStart(sample('2026-12-24'), time('2026-12-25T15:30Z')), '2026-12-24')
assert(daily.marketReady(sample('2026-12-24'), time('2026-12-28T12:00Z')))
assert(daily.marketReady(sample('2026-12-23'), time('2026-12-24T18:19Z')))
assert(daily.marketReady(sample('2026-12-24'), time('2026-12-24T18:20Z')))
assert(!daily.marketReady(SPY, time(day + 'T21:20Z')))
assert(daily.marketReady(sample(day), time(day + 'T21:20Z')))
assert(daily.marketReady(sample('2027-03-25'), time('2027-03-29T10:00Z')))
assert(daily.marketReady(sample('2028-11-24'), time('2028-11-26T10:00Z')))
const stamps = Array.from({ length: 24 }, (_, i) => time('2026-12-01T16:00Z') / 1000 + i * 86400)
const chart = {
  chart: {
    result: [
      {
        meta: { symbol: 'AMD', currency: 'USD' },
        timestamp: stamps,
        indicators: {
          quote: [{ close: stamps.map(() => 100) }],
          adjclose: [{ adjclose: stamps.map(() => 90) }],
        },
      },
    ],
  },
}
assert(!readChart(chart, 'AMD', time('2026-12-24T18:19Z')).days['2026-12-24'])
assert.deepEqual(readChart(chart, 'AMD', time('2026-12-24T18:20Z')).days['2026-12-24'], [90, 100])
assert.throws(() => readChart(chart, 'NVDA', now))
const book = { moves: [] }
function history(n) {
  const series = Object.fromEntries(
    [...daily.firstFive, 'MSFT'].map((id) => [
      id,
      [100, id === 'AMD' ? 95 : id === 'MSFT' ? 110 : 100, id === 'AMD' ? 100 : 110]
        .slice(0, n)
        .map((x) => [x, x]),
    ]),
  )
  return { ...sample(...['2026-12-16', day, '2026-12-18'].slice(0, n)), series }
}
const take = { hold: false, out: 'AMD', into: 'MSFT', reason: 'I want software exposure.' }
const swap = daily.recordDaily(book, history(1), take, now)
const hold = daily.recordDaily(book, history(1), { ...take, hold: true }, now)
assert.throws(() => daily.recordDaily(swap, history(1), take, now))
assert.throws(() => daily.recordDaily(book, history(1), { ...take, into: 'ANTH' }, now))
const resolved = time(day + 'T21:26Z')
const done = daily.latestBook(swap, history(2), resolved)
const stayed = daily.latestBook(hold, history(2), resolved)
assert.equal(done.moves[0].gain, 20000)
assert.equal(done.moves[0].edge, 30000)
assert.equal(stayed.moves[0].edge, -30000)
assert.equal(stayed.moves[0].gain, -10000)
assert.deepEqual(daily.latestBook(done, history(3), resolved + 1), done)
assert.equal(daily.bank(done), 1020000)
const later = daily.recordDaily(book, history(1), take, time(day + 'T15:00Z'))
assert(!daily.latestBook(later, history(2), resolved).moves[0].to)
assert.equal(daily.latestBook(later, history(3), resolved + 86400000).moves[0].from, day)
assert.equal(mem.decisions(swap, resolved).count, 0)
assert.equal(mem.decisions(done, resolved - 1).count, 0)
assert.equal(mem.decisions(done, resolved).wins, 1)
assert.equal(mem.decisions(stayed, resolved).groups[0].key, 40)
const experience = mem.decisions(
  {
    moves: [
      done.moves[0],
      { ...done.moves[0], edge: -1000, at: now + 86400000, resolvedAt: resolved + 86400000 },
    ],
  },
  resolved + 86400001,
)
assert(experience.engine)
assert.equal(experience.groups[0].support, 2)
assert(experience.groups[0].weighted < 0.5)
assert.equal(
  mem.decisions(
    {
      moves: [
        { ...done.moves[0], edge: 0 },
        { ...done.moves[0], at: resolved },
      ],
    },
    resolved,
  ).count,
  0,
)

const deck = f.makeRun(day)
let log
for (let i = 0; i < 5; i++) {
  const pair = deck[i]
  const ids = pair.ids.slice().sort((x, y) => f.result(x, pair).gain - f.result(y, pair).gain)
  log = f.updateLog(log, { day, kind: 'pick', index: i, pick: ids[i < 2 ? 0 : 1] }, now + 2 * i)
  if (i === 0) {
    log = f.updateLog(log, { day, kind: 'steal', index: 1 }, now + 1)
    assert.throws(() => f.updateLog(log, { day, kind: 'steal', index: 1 }, now + 1))
  }
}
assert(!log.past.length)
log = f.updateLog(log, { day, kind: 'finish', index: 5 }, now + 10)
assert.throws(() => f.updateLog(log, { day, kind: 'finish', index: 5 }, now + 11))
assert.equal(f.tally(log.active).wins, 4)
assert.equal(mem.replayMemory(log.past, now + 9).count, 0)
const recall = mem.replayMemory([...log.past, ...log.past], now + 11)
assert(recall.engine)
assert.equal(recall.count, 5)
assert.equal(recall.wins, 3)
assert(recall.practice > 0)
assert(f.makeRun(day, recall.practice, recall.weak.miss.id)[0].ids.includes(recall.weak.miss.id))
assert.deepEqual(f.makeRun(day, 0, recall.weak.miss.id), deck)
assert(
  f
    .makeRun(day, recall.practice)
    .some((pair) => pair.ids.includes(recall.weak.miss.id) && pair.from !== recall.weak.miss.duel.from),
)
assert.equal(mem.replayMemory([{ ...log.active, pickedAt: undefined }], now + 11).count, 0)
for (let i = 0; i < 600; i++) {
  const date = g.isoDay(now + i * 86400000)
  const pairs = f.makeRun(date)
  assert.deepEqual(f.makeRun(date), pairs)
  assert.equal(pairs.length, 5)
  assert.equal(pairs.filter((p) => p.private).length, 1)
  assert.equal(new Set(pairs.flatMap((p) => p.ids)).size, 10)
  for (const p of pairs)
    for (const id of p.ids) {
      assert(p.from < p.to && p.to <= '2026-12-15')
      assert(Number.isFinite(f.result(id, p).gain))
    }
}
console.log('Daily Five, original choices, RecursiveDB evidence timing and US trading days passed.')

const first = { id: 'AMD', day, choice: 0, round: 0 }
const skip = ops.decide([], undefined, { ...first, pass: true }, now)
assert.equal(skip.deals.length, 0)
assert.throws(() => ops.decide(skip.deals, skip.stage, first, now))
const accepted = ops.decide(skip.deals, skip.stage, { ...first, choice: 1 }, now)
assert.equal(accepted.deals[0].choice, 1)
assert.throws(() => ops.decide(accepted.deals, accepted.stage, first, now))
assert.equal(ops.decide([], { day, index: 2 }, { ...first, choice: 2, pass: true }, now).deals[0].choice, 3)
const outcomes = ops.scorePlan(accepted.deals[0])
assert(outcomes.move.sales > 100 && outcomes.move.after < outcomes.move.before)
assert.equal(outcomes.best, outcomes.options[2])
assert.equal(
  ops.runNumbers({ sales: 100, cost: 95, expenses: 2 }, { discount: 10, volume: 21 }).needed,
  Infinity,
)
for (const id of ops.companies) {
  const report = ops.earnings[id]
  assert.match(report.source, /^https:\/\//)
  for (const r of report.rows) {
    const flat = ops.runNumbers(r, ops.keep)
    assert(Math.abs(flat.before - (r.profit / r.sales) * 100) < 0.2)
    assert.equal(flat.gap, 0)
  }
  for (let i = 0; i < 30; i++) {
    const offers = ops.proposals(id, day, i)
    assert.equal(offers.length, 3)
    assert.equal(new Set(offers.map((item) => item.volume)).size, 3)
    assert(offers.every((v) => v.discount > 0 && v.volume > 0))
  }
}
const lines = {
  OperatingRevenue: 100,
  GrossProfit: 63,
  CostOfRevenue: 37,
  OperatingIncome: 46,
  OperatingExpense: 17,
}
const raw = {
  timeseries: {
    result: Object.entries(lines).map(([k, v]) => ({
      meta: { type: ['quarterly' + k], symbol: ['AMD'] },
      ['quarterly' + k]: [
        {
          periodType: '3M',
          currencyCode: 'USD',
          asOfDate: '2026-09-30',
          reportedValue: { raw: v * 1000000 },
        },
      ],
    })),
  },
}
assert.equal(statements(raw, 'AMD', now).rows[0].profit, 46)
assert.throws(() => statements(raw, 'AMD', time('2026-08-01')))
assert.throws(() => statements(raw, 'NVDA', now))
raw.timeseries.result[0].quarterlyOperatingRevenue[0].reportedValue.raw *= 2
assert.throws(() => statements(raw, 'AMD', now))
const group = club.newClub()
for (let i = 0; i < 26; i++)
  assert.equal(
    club.register(group, { id: 'p' + i, name: 'Test ' + i, host: i === 0, epoch: 0, emailHash: 'h' + i }),
    i,
  )
assert.throws(() => club.register(group, { id: 'overflow', name: 'Overflow', host: false }))
assert.throws(() => club.register(group, { id: 'duplicate', name: 'Host', host: true }))
const view = (seat) => club.visible(group, seat, now)
assert.equal(view(1).names.length, 26)
assert(!JSON.stringify(view(1)).includes('emailHash'))
for (const d of deal.deals) {
  const company = g.getCompany(d.id)
  assert(d.min < d.max && company.marks.at(-1).value >= d.min && company.marks.at(-1).value <= d.max)
  assert(deal.priceAt(d, 0) >= d.min && deal.priceAt(d, 1000) <= d.max)
}
const offer = { action: 'offer', id: deal.pitch(day).id, day, value: deal.priceAt(deal.pitch(day), 500) }
club.apply(group, 0, offer, undefined, now)
assert.throws(() => club.apply(group, 0, offer, undefined, now))
assert.deepEqual(view(1).dealPrices, [])
club.apply(group, 1, offer, undefined, now)
assert.equal(view(1).dealPrices.length, 2)
club.apply(group, 0, { ...first, action: 'operate' }, undefined, now)
assert.deepEqual(view(1).operators, [])
club.apply(group, 1, { ...first, action: 'operate' }, undefined, now)
assert.equal(view(1).operators.length, 2)
club.apply(group, 0, { action: 'daily', through: SPY.through, ...take }, history(1), now)
assert(!view(1).peers[0].last)
club.apply(group, 1, { action: 'daily', through: SPY.through, ...take, hold: true }, history(1), now)
assert.equal(view(1).peers[0].last.lineup[2], 'MSFT')
const startup = {
  action: 'pitch',
  name: 'Test Photonics',
  blurb: 'Testing optical links.',
  source: 'https://example.org/round/1',
  date: '2025-01-01',
  value: 45,
}
const id = club.apply(group, 4, startup)
assert.equal(view(0).pitches[0].id, id)
assert.throws(() => club.apply(group, 1, startup))
const report = {
  action: 'report',
  id,
  value: 60,
  date: '2025-06-12',
  source: 'https://example.org/round/2',
}
club.apply(group, 1, report)
assert.equal(view(3).reports[id][0].value, 60)
assert.throws(() => club.apply(group, 2, report))
assert.throws(() => club.apply(group, 2, { ...report, id: 'ANTH' }))
assert(!g.tradable(g.getCompany('ANTH'), g.board('today')))
const round = club.apply(group, 2, { action: 'start', board: 'boom', mode: 'blind', rivals: [3] })
const lock = {
  action: 'lock',
  round,
  team: 'Software',
  lead: -1,
  note: 'Testing',
  ids: [...daily.firstFive],
}
club.apply(group, 2, lock)
assert.deepEqual(view(3).games[0].funds[0].ids, [])
assert.equal(view(4).games.length, 0)
club.apply(group, 3, lock)
assert.equal(view(3).games[0].funds[0].ids.length, 5)
console.log('Offers, operating math, financial statements, private rounds and 26 league seats passed.')

assert.equal(wallet.inputs('NVDA', 'buy', '250').base, '250000000')
const token = wallet.assets.NVDA
assert.equal(wallet.inputs('NVDA', 'sell', '1').base, '1' + '0'.repeat(token.decimals))
for (const amount of ['0', '-0.1', '1e3', '0.0000001', ' 30', 'Infinity', ''])
  assert.throws(() => wallet.inputs('AMD', 'buy', amount))
assert.throws(() => wallet.inputs('ANTH', 'buy', '2'))
assert.throws(() => wallet.inputs('NVDA', 'transfer', '12'))
const candidate = {
  symbol: 'NVDAx',
  isin: token.isin,
  isTradingHalted: false,
  deployments: [{ network: 'Solana', address: 'svm:' + token.mint }],
}
const factor = { currentMultiplier: 1 }
assert.equal(routes.checkBacked('NVDA', [candidate], factor), 1)
for (const diff of [
  { isin: 'mismatch' },
  { isTradingHalted: true },
  { deployments: [] },
  { symbol: 'NVDAX' },
])
  assert.throws(() => routes.checkBacked('NVDA', [{ ...candidate, ...diff }], factor))
assert.throws(() => routes.checkBacked('NVDA', [candidate], { currentMultiplier: 0 }))
const input = wallet.inputs('NVDA', 'buy', '250')
const q = {
  inputMint: input.inputMint,
  outputMint: input.outputMint,
  inAmount: input.base,
  swapMode: 'ExactIn',
  slippageBps: 50,
  outAmount: '200000000',
  otherAmountThreshold: '199000000',
  routePlan: [{ swapInfo: { label: 'Example' } }],
  priceImpactPct: '0.002',
}
const verify = (o) => routes.checkRoute(o, input.inputMint, input.outputMint, input.base)
assert.equal(verify(q), q)
for (const incorrect of [
  { transaction: 'unexpected' },
  { outputMint: input.inputMint },
  { inAmount: '3' },
  { swapMode: 'ExactOut' },
  { slippageBps: 51 },
  { otherAmountThreshold: '1000' },
  { routePlan: [] },
])
  assert.throws(() => verify({ ...q, ...incorrect }))
const preview = (amount, t = Date.now()) => routes.combine(input, 1, q, { outAmount: amount }, t)
assert(routes.stillValid(preview('249000000')))
assert(!routes.stillValid(preview('230000000')))
assert(!routes.stillValid(preview('249000000', Date.now() - 41000)))
console.log('Token units, issuer identity, route limits, round trip and expiry checks passed.')

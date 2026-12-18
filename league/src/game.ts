import rawAssets from '../data/companies.json'
import prices from '../data/prices.json'

export type Mark = { date: string; value: number; source: string; kind: string; author?: string }
export type Company = {
  id: string
  name: string
  sector: string
  blurb: string
  angle: string
  icon: string
  bg: string
  fg: string
  marks?: Mark[]
  listed?: string
  listing?: string
  quote?: string
  author?: string
  added?: string
}
export type Board = {
  id: string
  title: string
  short: string
  from: string
  to: string
  theme: string
  live?: boolean
}
export type Manager = { name: string; team: string; house?: boolean }
export type Portfolio = { ids: string[]; lead: number; locked: number; note: string }
export type Mode = 'practice' | 'blind' | 'snake' | 'swap' | 'season'
export type Match = {
  v: 1
  id: string
  mode: Mode
  board: string
  people: Manager[]
  funds: Portfolio[]
  created: number
  hosted?: boolean
  base?: number
  opening?: Record<string, number>
  basis?: Record<string, number>
  opened?: string
  parent?: string
  incoming?: boolean
  comparison?: string
  replyKind?: 'swap' | 'duel'
}
export type LocalData = {
  stage?: import('./operator').OfferStage
  deals?: import('./operator').Contract[]
  offers?: import('./deals').Offer[]
  runs?: import('./five').Runs
  daily?: import('./day').DailyBook
  v: 1
  me: string
  names: string[]
  club: string
  active: Match
  records: Match[]
  pitches: Company[]
  reports: Record<string, Mark[]>
  quotes: QuoteSheet[]
  pinned: string[]
  recent?: string
}
export type QuoteSheet = { date: string; prices: Record<string, number>; factors: Record<string, number> }
export type History = { days: string[]; series: Record<string, number[][]>; through: string }
export const tape: History = prices
export const catalog: Company[] = rawAssets
export const capital = 1_000_000,
  count = 5,
  ticket = capital / count,
  current = tape.through
export const isoDay = (ms = Date.now()) => new Date(ms + 7200000).toISOString().slice(0, 10)
export const readable = (date: string, year = false) =>
  new Date(date + 'T12:00Z').toLocaleDateString('en-GB', {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'short',
    ...(year ? { year: 'numeric' } : {}),
  })
export const idNew = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(8)), (n) => n.toString(16).padStart(2, '0')).join('')
import rounds from '../data/boards.json'
export const boards: Board[] = [
  ...rounds,
  {
    id: 'today',
    title: 'Ongoing league',
    short: 'From today',
    from: current,
    to: current,
    theme: 'Bring your own startups. Grow the same fund across new reports and market closes.',
    live: true,
  },
]
export function board(id: string) {
  const b = boards.find((x) => x.id === id)
  if (!b) throw Error('Choose a round.')
  return b
}
export function getCompany(id: string, added: Company[] = []) {
  const c = catalog.find((c) => c.id === id) || added.find((c) => c.id === id)
  if (!c) throw Error('Missing company.')
  return c
}
export function okUrl(v: string) {
  try {
    const u = new URL(v)
    return (
      typeof v === 'string' &&
      v.length <= 400 &&
      u.protocol === 'https:' &&
      !u.password &&
      !u.username &&
      u.hostname.includes('.') &&
      v.startsWith('https://')
    )
  } catch {
    return false
  }
}
export const isDate = (v: string) =>
  typeof v === 'string' &&
  /^20\d\d-\d\d-\d\d$/.test(v) &&
  Number.isFinite(Date.parse(v)) &&
  new Date(v).toISOString().startsWith(v)
export function usd(n: number, digits = 0) {
  return (
    (n < 0 ? '−' : '') +
    '$' +
    Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })
  )
}
export const sign = (n: number) => (Math.round(n) > 0 ? '+' + usd(n) : usd(n))
export const pct = (n: number, d = 1) =>
  (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n * 100).toFixed(d) + '%'
export function valuation(n: number) {
  return '$' + (n >= 1000 ? +(n / 1000).toFixed(3) + 'B' : +n.toFixed(3) + 'M')
}
export const compact = (n: number) =>
  n >= 1e6 ? '$' + +(n / 1e6).toFixed(2) + 'M' : n >= 1e3 ? '$' + +(n / 1e3).toFixed(1) + 'K' : usd(n)
const index = new Map(tape.days.map((s, i) => [s, i]))
function tradeIx(d: string) {
  if (index.has(d)) return index.get(d)!
  let lo = 0,
    hi = tape.days.length
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (tape.days[mid] <= d) lo = mid + 1
    else hi = mid
  }
  if (lo === 0) throw Error('That date is outside the board.')
  return lo - 1
}
export function quote(id: string, d: string, adj = true) {
  const p = tape.series[id]?.[tradeIx(d)]?.[adj ? 0 : 1]
  if (!(p > 0)) throw Error('No entry price for ' + id)
  return p
}
export function mark(c: Company, date: string, extra: Mark[] = []) {
  return [...(c.marks || []), ...extra]
    .filter((m) => m.date <= date)
    .sort((a, b) => b.date.localeCompare(a.date))[0]
}
export const tradable = (c: Company, b: Board) =>
  c.author && !b.live
    ? false
    : c.marks
      ? Boolean(mark(c, b.live ? isoDay() : b.from)) && (!c.listed || b.to < c.listed)
      : !!tape.series[c.id]
export function universe(b: Board, extra: Company[] = []) {
  const order = [
    'ANTH',
    'NVDA',
    'LOVE',
    'AMD',
    'TSLA',
    'ELVN',
    'PLTR',
    'REPL',
    'RKLB',
    'MERI',
    'DECA',
    'MU',
    'HRVY',
    'OPEN',
    'AVGO',
    'TYME',
    'TSM',
    'ASML',
    'GOOGL',
    'VERC',
    'META',
    'SPOT',
    'MSFT',
    'AMZN',
    'CEG',
    'NFLX',
    'COST',
    'COIN',
    'GLD',
  ]
  const position = (id: string) => (order.includes(id) ? order.indexOf(id) : 500)
  const list = catalog.filter((c) => tradable(c, b)).sort((a, b) => position(a.id) - position(b.id))
  return b.live ? [...extra, ...list] : list
}
export function currentValue(c: Company, s: Pick<LocalData, 'reports' | 'quotes'>) {
  if (c.marks) return mark(c, isoDay(), s.reports[c.id])!.value
  const q = s.quotes[s.quotes.length - 1]
  return q?.prices[c.id] ?? quote(c.id, current, false)
}
export function entryValue(c: Company, b: Board, s: LocalData) {
  if (b.live) return currentValue(c, s)
  return c.marks ? mark(c, b.from)!.value : quote(c.id, b.from, false)
}
export const displayPrice = (c: Company, v: number) => (c.marks ? valuation(v) : usd(v, 2))
export function manager(name: string, team = '', house = false): Manager {
  return { name, team, house }
}
export const emptyFund = (): Portfolio => ({ ids: [], lead: -1, locked: 0, note: '' })
export function fixture(ids: string[]): Portfolio {
  return { ids, lead: -1, locked: 1, note: '' }
}
export function newMatch(mode: Mode, which = 'boom', names = ['You', 'Friend 1', 'Friend 2']): Match {
  if (which === 'today') mode = 'season'
  const people = names.map((n) => manager(n))
  if (mode === 'practice')
    people.splice(
      1,
      people.length - 1,
      manager('Silicon', 'Chipmakers', true),
      manager('Orbit', 'Frontier', true),
    )
  const funds = people.map(emptyFund)
  if (mode === 'practice') {
    funds[1] = fixture(['NVDA', 'AMD', 'TSM', 'AVGO', 'ASML'])
    funds[2] = fixture(
      ['TSLA', 'RKLB', 'PLTR', 'ANTH', 'HRVY'].map((id) =>
        tradable(getCompany(id), board(which)) ? id : 'COIN',
      ),
    )
  }
  return { id: idNew(), v: 1, mode, board: which, people, funds, created: Date.now() }
}
export const initial = (): LocalData => ({
  v: 1,
  me: 'You',
  names: ['You', 'Friend 1', 'Friend 2'],
  club: 'Friends',
  active: newMatch('practice'),
  records: [],
  pitches: [],
  reports: {},
  quotes: [],
  pinned: [],
})
export const totalPicks = (m: Match) => m.funds.reduce((n, f) => n + f.ids.length, 0)
export function snakeTurn(m: Match) {
  const n = m.people.length,
    x = totalPicks(m)
  return x === count * n ? -1 : Math.floor(x / n) % 2 === 0 ? x % n : n - 1 - (x % n)
}
export const activeSeat = (m: Match) =>
  m.mode === 'snake' ? snakeTurn(m) : m.funds.findIndex((f) => !f.locked)
export const done = (m: Match) => m.funds.length > 0 && m.funds.every((f) => f.locked > 0)
export function stake(f: Portfolio, i: number) {
  return f.lead === -1 ? ticket : f.lead === i ? 400000 : 150000
}
export const fundName = (p: Manager) => p.team || p.name
export function canAdd(m: Match, seat: number, id: string, extra: Company[] = []) {
  const f = m.funds[seat]
  if (!f || f.locked || m.mode === 'swap' || !tradable(getCompany(id, extra), board(m.board))) return false
  if (m.mode === 'snake' && (snakeTurn(m) !== seat || m.funds.some((q) => q.ids.includes(id)))) return false
  return !f.ids.includes(id) && f.ids.length < count
}
export function toggle(m: Match, seat: number, id: string, extra: Company[] = []): Match {
  const f = m.funds[seat]
  if (!f || f.locked || m.mode === 'swap') throw Error('This fund is locked.')
  let ids: string[],
    lead = f.lead
  if (f.ids.includes(id) && m.mode !== 'snake') {
    const prior = f.ids[lead]
    ids = f.ids.filter((x) => x !== id)
    lead = ids.length === count ? ids.indexOf(prior) : -1
  } else {
    if (!canAdd(m, seat, id, extra)) throw Error('That pick is no longer available.')
    ids = [...f.ids, id]
  }
  const locked = ids.length === count && m.mode === 'snake' ? Date.now() : 0
  return edit(m, seat, { ids, lead, locked })
}
export function edit(m: Match, seat: number, payload: Partial<Portfolio>): Match {
  if (m.funds[seat].locked) throw Error('This fund is locked.')
  return { ...m, funds: m.funds.map((f, i) => (i === seat ? { ...f, ...payload } : f)) }
}
export function makeSwap(m: Match, seat: number, challenger: string): Match {
  if (!m.funds[seat]?.locked || m.board === 'today') throw Error('Finish a replay first.')
  const base = m.funds[seat],
    host = { ...m.people[seat] }
  if (host.name === 'You') host.name = 'Original'
  const next = newMatch('swap', m.board, [challenger, host.name])
  next.people[1] = host
  next.funds = [
    { ...base, ids: [...base.ids], locked: 0, note: '' },
    { ...base, ids: [...base.ids] },
  ]
  next.parent = m.id
  return next
}
export function replace(m: Match, seat: number, slot: number, id: string): Match {
  if (m.mode !== 'swap' || seat !== 0 || !Number.isInteger(slot) || slot < 0 || slot >= count)
    throw Error('Pick the company to replace.')
  const ids = [...m.funds[1].ids]
  if (ids.includes(id) || !tradable(getCompany(id), board(m.board)))
    throw Error('Pick a different company.')
  ids[slot] = id
  return edit(m, 0, { ids })
}
export function lock(m: Match, seat: number, s: LocalData) {
  const f = m.funds[seat]
  if (!validFund(f, m.board, s.pitches) || f.locked) throw Error('Choose five different companies first.')
  if (
    m.mode === 'swap' &&
    (f.ids.filter((x, i) => x !== m.funds[1].ids[i]).length !== 1 || f.lead !== m.funds[1].lead)
  )
    throw Error('Make exactly one swap.')
  const next = edit(m, seat, { locked: Date.now() })
  if (next.mode === 'season' && done(next)) {
    next.opened = s.quotes.at(-1)?.date || current
    next.basis = { ...s.quotes.at(-1)?.factors }
    next.opening = Object.fromEntries(
      [...new Set(next.funds.flatMap((f) => f.ids))].map((id) => [
        id,
        currentValue(getCompany(id, s.pitches), s),
      ]),
    )
  }
  return next
}
export function validFund(f: Portfolio, b: string, extra: Company[] = []) {
  if (
    !f ||
    !Array.isArray(f.ids) ||
    f.ids.length !== count ||
    new Set(f.ids).size !== count ||
    !Number.isInteger(f.lead) ||
    f.lead < -1 ||
    f.lead >= count ||
    typeof f.note !== 'string' ||
    f.note.length > 96
  )
    return false
  const universeIds = new Set(universe(board(b), extra).map((c) => c.id))
  return f.ids.every((x) => universeIds.has(x))
}
export function daysFor(m: Match) {
  const b = board(m.board)
  if (b.live) return [current]
  return tape.days.slice(tradeIx(b.from), tradeIx(b.to) + 1)
}
export type Holding = { id: string; initial: number; value: number; gain: number; ratio: number }
export function valueAt(m: Match, f: Portfolio, date: string, s: LocalData) {
  const b = board(m.board)
  return f.ids.map((id, i) => {
    const c = getCompany(id, s.pitches)
    let factor = 1
    if (b.live) {
      const start = m.opening?.[id]
      if (start)
        factor = c.marks
          ? currentValue(c, s) / start
          : (s.quotes.at(-1)?.factors[id] ?? 1) / (m.basis?.[id] ?? 1)
    } else if (c.marks) factor = mark(c, date)!.value / mark(c, b.from)!.value
    else factor = quote(id, date) / quote(id, b.from)
    const initial = stake(f, i),
      value = Math.round(initial * factor)
    return { id, initial, value, gain: value - initial, ratio: factor - 1 }
  })
}
export function rank(m: Match, day: string, s: LocalData) {
  if (!done(m)) throw Error('The lineups are still private.')
  const rows = m.funds
    .map((f, i) => {
      const parts = valueAt(m, f, day, s)
      const value = parts.reduce((n, p) => n + p.value, 0)
      return {
        seat: i,
        name: fundName(m.people[i]),
        house: !!m.people[i].house,
        value,
        gain: value - capital,
        parts,
        place: 0,
      }
    })
    .sort((a, b) => b.value - a.value || a.seat - b.seat)
  rows.forEach((row, i) => (row.place = rows.findIndex((r) => r.value === row.value) + 1))
  return rows
}
export function film(m: Match, s: LocalData) {
  return daysFor(m).map((day) => ({ day, standings: rank(m, day, s) }))
}
export type Shot = ReturnType<typeof film>[number]
export function difference(a: Holding[], b: Holding[]) {
  const ids = [...new Set(a.concat(b).map((v) => v.id))]
  return ids
    .map((id) => ({
      id,
      delta: (a.find((v) => v.id === id)?.gain || 0) - (b.find((v) => v.id === id)?.gain || 0),
    }))
    .sort((x, y) => y.delta - x.delta)
}
export function turningPoint(shots: Shot[]) {
  const winner = shots.at(-1)!.standings[0]
  if (shots.length === 1 || shots.at(-1)!.standings[1]?.place === 1) return null
  for (let i = shots.length - 2; i >= 0; i--) {
    const before = shots[i].standings
    if (before[0].seat !== winner.seat || before[1]?.place === 1) {
      const after = shots[i + 1].standings
      const rival = before.find((r) => r.seat !== winner.seat)!
      const momentum = (seat: number) =>
        after
          .find((r) => r.seat === seat)!
          .parts.map((v, j) => ({
            ...v,
            gain: v.value - before.find((r) => r.seat === seat)!.parts[j].value,
          }))
      return {
        day: shots[i + 1].day,
        lead: winner.seat,
        rival: rival.seat,
        ...difference(momentum(winner.seat), momentum(rival.seat))[0],
      }
    }
  }
  return null
}
export function addMark(
  s: LocalData,
  c: Company,
  value: number,
  date: string,
  source: string,
  author: string,
) {
  if (
    !c.marks ||
    !Number.isFinite(value) ||
    value <= 0 ||
    value > 100000000 ||
    !isDate(date) ||
    date > isoDay() ||
    !okUrl(source)
  )
    throw Error('Enter a positive USD valuation, a past or current date and a public HTTPS source.')
  const history = [...c.marks, ...(s.reports[c.id] || [])]
  if (history.some((h) => h.date >= date || h.source.split('#')[0] === source.split('#')[0]))
    throw Error('Use a later round and a new source.')
  const report = { date, value, kind: 'Reported by ' + author, source, author }
  return { ...s, reports: { ...s.reports, [c.id]: [...(s.reports[c.id] || []), report] } }
}
export function makePitch(
  s: LocalData,
  name: string,
  blurb: string,
  value: number,
  date: string,
  source: string,
  author: string,
): Company {
  if (!name.trim() || !blurb.trim() || name.length > 42 || blurb.length > 128)
    throw Error('Give it a name and a one-line pitch.')
  if (catalog.concat(s.pitches).some((c) => c.name.trim().toLowerCase() === name.trim().toLowerCase()))
    throw Error('That company is already on the board.')
  const id = 'f' + idNew()
  const c: Company = {
    id,
    name: name.trim(),
    blurb: blurb.trim(),
    angle: 'What would make the next investor pay more, or less?',
    sector: 'Friend discovery',
    icon: '',
    fg: '#ff8056',
    bg: '#211a14',
    author,
    added: isoDay(),
    marks: [],
  }
  c.marks = addMark(s, c, value, date, source, author).reports[id]
  return c
}

// Each uploaded history rebases all listed positions to the same original close.
// This avoids a false loss on a stock split between two imports.
export function applyHistory(s: LocalData, raw: unknown): LocalData {
  const h = raw as History
  if (
    !h ||
    !Array.isArray(h.days) ||
    !h.series ||
    h.through !== h.days.at(-1) ||
    !isDate(h.through) ||
    h.through > isoDay() ||
    h.through <= (s.quotes.at(-1)?.date || current)
  )
    throw Error('Choose a newer, completed trading day.')
  if (!h.days.every((d, i) => isDate(d) && (!i || h.days[i - 1] < d)))
    throw Error('The dates must be in trading order.')
  const t = h.days.indexOf(current)
  if (t < 0) throw Error('The update must include the original ' + current + ' close.')
  const prices: Record<string, number> = {},
    factors: Record<string, number> = {}
  for (const c of catalog.filter((c) => !c.marks)) {
    const p = h.series[c.id]
    if (
      !Array.isArray(p) ||
      p.length !== h.days.length ||
      [p[t], p.at(-1)].some(
        (pair) =>
          !Array.isArray(pair) ||
          pair.length !== 2 ||
          !pair.every((n) => Number.isFinite(n) && n > 0 && n < 1e8),
      )
    )
      throw Error('Closing data missing for ' + c.name + '.')
    prices[c.id] = p.at(-1)![1]
    factors[c.id] = p.at(-1)![0] / p[t][0]
    if (!Number.isFinite(factors[c.id]) || factors[c.id] > 1e5 || factors[c.id] < 0.000001)
      throw Error('Check the prices for ' + c.name + '.')
  }
  return { ...s, quotes: [{ date: h.through, prices, factors }] }
}

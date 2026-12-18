import {
  History,
  Company,
  LocalData,
  capital,
  getCompany,
  isoDay,
  catalog,
  mark,
  board,
  universe,
  tape,
  pct,
  usd,
  sign,
} from './game'
import sessions from '../data/nyse.json'
export type DailyPick = {
  day: string
  at: number
  earliest: string
  reference: string[]
  lineup: string[]
  reason: string
  from?: string
  to?: string
  resolvedAt?: number
  gain?: number
  edge?: number
  moveIndex: number
  opening: number
  alternative?: string
}
export type DailyBook = { moves: DailyPick[] }
export const firstFive = ['NVDA', 'TSLA', 'AMD', 'GOOGL', 'PLTR']
const zone = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'America/New_York',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})
function tradingDay(date: string) {
  const d = new Date(date + 'T12:00Z').getUTCDay()
  return d > 0 && d < 6 && !sessions.closed.includes(date)
}
function lastClose(ms: number) {
  const local = zone.format(new Date(ms)),
    date = local.slice(0, 10)
  const published = sessions.early.includes(date) ? '13:20' : '16:20'
  if (tradingDay(date) && local.slice(-5) >= published) return date
  let when = Date.parse(date)
  for (let back = 1; back <= 10; back++) {
    when -= 86400000
    const prior = new Date(when).toISOString().slice(0, 10)
    if (tradingDay(prior)) return prior
  }
  return null
}
export function sessionStart(h: History, ms: number) {
  const local = zone.format(new Date(ms)),
    date = local.slice(0, 10),
    time = local.slice(-5)
  // No one may earn a morning they saw happen. After the opening bell,
  // the next close is the starting line, never a retrospective fill.
  return time < '09:30' || !tradingDay(date) ? h.through : date
}
export function marketReady(h: History, at: number) {
  return h.through === h.days.at(-1) && h.through === lastClose(at)
}
export function movePct(h: History, sym: string, sessions = 1) {
  const series = h.series[sym]
  if (!series?.length || series.length <= sessions) throw Error('No complete price history.')
  return series.at(-1)![0] / series.at(-1 - sessions)![0] - 1
}
export function finishDaily(p: DailyPick, h: History, now = Date.now()): DailyPick {
  if (p.to || p.earliest < h.days[0]) return p
  const n = h.days.findIndex((d) => d >= p.earliest)
  if (n < 0 || n + 1 >= h.days.length) return p
  const diff = (id: string) => {
    const prices = h.series[id]
    const ratio = prices[n + 1][0] / prices[n][0] - 1
    if (!Number.isFinite(ratio)) throw Error('Missing closing prices.')
    return Math.round((p.opening / 5) * ratio)
  }
  const gain = p.lineup.map(diff).reduce((a, b) => a + b, 0)
  // A hold is measured against the replacement a player considered, when specified.
  const hypothetical = [...p.reference]
  if (p.alternative && p.moveIndex >= 0) hypothetical[p.moveIndex] = p.alternative
  const edge = gain - hypothetical.map(diff).reduce((a, b) => a + b, 0)
  return { ...p, from: h.days[n], to: h.days[n + 1], resolvedAt: now, gain, edge }
}
export function latestBook(book: DailyBook, h: History, now = Date.now()) {
  const moves = book.moves.map((p) => finishDaily(p, h, now))
  return { moves }
}
export const baseLine = (book: DailyBook) => book.moves.at(-1)?.lineup || firstFive
export function bank(book: DailyBook) {
  const p = book.moves.at(-1)
  return p ? p.opening + (p.gain ?? 0) : capital
}
export type Intent = { out?: string; into?: string; hold?: boolean; reason: string }
export function recordDaily(book: DailyBook, h: History, intent: Intent, at = Date.now()): DailyBook {
  const day = isoDay(at),
    cleared = latestBook(book, h, at),
    prev = cleared.moves.at(-1)
  if (prev && (!prev.to || prev.day >= day))
    throw Error('Your last call is already in. Wait for the next result.')
  if (!marketReady(h, at)) throw Error('Waiting for a recent market close. You can still play a replay.')
  const start = [...baseLine(cleared)],
    lineup = [...start]
  const { out, into, reason, hold } = intent
  if (typeof reason !== 'string' || reason.length > 96 || typeof hold !== 'boolean')
    throw Error('Keep your call to one short line.')
  const i = start.indexOf(out || '')
  if (into || out || !hold) {
    if (
      !into ||
      i < 0 ||
      start.includes(into) ||
      !catalog.some((c) => c.id === into && !c.marks) ||
      !h.series[into]
    )
      throw Error('Choose one listed replacement.')
    if (!hold) lineup[i] = into
  }
  const entry: DailyPick = {
    day,
    at,
    earliest: sessionStart(h, at),
    reference: start,
    lineup,
    opening: bank(cleared),
    moveIndex: i,
    reason: reason.trim(),
  }
  if (hold && into) entry.alternative = into
  return { moves: [...cleared.moves.slice(-119), entry] }
}
export function decisionName(p: DailyPick) {
  if (p.moveIndex < 0) return 'Held all five'
  const out = p.reference[p.moveIndex]
  return p.alternative ? 'Kept ' + out + ' over ' + p.alternative : out + ' → ' + p.lineup[p.moveIndex]
}
export function dataForToday(h: History, book: DailyBook, s: LocalData, at = Date.now()) {
  const day = isoDay(at),
    offset = Math.floor(Date.parse(day) / 86400000)
  const five = baseLine(book)
  const pool = catalog.filter((c) => !c.marks && h.series[c.id] && !five.includes(c.id))
  const compare = (a: Company, b: Company) => Math.abs(movePct(h, b.id)) - Math.abs(movePct(h, a.id))
  const held = five.map((id) => getCompany(id)).sort(compare)[0]
  const biggest = pool.sort(compare)[0]
  const other = pool.filter((c) => c.id !== biggest.id && c.sector !== biggest.sector)
  const alternate = other[(offset + 5) % other.length]
  const deals = universe(board('today'), s.pitches).filter((c) => c.marks)
  const newest = deals.filter((c) => c.added === day || mark(c, day, s.reports[c.id])?.date === day)
  const look =
    newest[0] ||
    deals
      .slice()
      .sort((a, b) =>
        mark(b, day, s.reports[b.id])!.date.localeCompare(mark(a, day, s.reports[a.id])!.date),
      )[offset % deals.length]
  return { held, biggest, alternate, look }
}

// Bounded read-through of a single league-wide snapshot. No user-defined URLs.
import opening from '../data/opening.json' with { type: 'json' }
import sessions from '../data/nyse.json' with { type: 'json' }
const symbols = [...Object.keys(opening.prices), 'SPY']
const ny = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'America/New_York',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})
export const nyMoment = (ms) => ny.format(new Date(ms))
const round = (n) => Math.round(n * 1e6) / 1e6
const positive = (n) => typeof n === 'number' && Number.isFinite(n) && n > 0 && n < 100000000
export function readChart(raw, sym, ms) {
  const result = raw?.chart?.result?.[0]
  const meta = result?.meta
  if (meta?.symbol !== sym || meta?.currency !== 'USD') throw Error('Identity mismatch')
  const close = result.indicators?.quote?.[0]?.close
  const adj = result.indicators?.adjclose?.[0]?.adjclose
  const moment = nyMoment(ms),
    date = moment.slice(0, 10),
    after = moment.slice(-5) >= (sessions.early.includes(date) ? '13:20' : '16:20')
  const days = {}
  result.timestamp.forEach((stamp, i) => {
    const day = nyMoment(stamp * 1000).slice(0, 10)
    if ((day < date || (day === date && after)) && positive(close[i]) && positive(adj[i]))
      days[day] = [round(adj[i]), round(close[i])]
  })
  if (!days[opening.date] || Object.keys(days).length < 15) throw Error('Not enough market history')
  return { sym, days }
}
export function assemble(results, asOf) {
  const prices = Object.fromEntries(results.map((r) => [r.sym, r.days]))
  const days = Object.keys(prices.SPY)
    .filter((d) => symbols.every((sym) => prices[sym]?.[d]))
    .sort()
  const through = days.at(-1)
  if (!through || through < opening.date || !days.includes(opening.date)) throw Error('No common close')
  if (Object.keys(prices.SPY).some((d) => d >= opening.date && d <= through && !days.includes(d)))
    throw Error('Incomplete scoring window')
  // The last 90 sessions plus the base and all subsequent dates support old ongoing funds.
  const ix = days.indexOf(opening.date)
  const selected = days.slice(Math.max(0, ix - 90))
  const series = Object.fromEntries(symbols.map((sym) => [sym, selected.map((d) => prices[sym][d])]))
  return { through, days: selected, series, asOf: new Date(asOf).toISOString() }
}
async function read(sym, now, host) {
  const since = Math.floor(Date.parse(opening.date) / 1000) - 86400 * 169
  const uri = `https://${host}.finance.yahoo.com/v8/finance/chart/${sym}?period1=${since}&period2=${Math.floor(now / 86400000) * 86400 + 86400}&interval=1d`
  const r = await fetch(uri, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (compatible; CompounderLeague/1.0; +https://compounder-league.vercel.app)',
    },
    signal: AbortSignal.timeout(5200),
  })
  if (!r.ok) throw Error('Quote provider ' + r.status)
  return readChart(await r.json(), sym, now)
}
let last, loading
export async function load(now = Date.now()) {
  const rows = []
  let next = 0
  await Promise.all(
    Array.from({ length: 5 }, async () => {
      while (next < symbols.length) {
        const sym = symbols[next++]
        const row = await read(sym, now, 'query1').catch(() => read(sym, now, 'query2'))
        rows.push(row)
      }
    }),
  )
  return assemble(rows, now)
}
export async function latest() {
  if (last && Date.now() - Date.parse(last.asOf) < 900000) return last
  if (!loading)
    loading = load()
      .then((val) => (last = val))
      .finally(() => (loading = undefined))
  return loading
}
export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).end()
  try {
    const data = await latest()
    res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=900, stale-while-revalidate=3600')
    return res.status(200).json(data)
  } catch (e) {
    console.warn('Market update unavailable', e.message.slice(0, 55))
    res.setHeader('Cache-Control', 'public, max-age=30, s-maxage=180')
    return res.status(503).json({ message: 'Prices unavailable. Saved closes remain available.' })
  }
}

import opening from '../data/opening.json' with { type: 'json' }
const allow = Object.keys(opening.prices).filter((id) => id !== 'GLD')
export const listed = allow
const series = [
  'quarterlyOperatingRevenue',
  'quarterlyGrossProfit',
  'quarterlyCostOfRevenue',
  'quarterlyOperatingIncome',
  'quarterlyOperatingExpense',
  'quarterlyResearchAndDevelopment',
]
const quarter = (point) =>
  point?.periodType === '3M' &&
  point.currencyCode === 'USD' &&
  /^20\d\d-\d\d-\d\d$/.test(point.asOfDate) &&
  Number.isFinite(point.reportedValue?.raw)
export function statements(raw, id, now = Date.now()) {
  if (!allow.includes(id)) throw Error('Missing ticker')
  const lookup = {}
  for (const row of raw?.timeseries?.result || []) {
    const type = row?.meta?.type?.[0]
    if (!series.includes(type) || row.meta.symbol?.[0] !== id) continue
    for (const point of row[type] || []) {
      if (!quarter(point) || Date.parse(point.asOfDate) > now) continue
      const facts = (lookup[point.asOfDate] ||= {})
      facts[type.slice(9)] = Math.round(point.reportedValue.raw / 1000) / 1000
    }
  }
  const results = []
  for (const [date, line] of Object.entries(lookup).sort((a, b) => b[0].localeCompare(a[0]))) {
    const {
      OperatingRevenue: sales,
      GrossProfit: gross,
      OperatingIncome: profit,
      CostOfRevenue: cost,
      OperatingExpense: expenses,
      ResearchAndDevelopment: research,
    } = line
    if (
      ![sales, gross, profit, cost, expenses].every(Number.isFinite) ||
      sales <= 0 ||
      gross <= 0 ||
      gross > sales ||
      cost < 0 ||
      expenses < 0
    )
      continue
    // Avoid losses of units, currency mismatches and incomparable statement structures.
    if (
      Math.abs(sales - gross - cost) > Math.max(0.1, sales * 0.002) ||
      Math.abs(gross - expenses - profit) > Math.max(0.1, sales * 0.002)
    )
      continue
    results.push({
      date,
      sales,
      gross,
      profit,
      cost,
      expenses,
      ...(research > 0 && research <= expenses ? { research } : {}),
    })
  }
  if (!results.length) throw Error('No comparable quarterly data.')
  return { id, rows: results.slice(0, 5), source: 'https://finance.yahoo.com/quote/' + id + '/financials/' }
}
export async function company(id, now = Date.now()) {
  if (!allow.includes(id)) throw Error('Unknown ticker.')
  const url =
    'https://query1.finance.yahoo.com/ws/fundamentals-timeseries/v1/finance/timeseries/' +
    id +
    '?symbol=' +
    id +
    '&type=' +
    series.join(',') +
    '&period1=' +
    Math.floor(now / 1000 - 730 * 86400) +
    '&period2=' +
    Math.floor(now / 1000)
  const r = await fetch(url, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (compatible; CompounderLeague/1.0; +https://github.com/compounder-dev/compounder)',
    },
    signal: AbortSignal.timeout(5400),
  })
  if (!r.ok) throw Error('Financial statement provider unavailable.')
  const data = statements(await r.json(), id, now)
  return data
}

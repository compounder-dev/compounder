import { writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
// Resolve from the issuer API and validate the issuer product page, then match Jupiter
// by exact Solana mint and decimals. This tool cannot submit or prepare a trade.
const assets = {
  NVDA: 'nvidia',
  AMD: 'amd',
  TSLA: 'tesla',
  PLTR: 'palantir',
  SPCX: 'spacex',
  MSFT: 'microsoft',
  GOOGL: 'alphabet',
  AMZN: 'amazon-com,amazon',
  META: 'meta',
  AAPL: 'apple',
  MU: 'micron-technology,micron',
  AVGO: 'broadcom',
  ASML: 'asml',
  TSM: 'tsmc,taiwan-semiconductor',
  RKLB: 'rocket-lab',
  CEG: 'constellation-energy-corporation,constellation-energy',
  COST: 'costco',
  NFLX: 'netflix',
  SPOT: 'spotify-technology,spotify',
  COIN: 'coinbase',
  GLD: 'gold',
  SPY: 'sp500,sp-500',
  QQQ: 'nasdaq',
}
async function get(url) {
  const res = await fetch(url, {
    headers: { 'user-agent': 'Mozilla/5.0 (compatible; Compounder)' },
    signal: AbortSignal.timeout(11000),
  })
  if (!res.ok) throw Error('Issuer status ' + res.status)
  return res
}
const { nodes } = await (await get('https://api.backed.fi/api/v1/token')).json()
const all = {}
const list = Object.entries(assets)
let index = 0
await Promise.all(
  Array.from({ length: 4 }, async () => {
    while (index < list.length) {
      const [id, names] = list[index++],
        token = nodes.find((t) => t.symbol === id + 'x')
      if (!token || token.isTradingHalted !== false) continue
      const mint = token.deployments.find((d) => d.network === 'Solana')?.address.replace(/^svm:/, '')
      if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(mint)) continue
      for (const slug of names.split(',')) {
        const url = 'https://assets.backed.fi/products/' + slug + '-xstock'
        try {
          const s = await (await get(url)).text()
          if (!(
            s.includes('class="product-header-heading">' + id + 'x<') &&
            s.includes('data-network-address="' + mint + '" title="Solana"') &&
            s.includes(token.isin)
          ))
            continue
          all[id] = { source: url, mint, name: token.name, isin: token.isin }
          break
        } catch {}
      }
      if (!all[id]) console.log('No verified issuer page', id)
    }
  }),
)
const selected = Object.keys(assets).filter((id) => all[id])
const mints = selected.map((id) => all[id].mint)
const details = await (await get('https://api.jup.ag/tokens/v2/search?query=' + mints.join(','))).json()
const checked = {}
for (const id of selected) {
  const token = details.find((t) => t.id === all[id].mint)
  if (!token || token.symbol !== id + 'x' || token.decimals !== 8) {
    console.log('Unmatched metadata', id, token?.symbol, token?.decimals)
    continue
  }
  checked[id] = { ...all[id], decimals: token.decimals }
}
console.log('Verified', Object.keys(checked).length, Object.keys(checked).join(', '))
assert(Object.keys(checked).length >= 5)
writeFileSync('cache/verified.json', JSON.stringify(checked, null, 2) + '\n')

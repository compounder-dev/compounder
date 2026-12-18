import { estimate } from '../cache/modules/quote.js'
import { readFileSync, writeFileSync } from 'node:fs'
import { setTimeout as wait } from 'node:timers/promises'
const assets = JSON.parse(readFileSync('data/onchain.json'))
const log = []
const checks = Object.keys(assets).map((symbol) => ({ symbol, amount: '250', side: 'buy' }))
checks.push(
  { symbol: 'TSLA', side: 'buy', amount: '200' },
  { symbol: 'AMD', side: 'buy', amount: '300' },
  { symbol: 'NVDA', side: 'sell', amount: '1' },
)
for (const x of checks) {
  if (log.length) await wait(2100)
  try {
    const data = await estimate(x)
    console.log(x.symbol, x.side, x.amount, (data.gap * 100).toFixed(2), data.allowed ? 'ready' : 'wide')
    log.push(data)
  } catch (e) {
    console.log(x.symbol, x.side, x.amount, e.message.slice(0, 100))
    log.push({ ...x, error: e.message, at: Date.now() })
  }
  writeFileSync('cache/round-trips.json', JSON.stringify(log, null, 2))
}

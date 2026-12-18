import { assets, inputs, usdc, type Estimate, type Side } from '../src/assets'
export class MarketFailure extends Error {}
const back = 'https://api.backed.fi/api/v1/token'
const endpoint = 'https://api.jup.ag/swap/v2/order'
const MAX_GAP = 0.03
const MAX_AGE = 40_000
const ttl = 90_000
let issuer: { at: number; tokens: any[] } | undefined
async function load(url: string) {
  const res = await fetch(url, {
    headers: { 'user-agent': 'CompounderPrivateLeague/1.0', accept: 'application/json' },
    signal: AbortSignal.timeout(url === back ? 7200 : 4500),
    redirect: 'error',
  })
  if (res.status === 429) throw new MarketFailure('Quote service is busy. Retry in a few seconds.')
  if (!res.ok) throw new MarketFailure('No live quote is available. Try another amount or come back later.')
  return res.json()
}
export function checkBacked(symbol: string, tokens: any[], multiplier: any) {
  const a = assets[symbol]
  const ids = tokens.filter((c) => c.symbol === symbol + 'x')
  const token = ids[0]
  const factor = multiplier?.currentMultiplier
  const deployment = token?.deployments?.filter((d: any) => d.network === 'Solana') || []
  if (
    !a ||
    ids.length !== 1 ||
    token.isin !== a.isin ||
    token.isTradingHalted !== false ||
    deployment.length !== 1 ||
    deployment[0].address !== 'svm:' + a.mint ||
    !Number.isFinite(factor) ||
    factor <= 0
  )
    throw new MarketFailure(
      'Issuer identity or trading status could not be confirmed. This route is unavailable.',
    )
  return factor as number
}
async function listTokens() {
  if (!issuer || Date.now() - issuer.at > ttl) {
    const data = await load(back)
    if (!Array.isArray(data.nodes)) throw new MarketFailure('The issuer did not confirm these assets.')
    issuer = {
      at: Date.now(),
      tokens: data.nodes.filter((c: any) => Object.hasOwn(assets, c.symbol?.slice(0, -1))),
    }
  }
  return issuer.tokens
}
export async function issuerCheck(symbol: string) {
  const [tokens, multiplier] = await Promise.all([
    listTokens(),
    load(back + '/' + symbol + 'x/multiplier?network=Solana'),
  ])
  return checkBacked(symbol, tokens, multiplier)
}
const valid = (s: unknown) =>
  typeof s === 'string' && /^[1-9]\d{0,15}$/.test(s) && Number.isSafeInteger(Number(s))
export function checkRoute(q: any, input: string, output: string, amount: string) {
  if (
    q?.transaction ||
    q?.inputMint !== input ||
    q?.outputMint !== output ||
    q?.inAmount !== amount ||
    q?.swapMode !== 'ExactIn' ||
    !Number.isInteger(q?.slippageBps) ||
    q.slippageBps < 0 ||
    q.slippageBps > 50 ||
    !valid(q.outAmount) ||
    !valid(q.otherAmountThreshold) ||
    Number(q.otherAmountThreshold) > Number(q.outAmount) ||
    Number(q.otherAmountThreshold) < Math.floor(Number(q.outAmount) * (1 - q.slippageBps / 10000)) - 1 ||
    !Array.isArray(q.routePlan) ||
    !q.routePlan.length
  )
    throw new MarketFailure('Could not verify a two-way Solana route at this size.')
  return q
}
async function route(inputMint: string, outputMint: string, amount: string) {
  const url = endpoint + '?' + new URLSearchParams({ inputMint, outputMint, amount, slippageBps: '50' })
  return checkRoute(await load(url), inputMint, outputMint, amount)
}
const recent = new Map<string, Estimate>()
const pause = (duration: number) => new Promise((resolve) => setTimeout(resolve, duration))
export function combine(
  config: ReturnType<typeof inputs>,
  multiplier: number,
  forward: any,
  backward: any,
  at: number,
): Estimate {
  const { symbol, side, amount, base, outputDecimals, decimals } = config
  const gap = 1 - Number(backward.outAmount) / Number(base)
  const impact = Number(forward.priceImpactPct)
  const venues = Array.from(
    new Set<string>(
      forward.routePlan.flatMap((p: any) =>
        typeof p.swapInfo?.label === 'string' ? [p.swapInfo.label.slice(0, 40)] : [],
      ),
    ),
  ).slice(0, 5)
  return {
    symbol,
    side: side as Side,
    amount,
    network: 'Solana',
    quantity: Number(forward.outAmount) / 10 ** outputDecimals,
    minimum: Number(forward.otherAmountThreshold) / 10 ** outputDecimals,
    reverse: Number(backward.outAmount) / 10 ** decimals,
    gap,
    at,
    allowed:
      Math.abs(gap) <= MAX_GAP &&
      (!Number.isFinite(impact) || Math.abs(impact) <= MAX_GAP) &&
      Date.now() - at < MAX_AGE,
    feeBps: Number.isFinite(forward.feeBps) ? forward.feeBps : undefined,
    priceImpact: Number.isFinite(impact) ? impact : undefined,
    venues,
    multiplier,
  }
}
export async function estimate(x: any): Promise<Estimate> {
  let v: ReturnType<typeof inputs>
  try {
    v = inputs(x.symbol, x.side, x.amount)
  } catch {
    throw new MarketFailure('Enter a valid amount for this token.')
  }
  const { base, symbol, inputMint, outputMint } = v
  const id = [symbol, x.side, base].join(':')
  const cached = recent.get(id)
  if (cached && Date.now() - cached.at < 12000) return cached
  // Read-only, exact input, no taker. These requests never contain a wallet key.
  const factor = await issuerCheck(symbol)
  const at = Date.now()
  const quote = await route(inputMint, outputMint, base)
  // Respect the provider's keyless 0.5 rps across the two legs.
  await pause(Math.max(0, at + 2080 - Date.now()))
  const reverse = await route(outputMint, inputMint, quote.outAmount)
  const preview = combine(v, factor, quote, reverse, at)
  for (const [k, r] of recent) if (Date.now() - r.at > MAX_AGE) recent.delete(k)
  recent.set(id, preview)
  return preview
}
export const stillValid = (q: Estimate) =>
  !!q?.allowed && !!q?.at && Date.now() - q.at >= 0 && Date.now() - q.at < MAX_AGE

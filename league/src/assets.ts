import data from '../data/onchain.json'
export type Asset = typeof data.NVDA
export const assets: Record<string, Asset> = data
export const usdc = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'
export function supported(symbol: unknown): symbol is string {
  return typeof symbol === 'string' && Object.hasOwn(assets, symbol)
}
export type Side = 'buy' | 'sell'
export function asUnits(value: string, decimals: number) {
  if (typeof value !== 'string' || !/^\d{1,10}(\.\d+)?$/.test(value)) return null
  const [a, b = ''] = value.split('.')
  if (b.length > decimals) return null
  const units = Number(a + b.padEnd(decimals, '0'))
  return Number.isSafeInteger(units) && units > 0 ? String(units) : null
}
export type Estimate = {
  symbol: string
  side: Side
  amount: string
  quantity: number
  minimum: number
  reverse: number
  gap: number
  at: number
  allowed: boolean
  network: 'Solana'
  feeBps?: number
  priceImpact?: number
  venues: string[]
  multiplier: number
}
export function inputs(symbol: unknown, side: unknown, amount: unknown) {
  if (!supported(symbol) || !(side === 'buy' || side === 'sell') || typeof amount !== 'string')
    throw Error('Choose a supported xStock and direction.')
  const asset = assets[symbol]
  const decimals = side === 'buy' ? 6 : asset.decimals
  const base = asUnits(amount, decimals)
  if (!base) throw Error('Check the amount and decimal places.')
  return {
    symbol,
    side,
    amount,
    base,
    asset,
    decimals,
    inputMint: side === 'buy' ? usdc : asset.mint,
    outputMint: side === 'buy' ? asset.mint : usdc,
    outputDecimals: side === 'buy' ? asset.decimals : 6,
  }
}

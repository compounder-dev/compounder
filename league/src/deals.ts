import data from '../data/deals.json'
import { getCompany, mark, isoDay } from './game'
export type Offer = { day: string; id: string; value: number }
export const deals = data
export function pitch(day = isoDay(), offset = 0) {
  const ix = Math.floor((Date.parse(day) - Date.parse('2026-12-17')) / 86400000) + offset
  return deals[((ix % deals.length) + deals.length) % deals.length]
}
export function priceAt(p: (typeof deals)[number], value: number) {
  const n = Math.exp(Math.log(p.min) + ((Math.log(p.max) - Math.log(p.min)) * value) / 1000)
  const precision = 10 ** (Math.floor(Math.log10(n)) - 2)
  return Math.round(n / precision) * precision
}
export function saveOffer(before: Offer[] | undefined, bid: Offer, at = Date.now()): Offer[] {
  const day = isoDay(at),
    p = pitch(day)
  if (before?.find((v) => v.day === day)) throw Error('You already priced this deal today.')
  if (
    bid.day !== day ||
    bid.id !== p.id ||
    !Number.isFinite(bid.value) ||
    bid.value < p.min ||
    bid.value > p.max
  )
    throw Error('Reopen today’s deal and choose a price.')
  return [{ day, id: p.id, value: bid.value }, ...(before || [])].slice(0, 50)
}
export function priceLabel(n: number) {
  return n >= 1000
    ? '$' + (+(n / 1000).toPrecision(3)).toLocaleString('en-US', { maximumFractionDigits: 3 }) + 'B'
    : '$' + +n.toPrecision(3) + 'M'
}
export function median(prices: number[]) {
  const a = prices.slice().sort((x, y) => x - y)
  return a.length ? (a[Math.ceil(a.length / 2) - 1] + a[Math.floor(a.length / 2)]) / 2 : 0
}

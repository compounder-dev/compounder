import reports from '../data/reports.json'
import { isoDay } from './game'
export type Statement = {
  date: string
  sales: number
  gross: number
  cost: number
  profit: number
  expenses: number
  research?: number
}
export type Report = { source: string; id: string; rows: Statement[] }
export const earnings: Record<string, Report> = reports
export type Plan = { discount: number; volume: number }
export type Contract = { day: string; id: string; choice: number; round: number }
export const companies = [
  'AMD',
  'TSLA',
  'PLTR',
  'NVDA',
  'COST',
  'RKLB',
  'NFLX',
  'MU',
  'AMZN',
  'AVGO',
  'GOOGL',
  'MSFT',
  'CEG',
]
export const stories: Record<string, [string, string, string]> = {
  AMD: [
    'A cloud provider is buying chips in bulk.',
    'chips',
    'A server buyer can order thousands of chips at once. The discount applies to every chip in the deal.',
  ],
  TSLA: [
    'A rental fleet wants a volume discount.',
    'cars',
    'The cost of making a car still goes out the door when you cut the sticker price.',
  ],
  PLTR: [
    'A customer wants to roll out to every branch.',
    'software seats',
    'One more user can be cheap to serve. Deployment teams and support still cost money.',
  ],
  NVDA: [
    'A new data centre wants your GPUs.',
    'GPUs',
    'A big cloud customer can order more chips and still have enough bargaining power to squeeze you on price.',
  ],
  COST: [
    'A business wants to buy by the pallet.',
    'items',
    'Membership fees help fund a business where the difference between shelf price and product cost can be tiny.',
  ],
  RKLB: [
    'A satellite maker wants to book more launches.',
    'launches',
    'If a mission gets pushed back, so can the revenue. The company still pays its engineers.',
  ],
  NFLX: [
    'A mobile carrier wants to bundle subscriptions.',
    'memberships',
    'A distribution deal can add millions of subscribers below the retail price. The content bill is already committed.',
  ],
  MU: [
    'A server maker is shopping for memory.',
    'memory units',
    'Memory buyers can order more when prices fall. A new factory can change the cost of each unit over time.',
  ],
  AMZN: [
    'A marketplace buyer wants a lower price.',
    'orders',
    'Retail and AWS have different margins. This simplified exercise uses their combined economics.',
  ],
  AVGO: [
    'An AI lab wants a custom accelerator.',
    'chips',
    'Custom chip orders can require design work upfront. Here we hold the design bill steady.',
  ],
  GOOGL: [
    'An agency wants cheaper ad inventory.',
    'ads',
    'A lower price can bring more bids. Some of the money also goes to distribution partners.',
  ],
  MSFT: [
    'A global employer wants more licences.',
    'seats',
    'A new employee can be cheap to add to software. Cloud usage still needs servers and power.',
  ],
  CEG: [
    'A data centre wants a long-term supply deal.',
    'power units',
    'A larger contract can keep a power plant busy. Fuel costs and the supply mix also matter.',
  ],
}
export const dayIndex = (day: string) => Math.round((Date.parse(day) - Date.parse('2026-12-17')) / 86400000)
export const companyOfDay = (day: string) =>
  companies[((dayIndex(day) % companies.length) + companies.length) % companies.length]
export const businessMonth = (date: string) =>
  new Date(date + 'T12:00:00Z').toLocaleDateString('en-GB', {
    timeZone: 'UTC',
    month: 'short',
    year: 'numeric',
  })
export const keep = { discount: 0, volume: 0 }
export function runNumbers(r: Statement, contract: Plan) {
  const { discount, volume } = contract
  const factor = 1 + volume / 100,
    variable = (100 * r.cost) / r.sales,
    overhead = (r.expenses / r.sales) * 100
  const sales = (100 - discount) * factor
  const cost = variable * factor
  const before = 100 - variable - overhead
  const after = sales - cost - overhead
  const margin = 100 - variable - discount
  const needed = margin > 0 ? (100 * discount) / margin : Infinity
  return { sales, cost, overhead, before, after, gap: after - before, needed, baseGross: 100 - variable }
}
export function proposals(id: string, day: string, round = 0) {
  const quarter = earnings[id].rows[0],
    gross = (quarter.gross / quarter.sales) * 100
  if (id === 'AMD' && day === '2026-12-17' && round === 0)
    return [
      { discount: 10, volume: 25 },
      { discount: 15, volume: 34 },
      { discount: 6, volume: 19 },
    ]
  let z = 0x045d9f3b
  for (const letter of day + id + round) z = Math.imul(z ^ letter.charCodeAt(0), 0x01000193)
  const rand = (n: number) => {
    z = (Math.imul(z, 1664525) + 1013904223) >>> 0
    return Math.floor((z / 4294967296) * n)
  }
  const ideas = [12 + rand(10), 24 + rand(10), 38 + rand(15)]
  const parts = rand(3)
  const offers = ideas.map((v, i) => {
    const cut = (gross * v) / (100 + v)
    const difference = i === parts ? 0.78 : i === (parts + 1) % 3 ? 1.24 : 0.9 + rand(28) / 100
    return { volume: v, discount: Math.max(1, Math.round(cut * difference * 2) / 2) }
  })
  return Array.from({ length: 3 }, () => offers.splice(rand(offers.length), 1)[0])
}
export function scorePlan(c: Contract) {
  const r = earnings[c.id].rows[0]
  const options = [...proposals(c.id, c.day, c.round), keep].map((p) => ({ ...p, ...runNumbers(r, p) }))
  const move = options[c.choice],
    best = options.slice().sort((x, y) => y.after - x.after)[0]
  return { options, move, best }
}
export function signDeal(all: Contract[] | undefined, choice: Contract, at = Date.now()) {
  const day = isoDay(at)
  if (all?.some((c) => c.day === day)) throw Error('You have played this deal today.')
  if (
    choice.id !== companyOfDay(day) ||
    choice.day !== day ||
    !Number.isInteger(choice.choice) ||
    choice.choice < 0 ||
    choice.choice > 3 ||
    choice.round !== 0
  )
    throw Error('That offer is no longer open. Reopen today’s company.')
  return [{ day, id: choice.id, choice: choice.choice, round: 0 }, ...(all || [])].slice(0, 50)
}

export type OfferStage = { day: string; index: number }
export type Turn = Contract & { pass?: boolean }
export function decide(
  deals: Contract[] | undefined,
  stage: OfferStage | undefined,
  t: Turn,
  at = Date.now(),
) {
  const day = isoDay(at),
    index = stage?.day === day ? stage.index : 0
  if (t.choice !== index || index > 2) throw Error('A different offer is open. Refresh to continue.')
  const choice = signDeal(deals, { ...t, choice: t.pass && index === 2 ? 3 : index }, at)
  if (t.pass && index < 2) return { deals: deals || [], stage: { day, index: index + 1 } }
  return { deals: choice, stage: { day, index: 3 } }
}

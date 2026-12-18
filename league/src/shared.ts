import type { Match, Company, Mark, QuoteSheet } from './game'
import type { DailyBook, DailyPick } from './day'
export type RoomState = {
  base: number
  names: string[]
  owner: boolean
  games: Match[]
  stage?: import('./operator').OfferStage
  deals: import('./operator').Contract[]
  operators: { choice: number; seat: number }[]
  offers: import('./deals').Offer[]
  dealPrices: number[]
  runs: import('./five').Runs
  runScores: { seat: number; edge: number; mine: number; wins: number }[]
  pitches: Company[]
  reports: Record<string, Mark[]>
  quotes: QuoteSheet[]
  daily: DailyBook
  peers: { last?: DailyPick; played: boolean; bank: number; completed: number }[]
  serverTime: number
  created?: string
}

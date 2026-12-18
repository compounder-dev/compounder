import {
  initial,
  boards,
  emptyFund,
  done,
  newMatch,
  validFund,
  lock,
  toggle,
  addMark,
  makePitch,
  edit,
  totalPicks,
  applyHistory,
  current,
  isoDay,
  catalog,
  Match,
  Company,
  Mark,
  History,
  LocalData,
  QuoteSheet,
} from '../src/game'
import { DailyBook, latestBook, recordDaily, bank } from '../src/day'
import { type Contract, decide, type OfferStage } from '../src/operator'
import { saveOffer, type Offer } from '../src/deals'
import { type Runs, updateLog, todayRun, tally, makeRun } from '../src/five'
import type { RoomState } from '../src/shared'
export type Member = { id: string; name: string; host: boolean; emailHash: string; epoch: number }
export type Fixture = Match & { slots: number[] }
export type Club = {
  v: 2
  stages?: OfferStage[]
  deals?: Contract[][]
  offers?: Offer[][]
  runs?: Runs[]
  members: Member[]
  matches: Fixture[]
  pitches: Company[]
  reports: Record<string, Mark[]>
  daily: DailyBook[]
  quotes: QuoteSheet[]
}
export const newClub = (): Club => ({
  v: 2,
  members: [],
  matches: [],
  pitches: [],
  reports: {},
  daily: [],
  quotes: [],
})
const guard = (ok: unknown, message: string) => {
  if (!ok) throw Error(message)
}
const str = (v: unknown, n: number) =>
  typeof v === 'string' && v.length <= n && !/[\u0000-\u001f\u007f]/.test(v)
export function register(club: Club, profile: Member) {
  const i = club.members.findIndex((m) => m.id === profile.id)
  if (i !== -1) return i
  if (profile.host && club.members.some((m) => m.host)) throw Error('The host already has an account.')
  if (!profile.host && club.members.filter((m) => !m.host).length >= 25)
    throw Error('All 25 friend places are taken.')
  const names = club.members.map((m) => m.name.toLowerCase())
  let name = profile.name,
    attempt = 1
  while (names.includes(name.toLowerCase())) name = profile.name.slice(0, 14) + ' ' + ++attempt
  club.members.push({ ...profile, name })
  club.daily.push({ moves: [] })
  return club.members.length - 1
}
export function local(club: Club, seat: number): LocalData {
  return {
    ...initial(),
    me: club.members[seat].name,
    pitches: club.pitches,
    reports: club.reports,
    quotes: club.quotes,
  }
}
export function refresh(club: Club, h: History) {
  if (h.through > (club.quotes.at(-1)?.date || current))
    club.quotes = applyHistory(local(club, 0), h).quotes
  club.daily = club.daily.map((book) => latestBook(book, h))
}
export function apply(club: Club, seat: number, x: any, h?: History, at = Date.now()) {
  const currentUser = club.members[seat],
    s = local(club, seat)
  if (x.action === 'name') {
    guard(
      str(x.name, 18) && x.name.trim() && !x.name.includes('@'),
      'Use a short display name, without an email address.',
    )
    guard(
      !club.members.some(
        (user, i) => i !== seat && user.name.toLowerCase() === x.name.trim().toLowerCase(),
      ),
      'A friend already uses that name.',
    )
    currentUser.name = x.name.trim()
    for (const m of club.matches)
      if (m.slots.includes(seat) && !done(m)) m.people[m.slots.indexOf(seat)].name = currentUser.name
    return
  }
  if (x.action === 'start') {
    guard(
      (x.mode === 'season' && x.board === 'today') ||
        (['snake', 'blind'].includes(x.mode) && boards.some((b) => !b.live && b.id === x.board)),
      'Choose a valid format and date.',
    )
    guard(
      Array.isArray(x.rivals) &&
        x.rivals.length >= 1 &&
        x.rivals.length <= 2 &&
        x.rivals.every(
          (n: unknown) =>
            typeof n === 'number' && Number.isInteger(n) && n >= 0 && n < club.members.length && n !== seat,
        ) &&
        new Set(x.rivals).size === x.rivals.length,
      'Pick one or two friends.',
    )
    const slots = [seat, ...x.rivals]
    const unresolved = club.matches.filter((m) => !done(m))
    guard(
      unresolved.filter((m) => m.slots[0] === seat).length < 3,
      'Finish or close an open match before you start another.',
    )
    guard(
      !unresolved.some(
        (m) =>
          m.board === x.board &&
          m.mode === x.mode &&
          m.slots.length === slots.length &&
          slots.every((slot) => m.slots.includes(slot)),
      ),
      'You have an open match with those friends already.',
    )
    const game = {
      ...newMatch(
        x.mode,
        x.board,
        slots.map((i) => club.members[i].name),
      ),
      slots,
    }
    const past = club.matches.filter(done)
    club.matches = [game, ...unresolved, ...past.slice(0, 70)]
    return game.id
  }
  if (x.action === 'pitch') {
    guard(
      str(x.name, 42) && str(x.blurb, 128) && str(x.source, 400) && x.value >= 0.0001,
      'Check the pitch and its source.',
    )
    guard(club.pitches.length < 150, 'This small league has room for 150 discoveries.')
    const c = makePitch(s, x.name, x.blurb, x.value, x.date, x.source, s.me)
    club.pitches.unshift(c)
    return c.id
  }
  if (x.action === 'report') {
    const c = club.pitches.find((c) => c.id === x.id) || catalog.find((c) => c.id === x.id)
    guard(
      c?.marks && !c.listed && str(x.source, 400) && x.value >= 0.0001,
      'Choose a private company and a new source.',
    )
    guard((club.reports[x.id]?.length || 0) < 24, 'That company’s history is full.')
    club.reports = addMark(s, c!, x.value, x.date, x.source, s.me).reports
    return
  }
  if (x.action === 'operate') {
    club.deals ??= []
    club.stages ??= []
    const next = decide(
      club.deals[seat],
      club.stages[seat],
      { day: x.day, id: x.id, choice: x.choice, round: x.round, pass: x.pass === true },
      at,
    )
    club.stages[seat] = next.stage
    club.deals[seat] = next.deals
    return
  }
  if (x.action === 'offer') {
    club.offers ??= []
    club.offers[seat] = saveOffer(club.offers[seat], { id: x.id, day: x.day, value: x.value }, at)
    return
  }
  if (x.action === 'five') {
    club.runs ??= []
    club.runs[seat] = updateLog(
      club.runs[seat],
      { day: x.day, kind: x.kind, index: x.index, pick: x.pick },
      at,
    )
    return
  }
  if (x.action === 'daily') {
    if (!h || h.through !== x.through) throw Error('New prices arrived. Refresh before locking your move.')
    club.daily[seat] = recordDaily(
      club.daily[seat],
      h,
      { hold: x.hold, reason: x.reason, out: x.out, into: x.into },
      at,
    )
    return
  }
  const index = club.matches.findIndex((m) => m.id === x.round)
  const m = club.matches[index]
  if (!m || !m.slots.includes(seat) || done(m)) throw Error('This round changed. Refresh your league.')
  const who = m.slots.indexOf(seat)
  if (x.action === 'cancel') {
    guard(who === 0 || currentUser.host, 'Only the starter can cancel this match.')
    club.matches.splice(index, 1)
    return
  }
  if (x.action === 'take') {
    guard(m.mode === 'snake' && x.pick === totalPicks(m), 'The turn changed. Refresh the room.')
    guard(typeof x.id === 'string', 'Choose a company.')
    club.matches[index] = { ...toggle(m, who, x.id), slots: m.slots }
    return m.id
  }
  if (x.action === 'lock') {
    guard(
      m.mode !== 'snake' &&
        str(x.team, 26) &&
        str(x.note, 96) &&
        Array.isArray(x.ids) &&
        x.ids.every((k: any) => str(k, 30)),
      'Choose five companies and a short name.',
    )
    const f = { ids: x.ids, lead: x.lead, note: x.note.trim(), locked: 0 }
    guard(validFund(f, m.board, club.pitches), 'Choose five different companies and at most one lead.')
    const drafted = edit(m, who, f)
    drafted.people[who] = { ...drafted.people[who], team: x.team.trim() }
    club.matches[index] = { ...lock(drafted, who, s), slots: m.slots }
    return m.id
  }
  throw Error('Choose a valid action.')
}
export function visibleMatch(m: Fixture, seat: number): Match {
  const who = m.slots.indexOf(seat)
  const hidden = m.mode !== 'snake' && !done(m)
  return {
    ...m,
    hosted: true,
    base: who,
    people: m.people.map((p, i) => (hidden && i !== who ? { name: p.name, team: '' } : p)),
    funds: m.funds.map((f, i) => (hidden && who !== i ? { ...emptyFund(), locked: f.locked ? 1 : 0 } : f)),
  }
}
export function visible(club: Club, seat: number, ms = Date.now()): RoomState {
  const last = club.daily[seat].moves.at(-1)
  const day = isoDay(ms)
  const canSee = last && last.day === day
  const peers = club.daily.map((b, i) => {
    const p = b.moves.at(-1)
    const status = { played: p?.day === day, bank: bank(b), completed: b.moves.filter((x) => x.to).length }
    if (!p) return status
    if (i !== seat && p.day === day && !canSee) return status
    return { ...status, last: p }
  })
  const runs = club.runs?.[seat] || { past: [] },
    deck = makeRun(day)
  const runScores = club.members
    .flatMap((_, i) => {
      const r = todayRun(club.runs?.[i], day)
      if (!r.finished) return []
      const { mine, edge, wins } = tally(r, deck)
      return [{ seat: i, edge, mine, wins }]
    })
    .sort((a, b) => b.mine - a.mine || a.seat - b.seat)
  const offers = club.offers?.[seat] || []
  const dealPrices = offers.some((v) => v.day === day)
    ? (club.offers || []).flatMap((list) => list?.filter((v) => v.day === day).map((v) => v.value) || [])
    : []
  const deals = club.deals?.[seat] || []
  const operators = deals.some((c) => c.day === day)
    ? (club.deals || []).flatMap(
        (list, seat) => list?.filter((c) => c.day === day).map((c) => ({ seat, choice: c.choice })) || [],
      )
    : []
  return {
    stage: club.stages?.[seat],
    deals,
    operators,
    offers,
    dealPrices,
    runs,
    runScores,
    base: seat,
    names: club.members.map((m) => m.name),
    owner: club.members[seat].host,
    games: club.matches.filter((m) => m.slots.includes(seat)).map((m) => visibleMatch(m, seat)),
    pitches: club.pitches,
    reports: club.reports,
    quotes: club.quotes,
    daily: club.daily[seat],
    peers,
    serverTime: ms,
  }
}

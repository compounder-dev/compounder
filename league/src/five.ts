import {
  getCompany,
  mark,
  quote,
  tape,
  isoDay,
  capital,
  ticket,
  readable,
  valuation,
  pct,
  usd,
} from './game'
import allStories from '../data/stories.json'
// Freeze the replay data so new news cannot change a saved deal.
const stories = allStories.filter((s) => s.date <= '2026-11-17')

// The seed and fixed historical windows make every phone play the same five.
// Picks are recorded before revealing, and only the most recent pair is stealable.
export type Run = { day: string; picks: string[]; pickedAt?: number[]; steal: number; finished?: number }
export type RunMove = { day: string; index: number; kind: 'pick' | 'steal' | 'finish'; pick?: string }
export type Duel = { ids: string[]; title: string; from: string; to: string; private: boolean }
export type Runs = { active?: Run; past: Run[] }
export const blankRun = (day: string): Run => ({ day, picks: [], steal: -1 })
export const runLength = 5
export const dailyNumber = (day: string) =>
  Math.round((Date.parse(day) - Date.parse('2026-12-01')) / 86400000) + 1
// Short prompts describe the difference in businesses, never the later performance.
const pairs = [
  ['NVDA', 'AMD', 'Who gets the chip budget?'],
  ['MU', 'NVDA', 'Memory or muscle?'],
  ['TSM', 'ASML', 'The factory or the tools?'],
  ['AVGO', 'AMD', 'Custom silicon or off the shelf?'],
  ['NVDA', 'CEG', 'The chips or the electricity?'],
  ['MSFT', 'GOOGL', 'Whose AI goes to work?'],
  ['TSLA', 'RKLB', 'On the road or in orbit?'],
  ['PLTR', 'MSFT', 'The specialist or the giant?'],
  ['META', 'GOOGL', 'The feed or the search box?'],
  ['SPOT', 'NFLX', 'Headphones or big screens?'],
  ['COST', 'AMZN', 'In bulk or at your door?'],
  ['GLD', 'COIN', 'Gold or the crypto exchange?'],
  ['CEG', 'TSLA', 'Make the power or store it?'],
  ['AMZN', 'MSFT', 'Who rents out the cloud?'],
  ['TSM', 'NVDA', 'Make the chips or design them?'],
  ['PLTR', 'RKLB', 'Software or spacecraft?'],
  ['META', 'NFLX', 'Who gets your evening?'],
  ['COST', 'NFLX', 'Two kinds of membership.'],
  ['GOOGL', 'AMZN', 'Where does shopping start?'],
  ['MU', 'ASML', 'More memory or finer circuits?'],
  ['MSFT', 'META', 'Sell subscriptions or sell ads?'],
  ['TSLA', 'COIN', 'Cars or crypto?'],
  ['RKLB', 'AVGO', 'Orbit or the data centre?'],
  ['AMD', 'PLTR', 'Under the hood or on the screen?'],
]
const venture = [
  ['ANTH', 'REPL', 'Claude or the app builder?', '2025-09-10', '2026-03-11'],
  ['HRVY', 'DECA', 'Lawyers or customer support?', '2025-06-24', '2026-02-02'],
  ['ELVN', 'ANTH', 'The voice or the brain?', '2025-03-03', '2026-02-06'],
  ['LOVE', 'REPL', 'Who wins the app builders?', '2025-12-18', '2026-08-13'],
  ['ANTH', 'OPEN', 'Claude or ChatGPT?', '2025-12-31', '2026-04-01'],
  ['LOVE', 'HRVY', 'Build an app or win a case?', '2026-01-05', '2026-09-10'],
  ['ANTH', 'HRVY', 'The model or the legal app?', '2025-06-24', '2025-12-08'],
  ['ELVN', 'DECA', 'Voice or support agents?', '2025-07-01', '2026-02-04'],
  ['HRVY', 'REPL', 'Contracts or code?', '2025-09-12', '2026-03-26'],
  ['DECA', 'ANTH', 'Build the agent or its brain?', '2025-09-04', '2026-02-13'],
  ['OPEN', 'LOVE', 'Chat or build?', '2026-01-02', '2026-08-14'],
  ['ANTH', 'HRVY', 'AI for everyone or for lawyers?', '2025-12-09', '2026-05-29'],
]
function rand(seed: string) {
  let z = 2166136261
  for (const c of seed) z = Math.imul(z ^ c.charCodeAt(0), 16777619)
  return (n: number) => {
    z = (Math.imul(1664525, z) + 1013904223) >>> 0
    return Math.floor((z / 4294967296) * n)
  }
}
const dates = tape.days.filter((d) => d <= '2026-12-15')
export function makeRun(day: string, practice = 0, focus?: string): Duel[] {
  const next = rand('five/1/' + day + '#' + practice)
  const index = dailyNumber(day) + practice * 31
  const available = [...pairs],
    chosen: Duel[] = []
  const privateAt = 1 + next(4)
  const used = new Set<string>()
  const privatePair = venture[((index % venture.length) + venture.length) % venture.length]
  const publicRounds = [21, 42, 63, 126]
  for (let i = 0; i < runLength; i++) {
    let [a, b, title, from, to] = privatePair
    const priv = i === privateAt
    if (!priv) {
      const pool = available.filter(([x, y]) => !used.has(x) && !used.has(y))
      const opener =
        i === 0
          ? pool.filter((p) =>
              p
                .slice(0, 2)
                .some((x) => ['AMD', 'NVDA', 'TSLA', 'MSFT', 'PLTR', 'GOOGL', 'RKLB'].includes(x)),
            )
          : pool
      ;[a, b, title] = opener[next(opener.length)]
      used.add(a)
      used.add(b)
      const length = publicRounds.splice(next(publicRounds.length), 1)[0]
      const events = stories.filter(
        (e) => (e.id === a || e.id === b) && e.date < dates[dates.length - 10] && e.date >= dates[40],
      )
      const event = events[next(events.length)]
      const max = dates.length - 1 - length
      const j =
        event && next(4) > 0
          ? Math.min(
              max,
              Math.max(23, dates.findIndex((d) => d >= event.date) - 3 - next(Math.max(1, length - 6))),
            )
          : 23 + next(max - 22)
      from = dates[j]
      to = dates[j + length]
    }
    chosen.push({ ids: next(2) ? [a, b] : [b, a], title, from, to, private: priv })
  }
  // A targeted private practice starts with the missed company. League decks
  // and the user's original picks always retain their original order.
  if (practice > 0 && focus) {
    const ix = chosen.findIndex((d) => d.ids.includes(focus))
    if (ix > 0) chosen.unshift(...chosen.splice(ix, 1))
  }
  return chosen
}
export function level(id: string, day: string) {
  const c = getCompany(id)
  return c.marks ? mark(c, day)!.value : quote(id, day)
}
export function trend(id: string, d: Duel) {
  if (d.private) return null
  const i = tape.days.indexOf(d.from)
  return level(id, d.from) / level(id, tape.days[i - 21]) - 1
}
export function result(id: string, d: Duel) {
  const ratio = level(id, d.to) / level(id, d.from) - 1
  const gain = Math.round(ticket * ratio)
  return { id, ratio, gain }
}
export function legs(r: Run, deck = makeRun(r.day)) {
  return r.picks.map((pick, i) => {
    const d = deck[i],
      other = d.ids.find((x) => x !== pick)!
    const flip = i === r.steal
    const me = result(flip ? other : pick, d),
      them = result(flip ? pick : other, d)
    return { d, me, them, flip, edge: me.gain - them.gain }
  })
}
export function tally(r: Run, deck = makeRun(r.day)) {
  const items = legs(r, deck)
  const mine = capital + items.reduce((sum, x) => sum + x.me.gain, 0)
  const them = capital + items.reduce((sum, x) => sum + x.them.gain, 0)
  const wins = items.filter((x) => x.edge > 0).length
  return { mine, them, items, wins, edge: mine - them }
}
export function updateRun(r: Run, x: RunMove, deck = makeRun(r.day), at = Date.now()): Run {
  if (r.finished || x.day !== r.day || x.index !== r.picks.length)
    throw Error('That turn is over. Refresh to see your current score.')
  if (x.kind === 'pick' && x.pick && deck[x.index]?.ids.includes(x.pick)) {
    return { ...r, picks: [...r.picks, x.pick], pickedAt: [...(r.pickedAt || r.picks.map(() => 0)), at] }
  }
  if (x.kind === 'steal' && r.steal === -1 && r.picks.length && legs(r, deck).at(-1)!.edge < 0)
    return { ...r, steal: x.index - 1 }
  if (x.kind === 'finish' && r.picks.length === runLength) return { ...r, finished: at }
  throw Error('Choose an available move.')
}
export function todayRun(log: Runs | undefined, day = isoDay()) {
  return log?.active?.day === day ? log.active : blankRun(day)
}
export function updateLog(log: Runs | undefined, x: RunMove, at = Date.now()): Runs {
  const r = todayRun(log, isoDay(at))
  const active = updateRun(r, x, makeRun(r.day), at)
  const past = log?.past || []
  return {
    active,
    past: active.finished ? [active, ...past.filter((p) => p.day !== active.day)].slice(0, 35) : past,
  }
}
export function reveal(d: Duel) {
  const events = stories.filter((s) => d.ids.includes(s.id) && s.date > d.from && s.date <= d.to)
  const item = events.at(-1)
  if (item)
    return {
      source: item.url,
      label: getCompany(item.id).name + ' · ' + readable(item.date, true),
      text: item.body,
    }
  const [a, b] = d.ids.map((k) => result(k, d)).sort((x, y) => y.ratio - x.ratio)
  const c = getCompany(a.id)
  if (d.private) {
    const m = mark(c, d.to)!
    return {
      source: m.source,
      label: readable(m.date, true) + ' · Funding',
      text:
        c.name +
        ' went from ' +
        valuation(level(a.id, d.from)) +
        ' to ' +
        valuation(m.value) +
        ' in reported value. The game uses those two marks and ignores dilution.',
    }
  }
  const days = tape.days.filter((s) => s >= d.from && s <= d.to)
  const spread = days.map(
    (s) => level(a.id, s) / level(a.id, d.from) - level(b.id, s) / level(b.id, d.from),
  )
  const behind = spread.filter((n) => n < 0).length
  const worst = Math.min(...days.map((day) => level(a.id, day) / level(a.id, d.from) - 1))
  const text =
    behind > days.length * 0.3
      ? c.name +
        ' spent ' +
        behind +
        ' of ' +
        (days.length - 1) +
        ' sessions behind ' +
        getCompany(b.id).name +
        ' and still finished ahead.'
      : worst < -0.04
        ? c.name +
          ' fell as much as ' +
          pct(-worst).replace('+', '') +
          ' from the start. It still finished ahead of ' +
          getCompany(b.id).name +
          '.'
        : c.name +
          ' led for ' +
          spread.filter((n) => n > 0).length +
          ' of ' +
          (days.length - 1) +
          ' trading days. ' +
          getCompany(b.id).name +
          ' finished at ' +
          pct(b.ratio) +
          '.'
  return { source: c.quote, label: 'Adjusted closes · ' + readable(d.to, true), text }
}
export function pathFor(d: Duel) {
  const days = tape.days.filter((day) => day >= d.from && day <= d.to)
  return { days, series: d.ids.map((id) => days.map((day) => level(id, day) / level(id, d.from) - 1)) }
}

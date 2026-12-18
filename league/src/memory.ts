import {
  catalog,
  universe,
  board,
  Match,
  LocalData,
  Portfolio,
  fixture,
  capital,
  manager,
  newMatch,
} from './game'

import type { DailyBook } from './day'
import { type Run, type Duel, makeRun, tally, trend } from './five'
type Memory = {
  observe_decision: (i: number, group: number, success: number, at: number, bound: number) => number
  observe: (n: number, g: number, y: number, at: number) => number
  compile: (at: number) => number
  reset: () => void
  accuracy: (g: number) => number
}
let kernel: Memory | undefined
try {
  const b = Uint8Array.from(atob(__KERNEL__), (x) => x.charCodeAt(0))
  kernel = new WebAssembly.Instance(new WebAssembly.Module(b), {}).exports as unknown as Memory
} catch {
  kernel = undefined
}
// A local opponent predicts lineup choices. It sees no prices, positions held elsewhere,
// final returns, other managers' picks, skipped turns, rematches or unresolved games.
export function opponent(s: LocalData, target: string) {
  const old = s.records
    .filter(
      (m) =>
        !m.comparison &&
        !m.parent &&
        !m.hosted &&
        m.mode !== 'swap' &&
        m.mode !== 'snake' &&
        m.mode !== 'season' &&
        !m.people[0].house &&
        m.people[0].name === s.me &&
        m.funds[0]?.locked,
    )
    .sort((a, b) => a.funds[0].locked - b.funds[0].locked)
  const unique = old.filter((m, i) => old.findIndex((x) => x.board === m.board) === i)
  if (!unique.length || target === 'today') return null
  const totals = new Map<string, [number, number]>()
  const rows = unique.flatMap((m) =>
    universe(board(m.board)).map((c) => ({
      id: c.id,
      bucket: catalog.indexOf(c),
      at: m.funds[0].locked,
      y: Number(m.funds[0].ids.includes(c.id)),
    })),
  )
  for (const r of rows) {
    const [wins, n] = totals.get(r.id) || [0, 0]
    totals.set(r.id, [wins + r.y, n + 1])
  }
  try {
    if (kernel) {
      kernel.reset()
      if (
        rows.some((r, i) => !kernel!.observe(i, r.bucket, r.y, r.at)) ||
        kernel.compile(Date.now()) !== rows.length
      )
        kernel = undefined
    }
  } catch {
    kernel = undefined
  }
  const score = (k: number) => {
    const c = catalog[k]
    const [yes, n] = totals.get(c.id) || [0, 0],
      value = kernel?.accuracy(k)
    const rate = value ? (value & 65535) / 10000 : yes / (n || 1)
    return (rate * n + 0.2) / (n + 1)
  }
  const ids = universe(board(target))
    .map((c) => ({ id: c.id, p: score(catalog.indexOf(c)) }))
    .sort((a, b) => b.p - a.p || a.id.localeCompare(b.id))
    .slice(0, 5)
    .map((c) => c.id)
  return { ids, total: unique.length, engine: !!kernel }
}
export function challengeSelf(s: LocalData, id: string) {
  const model = opponent(s, id)
  if (!model) throw Error('Finish a practice round to play your shadow.')
  const m = newMatch('practice', id, [s.me])
  m.people = [manager(s.me), manager('Shadow', 'Your shadow', true)]
  m.funds = [m.funds[0], fixture(model.ids)]
  return m
}

// Recompute a private model from resolved calls. The training time is the user's
// action and the outcome is only admissible once its evidence has arrived.
type Event = { group: number; decided: number; at: number; delta: number; id?: string; duel?: Duel }
const categories: Record<number, string> = {
  40: 'Kept the original company',
  41: 'Swapped companies',
  42: 'Picked the stronger previous month',
  43: 'Picked the weaker previous month',
  44: 'Backed a startup',
}
function summarize(rows: Event[], now: number) {
  const events = rows
    .filter(
      (e) =>
        e.at <= now &&
        e.decided < e.at &&
        e.decided > 0 &&
        Number.isFinite(e.delta) &&
        Math.abs(e.delta) > 0,
    )
    .sort((a, b) => a.at - b.at)
  let compiled = false
  if (kernel && typeof kernel.observe_decision === 'function' && events.length) {
    try {
      kernel.reset()
      compiled =
        events.every(
          (e, j) => kernel!.observe_decision(j, e.group, Number(e.delta > 0), e.decided, e.at) === 1,
        ) && kernel.compile(now) === events.length
    } catch {
      compiled = false
    }
  }
  const groups = [...new Set(events.map((e) => e.group))].map((key) => {
    const visits = events.filter((e) => e.group === key)
    const n = visits.length,
      wins = visits.filter((e) => e.delta > 0).length
    const value = compiled ? kernel!.accuracy(key) >>> 0 : 0
    const support = value >>> 16
    const weighted = support > 0 ? (value & 65535) / 10000 : wins / n
    const edge = visits.reduce((sum, e) => sum + e.delta, 0)
    const miss = visits.filter((e) => e.delta < 0).at(-1)
    return { label: categories[key], key, n, wins, edge, weighted, miss, support }
  })
  return {
    engine: compiled && groups.some((v) => v.support > 0),
    groups,
    count: events.length,
    wins: events.filter((x) => x.delta > 0).length,
  }
}
export function decisions(book: DailyBook, now = Date.now()) {
  const events = book.moves.flatMap((p) => {
    if (!p.to || p.moveIndex < 0 || !p.resolvedAt || !p.edge) return []
    return [{ group: p.alternative ? 40 : 41, decided: p.at, at: p.resolvedAt, delta: p.edge }]
  })
  return summarize(events, now)
}
export function replayMemory(past: Run[], now = Date.now()) {
  const unique = past.filter((r, i) => r.finished && past.findIndex((k) => r.day === k.day) === i)
  const events = unique.flatMap((r) => {
    if (!r.finished || r.picks.length !== 5 || !r.pickedAt) return []
    const deck = makeRun(r.day)
    if (!r.picks.every((id, i) => deck[i]?.ids.includes(id))) return []
    // Score the original choice before the player knew the result or could steal.
    return tally({ ...r, steal: -1 }, deck).items.flatMap(({ me, them, d, edge }, i) => {
      const decided = r.pickedAt?.[i] || 0
      if (!decided || !edge) return []
      const diff = (trend(me.id, d) ?? 0) - (trend(them.id, d) ?? 0)
      if (!d.private && Math.abs(diff) < 1e-6) return []
      return [
        {
          group: d.private ? 44 : diff > 0 ? 42 : 43,
          decided,
          at: r.finished!,
          delta: edge,
          id: me.id,
          duel: d,
        },
      ]
    })
  })
  const view = summarize(events, now)
  // A retry uses a different historical window for a company the player missed.
  // Only the original decision record and start date influence selection.
  const weak = view.groups.filter((g) => g.miss).sort((a, b) => a.weighted - b.weighted || b.n - a.n)[0]
  const miss = weak?.miss
  let practice = 0
  if (miss?.id && miss.duel && past[0]) {
    for (let i = 1; i <= 190; i++) {
      const deck = makeRun(past[0].day, i)
      if (deck.some((d) => d.ids.includes(miss.id!) && d.from !== miss.duel!.from)) {
        practice = i
        break
      }
    }
  }
  return { ...view, weak, practice }
}

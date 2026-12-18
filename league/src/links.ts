import {
  getCompany,
  validFund,
  Board,
  Match,
  Manager,
  Portfolio,
  LocalData,
  board,
  makeSwap,
  manager,
  done,
  idNew,
  emptyFund,
  boards,
  catalog,
  fundName,
} from './game'
export const site = () =>
  !__EMBED__ &&
  (location.pathname === '/league.html' ||
    document.querySelector('meta[name=standalone-venue]') !== null) &&
  /^https?:$/.test(location.protocol)
const pack = (data: any) => {
  const bytes = new TextEncoder().encode(JSON.stringify(data))
  return (
    'CMP2-' +
    btoa(String.fromCharCode(...bytes))
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '')
  )
}
export type Invite = {
  mode: 'swap' | 'duel' | 'answer'
  code: string
  id: string
  period: string
  person: Manager
  fund: Portfolio
  base?: Portfolio
  kind?: 'swap' | 'duel'
}
const unpack = (code: string) => {
  const hit = code.match(/CMP2-([\w-]{8,3200})/)
  if (!hit || hit[1].length >= 3200) throw Error('Paste a Compounder challenge or reply.')
  const raw = atob(hit[1].replace(/-/g, '+').replace(/_/g, '/'))
  return JSON.parse(new TextDecoder().decode(Uint8Array.from(raw, (c) => c.charCodeAt(0))))
}
export function encodeChallenge(m: Match, seat: number, mode: Invite['mode']) {
  if (!done(m) || m.board === 'today' || !m.people[seat]) throw Error('Choose a finished replay.')
  if (mode === 'answer' && (!m.parent || !m.incoming || seat !== 0))
    throw Error('There is no invite to answer.')
  const player = m.people[seat],
    f = m.funds[seat]
  const short = (x: Portfolio) => [x.ids, x.lead, x.note]
  return pack([
    2,
    mode,
    mode === 'answer' ? m.parent : m.id,
    m.board,
    player.name === 'You' ? 'Host' : player.name,
    player.team,
    short(f),
    mode === 'answer' ? short(m.funds[1]) : null,
    mode === 'answer' ? m.replyKind : null,
  ])
}
function cleanFund(p: unknown, period: string): Portfolio {
  if (!Array.isArray(p) || p.length !== 3) throw Error('Incomplete lineup.')
  const [ids, lead, note] = p
  const f = { ids, lead, note, locked: 1 }
  if (!validFund(f, period)) throw Error('Invalid lineup.')
  return f
}
export function readChallenge(code: string): Invite {
  const [v, mode, id, period, name, team, raw, base, kind] = unpack(code)
  if (
    v !== 2 ||
    !['swap', 'duel', 'answer'].includes(mode) ||
    typeof id !== 'string' ||
    !/^[a-f0-9]{16}$/.test(id) ||
    typeof name !== 'string' ||
    name.length > 24 ||
    !name.trim() ||
    typeof team !== 'string' ||
    team.length > 30 ||
    board(period).live
  )
    throw Error('Invalid invitation.')
  const fund = cleanFund(raw, period),
    original = mode === 'answer' ? cleanFund(base, period) : undefined
  if (original) {
    if (!['swap', 'duel'].includes(kind)) throw Error('Missing challenge type.')
    if (
      kind === 'swap' &&
      (fund.lead !== original.lead || fund.ids.filter((id, i) => id !== original.ids[i]).length !== 1)
    )
      throw Error('This challenge allows one swap only.')
  }
  return { mode, id, code, period, person: manager(name.trim(), team.trim()), fund, base: original, kind }
}
export function acceptChallenge(inv: Invite, s: LocalData, me: string): Match {
  const host = { ...inv.person }
  if (inv.mode === 'answer') {
    const found = s.records.find((m) => m.id === inv.id)
    if (!found || found.board !== inv.period) throw Error('This answer belongs to another round.')
    const who = found.funds.findIndex(
      (f) => f.lead === inv.base?.lead && f.ids.join(',') === inv.base.ids.join(','),
    )
    if (who < 0) throw Error('The original fund doesn’t match.')
    const comparison = [inv.id, who, inv.kind].join(':')
    const existing = s.records.find((x) => x.comparison === comparison)
    if (existing) {
      const same = existing.people.findIndex(
        (p, i) =>
          i > 0 &&
          p.name === host.name &&
          p.team === host.team &&
          existing.funds[i].lead === inv.fund.lead &&
          existing.funds[i].ids.join() === inv.fund.ids.join(),
      )
      if (same > 0) return existing
      if (existing.people.length >= 3) throw Error('Both friends have already joined this comparison.')
      return { ...existing, people: [...existing.people, host], funds: [...existing.funds, inv.fund] }
    }
    return {
      v: 1,
      id: idNew(),
      mode: 'blind',
      people: [found.people[who], host],
      board: found.board,
      funds: [found.funds[who], inv.fund],
      created: Date.now(),
      comparison,
      replyKind: inv.kind,
    }
  }
  const guest = me === 'You' ? 'Challenger' : me.trim().slice(0, 18) || 'Challenger'
  const m: Match = {
    v: 1,
    id: idNew(),
    mode: 'blind',
    people: [manager(guest), host],
    board: inv.period,
    funds: [emptyFund(), inv.fund],
    created: Date.now(),
    parent: inv.id,
    incoming: true,
    replyKind: inv.mode,
  }
  if (inv.mode === 'swap')
    return { ...makeSwap(m, 1, guest), parent: inv.id, incoming: true, replyKind: 'swap' }
  return m
}
export function href(code: string) {
  return site() ? location.origin + location.pathname + '#' + code : code
}
export function download(name: string, blob: Blob) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 30000)
}
export function saveGame(code: string) {
  if (__EMBED__) return
  readChallenge(code)
  const match = code.match(/CMP2-[\w-]+/)![0]
  const page =
    '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="referrer" content="no-referrer"><title>Compounder challenge</title><meta name="challenge" content="' +
    match +
    '">' +
    document.querySelector('style')!.outerHTML +
    '</head><body><div id="league"></div>' +
    document.querySelector('script')!.outerHTML +
    '</body></html>'
  download('Play-Compounder.html', new Blob([page], { type: 'text/html' }))
}

import React, { useState, useEffect, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Match,
  LocalData,
  initial,
  board,
  boards,
  done,
  newMatch,
  Mode,
  edit,
  lock,
  toggle,
  replace,
  makeSwap,
  capital,
  getCompany,
  activeSeat,
  current,
  rank,
  readable,
  compact,
  fundName,
  stake,
  pct,
  usd,
  sign,
  mark,
  isoDay,
  quote,
  valuation,
  makePitch,
  addMark,
  displayPrice,
  tradable,
  okUrl,
  validFund,
  tape,
  universe,
  entryValue,
  manager,
  idNew,
  fixture,
} from './game'
import {
  encodeChallenge,
  readChallenge,
  acceptChallenge,
  href,
  site,
  saveGame,
  download,
  Invite,
} from './links'
import { LiquidRail, illuminate } from './navigation'
import { opponent, challengeSelf } from './memory'
import { Brand, Sheet, Icon, Logo, Stack, Glyph } from './visual'
import { PriceBook, SetUp, Pitch, RoundChooser, Review } from './sheets'
import { Market, LeagueHeader } from './market'
import { Results } from './race'
import { GameLog, ScoreDetails, SendInvite, How, Prices, SharePoster } from './extras'
import { roomAction, RoomPanel, request, connected, CloudHome, Account } from './room'
import type { RoomState } from './shared'
import { History, applyHistory, totalPicks } from './game'
import { Trading } from './trade'
import { Today } from './today'
import { type Turn, decide } from './operator'
import { type Offer, saveOffer } from './deals'
import { updateLog, type RunMove } from './five'
import { DailyBook, recordDaily, latestBook } from './day'
let KEY = 'compounder.league.1'
let saved = true
function restore() {
  try {
    const val = JSON.parse(localStorage.getItem(KEY) || 'null') as LocalData
    if (val?.v === 1 && val.active?.funds && val.records && val.pitches && val.quotes) return val
  } catch {
    saved = false
  }
  return initial()
}
function persist(s: LocalData) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s))
  } catch {
    saved = false
  }
}
const menu: [string, Glyph, string][] = [
  ['today', 'flag', 'Today'],
  ['market', 'board', 'Draft'],
  ['league', 'podium', 'League'],
  ['scout', 'compass', 'Scout'],
  ['funds', 'wallet', 'My funds'],
]
type Panel = { k: string; id: string }
function scroll() {
  if (!__EMBED__) window.scrollTo(0, 0)
  const el = document.getElementById('scroll')
  if (el) el.scrollTop = 0
}
function withGame(s: LocalData, m: Match) {
  const old = s.active
  const keep = !old.hosted && (done(old) || old.funds.some((f, i) => f.ids.length && !old.people[i].house))
  const records = s.records.filter((a) => a.id !== m.id && a.id !== old.id)
  if (keep && old.id !== m.id) records.unshift(old)
  if (done(m) && !m.hosted) records.unshift(m)
  return { ...s, active: m, records: records.slice(0, 120) }
}
function App({ session }: { session: RoomState | null }) {
  const [room, saveRoom] = useState<RoomState | null>(session)
  const [local, store] = useState<LocalData>(() => {
    const val = restore()
    if (
      session &&
      val.active.mode === 'practice' &&
      val.active.people[0].name === 'You' &&
      !val.active.funds[0].locked
    )
      val.active.people[0].name = session.names[session.base]
    return val
  })
  const [history, prices] = useState<History>(tape)
  const [delayed, delay] = useState(true)
  const s: LocalData = room
    ? {
        ...local,
        me: room.names[room.base],
        pitches: room.pitches,
        reports: room.reports,
        quotes: room.quotes,
        daily: room.daily,
        runs: room.runs,
        offers: room.offers,
        deals: room.deals,
        stage: room.stage,
      }
    : local
  const [todayMode, modeToday] = useState(() => {
    const target =
      document.querySelector('meta[name="start"]')?.getAttribute('content') ||
      new URLSearchParams(location.search).get('play') ||
      ''
    return ['deal', 'run', 'five', 'move'].includes(target) ? target : 'deal'
  })
  const [view, page] = useState(
      session && new URLSearchParams(location.search).has('funds') ? 'funds' : 'today',
    ),
    [panel, change] = useState<Panel>({ k: '', id: '' }),
    [err, error] = useState('')
  const [auto, play] = useState(false),
    [fade, setFade] = useState(''),
    [out, setOut] = useState(0),
    [invite, offer] = useState<Invite | null>(null)
  const [handoff, setPass] = useState(false),
    [loading, wait] = useState(false),
    [online, remote] = useState<Match | null>(null)
  const version = useRef(0)
  const fetching = useRef(false)
  const draftCache = useRef<Record<string, Match>>({})
  const toastTimer = useRef<number | undefined>(undefined)
  const m = online || s.active,
    seat = m.hosted ? (m.base ?? 0) : Math.max(0, activeSeat(m)),
    person = m.people[seat],
    f = m.funds[seat],
    b = board(m.board)
  const set = (val: LocalData) => {
    const x = room
      ? {
          ...val,
          offers: undefined,
          deals: undefined,
          stage: undefined,
          runs: undefined,
          daily: undefined,
          pitches: [],
          quotes: [],
          reports: {},
        }
      : val
    persist(x)
    store(x)
  }
  function msg(text: string) {
    window.clearTimeout(toastTimer.current)
    setFade(text)
    toastTimer.current = window.setTimeout(() => setFade(''), 2400)
  }
  function fail(e: any) {
    error(e?.message || 'Something didn’t save.')
    if (!panel.k) msg(e?.message || 'Please try again.')
  }
  function close() {
    change({ k: '', id: '' })
    error('')
  }
  function go(to: string) {
    setPass(false)
    close()
    page(to)
    play(false)
    scroll()
  }
  function switchGame(match: Match, state = s, run = true) {
    remote(null)
    set(withGame(state, match))
    setOut(0)
    go('market')
    play(run && done(match))
  }
  function add(x: LocalData) {
    set({ ...s, ...x })
  }
  function read(code: string) {
    try {
      offer(readChallenge(code))
      open('accept')
    } catch {
      error('Paste a valid Compounder invite.')
    }
  }
  useEffect(() => {
    function inspect() {
      const meta = document.querySelector('meta[name="challenge"]')?.getAttribute('content')
      const value = location.hash.slice(1) || meta
      if (value?.startsWith('CMP2-')) {
        if (!location.hash && meta && s.active.incoming) {
          try {
            if (readChallenge(value).id === s.active.parent) return
          } catch {}
        }
        read(value)
        if (location.hash && !__EMBED__)
          try {
            window.history.replaceState(null, '', location.pathname + location.search)
          } catch {}
      }
    }
    inspect()
    persist(local)
    window.addEventListener('hashchange', inspect)
    return () => window.removeEventListener('hashchange', inspect)
  }, [])
  function start(mode: Mode, names: string[], which: string, club: string) {
    const game = newMatch(mode, which, names)
    const full = s.names.map((old, i) => names[i] || old)
    switchGame(game, { ...s, names: full, me: names[0], club })
  }
  function open(k: string, id = '') {
    error('')
    if (k === 'today') {
      modeToday(id || 'deal')
      go('today')
      return
    }
    if (room) {
      if (k === 'setup' && id !== 'local') {
        if (room.names.length === 1) {
          go('league')
          return
        }
        k = 'remote'
        id = 'new'
      }
      if (k === 'joinGame') {
        const match = room.games.find((g) => g.id === id)
        if (match) {
          remote(restoreDraft(match))
          go('market')
          play(false)
        }
        return
      }
      if (k === 'period' && m.hosted) {
        go('league')
        return
      }
      if (m.hosted && (k === 'share' || k === 'answer')) {
        k = 'poster'
        id = String(seat)
      }
      if (k === 'roomLeave') {
        remote(null)
        go('league')
        return
      }
      if (k === 'marks') {
        network({ action: 'refresh' })
        return
      }
    }
    if (k === 'pin') {
      const pinned = s.pinned.includes(id) ? s.pinned.filter((x) => x !== id) : [id, ...s.pinned]
      set({ ...s, pinned })
      if (!panel.k) msg(pinned.includes(id) ? 'Saved for later' : 'Removed')
      return
    }
    if (k === 'swap') {
      switchGame(makeSwap(m, +id, s.me))
      return
    }
    if (k === 'startCurrent') {
      const g = newMatch('season', 'today', [s.me])
      switchGame(toggle(g, 0, id, s.pitches))
      return
    }
    if (k === 'review' && f && !f.ids.length) k = 'help'
    if (k === 'resume') {
      if (online?.id === id) {
        go('market')
        return
      }
      const game = s.active.id === id ? s.active : s.records.find((a) => a.id === id)
      if (game) switchGame(game, s, false)
      return
    }
    if (k === 'quick') {
      const trial = newMatch('practice', 'boom', [s.me])
      switchGame(makeSwap(trial, 1, s.me))
      return
    }
    if (k === 'shadow') {
      switchGame(challengeSelf(s, id || 'boom'))
      return
    }
    if (k === 'roomLeave') {
      remote(null)
      go('league')
      return
    }
    change({ k, id })
  }
  function restoreDraft(match: Match): Match {
    const mine = match.base!,
      previous = draftCache.current[match.id]
    if (!previous || match.mode === 'snake' || match.funds[mine].locked) return match
    return {
      ...match,
      funds: match.funds.map((f, i) => (i === mine ? previous.funds[i] : f)),
      people: match.people.map((p, i) => (i === mine ? { ...p, team: previous.people[i].team } : p)),
    }
  }
  async function network(payload?: any, background = false) {
    if (!room || loading || (background && fetching.current)) return
    const action = payload?.action
    const call = ++version.current
    fetching.current = true
    if (!background) {
      wait(true)
      error('')
    }
    try {
      const val = await roomAction(payload)
      if (call !== version.current) return
      saveRoom(val)
      const existing = online?.id
      const next = val.games.find((g) => g.id === (action === 'start' ? val.created : existing))
      if (next && (!background || existing)) {
        if (next.funds[next.base!].locked) delete draftCache.current[next.id]
        remote((prev) => (background && prev?.id !== existing ? prev : restoreDraft(next)))
        if (online && !done(online) && done(next)) play(true)
      } else if (existing && !next) {
        remote(null)
        if (view === 'market') go('league')
      }
      if (background) return
      if (action === 'cancel') {
        go('league')
        return
      }
      if (action === 'pitch' && val.created) {
        open('added', val.created)
        return
      }
      if (action === 'report') {
        close()
        msg('Funding round shared.')
        return
      }
      if (action === 'five' || action === 'offer' || action === 'operate') return
      if (action === 'daily') {
        close()
        msg('Your call is in')
        return
      }
      if (action === 'name') {
        close()
        msg('Saved')
        return
      }
      if (action === 'refresh') {
        close()
        msg('Latest public close · ' + readable(val.quotes.at(-1)?.date || current, true))
        return
      }
      if (action === 'take' || action === 'lock' || action === 'start') {
        go('market')
        setOut(0)
        if (next && done(next)) play(true)
        return
      }
      close()
      msg('League updated')
    } catch (e: any) {
      if (!background) fail(e)
    } finally {
      if (call === version.current) {
        fetching.current = false
        if (!background) wait(false)
      }
    }
  }
  useEffect(() => {
    if (!session) return
    let on = true
    const update = async () => {
      try {
        const h = await request('/api/market', undefined, 28000)
        if (!on || !h?.days?.length || !tape.series.SPY || !h.series.SPY) throw Error()
        if (h.through > current) applyHistory(initial(), h)
        if (on) {
          prices(h)
          delay(!!h.delayed)
          network({ action: 'refresh' }, true)
        }
      } catch {
        if (on) delay(true)
      }
    }
    update()
    const onVisible = () => {
      if (!document.hidden) update()
    }
    document.addEventListener('visibilitychange', onVisible)
    const clock = window.setInterval(() => {
      if (!document.hidden) update()
    }, 900000)
    return () => {
      on = false
      document.removeEventListener('visibilitychange', onVisible)
      clearInterval(clock)
    }
  }, [session])
  useEffect(() => {
    if (!room || panel.k || loading) return
    if (!((online && !done(online)) || view === 'league' || view === 'today')) return
    const id = window.setInterval(
      () => {
        if (!document.hidden) network(undefined, true)
      },
      online && !done(online) ? 6000 : 32000,
    )
    return () => window.clearInterval(id)
  }, [online, loading, panel.k, view, room])
  function agree(intent: Turn) {
    if (room) {
      network({ ...intent, action: 'operate' })
      return
    }
    try {
      set({ ...s, ...decide(s.deals, s.stage, intent) })
      error('')
    } catch (e) {
      fail(e)
    }
  }
  function bid(intent: Offer) {
    if (room) {
      network({ ...intent, action: 'offer' })
      return
    }
    try {
      set({ ...s, offers: saveOffer(s.offers, intent) })
      error('')
    } catch (e) {
      fail(e)
    }
  }
  function runMove(intent: RunMove) {
    if (room) {
      network({ ...intent, action: 'five' })
      return
    }
    try {
      set({ ...s, runs: updateLog(s.runs, intent) })
      error('')
    } catch (e) {
      fail(e)
    }
  }
  function daily(intent: import('./day').Intent) {
    if (room) {
      network({ ...intent, action: 'daily', through: history.through })
      return
    }
    try {
      set({ ...s, daily: recordDaily(s.daily || { moves: [] }, history, intent) })
      close()
    } catch (e) {
      fail(e)
    }
  }
  function updateMatch(x: Match) {
    if (m.hosted) {
      draftCache.current[x.id] = x
      remote(x)
      return
    }
    set({ ...s, active: x })
  }
  function update(k: 'lead' | 'note' | 'name', v: string | number) {
    const next =
      k === 'name'
        ? { ...m, people: m.people.map((p, i) => (i === seat ? { ...p, team: String(v) } : p)) }
        : edit(m, seat, { [k]: v })
    updateMatch(next)
  }
  function choose(id: string) {
    try {
      if (m.mode === 'snake' && panel.k !== 'confirmDraft') {
        open('confirmDraft', id)
        return
      }
      if (m.hosted && m.mode === 'snake') {
        network({ action: 'take', id, round: m.id, pick: totalPicks(m) })
        return
      }
      if (m.mode !== 'swap' && m.mode !== 'snake' && !f.ids.includes(id) && f.ids.length === 5) {
        open('review')
        return
      }
      if (m.mode === 'swap' && f.ids.includes(id)) {
        open('review')
        return
      }
      const next = m.mode === 'swap' ? replace(m, seat, out, id) : toggle(m, seat, id, s.pitches)
      const review = panel.k === 'review'
      const committed = next.funds[seat].ids.length === 5
      updateMatch(next)
      if (m.mode === 'snake') {
        close()
        if (done(next)) {
          switchGame(next)
          return
        }
        if (activeSeat(next) !== seat) setPass(true)
        else msg(person.name + ' picks again')
        scroll()
        return
      }
      if (committed || review) open('review')
      else close()
      if (view === 'scout') {
        page('market')
        scroll()
      }
    } catch (e) {
      fail(e)
    }
  }
  function lockIt() {
    try {
      if (m.hosted) {
        network({ action: 'lock', round: m.id, ids: f.ids, lead: f.lead, team: person.team, note: f.note })
        return
      }
      const next = lock(m, seat, s)
      if (done(next)) switchGame(next)
      else {
        updateMatch(next)
        close()
        setPass(true)
        scroll()
      }
    } catch (e) {
      fail(e)
    }
  }
  function submit(input: { name: string; blurb: string; date: string; source: string; value: number }) {
    try {
      const c = panel.k === 'report' ? getCompany(panel.id, s.pitches) : null
      if (room) {
        network({ action: c ? 'report' : 'pitch', ...input, id: c?.id })
        return
      }
      if (c) {
        const changed = addMark(s, c, input.value, input.date, input.source, s.me)
        set(changed)
        close()
        msg('New round on record')
        return
      }
      const created = makePitch(s, input.name, input.blurb, input.value, input.date, input.source, s.me)
      const changed = { ...s, pitches: [created, ...s.pitches] }
      set(changed)
      open('added', created.id)
    } catch (e) {
      fail(e)
    }
  }
  function backNew(id: string) {
    if (b.live && !done(m) && f.ids.length < 5 && !m.hosted) {
      choose(id)
      page('market')
      scroll()
      return
    }
    const g = newMatch('season', 'today', [s.me])
    switchGame(toggle(g, 0, id, s.pitches))
  }
  function choosePeriod(p: string) {
    if (p === 'today' && !b.live) {
      open('seasonStart')
      return
    }
    let mode = m.mode === 'season' || m.hosted ? 'practice' : m.mode
    if ((mode === 'snake' || mode === 'blind') && !m.parent && !m.base) {
      start(
        mode,
        m.people.map((p) => p.name),
        p,
        s.club,
      )
    } else start(p === 'today' ? 'season' : 'practice', [s.me], p, s.club)
  }
  function setReplaceSlot(i: number) {
    if (m.mode === 'swap' && f.ids.join() !== m.funds[1].ids.join()) {
      updateMatch(edit(m, 0, { ids: [...m.funds[1].ids] }))
    }
    setOut(i)
  }
  const props = { s, m, seat, choose, open, out, setOut: setReplaceSlot, go }
  const { k, id } = panel
  const inspect = ['scouted', 'asset', 'report', 'added', 'confirmDraft'].includes(k)
    ? getCompany(id, s.pitches)
    : null
  const titles: Record<string, string> = {
    setup: 'Play with friends',
    period: 'Choose a round',
    help: 'How to play',
    pitch: 'Bring a startup',
    report: 'New valuation',
    review: m.mode === 'swap' ? 'Your one swap' : 'Your lineup',
    added: 'You found it first',
    share: 'Challenge a friend',
    import: 'Open invite',
    host: 'Choose your fund',
    answer: 'Send your result',
    accept: invite?.mode === 'answer' ? 'A reply is in' : 'You’re up',
    confirmDraft: 'Take this company?',
    order: 'Draft order',
    roundStats: 'How scoring works',
    original: 'The original fund',
    resultAsset: 'Behind the result',
    poster: 'Your fund',
    marks: 'Update prices',
    seasonStart: 'Start an ongoing fund',
    remote: 'Friends match',
    account: 'My account',
    trade: 'On-chain swaps',
  }
  function content() {
    if (k === 'setup')
      return (
        <SetUp preset={id === 'snake' || id === 'season' ? id : 'blind'} s={s} start={start} open={open} />
      )
    if (k === 'review') return <Review {...props} close={close} update={update} lockIt={lockIt} />
    if (k === 'period')
      return <RoundChooser s={s} pick={choosePeriod} challenge={(period) => open('shadow', period)} />
    if (k === 'help' || k === 'roundStats') return <How open={open} close={close} />
    if (k === 'seasonStart')
      return (
        <>
          <p>
            Start with $1M at the latest recorded prices. Log later funding rounds and update the listed
            companies’ closing prices to watch your fund change.
          </p>
          <button className="primary" onClick={() => start('season', [s.me], 'today', s.club)}>
            Start solo
          </button>
          <button className="softBtn" onClick={() => open('setup', 'season')}>
            Play with friends
          </button>
        </>
      )
    if ((k === 'scouted' || k === 'asset') && inspect)
      return <PriceBook {...props} scout={k === 'scouted'} c={inspect} />
    if (k === 'pitch' || k === 'report')
      return <Pitch onSave={submit} report={inspect || undefined} author={s.me} />
    if (k === 'added' && inspect)
      return (
        <>
          <div className="spread">
            <Logo c={inspect} sz={56} />
            <div className="expand">
              <h2>{inspect.name}</h2>
              <small>
                Scouted by {inspect.author} · {valuation(inspect.marks![0].value)}
              </small>
            </div>
          </div>
          <p>{inspect.blurb}</p>
          <p>
            It’s now in Scout and available for your ongoing league. Past replays keep their original
            lineups.
          </p>
          <button className="primary" onClick={() => backNew(id)}>
            {b.live && !done(m) && f.ids.length < 5 ? 'Add to my fund' : 'Start a new fund with it'}{' '}
            <Icon id="arrow" />
          </button>
          <button className="softBtn" onClick={() => open('scouted', id)}>
            See the discovery
          </button>
        </>
      )
    if (k === 'confirmDraft' && inspect)
      return (
        <>
          <div className="spread">
            <Logo c={inspect} sz={52} />
            <h2 className="expand">{inspect.name}</h2>
            <b>$200k</b>
          </div>
          <p>
            {person.name} gets {inspect.name}. The rest of the league will have to pick someone else.
          </p>
          <button className="primary" onClick={() => choose(id)}>
            Draft {inspect.name}
            <Icon id="tick" />
          </button>
        </>
      )
    if (k === 'order')
      return (
        <>
          <p>Turn order reverses each round. Each company can only be picked once.</p>
          {m.people.map((p, i) => (
            <div key={i} className="spread holding">
              <b>{p.name}</b>
              <Stack f={m.funds[i]} added={s.pitches} />
            </div>
          ))}
          <button className="primary" onClick={close}>
            Back to draft
          </button>
        </>
      )
    if (k === 'original')
      return (
        <>
          <h3>{fundName(m.people[1])}</h3>
          {m.funds[1].ids.map((id, i) => (
            <button
              key={id}
              className="choiceRow"
              onClick={() => {
                setReplaceSlot(i)
                close()
              }}
            >
              <Logo c={getCompany(id)} />
              <b className="expand">{getCompany(id).name}</b>
              {compact(stake(m.funds[1], i))}
              <Icon id="swap" />
            </button>
          ))}
        </>
      )
    if (k === 'resultAsset') return <ScoreDetails id={id} s={s} m={m} open={open} />
    if (k === 'import')
      return (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            read(String(new FormData(e.currentTarget).get('code')))
          }}
        >
          <label>
            Paste the link or code
            <textarea name="code" placeholder="CMP2-…" rows={4} maxLength={4100} />
          </label>
          <button className="primary">Open challenge</button>
        </form>
      )
    if (k === 'accept' && invite)
      return (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            try {
              const name = String(new FormData(e.currentTarget).get('who') || '').trim() || s.me
              switchGame(acceptChallenge(invite, s, name), { ...s, me: name })
            } catch (e) {
              fail(e)
            }
          }}
        >
          <h3>
            {fundName(invite.person)} · {board(invite.period).title}
          </h3>
          {invite.mode !== 'answer' ? (
            <>
              <p>
                {invite.mode === 'swap'
                  ? 'Keep four. Change the one company you’d drop. See if your pick makes more money.'
                  : 'Build your five from the same starting date. Their picks stay hidden until you finish.'}
              </p>
              {invite.mode === 'swap' && <Stack f={invite.fund} sz={45} />}
              <label>
                Your name
                <input
                  name="who"
                  maxLength={18}
                  defaultValue={s.me === 'You' ? '' : s.me}
                  placeholder="Challenger"
                />
              </label>
            </>
          ) : (
            <p>Play out both funds on one chart.</p>
          )}
          <button className="primary">
            {invite.mode === 'answer' ? 'Compare results' : 'Play challenge'}
          </button>
        </form>
      )
    if (k === 'host')
      return (
        <>
          <p>Pick a finished replay. Your friend can swap one or try to beat the whole fund.</p>
          {s.records
            .filter((r) => done(r) && r.board !== 'today')
            .map((r) => (
              <button
                className="choiceRow"
                key={r.id}
                onClick={() => {
                  switchGame(r, s, false)
                  open('share', '0')
                }}
              >
                <Stack f={r.funds[0]} sz={26} />
                <span className="expand">{board(r.board).title}</span>
                <Icon id="right" />
              </button>
            ))}
          <button className="softBtn" onClick={() => open('period')}>
            Start a replay
          </button>
        </>
      )
    if (k === 'share' || k === 'answer')
      return <SendInvite m={m} seat={k === 'answer' ? 0 : +id} answer={k === 'answer'} />
    if (k === 'poster') return <SharePoster s={s} m={m} seat={+id} />
    if (k === 'marks')
      return (
        <Prices
          s={s}
          done={(x) => {
            set(x)
            close()
          }}
          open={open}
        />
      )
    if (k === 'remote' && room)
      return (
        <RoomPanel
          room={room}
          busy={loading}
          active={id === 'new' ? null : online}
          run={network}
          open={open}
        />
      )
    if (k === 'trade' && room) return <Trading />
    if (k === 'account' && room) return <Account room={room} busy={loading} run={network} />
    return null
  }
  return (
    <div className="frame" onPointerMove={illuminate} onPointerDown={illuminate}>
      {!handoff && (
        <header className="appBar">
          <button className="desktopBrand" aria-label="About Compounder" onClick={() => open('help')}>
            <Brand />
          </button>
          <LiquidRail
            active={view}
            choose={go}
            options={menu.map(([key, icon, name]) => {
              const results = key === 'market' && done(m)
              return { key, icon: results ? 'chart' : icon, label: results ? 'Match' : name }
            })}
          />
          <div className="desktopActions">
            {room ? (
              <button className="playfriends" onClick={() => open('account')}>
                <span>{s.me}</span>
                <Icon id="down" size={14} />
              </button>
            ) : (
              <button className="playfriends" onClick={() => open('setup')}>
                <Icon id="people" size={17} />
                Play friends
              </button>
            )}
          </div>
        </header>
      )}
      <main id="scroll" className={view === 'market' && !done(m) && !handoff ? 'hasMarket' : ''}>
        {handoff ? (
          <div className="passView" data-colour={seat}>
            <Brand />
            <div>
              <div className="eyebrow">Pass the phone</div>
              <h1>{person.name}, you’re up.</h1>
              <p>
                {m.mode === 'snake'
                  ? 'Pick one before it goes.'
                  : 'Your friends’ picks stay hidden until everyone has finished.'}
              </p>
            </div>
            <button
              className="limeBtn"
              onClick={() => {
                setPass(false)
                scroll()
              }}
            >
              I’m ready <Icon id="arrow" />
            </button>
          </div>
        ) : view === 'today' ? (
          <Today
            agree={agree}
            mode={todayMode}
            setMode={modeToday}
            bid={bid}
            turn={runMove}
            h={history}
            delayed={delayed}
            s={s}
            room={room}
            busy={loading}
            submit={daily}
            open={open}
            go={go}
            error={err}
          />
        ) : view === 'league' && room ? (
          <CloudHome room={room} s={s} active={online} busy={loading} run={network} open={open} />
        ) : view === 'scout' ? (
          <Market props={props} scout />
        ) : view === 'league' || view === 'funds' ? (
          <GameLog s={s} m={m} type={view} open={open} go={go} />
        ) : done(m) ? (
          <Results s={s} m={m} me={seat} key={m.id} auto={auto} go={go} open={open} />
        ) : m.hosted && (f.locked || (m.mode === 'snake' && activeSeat(m) !== seat)) ? (
          <div className="inner">
            <h1>Waiting for the room</h1>
            {room && <RoomPanel room={room} active={m} busy={loading} run={network} open={open} />}
          </div>
        ) : (
          <Market key={m.id + '-' + seat} props={props} />
        )}
        {!saved && <small>Storage is unavailable here. Keep this window open or share your result.</small>}
      </main>
      {k && (
        <Sheet title={titles[k] || inspect?.name || 'Compounder'} close={close}>
          {content()}
          {err && (
            <p className="error" role="alert">
              {err}
            </p>
          )}
        </Sheet>
      )}
      {fade && (
        <div role="status" className="toast">
          {fade}
        </div>
      )}
    </div>
  )
}
const root = createRoot(document.getElementById('league')!)
async function boot() {
  if (!connected()) {
    root.render(<App session={null} />)
    return
  }
  root.render(
    <div className="boot">
      <Brand />
      <p>Opening your league…</p>
    </div>,
  )
  try {
    const session = await roomAction()
    KEY += '.' + session.base
    root.render(<App session={session} />)
  } catch {
    root.render(
      <div className="inner">
        <h2>Couldn’t reach your league</h2>
        <button className="primary" onClick={() => boot()}>
          Retry
        </button>
      </div>,
    )
  }
}
boot()

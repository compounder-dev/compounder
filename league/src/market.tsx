import React, { useMemo, useState, useRef, useEffect } from 'react'
import { Logo, Icon, Brand, Spark, Stack } from './visual'
import {
  getCompany,
  isoDay,
  universe,
  tradable,
  board,
  displayPrice,
  entryValue,
  capital,
  usd,
  compact,
  stake,
  ticket,
  count,
  mark,
  Board,
  Company,
  Portfolio,
  Match,
  LocalData,
  snakeTurn,
  fundName,
  activeSeat,
  pct,
  readable,
  valuation,
  current,
} from './game'

type Props = {
  s: LocalData
  m: Match
  seat: number
  choose: (id: string) => void
  open: (type: string, id?: string) => void
  out: number
  setOut: (i: number) => void
  selected?: string
  go: (to: string) => void
}
export function LeagueHeader({ open, room }: { open: Props['open']; room?: string }) {
  return (
    <header className={'heroBar spread' + (room ? ' contextBar' : '')}>
      <button aria-label="About Compounder" onClick={() => open('help')}>
        <Brand />
      </button>
      <button className="playfriends" onClick={() => open(room ? 'remote' : 'setup')}>
        <Icon id="plusUser" size={17} />
        {room || 'Play friends'}
      </button>
    </header>
  )
}
function Bill({ s, m, seat, open, out, setOut }: Props) {
  const b = board(m.board),
    f = m.funds[seat],
    p = m.people[seat],
    snake = m.mode === 'snake',
    swap = m.mode === 'swap'
  const amount = swap ? stake(f, out) : capital - f.ids.length * ticket
  return (
    <div className="bill" data-colour={seat}>
      <LeagueHeader open={open} room={m.hosted ? 'Room' : undefined} />
      <div className="billBody">
        <div className="spread labels">
          <span>
            {swap
              ? 'SWAP BUDGET'
              : snake
                ? fundName(p) + ' · ON THE CLOCK'
                : f.ids.length === 5
                  ? 'FANTASY FUND'
                  : 'FANTASY CASH'}
          </span>
          <button onClick={() => open('period')} className="dateControl">
            <Icon id={b.live ? 'chart' : 'history'} size={15} />
            {b.short}
            <Icon id="down" size={13} />
          </button>
        </div>
        <div className="dollar">
          <span key={amount} className="cashNumber">
            {usd(!swap && amount === 0 ? capital : amount)}
          </span>
        </div>
        <div className="fundSlots">
          {Array.from({ length: 5 }, (_, i) => {
            const id = f.ids[i]
            return (
              <button
                key={i}
                className={'slot ' + (id ? 'in ' : '') + (swap && out === i ? 'going' : '')}
                aria-label={
                  id
                    ? (swap ? 'Replace ' : 'Edit ') + getCompany(id, s.pitches).name
                    : 'Empty position ' + (i + 1)
                }
                onClick={() => {
                  if (id) {
                    if (swap) setOut(i)
                    else open(snake ? 'asset' : 'review', id)
                  } else
                    document
                      .querySelector('#market')
                      ?.scrollIntoView({ block: 'start', behavior: 'smooth' })
                }}
              >
                {id ? (
                  <>
                    <Logo c={getCompany(id, s.pitches)} sz={40} />
                    {i === f.lead ? (
                      <i className="leadOrbit">
                        <Icon id="star" size={12} fill />
                      </i>
                    ) : null}
                  </>
                ) : (
                  <Icon id="add" size={19} />
                )}
              </button>
            )
          })}
        </div>
        <div className="spread billCaption">
          <span>
            {swap
              ? 'Tap a company to drop it'
              : snake
                ? m.people[seat].name + '’s pick'
                : f.ids.length === 5
                  ? 'Five companies selected'
                  : 'Pick 5 · $200k each'}
          </span>
          <button
            onClick={() =>
              open(snake ? 'order' : swap && f.ids.join() === m.funds[1].ids.join() ? 'original' : 'review')
            }
            className="textLink"
          >
            {snake
              ? 'Draft order'
              : swap && f.ids.join() === m.funds[1].ids.join()
                ? 'See original'
                : f.ids.length === 5
                  ? 'Review fund'
                  : 'My lineup'}{' '}
            <Icon id="arrow" size={16} />
          </button>
        </div>
      </div>
    </div>
  )
}
export function Market({ props, scout = false }: { props: Props; scout?: boolean }) {
  const { s, m, seat, choose, open, setOut, out, go } = props
  const b = board(m.board),
    f = m.funds[seat],
    me = m.people[seat]
  const [filter, setFilter] = useState('All'),
    [q, setQ] = useState(''),
    [search, setSearch] = useState(false),
    [sticky, setSticky] = useState(false)
  const [draftTab, setTab] = useState('Free')
  const [category, setCat] = useState('')
  const which = scout ? board('today') : b,
    rows = universe(which, s.pitches),
    ref = useRef<HTMLDivElement>(null)
  const swap = m.mode === 'swap',
    snake = m.mode === 'snake',
    practice = m.mode === 'practice',
    ready = f.ids.length === 5,
    changed = swap && f.ids.join() !== m.funds[1].ids.join()
  const unavailable = (id: string) => m.funds.findIndex((p) => p.ids.includes(id))
  const visible = rows.filter(
    (c) =>
      (filter === 'All' ||
        (filter === 'Private' && c.marks) ||
        (filter === 'Public' && !c.marks) ||
        (filter === 'Saved' && s.pinned.includes(c.id))) &&
      (!category || c.sector === category) &&
      (!q.trim() ||
        [c.name, c.id, c.sector, c.blurb].join(' ').toLowerCase().includes(q.trim().toLowerCase())) &&
      (scout || !snake || (draftTab === 'Taken') === unavailable(c.id) >= 0) &&
      (scout || !swap || !m.funds[1].ids.includes(c.id)),
  )
  useEffect(() => {
    if (!ref.current || scout) return
    const observer = new IntersectionObserver(([entry]) => setSticky(!entry.isIntersecting), {
      threshold: 0.03,
    })
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [scout])
  const menu = ['All', 'Private', 'Public', 'Saved']
  const talk = swap
    ? 'Change one pick'
    : snake
      ? me.name + ' drafts next'
      : m.mode === 'season'
        ? 'Open season'
        : practice
          ? 'Build your fund'
          : me.name + '’s fund'
  return (
    <>
      {!scout ? (
        <div className="draftHead" ref={ref}>
          <Bill {...props} />
        </div>
      ) : (
        <div className="mast">
          <LeagueHeader open={open} />
          <div className="smallRole">ON THE RADAR</div>
          <h1>Scout</h1>
          <p>Found a company we missed?</p>
          <button className="limeBtn" onClick={() => open('pitch')}>
            <Icon id="add" size={17} />
            Bring a startup
          </button>
        </div>
      )}
      <div className="market" id="market">
        <div className="bodyHeading spread">
          <h1>{scout ? 'Companies' : talk}</h1>
          <div className="inline">
            {!scout && (
              <button className="addPitch" onClick={() => open('pitch')}>
                <Icon id="add" size={15} />
                Startup
              </button>
            )}
            <button
              className="circle"
              aria-label={search ? 'End search' : 'Search companies'}
              onClick={() => {
                setSearch(!search)
                setQ('')
                setCat('')
              }}
            >
              <Icon id={search ? 'remove' : 'find'} size={19} />
            </button>
          </div>
        </div>
        {!scout && (
          <div className="subhead">
            {swap ? (
              <>
                {changed ? 'Swapped ' : 'Replace '}
                <strong>{getCompany(m.funds[1].ids[out]).name}</strong>{' '}
                {changed
                  ? 'with ' + getCompany(f.ids[out]).name
                  : 'in ' + fundName(m.people[1]) + '’s fund.'}
              </>
            ) : snake ? (
              'Each company goes to one friend only.'
            ) : b.live ? (
              'Latest closes and reported valuations.'
            ) : (
              <button className="smallLink" onClick={() => open('period')}>
                {b.title} ·{' '}
                {b.id === 'week'
                  ? '5 days'
                  : b.id === 'boom'
                    ? '6 months'
                    : b.id === 'winter'
                      ? '4 months'
                      : '3 months'}{' '}
                in 12 seconds <Icon id="right" size={13} />
              </button>
            )}
          </div>
        )}
        {search && (
          <div className="search spread">
            <input
              autoFocus
              type="search"
              placeholder="Search by name, stock or sector"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
            <select aria-label="Industry" value={category} onChange={(e) => setCat(e.target.value)}>
              <option value="">All sectors</option>
              {[...new Set(rows.map((c) => c.sector))].sort().map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </div>
        )}
        <div className="filters">
          {menu.map((k) => (
            <button
              key={k}
              aria-pressed={filter === k}
              onClick={() => setFilter(k)}
              className={filter === k ? 'active' : ''}
            >
              {k}
            </button>
          ))}
        </div>
        {snake && !scout && (
          <div className="snakeTools spread">
            {['Free', 'Taken'].map((k) => (
              <button key={k} onClick={() => setTab(k)} className={k === draftTab ? 'bolded' : ''}>
                {k === 'Free' ? 'Available' : 'Already drafted'}
              </button>
            ))}
          </div>
        )}
        <div className="items">
          {visible.map((c) => {
            const taken = snake ? unavailable(c.id) : -1,
              inFund = f.ids.includes(c.id),
              id = c.id,
              value = entryValue(c, which, s)
            const stage = c.marks
              ? mark(c, which.live ? isoDay() : which.from, which.live ? s.reports[c.id] : [])?.kind.split(
                  ' ·',
                )[0]
              : null
            const sub = c.author
              ? 'Via ' + c.author
              : c.marks
                ? stage?.startsWith('Series') || stage === 'Seed'
                  ? stage + ' · ' + c.sector
                  : 'Private · ' + c.sector
                : c.id + ' · ' + c.sector
            const detail = () => open(scout ? 'scouted' : 'asset', id)
            return (
              <div className={'marketRow ' + (inFund && !scout ? 'held' : '')} key={id}>
                <button className="findAsset" aria-label={'About ' + c.name} onClick={detail}>
                  <Logo c={c} sz={44} />
                  <span className="rowName">
                    <strong>{c.name}</strong>
                    <small>{sub}</small>
                  </span>
                  <span className="rowPrice">
                    <b>{displayPrice(c, value)}</b>
                    <small>{c.marks ? 'Valuation' : 'Per share'}</small>
                  </span>
                </button>
                {scout ? (
                  <button
                    className={'addStock ' + (s.pinned.includes(id) ? 'on' : '')}
                    aria-label={'Save ' + c.name}
                    onClick={() => open('pin', id)}
                  >
                    <Icon id="pin" fill={s.pinned.includes(id)} size={17} />
                  </button>
                ) : taken >= 0 ? (
                  <b className="taken">{m.people[taken].name.slice(0, 3)}</b>
                ) : (
                  <button
                    className={'addStock ' + (inFund ? 'on' : '')}
                    data-id={id}
                    aria-label={
                      (swap && inFund
                        ? 'Review '
                        : inFund
                          ? 'Remove '
                          : swap
                            ? 'Swap in '
                            : snake
                              ? 'Draft '
                              : 'Add ') + c.name
                    }
                    aria-pressed={inFund}
                    onClick={() => (swap && inFund ? open('review') : choose(id))}
                  >
                    <Icon id={inFund ? 'tick' : swap ? 'swap' : 'add'} size={20} />
                  </button>
                )}
              </div>
            )
          })}
          {!visible.length && (
            <div className="blank">
              {filter === 'Saved' ? 'Bookmark a company to save it here.' : 'No companies match.'}
              <button className="softBtn" onClick={() => open('pitch')}>
                Bring a startup
              </button>
            </div>
          )}
        </div>
        <div className="footnote">
          {visible.length} on this board ·{' '}
          {which.live
            ? 'Snapshot ' + readable(s.quotes.at(-1)?.date || current, true)
            : 'Prices as of ' + readable(which.from, true)}
          .<br />
          Private marks come from disclosed rounds. These are fantasy holdings.
        </div>
      </div>
      {!scout && (sticky || (ready && !swap) || changed) && (
        <div className="dock">
          <button className="miniStack" onClick={() => open(snake ? 'order' : 'review')}>
            {f.ids.length ? <Stack f={f} added={s.pitches} sz={27} /> : <Icon id="wallet" />}
            <span>{swap ? (changed ? '1 swap' : '0 swaps') : f.ids.length + ' / 5'}</span>
          </button>
          <button
            className="dockMain"
            onClick={() => open(snake ? 'order' : swap && !changed ? 'original' : 'review')}
          >
            {snake
              ? 'Order'
              : swap && !changed
                ? 'See original'
                : ready
                  ? 'Review fund'
                  : f.ids.length
                    ? 'My lineup'
                    : 'How to play'}
            <Icon id="arrow" size={17} />
          </button>
        </div>
      )}
    </>
  )
}

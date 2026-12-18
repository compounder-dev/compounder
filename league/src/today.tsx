import React, { useMemo, useState, useEffect } from 'react'
import {
  type LocalData,
  type History,
  isoDay,
  readable,
  getCompany,
  catalog,
  usd,
  sign,
  pct,
  mark,
  valuation,
} from './game'
import {
  dataForToday,
  type Intent,
  bank,
  baseLine,
  decisionName,
  marketReady,
  movePct,
  sessionStart,
} from './day'
import type { RoomState } from './shared'
import type { Offer } from './deals'
import type { RunMove } from './five'
import { ReviewMoves } from './insights'
import { Operator } from './ceo'
import { type Turn } from './operator'
import { LiquidRail } from './navigation'
import { Five } from './run'
import { Deal } from './deal'
import { Icon, Logo, Brand, Sheet } from './visual'
import stories from '../data/stories.json'

type Props = {
  agree: (choice: Turn) => void
  s: LocalData
  room: RoomState | null
  h: History
  delayed: boolean
  busy: boolean
  turn: (x: RunMove) => void
  open: (k: string, id?: string) => void
  go: (v: string) => void
  error: string
  bid: (x: Offer) => void
  submit: (x: Intent) => void
  mode: string
  setMode: (s: string) => void
}
function Move({ s, h, room, delayed, open, submit, busy, error, go }: Props) {
  const book = s.daily || { moves: [] },
    at = room?.serverTime || Date.now(),
    day = isoDay(at)
  const { held, biggest, alternate, look } = dataForToday(h, book, s, at)
  const list = baseLine(book),
    last = book.moves.at(-1),
    ready = !last || (!!last.to && last.day < day)
  const [out, remove] = useState(''),
    [into, add] = useState(''),
    [why, note] = useState(''),
    [panel, ask] = useState('')
  const a = getCompany(out && list.includes(out) ? out : held.id),
    b = getCompany(into && !list.includes(into) ? into : biggest.id)
  const enabled = marketReady(h, at) && !(room && delayed)
  const others = catalog
    .filter((c) => !c.marks && !list.includes(c.id))
    .sort((x, y) => movePct(h, y.id) - movePct(h, x.id))
  const m = mark(look, day, s.reports[look.id])
  const stat = (id: string) => {
    const rate = movePct(h, id)
    return <b className={rate >= 0 ? 'positive' : 'loss'}>{pct(rate)}</b>
  }
  const fresh = [...stories].reverse()
  function zoom(id: string) {
    const c = getCompany(id),
      event = fresh.find((x) => x.id === id && x.date <= day)
    const p = c.marks ? mark(c, day, s.reports[id])! : null
    return (
      <article key={id} className="newsBit">
        <button className="spread companyPulse" onClick={() => open('scouted', id)}>
          <Logo c={c} sz={40} />
          <span className="expand">
            <strong>{c.name}</strong>
            <small>
              {p ? 'Private · ' + readable(p.date, true) : c.sector + ' · ' + readable(h.through)}
            </small>
          </span>
          {p ? <b>{valuation(p.value)}</b> : stat(id)}
          <Icon id="right" size={15} />
        </button>
        {event && (!p || event.date >= p.date) ? (
          <>
            <h3>{event.title}</h3>
            <p>{event.body}</p>
            <a target="_blank" rel="noreferrer" href={event.url}>
              {readable(event.date, true)} · Source ↗
            </a>
          </>
        ) : (
          <>
            <p>
              {c.blurb} {c.angle}
            </p>
            {p ? (
              <a href={p.source} target="_blank" rel="noreferrer">
                Funding source ↗
              </a>
            ) : (
              <small>
                {pct(movePct(h, id, 5))} over five closes · S&amp;P 500 ETF {pct(movePct(h, 'SPY', 5))}
              </small>
            )}
          </>
        )}
      </article>
    )
  }
  function lock(hold: boolean) {
    submit({ hold, reason: why, out: a.id, into: b.id })
  }
  return (
    <section className="inner liveMove">
      <div className="spread dealKicker">
        <span className="eyebrow">Ongoing fantasy fund</span>
        <small>
          {delayed ? 'Saved' : 'US'} close · {readable(h.through)}
        </small>
      </div>
      <div className="spread">
        <h1>{usd(bank(book))}</h1>
        <button className="textLink" onClick={() => ask('Rules')}>
          How it works <Icon id="info" size={15} />
        </button>
      </div>
      <div className="fundSlots">
        {list.map((id) => (
          <button
            className={'slot in ' + (ready && id === a.id ? 'going' : '')}
            onClick={() => (ready ? remove(id) : open('scouted', id))}
            aria-label={(ready ? 'Consider replacing ' : 'View ') + getCompany(id).name}
            key={id}
          >
            <Logo c={getCompany(id)} sz={36} />
          </button>
        ))}
      </div>
      {ready ? (
        <>
          <h2>Keep {a.name}?</h2>
          <p>Pick any of your five above. Change one company or stick with what you own.</p>
          <div className="buttonPair">
            {[a, b].map((c, i) => (
              <button
                className="compareChoice"
                key={i}
                onClick={() => (i ? ask('Challengers') : open('scouted', c.id))}
              >
                <small>{i ? 'Challenger' : 'In your fund'}</small>
                <Logo c={c} sz={40} />
                <strong>{c.name}</strong>
                <span className="inline">
                  {stat(c.id)}
                  <Icon id={i ? 'down' : 'right'} size={14} />
                </span>
              </button>
            ))}
          </div>
          <small className="info">Last close vs prior day · S&amp;P 500 ETF {pct(movePct(h, 'SPY'))}</small>
          <input
            aria-label="Reason for your move"
            maxLength={96}
            placeholder="Your reason, if you want to share it"
            value={why}
            onChange={(e) => note(e.target.value)}
          />
          <div className="runAction">
            <button className="softBtn" disabled={!enabled || busy} onClick={() => lock(true)}>
              Keep {a.id}
            </button>
            <button className="primary" disabled={!enabled || busy} onClick={() => lock(false)}>
              Take {b.id} <Icon id="swap" size={16} />
            </button>
          </div>
          <small className="info">
            {!enabled
              ? 'Waiting for recent market data. Today’s other games are open.'
              : sessionStart(h, at) === h.through
                ? 'One call. Scored at the next US close.'
                : 'One call. Your score runs from the next US close to the one after that.'}
          </small>
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
        </>
      ) : last ? (
        <div className="tile">
          <span className="eyebrow">{last.to ? 'Result' : 'Locked · ' + readable(last.day, true)}</span>
          <h2>{decisionName(last)}</h2>
          <p>
            {last.to
              ? sign(last.gain!) + ' across all five. ' + sign(last.edge!) + ' from your decision.'
              : 'Your call is in. Waiting for the next full scoring window.'}
          </p>
          {last.reason && <p>“{last.reason}”</p>}
          <button className="primary" onClick={() => go('league')}>
            See friends’ moves <Icon id="people" size={16} />
          </button>
        </div>
      ) : null}
      <ReviewMoves book={book} at={at} />
      {book.moves.filter((x) => x.to).length > 0 && (
        <>
          <h2>Decision history</h2>
          {book.moves
            .filter((x) => x.to)
            .slice(-5)
            .reverse()
            .map((p) => (
              <div className="spread holding" key={p.at}>
                <span className="expand">
                  <strong>{decisionName(p)}</strong>
                  <small>
                    {readable(p.from!)} – {readable(p.to!)}
                  </small>
                </span>
                <span className="change">
                  <b>{sign(p.edge!)}</b>
                  <small>vs other choice</small>
                </span>
              </div>
            ))}
        </>
      )}
      <h2>Inside the numbers</h2>
      <small>Company reports have their own dates. Prices use {readable(h.through, true)}.</small>
      {[a.id, b.id, look.id, ...(alternate.id === b.id ? [] : [alternate.id])].map(zoom)}
      <button className="softBtn" onClick={() => go('scout')}>
        Scout more companies <Icon id="compass" size={18} />
      </button>
      {panel && (
        <Sheet title={panel} close={() => ask('')}>
          {panel === 'Rules' ? (
            <>
              <p>
                Everyone starts with the same five stocks and $1M in fantasy money. Each day you play, the
                five get equal weight. Choose one swap or keep all five.
              </p>
              <p>
                Before 9.30am in New York we use the previous close. After the open we start at the next
                close. Your move finishes one session later. Weekends and holidays can take longer.
              </p>
              <p>
                Your fund carries the score forward. Skipped days are flat. For each decision we track what
                you made or gave up compared to the other choice.
              </p>
              <button className="primary" onClick={() => ask('')}>
                Got it
              </button>
            </>
          ) : (
            others.map((c) => (
              <button
                key={c.id}
                className="choiceRow"
                onClick={() => {
                  add(c.id)
                  ask('')
                }}
              >
                <Logo c={c} sz={36} />
                <span className="expand">
                  <strong>{c.name}</strong>
                  <small>{c.sector}</small>
                </span>
                {stat(c.id)}
              </button>
            ))
          )}
        </Sheet>
      )}
    </section>
  )
}
export function Today(props: Props) {
  const { mode, setMode, open, room, s } = props
  function change(to: string) {
    setMode(to)
    const el = document.getElementById('scroll')
    if (el) el.scrollTop = 0
  }
  const day = isoDay(room?.serverTime || Date.now())
  const games = [
    {
      key: 'deal',
      label: 'Price it',
      icon: 'slider',
      hint: 'Value a startup',
      completed: !!s.offers?.some((o) => o.day === day),
    },
    {
      key: 'run',
      label: 'Run it',
      icon: 'chart',
      hint: 'Negotiate as CEO',
      completed: !!s.deals?.some((o) => o.day === day),
    },
    {
      key: 'five',
      label: 'Daily Five',
      icon: 'board',
      hint: 'Pick five winners',
      completed: !!s.runs?.past.some((r) => r.day === day),
    },
    {
      key: 'move',
      label: 'One Move',
      icon: 'swap',
      hint: 'Keep or swap a stock',
      completed: s.daily?.moves.at(-1)?.day === day,
    },
  ] as const
  const tabs = (
    <>
      <div className="gameHeading">
        <span className="eyebrow">{readable(day, true)}</span>
        <h1>Today</h1>
        <small>{games.filter((g) => g.completed).length} of 4 played</small>
      </div>
      <LiquidRail daily active={mode} choose={change} options={[...games]} />
    </>
  )
  if (mode === 'five') return <Five tabs={tabs} {...props} />
  return (
    <>
      <div className="bill morning">
        <header className="heroBar spread">
          <button aria-label="About Compounder" onClick={() => open('help')}>
            <Brand />
          </button>
          {room ? (
            <button className="playfriends" onClick={() => open('account')}>
              <span>{s.me}</span>
              <Icon id="down" size={14} />
            </button>
          ) : (
            <button className="playfriends" onClick={() => open('setup')}>
              <Icon id="people" size={16} />
              Play friends
            </button>
          )}
        </header>
        {tabs}
      </div>
      {mode === 'run' ? (
        <Operator {...props} />
      ) : mode === 'move' ? (
        <Move {...props} />
      ) : (
        <Deal {...props} play={() => change('five')} />
      )}
    </>
  )
}

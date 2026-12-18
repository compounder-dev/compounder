import React, { useEffect, useMemo, useState, useRef } from 'react'
import {
  type Duel,
  type Run,
  type RunMove,
  makeRun,
  todayRun,
  tally,
  trend,
  pathFor,
  blankRun,
  level,
  updateRun,
  dailyNumber,
  reveal,
} from './five'
import {
  type LocalData,
  isoDay,
  readable,
  getCompany,
  usd,
  sign,
  pct,
  ticket,
  capital,
  compact,
  valuation,
} from './game'
import type { RoomState } from './shared'
import { ReviewFive } from './insights'
import briefs from '../data/briefs.json'
import { Brand, Logo, Icon, Sheet } from './visual'

type Props = {
  tabs: React.ReactNode
  s: LocalData
  room: RoomState | null
  busy: boolean
  turn: (x: RunMove) => void
  open: (k: string, id?: string) => void
  go: (v: string) => void
}
type Score = ReturnType<typeof tally>
function resetScroll() {
  const a = document.getElementById('scroll')
  if (a) a.scrollTop = 0
}
const duration = (d: Duel) => {
  const days = Math.round((Date.parse(d.to) - Date.parse(d.from)) / 86400000)
  return days <= 35 ? '1 month' : Math.round(days / 30.44) + ' months'
}
const dateRange = (d: Duel) =>
  readable(d.from, d.from.slice(0, 4) !== d.to.slice(0, 4)) + ' – ' + readable(d.to, true)
function Snapshot({
  d,
  id,
  act,
  busy,
  position,
}: {
  d: Duel
  id: string
  act: () => void
  busy: boolean
  position: number
}) {
  const c = getCompany(id),
    swing = trend(id, d)
  const news = briefs.find(
    (q) => q.id === id && q.date <= d.from && Date.parse(d.from) - Date.parse(q.date) < 86400000 * 190,
  )
  return (
    <button
      className={'playCard card' + position}
      aria-label={'Back ' + c.name}
      disabled={busy}
      onClick={act}
    >
      <span className="cardArt">
        <span className="traces" aria-hidden="true">
          {Array.from({ length: 18 }, (_, i) => (
            <i key={i} style={{ transform: 'rotate(' + (i * 5.5 + 8) + 'deg)' }} />
          ))}
        </span>
        <span className="suit">{d.private ? 'PRIVATE' : c.id}</span>
        <Logo c={c} sz={64} />
      </span>
      <span className="cardCopy">
        <strong>{c.name}</strong>
        <span className="cardIdea">{news?.body || c.blurb}</span>
        <span className="cardStat">
          {d.private ? (
            <>{valuation(level(id, d.from))} valuation</>
          ) : (
            <>
              Prior month <b>{pct(swing!)}</b>
            </>
          )}
        </span>
      </span>
      <span className="backPick">
        Back {d.private ? c.name : c.id} <Icon id="arrow" size={15} />
      </span>
    </button>
  )
}
function Race({ d, id, onDone, start }: { d: Duel; id: string; onDone: () => void; start: boolean }) {
  const reel = useMemo(() => pathFor(d), [d.from, d.to, d.ids.join()])
  const last = reel.days.length - 1
  const [cursor, set] = useState(start ? 0 : last)
  const done = useRef(onDone)
  done.current = onDone
  useEffect(() => {
    if (!start || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      set(last)
      done.current()
      return
    }
    let frame = 0,
      begin = performance.now()
    function next(now: number) {
      const i = Math.min(last, Math.floor((Math.max(0, now - begin) / 1400) * last))
      set(i)
      if (i === last) done.current()
      else frame = requestAnimationFrame(next)
    }
    frame = requestAnimationFrame(next)
    return () => cancelAnimationFrame(frame)
  }, [last, start])
  const me = d.ids.indexOf(id),
    them = 1 - me
  const n = Math.min(last, cursor),
    shown = [me, them].map((k) => reel.series[k].slice(0, n + 1))
  const top = Math.max(0.026, ...shown.flat()),
    lo = Math.min(-0.026, ...shown.flat())
  const px = (i: number) => 6 + (i / last) * 324,
    py = (val: number) => 9 + ((top - val) / (top - lo)) * 95
  return (
    <>
      <div className="spread raceDates">
        <span>{readable(d.from, true)}</span>
        <span className="eyebrow">{d.private ? 'Reported values' : 'Real closes'}</span>
        <b>{readable(reel.days[n], true)}</b>
      </div>
      <div className="quickGraph">
        <svg
          width="100%"
          viewBox="0 0 336 116"
          fill="none"
          role="img"
          aria-label="The two companies’ historical percentage changes"
        >
          <path stroke="currentColor" opacity=".22" strokeDasharray="3 4" d={'M0 ' + py(0) + 'H336'} />
          {[1, 0].map((k) => {
            const v = shown[k]
            const path = v
              .map(
                (a, i) =>
                  (i === 0 ? 'M' : d.private ? 'H' : 'L') +
                  px(i).toFixed(1) +
                  (i > 0 && d.private ? 'V' : ' ') +
                  py(a).toFixed(1),
              )
              .join('')
            const ink = k === 0 ? 'var(--graphMe)' : 'var(--graphThem)'
            return (
              <g key={k}>
                <path
                  d={path}
                  stroke={ink}
                  strokeWidth={k === 0 ? 2.8 : 2.1}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
                <circle cx={px(n)} cy={py(v[n])} r={4} stroke="var(--paper)" strokeWidth={1.5} fill={ink} />
              </g>
            )
          })}
        </svg>
      </div>
      {[me, them].map((k, i) => {
        const c = getCompany(d.ids[k]),
          rate = shown[i][n]
        return (
          <div key={k} className={'spread raceItem line' + i}>
            <Logo c={c} sz={33} />
            <span className="expand">
              <strong>{c.name}</strong>
              <small>
                <i />
                {i ? 'Rival' : 'You'} · {pct(rate)}
              </small>
            </span>
            <b>{sign(ticket * rate)}</b>
          </div>
        )
      })}
    </>
  )
}
function RunResult({
  score,
  r,
  practice,
  again,
  open,
  go,
  room,
  s,
}: {
  s: LocalData
  score: Score
  r: Run
  practice: number
  again: (seed?: number, focus?: string) => void
  open: Props['open']
  go: Props['go']
  room: RoomState | null
}) {
  const [message, feedback] = useState('')
  const other = score.items.slice().sort((a, b) => Math.abs(b.edge) - Math.abs(a.edge))[0]
  const summary = score.items
    .map((row) => (row.flip ? '↔' : row.edge > 0 ? '🟩' : row.edge === 0 ? '⬜' : '🟧'))
    .join('')
  const words =
    'Daily Five #' +
    dailyNumber(r.day) +
    '  ' +
    summary +
    '\n' +
    usd(score.mine) +
    ' in fantasy money. ' +
    (score.edge > 0 ? 'Beat my rival by ' : score.edge < 0 ? 'Lost by ' : 'Tied at ') +
    usd(Math.abs(score.edge || score.mine)) +
    '. Can you beat me?'
  async function share() {
    const url = room ? location.origin + '/' : undefined
    try {
      if (navigator.share)
        await navigator.share({ title: 'Compounder', text: words, ...(url ? { url } : {}) })
      else {
        await navigator.clipboard.writeText(words + (url ? '\n' + url : ''))
        feedback('Result copied')
      }
    } catch (e: any) {
      if (e.name !== 'AbortError') feedback(words)
    }
  }
  return (
    <div className="runFinished">
      <div className="eyebrow">
        {score.wins} / 5 matchups won · {r.steal === -1 ? 'No steal used' : 'Stole round ' + (r.steal + 1)}
      </div>
      <h1>
        {score.edge > 0 ? 'You won by ' : score.edge === 0 ? 'Dead even.' : 'You lost by '}
        {score.edge !== 0 && usd(Math.abs(score.edge))}
      </h1>
      <p>
        {getCompany(other.me.id).name} {other.edge > 0 ? 'gave you a lead of ' : 'cost you '}
        {usd(Math.abs(other.edge))} against {getCompany(other.them.id).name} in one round.
      </p>
      <div className="runMini">
        {score.items.map((x, i) => (
          <button
            key={i}
            onClick={() => open('scouted', x.me.id)}
            aria-label={'Explore ' + getCompany(x.me.id).name}
          >
            <Logo c={getCompany(x.me.id)} sz={34} />
            <b className={x.edge > 0 ? 'positive' : x.edge < 0 ? 'loss' : ''}>
              {x.flip ? 'Stolen' : x.edge > 0 ? 'Won' : x.edge === 0 ? 'Tied' : 'Lost'}
            </b>
          </button>
        ))}
      </div>
      {practice === 0 && (
        <button className="primary" onClick={share}>
          Share without spoilers <Icon id="share" size={17} />
        </button>
      )}
      {message && <p role="status">{message}</p>}
      {practice === 0 && <ReviewFive runs={s.runs} at={room?.serverTime || Date.now()} again={again} />}
      <button className={practice ? 'primary' : 'softBtn'} onClick={() => again()}>
        Deal five more <Icon id="history" size={18} />
      </button>
      <small className="runNote">
        Extra games are just for you. A new daily deal arrives at midnight in South Africa.
      </small>
      {room && practice === 0 && room.runScores.length > 1 && (
        <button className="choiceRow" onClick={() => go('league')}>
          <span className="rowIcon">
            <Icon id="podium" />
          </span>
          <span className="expand">
            <strong>
              #{1 + room.runScores.filter((a) => a.mine > score.mine).length} of {room.runScores.length} in
              your league
            </strong>
            <small>Compare today’s funds</small>
          </span>
          <Icon id="right" />
        </button>
      )}
    </div>
  )
}
export function Five({ tabs, room, s, turn, busy, open, go }: Props) {
  const day = isoDay(room?.serverTime || Date.now())
  const [practice, fresh] = useState(0),
    [bonus, setBonus] = useState(() => blankRun(day))
  const [focus, target] = useState<string>()
  const r = practice ? bonus : todayRun(s.runs, day)
  const deck = useMemo(() => makeRun(r.day, practice, focus), [r.day, practice, focus])
  const [playing, watch] = useState(-1),
    [preview, peek] = useState(''),
    [rules, explain] = useState(false)
  const last = r.picks.length - 1
  const choose = last === -1 || preview === r.day + '.' + practice + '.' + last
  const index = Math.min(4, choose ? last + 1 : last)
  const current = deck[index]
  const score = tally(r, deck),
    leg = score.items[last],
    rolling = !choose && playing === last && last >= 0
  const shown = rolling ? tally({ ...r, picks: r.picks.slice(0, -1) }, deck) : score
  const tip = leg ? reveal(leg.d) : null
  const stamp = r.day === day && practice === 0 ? 'Daily Five' : 'Extra game'
  const canSteal = leg && leg.edge < 0 && r.steal === -1
  const move = (kind: RunMove['kind'], pick?: string) => {
    if (busy) return
    const x = { day: r.day, kind, pick, index: r.picks.length }
    if (kind === 'pick') watch(x.index)
    if (practice) setBonus(updateRun(r, x, deck))
    else turn(x)
    resetScroll()
  }
  function newPractice(seed?: number, company?: string) {
    const a = seed || (crypto.getRandomValues(new Uint32Array(1))[0] % 100000) + 1
    fresh(a)
    target(company)
    setBonus(blankRun(day))
    watch(-1)
    peek('')
    resetScroll()
  }
  const next = () => {
    if (last === 4) {
      move('finish')
      return
    }
    peek(r.day + '.' + practice + '.' + last)
    resetScroll()
  }
  return (
    <>
      <div className="bill runBill">
        <header className={'heroBar spread' + (practice ? ' contextBar' : '')}>
          <button aria-label="How to play Daily Five" onClick={() => explain(true)}>
            <Brand />
          </button>
          {practice ? (
            <button
              className="playfriends"
              onClick={() => {
                fresh(0)
                watch(-1)
                peek('')
                resetScroll()
              }}
            >
              Daily result <Icon id="right" size={14} />
            </button>
          ) : room ? (
            <button className="playfriends" onClick={() => open('account')}>
              <span>{s.me}</span>
              <Icon id="down" size={14} />
            </button>
          ) : (
            <button className="playfriends" onClick={() => open('setup')}>
              <Icon id="people" size={15} />
              Play friends
            </button>
          )}
        </header>
        {tabs}
        <div className="spread labels">
          <span>
            {stamp}
            {practice ? '' : ' № ' + dailyNumber(r.day)} · {readable(r.day)}
          </span>
          <button className="dateControl" onClick={() => explain(true)}>
            <Icon id="info" size={14} /> Rules
          </button>
        </div>
        <div className="spread runScores">
          <div>
            <small>Your fantasy fund</small>
            <b className="cashNumber" key={shown.mine}>
              {usd(shown.mine)}
            </b>
          </div>
          <span className="duelSlash" aria-hidden="true">
            /
          </span>
          <div>
            <small>Rival</small>
            <b className="cashNumber" key={shown.them}>
              {usd(shown.them)}
            </b>
          </div>
        </div>
        <div className="runSteps" aria-label={'Round ' + (index + 1) + ' of five'}>
          {deck.map((_, i) => {
            const x = shown.items[i]
            return (
              <span key={i} className={x ? (x.edge >= 0 ? 'won' : 'lost') : i === index ? 'nextUp' : ''}>
                {x ? (
                  <>
                    <Logo c={getCompany(x.me.id)} sz={24} />
                    <Icon
                      id={x.flip ? 'swap' : x.edge > 0 ? 'tick' : x.edge === 0 ? 'minus' : 'remove'}
                      size={14}
                    />
                  </>
                ) : (
                  <>0{i + 1}</>
                )}
              </span>
            )
          })}
        </div>
      </div>
      <section className="inner five" aria-label="Daily Five">
        {r.finished ? (
          <RunResult
            s={s}
            score={score}
            r={r}
            practice={practice}
            room={room}
            again={newPractice}
            open={open}
            go={go}
          />
        ) : (
          <>
            <div className="spread fiveSub">
              <span className="eyebrow">
                {current.private ? 'Startups' : 'Stocks'} · Round {index + 1}/5
              </span>
              <button
                className={'stealToken ' + (r.steal !== -1 ? 'used' : '')}
                onClick={() => explain(true)}
              >
                <Icon id="swap" size={14} />
                {r.steal === -1 ? '1 steal left' : 'Steal used'}
              </button>
            </div>
            {choose ? (
              <div key={index + 'choose'} className="deal">
                <h1>{current.title}</h1>
                <div className="dealDate">
                  <Icon id="history" size={14} />
                  {dateRange(current)} · {duration(current)} replay
                </div>
                <div className="dealt">
                  {current.ids.map((id, i) => (
                    <Snapshot
                      key={id}
                      d={current}
                      id={id}
                      position={i}
                      busy={busy}
                      act={() => move('pick', id)}
                    />
                  ))}
                  <span className="versus" aria-hidden="true">
                    VS
                  </span>
                </div>
                <p className="direction">Tap one for $200k. Your rival gets the other.</p>
                <div className="preLinks">
                  {current.ids.map((id) => {
                    const c = getCompany(id),
                      brief = briefs.find(
                        (q) =>
                          q.id === id &&
                          q.date <= current.from &&
                          Date.parse(current.from) - Date.parse(q.date) < 86400000 * 190,
                      )
                    return brief ? (
                      <a key={id} target="_blank" rel="noreferrer" href={brief.url}>
                        {id} · {readable(brief.date)} ↗
                      </a>
                    ) : (
                      <button key={id} onClick={() => open('scouted', id)}>
                        {c.name} · Explore <Icon id="right" size={12} />
                      </button>
                    )
                  })}
                </div>
                {current.private && (
                  <small className="runNote">Scored on changes in published company valuations.</small>
                )}
              </div>
            ) : (
              <div key={index + 'reveal'} className="fastForward">
                <h1 aria-live="polite">
                  {rolling
                    ? 'Fast-forwarding…'
                    : leg.flip
                      ? 'Stole ' + usd(leg.edge) + '.'
                      : leg.edge > 0
                        ? 'You won by ' + usd(leg.edge)
                        : leg.edge < 0
                          ? 'Lost by ' + usd(-leg.edge)
                          : 'A dead heat.'}
                </h1>
                {tip && !rolling && (
                  <article className="runStory">
                    <a target="_blank" rel="noreferrer" href={tip.source}>
                      {tip.label} ↗
                    </a>
                    <p>{tip.text}</p>
                  </article>
                )}
                <Race d={current} id={leg.me.id} start={rolling} onDone={() => watch(-1)} />
                {!rolling ? (
                  <>
                    <div className="runAction">
                      {canSteal && (
                        <button className="limeBtn" disabled={busy} onClick={() => move('steal')}>
                          <Icon id="swap" size={17} />
                          Steal {getCompany(leg.them.id).name}
                        </button>
                      )}
                      <button className="primary" disabled={busy} onClick={next}>
                        {index === 4 ? 'See result' : canSteal ? 'Save steal' : 'Next pair'}{' '}
                        <Icon id="arrow" size={18} />
                      </button>
                    </div>
                    {canSteal && (
                      <small className="runNote">
                        {index === 4
                          ? 'Last chance to switch.'
                          : 'Use your only steal to trade places or save it for later.'}
                      </small>
                    )}
                  </>
                ) : (
                  <button className="softBtn" onClick={() => watch(-1)}>
                    Skip replay <Icon id="skip" size={16} />
                  </button>
                )}
              </div>
            )}
          </>
        )}
      </section>
      {rules && (
        <Sheet title="Daily Five" close={() => explain(false)}>
          <p>
            It’s you against an automatic rival. Start with $1M each in fantasy money. Every day there are
            five new pairs and a different piece of market history to play through.
          </p>
          <h3>You pick first.</h3>
          <p>
            Back one company for $200k. Your rival gets the other for the same amount. See how both did in
            that window. Higher fund value after five wins.
          </p>
          <h3>One steal for the whole game.</h3>
          <p>
            Lose a matchup? Take the winning company and give yours to the rival. Once you move on, that
            chance is gone.
          </p>
          <small className="info">
            Every round has its own dates. Returns use adjusted closes or the change in reported private
            valuations, ignoring dilution and fees. Startup scores are fictional returns. No entry fee or
            prizes. Only today’s first completed deal goes on the league board.
          </small>
          <button className="primary" onClick={() => explain(false)}>
            Back to the game <Icon id="arrow" size={17} />
          </button>
        </Sheet>
      )}
    </>
  )
}

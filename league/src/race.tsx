import React, { useState, useMemo, useRef, useEffect } from 'react'
import { Logo, Icon, Stack, Brand } from './visual'
import {
  LocalData,
  Portfolio,
  Match,
  Shot,
  current,
  compact,
  usd,
  stake,
  pct,
  readable,
  sign,
  rank,
  board,
  film,
  done,
  getCompany,
  difference,
  turningPoint,
  quote as dailyQuote,
  capital,
  fundName,
  mark,
  valuation,
  displayPrice,
  quote,
} from './game'

export const inks = ['#cb4519', '#982468', '#007158']
const indexOf = (m: Match) => m.people.findIndex((p) => !p.house)
export function headline(m: Match, shots: Shot[], me = 0) {
  const final = shots.at(-1)!.standings,
    first = final[0],
    you = final.find((a) => a.seat === me)!,
    sec = final[1]
  if (!sec) return 'Your fund'
  if (first.value === sec.value) return 'A tie at the top.'
  if (m.mode === 'swap') return you.place === 1 ? 'Your swap won.' : 'The original held.'
  if (m.mode === 'practice' && first.seat === me) return 'You beat the field.'
  return (first.name === 'You' ? 'You win' : first.name + ' wins') + '.'
}
export function Graph({
  m,
  shots,
  i,
  go,
}: {
  m: Match
  shots: Shot[]
  i: number
  go: (idx: number) => void
}) {
  const h = 158,
    w = 323
  const shown = shots.slice(0, i + 1)
  const top = Math.max(capital * 1.035, ...shown.map((f) => f.standings[0].value))
  const low = Math.min(capital * 0.965, ...shown.map((f) => f.standings.at(-1)!.value))
  const y = (val: number) => h - 13 - ((val - low) / (top - low)) * (h - 26)
  const x = (k: number) => 40 + (k / (shots.length - 1)) * (w - 50)
  const getY = (k: number, seat: number) => y(shots[k].standings.find((v) => v.seat === seat)!.value)
  const line = (seat: number) =>
    shown.map((p, j) => (j ? 'L' : 'M') + x(j).toFixed(2) + ' ' + getY(j, seat).toFixed(2)).join(' ')
  return (
    <div className="chart">
      <svg width="100%" viewBox={'0 0 ' + w + ' ' + h} aria-hidden="true" className="graph">
        <defs>
          <linearGradient id="underfill" x1="0" x2="0" y1="0" y2="1">
            <stop stopColor={inks[0]} stopOpacity=".15" />
            <stop offset="1" stopColor={inks[0]} stopOpacity=".001" />
          </linearGradient>
        </defs>
        {[0.25, 0.5, 0.75].map((a) => (
          <line key={a} y1={h * a} y2={h * a} x1={0} x2={w} stroke="currentColor" opacity=".07" />
        ))}
        {[top, capital, low]
          .filter((t) => t === capital || Math.abs(y(t) - y(capital)) > 15)
          .map((t) => (
            <text key={t} fontSize="9" fontFamily="Archivo" fill="#736658" x={0} y={y(t) + 3}>
              {compact(t)}
            </text>
          ))}
        <line
          x1={38}
          x2={w}
          y1={y(capital)}
          y2={y(capital)}
          stroke="#81715e"
          strokeDasharray="2 4"
          opacity=".65"
        />
        <path d={line(0) + 'V' + h + 'H40Z'} fill="url(#underfill)" />
        <path d={'M' + x(i) + ' 5v' + (h - 10)} stroke="#4d4136" strokeOpacity=".24" />
        {m.people.map((p, j) => (
          <g key={j}>
            <path
              d={line(j)}
              strokeWidth={j === 0 ? 2.7 : 2.1}
              strokeLinecap="round"
              strokeLinejoin="round"
              stroke={inks[j]}
              fill="none"
            />
            <circle cx={x(i)} cy={getY(i, j)} r={4.8} fill={inks[j]} stroke="#fff" strokeWidth="1.5" />
          </g>
        ))}
      </svg>
      <input
        aria-label="Scrub replay date"
        type="range"
        step={1}
        min={0}
        max={shots.length - 1}
        value={i}
        onChange={(e) => go(Number(e.target.value))}
      />
    </div>
  )
}
type ResultsProps = {
  m: Match
  s: LocalData
  auto: boolean
  open: (k: string, id?: string) => void
  go: (name: string) => void
  me?: number
}
export function Results({ m, s, auto, open, go, me = 0 }: ResultsProps) {
  const b = board(m.board),
    shots = useMemo(() => film(m, s), [m, s]),
    last = shots.length - 1
  const reduce = matchMedia('(prefers-reduced-motion:reduce)').matches
  const [running, setRun] = useState(auto && !b.live && !reduce)
  const [cursor, setCursor] = useState(running ? 0 : last)
  const i = Math.min(cursor, last),
    now = shots[i],
    leaders = now.standings,
    leader = leaders[0],
    next = leaders[1]
  const [focus, setFocus] = useState(me)
  const row = leaders.find((x) => x.seat === focus)!,
    own = leaders.find((x) => x.seat === me)!
  const target = leader.seat === me ? next : leader,
    compare = focus === leader.seat ? next : leader
  const ended = i === last && !running,
    activeTime = useRef<number>(0)
  useEffect(() => {
    if (!running || !last) return
    let req: number
    const duration = 12000
    const from = performance.now() - (cursor / last) * duration
    function step(t: number) {
      const j = Math.min(last, Math.max(0, Math.floor(((t - from) / duration) * last)))
      setCursor(j)
      if (j < last) req = requestAnimationFrame(step)
      else setRun(false)
    }
    req = requestAnimationFrame(step)
    return () => cancelAnimationFrame(req)
  }, [running, last])
  const turn = ended && !b.live ? turningPoint(shots) : null
  const gap = next ? leader.value - next.value : 0
  const pivot = next && difference(leader.parts, next.parts)[0]
  const daily = i ? shots[i - 1].standings[0].seat : leader.seat
  const switchPos = m.mode === 'swap' ? m.funds[0].ids.findIndex((id, n) => id !== m.funds[1].ids[n]) : -1
  const [event, setEvent] = useState<string>('')
  useEffect(() => {
    if (!running || !i) return
    const winner = shots[i].standings[0],
      previous = shots[i - 1]
    const spurt = winner.parts
      .map((p, j) => ({
        id: p.id,
        delta: p.value - previous.standings.find((r) => r.seat === winner.seat)!.parts[j].value,
      }))
      .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))[0]
    const name = getCompany(spurt.id, s.pitches).name
    if (daily !== leader.seat)
      setEvent(
        (leader.name === 'You' ? 'You take' : leader.name + ' takes') + ' the lead · ' + readable(now.day),
      )
    else if (Math.abs(spurt.delta) > 43000 || i === 1 || i % 15 === 0)
      setEvent(
        name + ' · ' + sign(spurt.delta) + ' for ' + (winner.name === 'You' ? 'your fund' : winner.name),
      )
  }, [i, running])
  const skip = (n: number) => {
    setRun(false)
    setCursor(n)
  }
  return (
    <div className="raceView">
      <div className="raceHero" data-colour={ended ? leader.seat : 0}>
        <div className="spread">
          <button aria-label="About Compounder" onClick={() => open('help')}>
            <Brand />
          </button>
          <button className="lightLink" onClick={() => open('period')}>
            {b.live ? 'Ongoing' : b.short}
            <Icon id="down" size={13} />
          </button>
        </div>
        <small>
          {b.live
            ? 'ONGOING LEAGUE'
            : running
              ? 'MARKET REPLAY'
              : ended
                ? 'FINAL STANDINGS'
                : 'REPLAY PAUSED'}{' '}
          · {b.live ? readable(s.quotes.at(-1)?.date || current, true) : b.title}
        </small>
        <h1>
          {b.live
            ? next
              ? leader.place === next.place
                ? 'Level start'
                : leader.name === 'You'
                  ? 'You’re ahead.'
                  : leader.name + ' leads'
              : 'My fund'
            : ended
              ? headline(m, shots, me)
              : readable(now.day, true)}
        </h1>
        <p>
          {ended && next
            ? gap === 0
              ? 'Top funds finished level.'
              : usd(gap) + ' ahead of ' + (next.name === 'You' ? 'you' : next.name) + '.'
            : b.live
              ? 'Starts at $1M in fantasy cash.'
              : event || 'Everyone opens at $1,000,000.'}
        </p>
      </div>
      <div className="inner resultBody">
        {!b.live && (
          <>
            <Graph m={m} shots={shots} i={i} go={skip} />
            <div className="spread timeBar">
              <button
                className="inlineText"
                onClick={() => {
                  if (ended) setCursor(0)
                  setRun(!running)
                }}
                aria-label={running ? 'Pause' : ended ? 'Replay' : 'Resume'}
              >
                <Icon id={running ? 'pause' : ended ? 'history' : 'play'} size={17} />
                {running ? 'Pause' : ended ? 'Replay' : 'Resume'}
              </button>
              <span>{readable(now.day, true)}</span>
              <button className="inlineText" onClick={() => (ended ? open('roundStats') : skip(last))}>
                {ended ? 'How it works' : 'Finish'}
                <Icon id={ended ? 'info' : 'skip'} size={16} />
              </button>
            </div>
          </>
        )}
        <div className="ladder" style={{ height: leaders.length * 66 }}>
          {m.people.map((person, a) => {
            const at = leaders.findIndex((p) => p.seat === a),
              r = leaders[at]
            return (
              <button
                key={a}
                aria-label={'Inspect ' + r.name}
                className={'standing ' + (focus === a ? 'cur' : '')}
                style={{ transform: 'translateY(' + at * 66 + 'px)' }}
                onClick={() => setFocus(a)}
              >
                <span className="rnk" style={{ color: inks[a] }}>
                  {r.place}
                </span>
                <span className="expand">
                  <b>
                    <i style={{ background: inks[a] }} />
                    {r.name}
                  </b>
                  <small>
                    {person.house
                      ? 'Practice fund'
                      : person.team
                        ? person.name
                        : a === me
                          ? 'Your fund'
                          : 'Friend'}
                  </small>
                </span>
                <span className="change">
                  <b>{usd(r.value)}</b>
                  <small className={r.gain < 0 ? 'loss' : r.gain > 0 ? 'positive' : ''}>
                    {pct(r.gain / capital)}
                  </small>
                </span>
              </button>
            )
          })}
        </div>
        {ended && !b.live && (
          <>
            <div className="breakdown">
              {switchPos >= 0 ? (
                <>
                  <span className="eyebrow">The one change</span>
                  <h2>
                    {getCompany(m.funds[0].ids[switchPos]).name} for{' '}
                    {getCompany(m.funds[1].ids[switchPos]).name}
                  </h2>
                  <p>
                    {gap === 0
                      ? 'The swap broke even.'
                      : 'That switch ' +
                        (own.place === 1 ? 'added ' : 'cost ') +
                        usd(gap) +
                        ' on the same budget.'}
                  </p>
                </>
              ) : turn && pivot && gap ? (
                <>
                  <span className="eyebrow">{readable(turn.day)} · Last lead change</span>
                  <h2>{getCompany(turn.id).name} swung it.</h2>
                  <p>
                    {leader.name === 'You' ? 'You passed' : leader.name + ' passed'}{' '}
                    {m.people[turn.rival].name === 'You' && !m.people[turn.rival].team
                      ? 'you'
                      : fundName(m.people[turn.rival])}
                    . {getCompany(turn.id).name} accounted for {usd(turn.delta)} of that day’s swing. At the
                    finish, {getCompany(pivot.id).name} gave {leader.name === 'You' ? 'you' : leader.name}{' '}
                    the biggest edge over {next.name === 'You' ? 'you' : next.name} ({sign(pivot.delta)}).
                  </p>
                  <button
                    className="inlineText"
                    onClick={() => skip(shots.findIndex((h) => h.day === turn.day))}
                  >
                    See that day <Icon id="history" size={16} />
                  </button>
                </>
              ) : (
                <h3>Even at the finish.</h3>
              )}
            </div>
            {m.incoming ? (
              <button className="primary" onClick={() => open('answer')}>
                Send my result back <Icon id="share" size={17} />
              </button>
            ) : (
              <button className="primary" onClick={() => open('share', String(me))}>
                Challenge a friend <Icon id="share" size={17} />
              </button>
            )}
            <div className="buttonPair">
              <button className="softBtn" onClick={() => open('swap', String(target?.seat ?? 0))}>
                Change one pick
              </button>
              <button className="softBtn" onClick={() => open('period')}>
                New round <Icon id="arrow" size={16} />
              </button>
            </div>
          </>
        )}
        {m.people.length === 3 && m.people.every((p) => !p.house) && ended && !b.live && (
          <TeamResult m={m} scores={leaders} />
        )}
        {b.live && (
          <>
            <button className="primary" onClick={() => open('marks')}>
              Update prices <Icon id="history" size={16} />
            </button>
            <button className="softBtn" onClick={() => open('pitch')}>
              Bring a new company
            </button>
          </>
        )}
        <h2 className="subsection">{row.name === 'You' ? 'Your fund' : row.name}</h2>
        {m.funds[focus].note && <p className="quote">“{m.funds[focus].note}”</p>}
        {row.parts
          .slice()
          .sort((a, b) => b.gain - a.gain)
          .map((p) => {
            const c = getCompany(p.id, s.pitches)
            return (
              <button
                className="choiceRow"
                key={p.id}
                onClick={() => open('resultAsset', p.id + '|' + now.day + '|' + focus)}
              >
                <Logo c={c} sz={39} />
                <span className="expand">
                  <b>{c.name}</b>
                  <small>
                    {compact(p.initial)} invested · {pct(p.ratio)}
                  </small>
                </span>
                <strong className={p.gain >= 0 ? 'positive' : 'loss'}>{sign(p.gain)}</strong>
                <Icon id="right" size={16} />
              </button>
            )
          })}
        <small className="info">
          Fantasy dollars. Public results use {b.live ? 'dated closing prices' : 'adjusted market closes'}.
          Private results follow disclosed valuations and ignore dilution, fees and shareholder terms.
        </small>
        <button className="softBtn" onClick={() => open('poster', String(focus))}>
          Save fund image <Icon id="share" size={17} />
        </button>
        <button className="footlink" onClick={() => go('league')}>
          All matches
        </button>
      </div>
    </div>
  )
}

function TeamResult({ m, scores }: { m: Match; scores: Shot['standings'] }) {
  const b = board(m.board)
  const together = scores.reduce((n, x) => n + x.value, 0)
  const sameStart = Math.round(
    (scores.length * capital * dailyQuote('SPY', b.to)) / dailyQuote('SPY', b.from),
  )
  const diff = together - sameStart
  return (
    <div className="tile against">
      <span className="eyebrow">All three vs. the market</span>
      <h3>{diff > 0 ? 'Together you beat SPY.' : diff < 0 ? 'SPY beat the group.' : 'You matched SPY.'}</h3>
      <p>
        Your $3M became {usd(together)}. The same money in the S&amp;P 500 ETF would have ended at{' '}
        {usd(sameStart)}.
      </p>
      <div className="spread">
        <b>Team difference</b>
        <b className={diff < 0 ? 'loss' : 'positive'}>{sign(diff)}</b>
      </div>
    </div>
  )
}

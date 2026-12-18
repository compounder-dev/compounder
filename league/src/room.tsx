import React, { useState, useEffect } from 'react'
import {
  Match,
  board,
  boards,
  done,
  activeSeat,
  fundName,
  rank,
  LocalData,
  usd,
  readable,
  isoDay,
  totalPicks,
  capital,
  sign,
} from './game'
import { Icon, Brand, Stack } from './visual'
import { companyOfDay } from './operator'
import { getCompany } from './game'
import { decisionName } from './day'
import type { RoomState } from './shared'
export const connected = () => !__EMBED__ && document.querySelector('meta[name="rooms"]') !== null
export async function request(path: string, payload?: object, timeout = 22000, attempt = 0): Promise<any> {
  const r = await fetch(path, {
    method: payload ? 'POST' : 'GET',
    cache: 'no-store',
    credentials: 'same-origin',
    headers: payload ? { 'Content-Type': 'application/json' } : undefined,
    body: payload ? JSON.stringify(payload) : undefined,
    signal: AbortSignal.timeout(timeout),
  })
  if (r.status === 401) {
    location.replace('/')
    throw Error('Sign in again.')
  }
  if (r.status === 429 && attempt < 2) {
    await new Promise((resolve) => setTimeout(resolve, 500 + Math.random() * 400 + attempt * 750))
    return request(path, payload, timeout, attempt + 1)
  }
  if (r.status === 429) throw Error('Too many requests. Try again shortly.')
  const response = await r.json()
  if (!r.ok) throw Error(response.message || 'Could not reach the league.')
  return response
}
export const roomAction = (x?: object): Promise<RoomState> => request('/v1/league', x)

type Open = (k: string, id?: string) => void
export type Props = {
  room: RoomState
  active: Match | null
  busy: boolean
  run: (x?: object, background?: boolean) => void
  open: Open
}
export function CloudHome({ room, active, busy, run, open, s }: { s: LocalData } & Props) {
  const [notice, setNotice] = useState('')
  async function share() {
    try {
      const { link } = await request('/api/invites', {})
      try {
        if (navigator.share)
          await navigator.share({
            title: 'Compounder',
            text: 'I’ve got a fantasy league going. Bring your five.',
            url: link,
          })
        else {
          await navigator.clipboard.writeText(link)
          setNotice('League signup link copied')
        }
      } catch (e: any) {
        if (e.name !== 'AbortError') setNotice(link)
      }
    } catch (e: any) {
      setNotice(e.message)
    }
  }
  const openGames = room.games.filter((m) => !done(m))
  const played = room.games.filter(done)
  const standings = room.peers
    .map((q, i) => ({ ...q, name: room.names[i], seat: i }))
    .sort((a, b) => b.bank - a.bank || a.seat - b.seat)
  function game(g: Match) {
    const b = board(g.board),
      me = g.base!,
      opponents = g.people
        .filter((p, i) => i !== me)
        .map((p) => p.name)
        .join(' & ')
    const yourTurn = g.mode === 'snake' ? activeSeat(g) === me : !g.funds[me].locked
    const label = g.mode === 'snake' ? 'Snake draft' : g.mode === 'season' ? 'Ongoing' : 'Blind picks'
    const victor = done(g) ? rank(g, b.to, s) : null
    const status = victor
      ? victor[1].place === 1
        ? 'Tied'
        : victor[0].seat === me
          ? b.live
            ? 'You lead'
            : 'You won'
          : victor[0].name + (b.live ? ' leads' : ' won')
      : yourTurn
        ? 'Your turn'
        : 'Waiting'
    return (
      <button key={g.id} className="choiceRow" onClick={() => open('joinGame', g.id)}>
        <span className="expand">
          <strong>vs {opponents}</strong>
          <small>
            {label} · {b.live ? 'Latest closes' : b.short}
          </small>
        </span>
        <strong className={yourTurn && !victor ? 'loss' : ''}>{status}</strong>
        <Icon id="right" size={16} />
      </button>
    )
  }
  return (
    <>
      <div className="mast">
        <header className="heroBar spread">
          <button aria-label="About Compounder" onClick={() => open('help')}>
            <Brand />
          </button>
          <button className="playfriends" onClick={() => open('account')}>
            {room.names[room.base]} <Icon id="down" size={13} />
          </button>
        </header>
        <div className="smallRole">PRIVATE LEAGUE · {room.names.length} / 26</div>
        <h1>Friends league</h1>
        <p>
          {room.names.length === 1
            ? 'Bring a mate to play head to head.'
            : openGames.length
              ? openGames.length +
                ' open ' +
                (openGames.length === 1 ? 'match' : 'matches') +
                ' · ' +
                room.peers.filter((p) => p.played).length +
                ' daily calls.'
              : 'Compete today or replay a whole season.'}
        </p>
        {room.names.length === 1 && room.owner ? (
          <button className="limeBtn" onClick={share}>
            Invite friends <Icon id="share" size={17} />
          </button>
        ) : (
          <button className="limeBtn" onClick={() => open('remote', 'new')}>
            Challenge friends <Icon id="arrow" size={17} />
          </button>
        )}
      </div>
      <div className="inner log">
        <div className="buttonPair">
          {room.owner && room.names.length > 1 ? (
            <button className="softBtn" onClick={share}>
              Invite friends <Icon id="share" size={15} />
            </button>
          ) : (
            <button className="softBtn" onClick={() => open('setup', 'local')}>
              Pass one phone
            </button>
          )}
          <button disabled={busy} className="softBtn" onClick={() => run()}>
            {busy ? 'Updating…' : 'Refresh'} <Icon id="history" size={16} />
          </button>
        </div>
        {notice &&
          (notice.startsWith('https://') ? (
            <textarea
              aria-label="Friend signup link"
              readOnly
              value={notice}
              onFocus={(e) => e.target.select()}
            />
          ) : (
            <p role="status">{notice}</p>
          ))}
        {openGames.length > 0 && (
          <>
            <h2>Up next</h2>
            {openGames.map(game)}
          </>
        )}
        <button className="choiceRow" onClick={() => open('today', 'run')}>
          <span className="rowIcon">
            <Icon id="slider" />
          </span>
          <span className="expand">
            <strong>Run {getCompany(companyOfDay(isoDay(room.serverTime))).name}</strong>
            <small>
              {room.operators.length
                ? room.operators.length + ' at the table · See your deal'
                : 'Three offers. Your call on the discount.'}
            </small>
          </span>
          <Icon id="right" size={16} />
        </button>
        <div className="spread subsection">
          <h2 style={{ margin: 0 }}>Daily Five</h2>
          <span className="eyebrow">{readable(isoDay(room.serverTime))}</span>
        </div>
        {room.runScores.map((x, i) => (
          <div key={x.seat} className="spread holding">
            <span className="eyebrow">{1 + room.runScores.filter((p) => p.mine > x.mine).length}</span>
            <span className="expand">
              <strong>
                {room.names[x.seat]}
                {x.seat === room.base ? ' (you)' : ''}
              </strong>
              <small>{x.wins}/5 matchups won</small>
            </span>
            <b>{usd(x.mine)}</b>
          </div>
        ))}
        {!room.runScores.length && (
          <small>Play today’s five pairs. Your rival always takes the other company.</small>
        )}
        <button className="softBtn" onClick={() => open('today', 'five')}>
          Open Daily Five <Icon id="arrow" size={16} />
        </button>
        <div className="spread subsection">
          <h2 style={{ margin: 0 }}>One Move</h2>
          <span className="eyebrow">{readable(isoDay(room.serverTime))}</span>
        </div>
        <small>Lock your call to see what the others changed today.</small>
        {standings.map((p, i) => (
          <div className="spread holding" key={p.seat}>
            <span className="eyebrow">
              {p.completed ? 1 + standings.filter((v) => v.bank > p.bank).length : '–'}
            </span>
            <span className="expand">
              <strong>
                {p.name}
                {p.seat === room.base ? ' (you)' : ''}
              </strong>
              <small>
                {p.played
                  ? p.last
                    ? decisionName(p.last)
                    : 'Locked in'
                  : p.last
                    ? decisionName(p.last) + ' · ' + readable(p.last.day)
                    : 'Yet to play'}
              </small>
              {p.last?.reason && <small>“{p.last.reason}”</small>}
            </span>
            <span className="change">
              <strong>{usd(p.bank)}</strong>
              <small>{p.completed} scored</small>
            </span>
          </div>
        ))}
        <button className="softBtn" onClick={() => open('today', 'move')}>
          Play One Move <Icon id="arrow" size={16} />
        </button>
        {played.length > 0 && (
          <>
            <h2>Past matches & funds</h2>
            {played.map(game)}
          </>
        )}
        <h2>Quick games</h2>
        <button className="choiceRow" onClick={() => open('quick')}>
          <span className="rowIcon">
            <Icon id="swap" />
          </span>
          <span className="expand">
            <strong>Beat the chip fund</strong>
            <small>Change one company and replay six months.</small>
          </span>
          <Icon id="right" size={15} />
        </button>
        <button className="choiceRow" onClick={() => open('setup', 'local')}>
          <span className="expand">
            <strong>Play on one phone</strong>
            <small>Pass it around and reveal everyone’s picks.</small>
          </span>
          <Icon id="right" size={15} />
        </button>
        <button className="choiceRow" onClick={() => open('import')}>
          <span className="expand">
            <strong>Open challenge link</strong>
            <small>Paste a saved replay or a friend’s reply.</small>
          </span>
          <Icon id="right" size={15} />
        </button>
      </div>
    </>
  )
}
export function RoomPanel({ room, busy, active, run, open }: Props) {
  const [mode, select] = useState('blind'),
    [period, choose] = useState('boom')
  const [rivals, setRivals] = useState<number[]>([])
  const [confirm, ask] = useState(false)
  if (active) {
    const m = active,
      me = m.base!,
      snake = m.mode === 'snake',
      draft = activeSeat(m)
    return (
      <>
        <div className="spread">
          <h2>{board(m.board).title}</h2>
          <span className="eyebrow">
            {snake ? totalPicks(m) + ' / ' + m.people.length * 5 : 'Blind picks'}
          </span>
        </div>
        <p>
          {done(m)
            ? 'Every lineup is in.'
            : snake
              ? m.people[draft].name + ' picks next.'
              : 'Everyone reveals together when the last lineup is locked.'}
        </p>
        {m.people.map((p, i) => (
          <div className="holding spread" key={i}>
            <b className="expand">
              {p.name}
              {i === me ? ' (you)' : ''}
            </b>
            {snake ? (
              <Stack f={m.funds[i]} sz={29} />
            ) : (
              <small>{m.funds[i].locked ? 'Locked in' : 'Drafting'}</small>
            )}
          </div>
        ))}
        <button disabled={busy} className="primary" onClick={() => run()}>
          {busy ? 'Checking…' : 'Refresh match'} <Icon id="history" size={17} />
        </button>
        <button className="softBtn" onClick={() => open('roomLeave')}>
          Back to league
        </button>
        {!done(m) &&
          (me === 0 || room.owner) &&
          (confirm ? (
            <button
              className="softBtn loss"
              disabled={busy}
              onClick={() => run({ action: 'cancel', round: m.id })}
            >
              Confirm cancellation for everyone
            </button>
          ) : (
            <button className="footlink" onClick={() => ask(true)}>
              Cancel unfinished match
            </button>
          ))}
      </>
    )
  }
  return (
    <>
      <h3>Pick one or two friends</h3>
      {room.names.length === 1 && (
        <p>Your friends will show up once they sign in. The host can copy a signup link in League.</p>
      )}
      <div className="rivals">
        {room.names.map((n, i) =>
          i === room.base ? null : (
            <button
              key={i}
              aria-pressed={rivals.includes(i)}
              onClick={() =>
                setRivals(rivals.includes(i) ? rivals.filter((x) => x !== i) : [...rivals.slice(-1), i])
              }
            >
              {n}
              {rivals.includes(i) && <Icon id="tick" size={14} />}
            </button>
          ),
        )}
      </div>
      <h3 className="subsection">Pick the format</h3>
      {[
        ['blind', 'Blind picks', 'Reveal everyone’s fund together.'],
        ['snake', 'Snake draft', 'Claim a company before a friend gets it.'],
        ['season', 'Ongoing league', 'Start at the latest close and add your own startups.'],
      ].map(([id, name, hint]) => (
        <button key={id} onClick={() => select(id)} className={'radioRow ' + (mode === id ? 'active' : '')}>
          <i />
          <span>
            <b>{name}</b>
            <small>{hint}</small>
          </span>
        </button>
      ))}
      {mode !== 'season' && (
        <label>
          Round
          <select aria-label="Choose shared round" value={period} onChange={(e) => choose(e.target.value)}>
            {boards
              .filter((b) => !b.live)
              .map((b) => (
                <option key={b.id} value={b.id}>
                  {b.title} · {b.short}
                </option>
              ))}
          </select>
        </label>
      )}
      <button
        disabled={!rivals.length || busy}
        className="primary"
        onClick={() => run({ action: 'start', rivals, mode, board: mode === 'season' ? 'today' : period })}
      >
        {busy ? 'Opening…' : 'Start match'} <Icon id="arrow" size={16} />
      </button>
      <small className="info">
        Your friends see this in their League tab. Nothing is sent outside the app.
      </small>
    </>
  )
}
export function Account({ room, run, busy }: { room: RoomState; run: Props['run']; busy: boolean }) {
  const [name, set] = useState(room.names[room.base])
  const [err, warn] = useState('')
  return (
    <>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          run({ action: 'name', name })
        }}
      >
        <label>
          Display name
          <input maxLength={18} required value={name} onChange={(e) => set(e.target.value)} />
        </label>
        <button className="primary" disabled={busy || !name.trim()}>
          Save name
        </button>
      </form>
      <p>
        The league sees this name, calls and your game results. Your mobile number and wallet activity stay out of
        the standings.
      </p>
      <button
        className="softBtn"
        onClick={async () => {
          try {
            await request('/api/leave', {})
            location.replace('/')
          } catch {
            warn('Could not sign out. Check your connection.')
          }
        }}
      >
        Sign out
      </button>
      {err && <p className="error">{err}</p>}
    </>
  )
}

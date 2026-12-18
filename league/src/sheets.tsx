import React, { useState } from 'react'
import { LiveBusiness } from './ceo'
import { Logo, Icon, Stack, Spark, Brand } from './visual'
import {
  getCompany,
  LocalData,
  Match,
  Company,
  Mode,
  board,
  boards,
  stake,
  compact,
  valuation,
  activeSeat,
  tradable,
  displayPrice,
  entryValue,
  readable,
  current,
  isoDay,
  mark,
  quote,
  tape,
  pct,
  universe,
  fundName,
} from './game'
import { site } from './links'
import stories from '../data/stories.json'
import { opponent } from './memory'

export function SetUp({
  s,
  start,
  open,
  preset = 'blind',
}: {
  s: LocalData
  start: (mode: Mode, names: string[], period: string, club: string) => void
  open: (a: string, id?: string) => void
  preset?: Mode
}) {
  const [mode, setMode] = useState<Mode>(preset)
  const [names, setNames] = useState([...s.names])
  const [amount, setAmount] = useState(3)
  const [club, setClub] = useState(s.club === 'Friends' ? '' : s.club)
  const [period, setPeriod] = useState(s.active.board === 'today' ? 'boom' : s.active.board)
  const [err, setErr] = useState('')
  const [players, setPlayers] = useState('phone')
  const opts: [Mode, string, string][] = [
    ['blind', 'Blind picks', 'Build in secret. Reveal all the funds together.'],
    [
      'snake',
      'Snake draft',
      'Take turns. Nobody can take a company you’ve picked. Draft order flips every round.',
    ],
    [
      'season',
      'Ongoing league',
      'Use current prices and bring your own startups. Keep playing as new results come in.',
    ],
  ]
  function begin() {
    const chosen = names.slice(0, amount).map((v, i) => v.trim() || ['You', 'Friend 1', 'Friend 2'][i])
    if (new Set(chosen.map((v) => v.toLowerCase())).size !== amount) {
      setErr('Use different names for your players.')
      return
    }
    start(mode, chosen, mode === 'season' ? 'today' : period, club.trim() || 'Friends')
  }
  return (
    <>
      <div className="seg">
        {[
          ['phone', 'One phone'],
          ['apart', 'Separate phones'],
        ].map(([k, l]) => (
          <button key={k} className={players === k ? 'selected' : ''} onClick={() => setPlayers(k)}>
            {l}
          </button>
        ))}
      </div>
      {players === 'apart' ? (
        <>
          <p>
            Everyone plays on their own phone. A friend can take your exact fund and change one pick, or
            draft five of their own.
          </p>
          {site() && document.querySelector('meta[name=rooms]') !== null && (
            <button className="primary" onClick={() => open('remote')}>
              Join a private room <Icon id="people" size={17} />
            </button>
          )}
          <button className="primary" onClick={() => open('import')}>
            Open challenge <Icon id="arrow" size={18} />
          </button>
          <button className="softBtn" onClick={() => open('host')}>
            Send a challenge <Icon id="share" size={17} />
          </button>
          <small className="info">
            Offline invites carry one round. Send a reply to bring the result back to the host.
          </small>
        </>
      ) : (
        <>
          <div className="spread subsection">
            <h3>Who’s playing?</h3>
            <div className="countPicker">
              {[2, 3, 1].map((x) => (
                <button
                  key={x}
                  className={x === amount ? 'active' : ''}
                  onClick={() => {
                    setAmount(x)
                    if (x === 1) setMode('season')
                    else if (mode === 'practice') setMode('blind')
                  }}
                >
                  {x === 1 ? 'Solo' : x}
                </button>
              ))}
            </div>
          </div>
          <div className="nameGrid">
            {names.slice(0, amount).map((name, i) => (
              <label key={i}>
                <span className="visually">Player {i + 1}</span>
                <input
                  aria-label={'Player ' + (i + 1)}
                  value={name}
                  onFocus={(e) => e.target.select()}
                  placeholder={i ? 'Friend ' + i : 'You'}
                  maxLength={18}
                  onChange={(e) => setNames(names.map((n, j) => (j === i ? e.target.value : n)))}
                />
              </label>
            ))}
          </div>
          {amount > 1 && (
            <input
              className="compactInput"
              maxLength={28}
              placeholder="League name (optional)"
              aria-label="League name"
              value={club}
              onChange={(e) => setClub(e.target.value)}
            />
          )}
          <h3 className="subsection">The game</h3>
          {(amount === 1
            ? [
                ['practice', 'Market replay', 'Race two model funds with real historical results.'] as [
                  Mode,
                  string,
                  string,
                ],
                opts[2],
              ]
            : opts
          ).map(([id, n, d]) => (
            <button
              key={id}
              className={'radioRow ' + (mode === id ? 'active' : '')}
              onClick={() => setMode(id)}
            >
              <i />
              <span>
                <strong>{n}</strong>
                <small>{d}</small>
              </span>
            </button>
          ))}
          {mode !== 'season' && (
            <label className="selectrow">
              Round
              <select aria-label="Choose round" value={period} onChange={(e) => setPeriod(e.target.value)}>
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
          {err && (
            <p role="alert" className="error">
              {err}
            </p>
          )}
          <button className="primary" onClick={begin}>
            {mode === 'season' ? 'Start a fund' : 'Start round'} <Icon id="arrow" size={18} />
          </button>
          <small className="info">Everyone starts with $1M in fantasy cash. No entry fee or prize.</small>
        </>
      )}
    </>
  )
}
type ReviewProps = {
  s: LocalData
  m: Match
  seat: number
  out: number
  setOut: (i: number) => void
  close: () => void
  open: (name: string, id?: string) => void
  choose: (id: string) => void
  update: (key: 'lead' | 'note' | 'name', value: number | string) => void
  lockIt: () => void
}
export function Review({ s, m, seat, open, choose, update, lockIt, close, out, setOut }: ReviewProps) {
  const f = m.funds[seat],
    b = board(m.board),
    person = m.people[seat],
    swap = m.mode === 'swap'
  const ready = f.ids.length === 5 && (!swap || f.ids.join() !== m.funds[1].ids.join())
  const label =
    m.mode === 'practice'
      ? 'Run the replay'
      : m.mode === 'season'
        ? 'Start my fund'
        : swap
          ? 'See who wins'
          : 'Lock my five'
  return (
    <>
      <div className="spread reviewTop">
        <small>{b.short}</small>
        <b>$1M fantasy</b>
      </div>
      {swap ? (
        <p>
          You get the same start date, budget and weights as {fundName(m.people[1])}. Only one company
          changes.
        </p>
      ) : (
        <p>
          {f.ids.length === 5
            ? 'Stay equal, or tap a star to put $400k on one name and $150k on each of the other four.'
            : 'Every pick gets $200k. You can change the split once all five spots are full.'}
        </p>
      )}
      {f.ids.map((id, i) => {
        const c = getCompany(id, s.pitches),
          lead = i === f.lead
        return (
          <div className="spread holding" key={id}>
            <Logo c={c} sz={37} />
            <button className="expand left" onClick={() => open('asset', id)}>
              {c.name}
            </button>
            <strong>{compact(stake(f, i))}</strong>
            {swap ? (
              <button
                className="circle"
                aria-label={'Replace ' + c.name}
                onClick={() => {
                  setOut(i)
                  close()
                }}
              >
                <Icon id="swap" size={17} />
              </button>
            ) : (
              <>
                {ready && (
                  <button
                    className={'bare ' + (lead ? 'fav' : '')}
                    aria-pressed={lead}
                    aria-label={'Lead with ' + c.name}
                    onClick={() => update('lead', lead ? -1 : i)}
                  >
                    <Icon id="star" fill={lead} />
                  </button>
                )}
                <button className="bare delete" aria-label={'Cut ' + c.name} onClick={() => choose(id)}>
                  <Icon id="remove" size={16} />
                </button>
              </>
            )}
          </div>
        )
      })}
      {!ready && (
        <button className="softBtn" onClick={close}>
          {swap ? 'Choose your swap' : 'Pick ' + (5 - f.ids.length) + ' more'} <Icon id="add" size={18} />
        </button>
      )}
      {ready && (
        <>
          <label>
            Fund name <em>optional</em>
            <input
              placeholder={person.name === 'You' ? 'My fund' : person.name + '’s fund'}
              maxLength={26}
              value={person.team}
              onChange={(e) => update('name', e.target.value)}
            />
          </label>
          <label>
            Your call <em>optional</em>
            <input
              placeholder="What are your friends missing?"
              maxLength={96}
              value={f.note}
              onChange={(e) => update('note', e.target.value)}
            />
          </label>
          <button className="primary" onClick={lockIt}>
            {label}
            <Icon id={m.mode === 'blind' ? 'lock' : 'arrow'} size={17} />
          </button>
        </>
      )}
      {m.mode === 'practice' && (
        <small className="info">
          You’re up against{' '}
          {m.people
            .slice(1)
            .map((p) => fundName(p))
            .join(' and ')}
          .{' '}
          {m.people.length === 3
            ? 'These are two fixed practice funds.'
            : 'This opponent learns from your past drafts.'}
        </small>
      )}
    </>
  )
}
export function PriceBook({
  s,
  m,
  c,
  scout,
  seat,
  open,
  choose,
}: {
  s: LocalData
  m: Match
  c: Company
  scout: boolean
  seat: number
  open: (k: string, id?: string) => void
  choose: (id: string) => void
}) {
  const b = scout ? board('today') : board(m.board),
    day = b.live ? isoDay() : b.from,
    f = m.funds[seat]
  const entry = entryValue(c, b, s),
    v = c.marks ? mark(c, day, b.live ? s.reports[c.id] : []) : null
  const history = c.marks
    ? [...c.marks, ...(b.live ? s.reports[c.id] || [] : [])]
        .filter((x) => x.date <= day)
        .sort((a, b) => b.date.localeCompare(a.date))
    : []
  const listed = !!c.listed && c.listed <= day
  const saved = s.pinned.includes(c.id)
  const news = stories.filter((ev) => ev.id === c.id && ev.date <= day).at(-1)
  const qDate = b.live ? s.quotes.at(-1)?.date || current : b.from
  const can =
    (!scout || board(m.board).live) &&
    !!f &&
    !f.locked &&
    tradable(c, board(m.board)) &&
    (m.mode !== 'snake' || !m.funds.some((a) => a.ids.includes(c.id))) &&
    (m.mode !== 'swap' || !m.funds[1].ids.includes(c.id))
  const has = f?.ids.includes(c.id),
    full = f?.ids.length === 5 && !has && m.mode !== 'swap'
  return (
    <>
      <div className="spread stocktop">
        <Logo c={c} sz={57} />
        <div className="expand">
          <strong>{c.sector}</strong>
          <small>
            {c.author
              ? 'Scouted by ' + c.author
              : listed
                ? 'Formerly private'
                : c.marks
                  ? 'Private company'
                  : c.id + ' · Listed'}
          </small>
        </div>
        <button aria-label="Bookmark" onClick={() => open('pin', c.id)} className="circle">
          <Icon id="pin" fill={saved} />
        </button>
      </div>
      <p className="statement">{c.blurb}</p>
      <div className="quoteBlock">
        <div className="spread">
          <small>
            {listed ? 'Historical private valuation' : v ? 'Reported valuation' : 'Closing price'}
          </small>
          <small>{readable(v?.date || qDate, true)}</small>
        </div>
        <div className="spread">
          <b className="price">{displayPrice(c, entry)}</b>
          {!v && <Spark c={c} day={qDate} />}
        </div>
        {v ? (
          <small>{v.kind} · USD</small>
        ) : (
          <small>Per share in USD{tape.days.includes(qDate) ? ' · trailing 45 sessions' : ''}</small>
        )}
      </div>
      {can && !full && (
        <button className="primary" onClick={() => choose(c.id)}>
          {has && m.mode === 'swap'
            ? 'Review swap'
            : has
              ? 'Remove ' + c.name
              : m.mode === 'snake'
                ? 'Draft ' + c.name
                : m.mode === 'swap'
                  ? 'Swap in ' + c.name
                  : 'Add to my fund · $200k'}
          <Icon id={has ? 'minus' : 'add'} size={17} />
        </button>
      )}
      {full && can && (
        <button className="softBtn" onClick={() => open('review')}>
          Free up a spot
        </button>
      )}
      {listed && c.listing && (
        <a className="sourceLink" href={c.listing} target="_blank" rel="noreferrer">
          IPO · {readable(c.listed!, true)} <Icon id="external" size={15} />
        </a>
      )}
      {scout && tradable(c, b) && (!board(m.board).live || f.locked) && (
        <button className="primary" onClick={() => open('startCurrent', c.id)}>
          Back in an ongoing fund <Icon id="arrow" size={17} />
        </button>
      )}
      {news && (
        <article className="event">
          <span className="eyebrow">{readable(news.date, true)}</span>
          <h3>{news.title}</h3>
          <p>{news.body}</p>
          <a href={news.url} rel="noreferrer" target="_blank">
            Source ↗
          </a>
        </article>
      )}
      {!v && b.live && <LiveBusiness key={c.id} id={c.id} />}
      <section className="question">
        <b>Worth watching</b>
        <p>{c.angle}</p>
      </section>
      {!v && (
        <a className="sourceLink" href={c.quote} target="_blank" rel="noreferrer">
          Price history <Icon id="external" size={15} />
        </a>
      )}
      {history.length > 0 && (
        <>
          <h3 className="subsection">Funding trail</h3>
          {history.map((h, i) => (
            <a key={h.date} className="sourceLink" href={h.source} rel="noreferrer" target="_blank">
              <span className="expand">
                {h.kind}
                <small>{readable(h.date, true)}</small>
              </span>
              <strong>{valuation(h.value)}</strong>
              <Icon id="external" size={14} />
            </a>
          ))}
          <small className="info">
            Game marks track whole-company valuations. Your fantasy fund ignores dilution and share rights.
            No private shares are bought.
          </small>
          {b.live && !c.listed && (
            <button className="softBtn" onClick={() => open('report', c.id)}>
              Log a later round <Icon id="add" size={16} />
            </button>
          )}
        </>
      )}
    </>
  )
}
export function Pitch({
  report,
  onSave,
  author,
}: {
  report?: Company
  onSave: (v: {
    name: string
    blurb: string
    date: string
    source: string
    value: number
    unit: string
  }) => void
  author: string
}) {
  const [units, setUnits] = useState('M')
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        const form = new FormData(e.currentTarget)
        const val = (k: string) => String(form.get(k) || '').trim()
        onSave({
          name: report?.name || val('name'),
          blurb: report?.blurb || val('blurb'),
          value: Number(val('value')) * (units === 'B' ? 1000 : 1),
          date: val('date'),
          source: val('source'),
          unit: units,
        })
      }}
    >
      <p>
        {report
          ? 'Use a later priced funding round for ' +
            report.name +
            '. Your friends can check the original announcement.'
          : 'Bring a startup to the ongoing league. You get the first discovery on its record.'}
      </p>
      {!report && (
        <>
          <label>
            Startup
            <input name="name" maxLength={42} placeholder="Company name" required />
          </label>
          <label>
            The pitch
            <input name="blurb" maxLength={128} placeholder="What do they do in one line?" required />
          </label>
        </>
      )}
      <label>
        Public source
        <input
          name="source"
          type="url"
          required
          pattern="https://.+"
          maxLength={400}
          placeholder="https://…"
        />
      </label>
      <label>
        Post-money valuation · USD
        <div className="spread unitSelector">
          <input
            name="value"
            required
            type="number"
            min=".0001"
            step="any"
            inputMode="decimal"
            placeholder="100"
          />
          <div className="seg">
            {['M', 'B'].map((v) => (
              <button
                type="button"
                key={v}
                onClick={() => setUnits(v)}
                className={v === units ? 'selected' : ''}
              >
                {v === 'M' ? 'Million' : 'Billion'}
              </button>
            ))}
          </div>
        </div>
      </label>
      <label>
        Round date
        <input name="date" type="date" max={isoDay()} required />
      </label>
      <small className="info">
        Use the value of the whole business after a priced round. Skip rumours, debt and employee share
        sales. Friend submissions are labelled and stay on trust.
      </small>
      <button className="primary" type="submit">
        {report ? 'Record the new value' : 'Add to the league'} <Icon id="arrow" size={18} />
      </button>
    </form>
  )
}
export function RoundChooser({
  s,
  pick,
  challenge,
}: {
  s: LocalData
  pick: (id: string) => void
  challenge: (id: string) => void
}) {
  const m = s.active
  const shadow = opponent(s, 'boom')
  return (
    <>
      <p>
        Start with the information available on that date. Pick five companies, then watch the real results
        play out.
      </p>
      {boards.map((b) => (
        <button key={b.id} className="choiceRow" onClick={() => pick(b.id)}>
          <span className="rowIcon">
            <Icon id={b.live ? 'chart' : 'history'} />
          </span>
          <span className="expand">
            <strong>{b.title}</strong>
            <small>
              {b.short} · {universe(b, s.pitches).length} choices
            </small>
            <small>{b.theme}</small>
          </span>
          <Icon id={b.id === m.board ? 'tick' : 'right'} size={17} />
        </button>
      ))}
      {shadow && (
        <button className="softBtn" onClick={() => challenge(m.board === 'today' ? 'boom' : m.board)}>
          Play your shadow
        </button>
      )}
    </>
  )
}

import React, { useState, useMemo, useEffect, useRef } from 'react'
import { Icon, Logo, Stack, Brand, Engraving } from './visual'
import { LeagueHeader } from './market'
import {
  current,
  LocalData,
  Match,
  Company,
  capital,
  done,
  board,
  boards,
  catalog,
  usd,
  pct,
  rank,
  film,
  mark,
  valuation,
  displayPrice,
  fundName,
  stake,
  compact,
  readable,
  getCompany,
  quote,
  entryValue,
  currentValue,
  sign,
  isoDay,
  okUrl,
  isDate,
  QuoteSheet,
  tradable,
} from './game'
import { encodeChallenge, href, saveGame, site, download } from './links'
import { ReviewMoves, ReviewFive } from './insights'
import { connected } from './room'
import { opponent } from './memory'
import { createPoster } from './poster'
import stories from '../data/stories.json'

type Open = (k: string, id?: string) => void
export function How({ open, close }: { open: Open; close: () => void }) {
  return (
    <>
      <h3>Start with Today</h3>
      <p>
        Price a startup, run a company, play five quick matchups, or make one change to your ongoing fantasy
        fund. Each game has its own score.
      </p>
      <h3>Draft with friends</h3>
      <p className="statement">
        You each get $1 million in fantasy money. The most valuable fund at the end wins. Ties stand.
      </p>
      <div className="tile rules">
        <h3>Pick five</h3>
        <p>
          Everyone gets $200k per company. Star one to give it $400k and the others $150k each. In a snake
          draft, each name belongs to one person and all five get $200k.
        </p>
        <h3>Play the same dates</h3>
        <p>
          The first replay starts at the close of 31 December 2025. Listed positions follow adjusted closes.
          Other rounds show their own dates. The two practice funds have fixed lineups.
        </p>
        <h3>Discover a startup</h3>
        <p>
          A $100M valuation that becomes $150M turns $200k into $300k in this game. No new comparable mark
          means no movement. Friend submissions appear in ongoing funds only.
        </p>
      </div>
      <small className="info">
        Fantasy money only. This ignores dilution, share class, liquidity, timing, taxes and fees. Private
        valuation changes don’t represent shareholder returns. No buy orders, prizes or entry fees.
      </small>
      <button className="primary" onClick={close}>
        Got it
      </button>
      <button className="softBtn" onClick={() => open('setup')}>
        Play with friends
      </button>
      {site() && location.pathname === '/league.html' && (
        <a href="/" className="sourceLink">
          Back to Compounder <Icon id="external" size={15} />
        </a>
      )}
    </>
  )
}
function LogRow({ m, s, onOpen }: { m: Match; s: LocalData; onOpen: () => void }) {
  const b = board(m.board),
    scored = done(m)
  const rows = scored ? rank(m, b.to, s) : [],
    my = rows.find((x) => x.seat === (m.base ?? 0))

  const label = m.comparison
    ? 'Invite results'
    : m.mode === 'snake'
      ? 'Snake draft'
      : m.mode === 'swap'
        ? 'One swap'
        : m.mode === 'blind'
          ? 'Blind picks'
          : b.live
            ? 'Ongoing'
            : 'Practice'
  return (
    <button className="choiceRow" onClick={onOpen}>
      <span className="expand">
        <strong>{m.people[m.base ?? 0].team || b.title}</strong>
        <small>
          {label} · {b.short}
        </small>
        {my && m.people.length > 1 ? (
          <small>
            {rows[1].place === 1
              ? 'Tie'
              : rows[0].seat === (m.base ?? 0)
                ? 'You won'
                : rows[0].name + ' won'}{' '}
            · {m.people.length} funds
          </small>
        ) : null}
      </span>
      <span className="change">
        {my ? (
          <>
            <b>{usd(my.value)}</b>
            <small className={my.gain >= 0 ? 'positive' : 'loss'}>{pct(my.gain / capital)}</small>
          </>
        ) : (
          <b>Resume</b>
        )}
      </span>
      <Icon id="right" size={17} />
    </button>
  )
}
export function GameLog({
  s,
  m,
  type,
  open,
  go,
}: {
  s: LocalData
  m: Match
  type: string
  open: Open
  go: (v: string) => void
}) {
  const league = type === 'league',
    all = [m, ...s.records.filter((r) => r.id !== m.id)]
  const completed = all.filter(done),
    models = opponent(s, 'boom')
  const rivalries = completed.filter(
    (r) =>
      !r.parent &&
      !r.hosted &&
      r.people.length >= 2 &&
      r.people.every((p) => !p.house) &&
      !board(r.board).live,
  )
  const played = new Map<string, { wins: number; n: number; draws: number }>()
  for (const game of rivalries) {
    const ranks = rank(game, board(game.board).to, s)
    game.people.forEach((person, i) => {
      const entry = played.get(person.name) || { wins: 0, n: 0, draws: 0 }
      entry.n++
      if (ranks.find((p) => p.seat === i)?.place === 1) {
        if (ranks[1].place === 1) entry.draws++
        else entry.wins++
      }
      played.set(person.name, entry)
    })
  }
  const order = [...played.entries()].sort((a, b) => b[1].wins - a[1].wins || a[0].localeCompare(b[0]))
  const season = all.find((x) => x.mode === 'season')
  return (
    <>
      <div className="mast">
        <LeagueHeader open={open} />
        <div className="smallRole">
          {league ? 'PRIVATE LEAGUE' : connected() ? 'PERSONAL' : 'FANTASY ONLY'}
        </div>
        <h1>{league ? (s.club === 'Friends' ? 'Friends league' : s.club) : 'My funds'}</h1>
        <p>{league ? 'Two or three friends. A million each.' : 'Your lineups, results and discoveries.'}</p>
        <button
          className="limeBtn"
          onClick={() =>
            league ? open('setup') : season ? open('resume', season.id) : open('seasonStart')
          }
        >
          {league ? 'Start a match' : season ? 'Open my ongoing fund' : 'Start an ongoing fund'}
          <Icon id="arrow" size={18} />
        </button>
      </div>
      <div className="inner log">
        {!league && connected() && (
          <button className="walletRow" onClick={() => open('trade')}>
            <span className="walletCircle">
              <Icon id="wallet" size={22} />
            </span>
            <span className="expand">
              <strong>On-chain swaps</strong>
              <small>Real USDC · Solana xStocks</small>
            </span>
            <Icon id="right" size={19} />
          </button>
        )}
        {league ? (
          <>
            <div className="buttonPair">
              <button className="softBtn" onClick={() => open('import')}>
                Open invite
              </button>
              <button className="softBtn" onClick={() => open('host')}>
                Send invite <Icon id="share" size={15} />
              </button>
            </div>
            {site() && document.querySelector('meta[name=rooms]') !== null && (
              <button className="choiceRow" onClick={() => open('remote')}>
                <span className="rowIcon">
                  <Icon id="people" />
                </span>
                <span className="expand">
                  <b>Connected room</b>
                  <small>Play across three phones on your private server.</small>
                </span>
                <Icon id="right" />
              </button>
            )}
            {order.length > 0 && (
              <>
                <h2 className="subsection">Bragging rights</h2>
                {order.map(([name, row], i) => (
                  <div key={name} className="spread holding">
                    <b>{name}</b>
                    <small>
                      {row.n} played · {row.draws} tied
                    </small>
                    <b>
                      {row.wins} {row.wins === 1 ? 'win' : 'wins'}
                    </b>
                  </div>
                ))}
                <small className="info">
                  Completed friend matches on this device. Practice, one-swap rematches and running funds
                  stay separate.
                </small>
              </>
            )}
            <h2 className="subsection">Challenges</h2>
            <button onClick={() => open('quick')} className="challenge">
              <Engraving />
              <span className="subtext">ONE SWAP</span>
              <h2>Find the weak link.</h2>
              <p>
                Take a chip fund. Drop one company, pick its replacement and see what the switch was worth.
              </p>
              <div className="spread">
                <Stack
                  f={{ ids: ['NVDA', 'AMD', 'TSM', 'AVGO', 'ASML'], note: '', lead: -1, locked: 1 }}
                  sz={34}
                />
                <b>
                  Play <Icon id="arrow" size={17} />
                </b>
              </div>
            </button>
            <button className="choiceRow" onClick={() => open('setup', 'snake')}>
              <span className="rowIcon">
                <Icon id="swap" />
              </span>
              <span className="expand">
                <strong>Snake draft</strong>
                <small>Each pick takes a company away from your friends.</small>
              </span>
              <Icon id="right" size={17} />
            </button>
            <button className="choiceRow" onClick={() => open('setup', 'blind')}>
              <span className="rowIcon">
                <Icon id="lock" />
              </span>
              <span className="expand">
                <strong>Blind picks</strong>
                <small>Reveal everyone's five at the same time.</small>
              </span>
              <Icon id="right" size={17} />
            </button>
            {models && (
              <button className="choiceRow" onClick={() => open('shadow', 'winter')}>
                <span className="rowIcon">
                  <Icon id="history" />
                </span>
                <span className="expand">
                  <strong>Beat your shadow</strong>
                  <small>
                    Play against a fund that learned your habits from {models.total} prior{' '}
                    {models.total === 1 ? 'round' : 'rounds'}.
                  </small>
                </span>
                <Icon id="right" size={17} />
              </button>
            )}
          </>
        ) : (
          <>
            <ReviewFive runs={s.runs} at={Date.now()} />
            {s.daily && <ReviewMoves book={s.daily} at={Date.now()} />}
            {s.pitches.length > 0 && (
              <>
                <h2>Found first</h2>
                {s.pitches.map((c) => (
                  <button className="choiceRow" key={c.id} onClick={() => open('scouted', c.id)}>
                    <Logo c={c} sz={37} />
                    <span className="expand">
                      <b>{c.name}</b>
                      <small>
                        {c.author} · {readable(c.added!, true)}
                      </small>
                    </span>
                    <b>{valuation(mark(c, isoDay(), s.reports[c.id])!.value)}</b>
                    <Icon id="right" size={16} />
                  </button>
                ))}
              </>
            )}
            {models && (
              <div className="tile">
                <h3>Would you pick these again?</h3>
                <p>Based on your first draft in each finished replay, here’s your shadow fund.</p>
                <Stack f={{ ids: models.ids, lead: -1, note: '', locked: 1 }} sz={39} />
                <button className="softBtn" onClick={() => open('shadow', 'winter')}>
                  Play your shadow <Icon id="arrow" size={17} />
                </button>
                <details>
                  <summary>How it learns</summary>
                  <small>
                    {models.engine
                      ? 'Allocate’s on-device RecursiveDB kernel gives more weight to recent drafts.'
                      : 'This browser is using simple counts.'}{' '}
                    Its only evidence is which of the available names you picked. It never sees returns,
                    wallets or your friends’ picks.
                  </small>
                </details>
              </div>
            )}
          </>
        )}
        <h2 className="subsection">{league ? 'Matches' : 'Your rounds'}</h2>
        {all.map((r) => (
          <LogRow
            key={r.id}
            m={r}
            s={s}
            onOpen={() => (r.id === m.id ? go('market') : open('resume', r.id))}
          />
        ))}
        <button className="softBtn" onClick={() => open('period')}>
          Choose another round
        </button>
      </div>
    </>
  )
}
type Story = { id: string; date: string; title: string; body: string; url: string }
export function ScoreDetails({ id, s, m, open }: { id: string; s: LocalData; m: Match; open: Open }) {
  const [sym, day, who] = id.split('|'),
    c = getCompany(sym, s.pitches),
    b = board(m.board)
  const from = b.live ? m.opening![sym] : entryValue(c, b, s),
    end = b.live ? currentValue(c, s) : c.marks ? mark(c, day)!.value : quote(sym, day, false)
  const part = rank(m, day, s)
    .find((r) => r.seat === +who)!
    .parts.find((x) => x.id === sym)!
  const events = (stories as Story[])
    .filter((ev) => ev.id === sym && ev.date <= (b.live ? isoDay() : day))
    .sort((a, b) => b.date.localeCompare(a.date))
  const refs = (c.marks || [])
    .concat(b.live ? s.reports[c.id] || [] : [])
    .filter((v) => v.date <= (b.live ? isoDay() : day))
  return (
    <>
      <div className="spread">
        <Logo c={c} sz={51} />
        <div className="expand">
          <h2>{c.name}</h2>
          <small>
            {c.marks ? 'Private valuation' : 'Adjusted US price return'} · {pct(part.ratio)}
          </small>
        </div>
      </div>
      <div className="quoteBlock">
        <small>Fantasy position</small>
        <h2>
          {usd(part.initial)} → {usd(part.value)}
        </h2>
        <p>
          {sign(part.gain)} for {fundName(m.people[+who])}
        </p>
        <div className="spread">
          <span>{displayPrice(c, from)}</span>
          <Icon id="arrow" size={15} />
          <span>{displayPrice(c, end)}</span>
        </div>
        {!b.live && (
          <div className="spread">
            <small>{readable(b.from, true)}</small>
            <small>{readable(day, true)}</small>
          </div>
        )}
      </div>
      {events.length > 0 && (
        <article className="event">
          <span className="eyebrow">{readable(events[0].date, true)}</span>
          <h3>{events[0].title}</h3>
          <p>{events[0].body}</p>
          <a target="_blank" rel="noreferrer" href={events[0].url}>
            Source ↗
          </a>
        </article>
      )}
      {c.marks ? (
        <>
          <h3 className="subsection">Funding trail</h3>
          {refs.map((r) => (
            <a href={r.source} className="sourceLink" key={r.date} target="_blank" rel="noreferrer">
              <span className="expand">
                {r.kind}
                <small>{readable(r.date, true)}</small>
              </span>
              <b>{valuation(r.value)}</b>
              <Icon id="external" size={15} />
            </a>
          ))}
          <small className="info">
            A change in company valuation is a fantasy scoring rule. It ignores dilution, share classes and
            the ability to sell.
          </small>
          {b.live && (
            <button className="softBtn" onClick={() => open('report', sym)}>
              Log a new round
            </button>
          )}
        </>
      ) : (
        <>
          <small className="info">
            The two prices above are closes. Scoring uses returns adjusted for splits and distributions.
            This is historical market data.
          </small>
          <a target="_blank" rel="noreferrer" href={c.quote}>
            Open price history ↗
          </a>
        </>
      )}
      <p className="statement">{c.angle}</p>
      <button className="softBtn" onClick={() => open('pin', sym)}>
        {s.pinned.includes(sym) ? 'Saved in Scout' : 'Save to Scout'}{' '}
        <Icon id="pin" size={16} fill={s.pinned.includes(sym)} />
      </button>
    </>
  )
}

import { applyHistory } from './game'
function selectBox(input: HTMLTextAreaElement | null) {
  if (!input) return
  input.focus()
  input.select()
  input.setSelectionRange(0, input.value.length)
}
export function SendInvite({ m, seat, answer }: { m: Match; seat: number; answer: boolean }) {
  const [mode, choose] = useState<'swap' | 'duel'>('swap')
  const [state, setState] = useState('')
  const text = useRef<HTMLTextAreaElement>(null)
  const code = encodeChallenge(m, seat, answer ? 'answer' : mode),
    url = href(code)
  const display = answer
    ? 'Here’s how my fund did.'
    : mode === 'swap'
      ? 'I’ll give you my fund. Which one company would you cut?'
      : 'Five picks each. Can you beat my $1M fund?'
  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      setState('Copied')
    } catch {
      selectBox(text.current)
      setState('Select the text and copy it.')
    }
  }
  async function share() {
    try {
      await navigator.share({
        title: 'Compounder',
        text: site() ? display : display + '\n' + url,
        ...(site() ? { url } : {}),
      })
    } catch (e: any) {
      if (e.name !== 'AbortError') await copy()
    }
  }
  return (
    <>
      <div className="spread">
        <div className="expand">
          <h3>{fundName(m.people[seat])}</h3>
          <small>
            {board(m.board).title} · {board(m.board).short}
          </small>
        </div>
        <Stack f={m.funds[seat]} sz={34} />
      </div>
      {!answer && (
        <div className="seg subsection">
          {(['swap', 'duel'] as const).map((v) => (
            <button
              key={v}
              className={mode === v ? 'selected' : ''}
              onClick={() => {
                choose(v)
                setState('')
              }}
            >
              {v === 'swap' ? 'Change one' : 'Pick five'}
            </button>
          ))}
        </div>
      )}
      <p className="statement">{display}</p>
      {answer ? (
        <p>Send this back to the person who challenged you. They can open it in League → Open invite.</p>
      ) : (
        <p>
          {site()
            ? 'Share a link with your friends.'
            : 'Friends with the game paste this code in League → Open invite.'}{' '}
          They play on their own time and send a result back. The first two replies can join your table.
        </p>
      )}
      <textarea
        aria-label={answer ? 'Reply code' : 'Challenge code'}
        rows={2}
        readOnly
        ref={text}
        onClick={() => selectBox(text.current)}
        className="shareCode"
        value={url}
      />
      <button className="primary" onClick={copy}>
        {state || 'Copy ' + (answer ? 'reply' : site() ? 'link' : 'challenge')}{' '}
        <Icon id={state ? 'tick' : 'copy'} size={17} />
      </button>
      {typeof navigator.share === 'function' && (
        <button className="softBtn" onClick={share}>
          Share <Icon id="share" size={17} />
        </button>
      )}
      {!site() && !__EMBED__ && !answer && (
        <button className="softBtn" onClick={() => saveGame(code)}>
          Download playable invite <Icon id="arrow" size={16} />
        </button>
      )}
      <small className="info">
        Includes this name, fund, five picks, weights and your call. Offline challenges run on trust. Anyone
        with the code can read the lineup.
      </small>
    </>
  )
}
export function SharePoster({ m, s, seat }: { m: Match; s: LocalData; seat: number }) {
  const [url, display] = useState(''),
    [problem, warn] = useState('')
  const file = useRef<File | null>(null)
  useEffect(() => {
    let href = '',
      unmounted = false
    createPoster(m, s, seat)
      .then((blob) => {
        if (unmounted) return
        file.current = new File([blob], 'Compounder.png', { type: 'image/png' })
        href = URL.createObjectURL(blob)
        display(href)
      })
      .catch(() => warn('Image export is unavailable in this view.'))
    return () => {
      unmounted = true
      if (href) URL.revokeObjectURL(href)
    }
  }, [seat, m, s])
  const share = async () => {
    try {
      await navigator.share({ files: [file.current!] })
    } catch (e: any) {
      if (e.name !== 'AbortError') warn('Save the image to share it manually.')
    }
  }
  return (
    <>
      {url ? (
        <>
          <img className="poster" src={url} alt="Your fund result and five fantasy positions" />
          {navigator.canShare?.({ files: [file.current!] }) && (
            <button className="primary" onClick={share}>
              Share fund <Icon id="share" size={17} />
            </button>
          )}
          <a className="softBtn" href={url} download="Compounder.png">
            Save PNG <Icon id="arrow" size={17} />
          </a>
        </>
      ) : problem ? null : (
        <p>Making your image…</p>
      )}
      {problem && (
        <p className="error" role="alert">
          {problem}
        </p>
      )}
    </>
  )
}
export function Prices({ s, done, open }: { s: LocalData; done: (x: LocalData) => void; open: Open }) {
  const [warning, show] = useState(''),
    [loading, busy] = useState(false)
  const last = s.quotes.at(-1)?.date || current
  async function read(file?: File) {
    if (!file && !site()) return
    busy(true)
    show('')
    try {
      if (file && file.size > 4_000_000) throw Error('That file is too large for a price snapshot.')
      const input = file
        ? await file.text()
        : await fetch('/v1/league/prices', { cache: 'no-store' }).then((r) => {
            if (!r.ok) throw Error('No new file is available from the private league.')
            return r.text()
          })
      done(applyHistory(s, JSON.parse(input)))
    } catch (e: any) {
      show(e instanceof SyntaxError ? 'Choose a Compounder prices JSON file.' : e.message)
    } finally {
      busy(false)
    }
  }
  const held = new Set(
    [s.active, ...s.records]
      .filter((x) => x.mode === 'season')
      .flatMap((x) => x.funds.flatMap((f) => f.ids)),
  )
  return (
    <>
      <h3>Stocks and funds</h3>
      <p>
        Last closing prices from {readable(last, true)}. Ongoing funds use adjusted returns between
        snapshots. Replays stay fixed.
      </p>
      {site() && document.querySelector('meta[name=rooms]') !== null && (
        <button disabled={loading} className="primary" onClick={() => read()}>
          {loading ? 'Checking…' : 'Check league prices'}
          <Icon id="history" size={18} />
        </button>
      )}
      <label className="softBtn">
        Import price snapshot <Icon id="add" size={17} />
        <input
          className="visually"
          type="file"
          accept=".json,application/json"
          onChange={(e) => {
            read(e.target.files?.[0])
            e.target.value = ''
          }}
        />
      </label>
      {warning && (
        <p role="alert" className="error">
          {warning}
        </p>
      )}
      <details>
        <summary>Where do prices come from?</summary>
        <p>
          The offline game carries a dated set of US market closes. Import a new prices file from your
          league host to update them. All listed positions update together.
        </p>
      </details>
      <h3 className="subsection">Private companies in your funds</h3>
      {[...held]
        .map((id) => getCompany(id, s.pitches))
        .filter((c) => c.marks)
        .map((c) => (
          <button className="choiceRow" key={c.id} onClick={() => open('report', c.id)}>
            <Logo c={c} sz={38} />
            <span className="expand">
              <strong>{c.name}</strong>
              <small>{valuation(currentValue(c, s))} · Last reported</small>
            </span>
            New round <Icon id="add" size={16} />
          </button>
        ))}
      <button className="softBtn" onClick={() => open('pitch')}>
        Bring a startup
      </button>
    </>
  )
}

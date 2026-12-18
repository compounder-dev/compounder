import React, { useState, useRef, useEffect } from 'react'
import { type Side, assets, asUnits, usdc, type Estimate } from './assets'
import { catalog, type Company } from './game'
import { request } from './room'
import { Icon, Logo } from './visual'
const legal = 'https://assets.backed.fi/legal-documentation/restricted-countries'
const sarb = 'https://www.resbank.co.za/en/home/what-we-do/financial-surveillance/FinSurvFAQ'
const readable = (n: number, places = 6) => n.toLocaleString('en-US', { maximumFractionDigits: places })
function badge(id: string): Company {
  const c = catalog.find((v) => v.id === id && !v.marks)
  if (c) return c
  const name = assets[id].name.replace(' xStock', '')
  return { name, id, bg: '#25221b', fg: '#fcede2', icon: '', blurb: '', angle: '', sector: 'xStock' }
}
type Reply = { quote: Estimate; proof?: string; expiresIn?: number }
export function Trading() {
  const [selection, select] = useState(''),
    [query, filter] = useState(''),
    [side, change] = useState<Side>('buy')
  const [raw, input] = useState('250'),
    [busy, wait] = useState(false),
    [reply, save] = useState<Reply | null>(null)
  const [error, fail] = useState(''),
    [agreed, tick] = useState(false),
    [end, expires] = useState(0),
    [time, now] = useState(Date.now())
  const active = useRef(0)
  const watch = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!reply?.proof) return
    const id = setInterval(() => now(Date.now()), 500)
    return () => clearInterval(id)
  }, [reply?.proof])
  const clear = () => {
    ++active.current
    save(null)
    fail('')
    wait(false)
  }
  const sideChange = (s: Side) => {
    if (side !== s) {
      clear()
      input(s === 'buy' ? '250' : '')
      change(s)
    }
  }
  const pick = (k: string) => {
    clear()
    select(k)
    change('buy')
    input('250')
    tick(false)
    const el = watch.current?.closest('dialog')
    if (el) el.scrollTop = 0
  }
  const list = Object.keys(assets).filter((k) =>
    (k + ' ' + assets[k].name + ' ' + badge(k).sector).toLowerCase().includes(query.toLowerCase().trim()),
  )
  const asset = assets[selection]
  const buying = side === 'buy',
    sym = selection + 'x'
  const pay = buying ? 'USDC' : sym,
    get = buying ? sym : 'USDC'
  const valid = asUnits(raw, buying ? 6 : asset?.decimals)
  async function check() {
    if (!valid || busy) return
    const id = ++active.current
    wait(true)
    fail('')
    save(null)
    try {
      const value: Reply = await request('/api/quote', { amount: raw, side, symbol: selection }, 22000)
      if (id !== active.current) return
      if (value.quote.symbol !== selection || value.quote.side !== side || value.quote.amount !== raw)
        throw Error('Quote did not match. Retry.')
      save(value)
      now(Date.now())
      expires(Date.now() + (value.expiresIn || 0) - 1200)
      setTimeout(() => watch.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 70)
    } catch (e: any) {
      if (id === active.current) fail(e.message || 'Quote unavailable.')
    } finally {
      if (id === active.current) wait(false)
    }
  }
  const q = reply?.quote
  const countdown = Math.max(0, Math.ceil((end - time) / 1000))
  async function launch() {
    if (busy || !agreed || !reply?.proof || Date.now() >= end) return
    const id = ++active.current
    wait(true)
    fail('')
    try {
      const { url } = await request('/api/ticket', { proof: reply.proof, eligible: agreed })
      if (id !== active.current) return
      const destination = new URL(url),
        pinned = document.querySelector('meta[name="wallet-review"]')?.getAttribute('content')
      if (
        !pinned ||
        destination.origin !== pinned ||
        destination.protocol !== 'https:' ||
        destination.pathname !== '/' ||
        !/^#[\w-]{43}$/.test(destination.hash)
      )
        throw Error('Check your review link.')
      location.assign(destination.href)
    } catch (e: any) {
      if (id === active.current) {
        fail(e.message)
        wait(false)
        save(null)
      }
    }
  }
  return (
    <div className="trading">
      {!asset ? (
        <>
          <p>Swap USDC and xStocks on Solana through Jupiter using your own wallet.</p>
          <div className="walletWarning">
            <strong>Real money</strong>
            <p>
              These are tracker certificates. You get price exposure without owning the underlying shares.
              Keep SOL for fees. Your trades stay out of the game.
            </p>
          </div>
          <input
            autoComplete="off"
            type="search"
            placeholder="Find a company, ETF or symbol"
            aria-label="Search xStocks"
            value={query}
            onChange={(e) => filter(e.target.value)}
          />
          <small className="info">{list.length} matched · Quotes depend on liquidity</small>
          {list.map((k) => (
            <button className="choiceRow" key={k} onClick={() => pick(k)}>
              <Logo c={badge(k)} sz={40} />
              <span className="expand">
                <strong>{assets[k].name}</strong>
                <small>{k}x · Solana</small>
              </span>
              <Icon id="right" size={16} />
            </button>
          ))}
          {!list.length && (
            <p>
              There’s no verified token here for that search. Private startup valuations are for fantasy
              play only.
            </p>
          )}
        </>
      ) : (
        <>
          <button className="inlineText" onClick={() => pick('')}>
            <Icon id="back" size={16} />
            All xStocks
          </button>
          <div className="spread stocktop">
            <Logo c={badge(selection)} sz={50} />
            <div className="expand">
              <h3>{asset.name}</h3>
              <small>
                {sym} · Solana · {asset.isin}
              </small>
            </div>
          </div>
          <div className="seg">
            {(['buy', 'sell'] as Side[]).map((v) => (
              <button
                key={v}
                onClick={() => sideChange(v)}
                aria-pressed={v === side}
                className={side === v ? 'selected' : ''}
              >
                {v === 'buy' ? 'Buy' : 'Sell'} {sym}
              </button>
            ))}
          </div>
          <label>
            Pay in {pay}
            <input
              aria-label={'Pay in ' + pay}
              value={raw}
              inputMode="decimal"
              autoComplete="off"
              placeholder="0.00"
              onChange={(e) => {
                clear()
                input(e.target.value.replace(',', '.').trim())
              }}
            />
          </label>
          {buying && (
            <div className="sizeChips">
              {['200', '250', '300'].map((n) => (
                <button
                  aria-pressed={raw === n}
                  key={n}
                  onClick={() => {
                    clear()
                    input(n)
                  }}
                >
                  {n} USDC
                </button>
              ))}
            </div>
          )}
          <div className="walletWarning">
            <strong>Real money · Check eligibility</strong>
            <p>
              Review the{' '}
              <a href={asset.source} rel="noreferrer" target="_blank">
                issuer terms
              </a>{' '}
              and{' '}
              <a href={legal} target="_blank" rel="noreferrer">
                restricted countries
              </a>
              . No US persons or users in the US. South African residents should check{' '}
              <a href={sarb} rel="noreferrer" target="_blank">
                exchange controls
              </a>{' '}
              with their authorised dealer before moving funds offshore.
            </p>
            <details>
              <summary>Risks and mint addresses</summary>
              <small>
                Issuer, custody, market, stablecoin and smart contract risks apply. Token prices can diverge
                from the underlying, especially when its market is closed. No shareholder votes or direct
                cash dividends.
              </small>
              <small>{sym}</small>
              <code>{asset.mint}</code>
              <small>Solana USDC</small>
              <code>{usdc}</code>
            </details>
          </div>
          {!q && (
            <button className="primary" onClick={check} disabled={!valid || busy}>
              {busy ? 'Checking both directions…' : 'Get live quote'} <Icon id="arrow" size={16} />
            </button>
          )}
          <div ref={watch}>
            {q && (
              <div className="tradeQuote">
                <small>
                  Estimated receipt for {raw} {pay}
                </small>
                <h2>
                  {readable(q.quantity, buying ? 8 : 6)} {get}
                </h2>
                <p>
                  Trade straight back ≈{' '}
                  <strong>
                    {readable(q.reverse, buying ? 2 : 8)} {pay}
                  </strong>
                </p>
                <small>
                  {q.gap >= 0 ? 'Estimated round-trip loss' : 'Reverse quote higher by'}{' '}
                  {Math.abs(q.gap * 100).toFixed(2)}% · Excludes network costs.
                </small>
                <details>
                  <summary>Quote details</summary>
                  <small>
                    Preview minimum at up to 0.5% slippage · {readable(q.minimum, buying ? 8 : 6)} {get}.
                    The final quote in Jupiter can differ.
                  </small>
                  {q.venues.length > 0 && <small>Route · {q.venues.join(', ')}</small>}
                  {q.feeBps != null && <small>Quoted platform fee · {q.feeBps / 100}%</small>}
                  <small>
                    Issuer multiplier · {readable(q.multiplier, 8)}. Wallet displays may apply this scaling
                    to raw token units.
                  </small>
                </details>
                {!reply?.proof || !q.allowed ? (
                  <p className="error">
                    Review paused. The route is stale or price impact or round-trip difference exceeds 3%.
                    Try a new quote later.
                  </p>
                ) : countdown > 0 ? (
                  <>
                    <label className="agree">
                      <input type="checkbox" checked={agreed} onChange={(e) => tick(e.target.checked)} />
                      <span>
                        I’m eligible under the issuer’s restrictions and local rules. I’m using my own
                        wallet.
                      </span>
                    </label>
                    <button disabled={busy || !agreed} onClick={launch} className="primary">
                      {busy ? 'Opening…' : 'Review in Jupiter'} <Icon id="arrow" size={18} />
                    </button>
                    <small>Estimate expires in {countdown}s. Only your wallet can sign.</small>
                  </>
                ) : (
                  <p>Estimate expired.</p>
                )}
                <button className="footlink" disabled={busy} onClick={check}>
                  <Icon id="history" size={16} />
                  Refresh quote
                </button>
              </div>
            )}
          </div>
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
          <small className="info">
            Quotes are indicative. Jupiter prices the swap again and may charge fees. Compounder receives no
            referral fee. Check the final amounts and token addresses before signing.
          </small>
        </>
      )}
    </div>
  )
}

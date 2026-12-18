import React, { useState } from 'react'
import { getCompany, mark, isoDay, readable, valuation, pct, sign, usd, type LocalData } from './game'
import { type Offer, priceAt, priceLabel, deals, pitch, median } from './deals'
import type { RoomState } from './shared'
import { Icon, Logo } from './visual'

type Props = {
  room: RoomState | null
  s: LocalData
  bid: (v: Offer) => void
  busy: boolean
  open: (id: string, s?: string) => void
  play: () => void
}
function quickMath(d: (typeof deals)[number], v: number) {
  if (d.sales) return (v / d.sales).toFixed(1) + '× the ' + priceLabel(d.sales) + ' annual sales pace'
  switch (d.id) {
    case 'TYME':
      return usd(v / 15, 2) + ' per customer'
    case 'LOVE':
      return usd(v / 60, 2) + ' per project at 60M projects'
    case 'REPL':
      return (v / 3000).toFixed(1) + '× the previous round’s value'
    default:
      return (
        'A $1M cheque buys ' +
        (100 / v).toLocaleString('en-US', { maximumFractionDigits: 5 }) +
        '% at this price'
      )
  }
}
const picked = (a: number, b: number) =>
  Math.abs(a - b) < b * 0.0001
    ? 'Right on the deal price.'
    : a < b
      ? 'You’d walk away.'
      : 'You’d take the deal.'
export function Deal({ s, room, bid, busy, open, play }: Props) {
  const day = isoDay(room?.serverTime || Date.now())
  const [offset, slide] = useState(0),
    [knob, dial] = useState(500),
    [extra, set] = useState<Offer[]>([])
  const [growth, grow] = useState(35),
    [story, show] = useState(false)
  const d = pitch(day, offset),
    c = getCompany(d.id),
    m = c.marks!.at(-1)!,
    fact = m.value
  const mine = (offset === 0 ? s.offers : extra)?.find((v) => v.day === day && v.id === d.id)
  const v = mine?.value ?? priceAt(d, knob)
  const sum = room?.dealPrices || []
  const peer = median(sum)
  const diff = v / fact - 1,
    forecast = (1 + growth / 100) ** 3
  const funding = priceLabel(fact)
  const label = offset ? 'From the archive' : 'Deal of the day'
  const ratio = d.sales ? fact / (d.sales * forecast) : 0
  const progress = ((Math.log(v) - Math.log(d.min)) / (Math.log(d.max) - Math.log(d.min))) * 100
  function advance() {
    slide((offset + 1) % deals.length)
    dial(500)
    grow(35)
    show(false)
    const el = document.getElementById('scroll')
    if (el) el.scrollTop = 0
  }
  function choose() {
    const offer = { day, value: v, id: d.id }
    if (offset) set((prev) => [offer, ...prev])
    else bid(offer)
  }
  return (
    <section className="inner dealView" aria-label="Price a startup">
      <div className="spread dealKicker">
        <span className="eyebrow">{label}</span>
        <small>{readable(m.date, true)} round</small>
      </div>
      <div className="spread pitcher">
        <Logo c={c} sz={54} />
        <div className="expand">
          <h1>{c.name}</h1>
          <small>{c.sector} · Private at this round</small>
        </div>
        <button
          className="circle"
          onClick={() => open('pin', c.id)}
          aria-pressed={s.pinned.includes(c.id)}
          aria-label={'Save ' + c.name}
        >
          <Icon id="pin" size={18} fill={s.pinned.includes(c.id)} />
        </button>
      </div>
      {!mine ? (
        <>
          <h2>{d.title}</h2>
          <p className="aboutDeal">{d.product}</p>
          <div className="pairMetrics">
            <div>
              <b>{d.top}</b>
              <small>{d.topLabel}</small>
            </div>
            <div>
              <b>{d.side}</b>
              <small>{d.sideLabel}</small>
            </div>
          </div>
          <div className="termSheet">
            <div className="spread">
              <h3>What would you pay?</h3>
              <button aria-label="How to value this company" onClick={() => show(!story)}>
                <Icon id="info" size={18} />
              </button>
            </div>
            {story && (
              <p>
                Set the most you’d pay for the whole business. Compare with the investors in this round.
                There’s no correct answer and no money changes hands.
              </p>
            )}
            <div className="bidNum" aria-live="polite">
              {priceLabel(v)}
            </div>
            <small>{quickMath(d, v)}</small>
            <div className="priceDial" style={{ '--stop': progress + '%' } as React.CSSProperties}>
              <input
                type="range"
                aria-label="My maximum valuation"
                aria-valuetext={priceLabel(v)}
                min="0"
                max="1000"
                step="1"
                value={knob}
                onChange={(e) => dial(Number(e.target.value))}
              />
            </div>
            <div className="spread endpoints">
              <small>{priceLabel(d.min)}</small>
              <small>{priceLabel(d.max)}</small>
            </div>
            <button className="primary" disabled={busy} onClick={choose}>
              {busy ? 'Saving…' : 'Reveal the deal'} <Icon id="arrow" size={19} />
            </button>
          </div>
        </>
      ) : (
        <div className="revealed" key={d.id}>
          <h2>{picked(v, fact)}</h2>
          <div className="termSheet revealedPrice">
            <div className="spread">
              <span>
                <small>Round value</small>
                <b>{funding}</b>
              </span>
              <span>
                <small>Your ceiling</small>
                <b>{priceLabel(v)}</b>
              </span>
            </div>
            <div className="offerGap">
              <i style={{ width: Math.min(100, (100 * v) / fact) + '%' }} />
              <span style={{ left: Math.min(99, (100 * fact) / v) + '%' }} />
            </div>
            <strong>
              {Math.abs(diff) < 0.0001
                ? 'You matched the reported valuation.'
                : 'You priced it ' +
                  Math.abs(diff * 100).toFixed(1) +
                  '% ' +
                  (diff > 0 ? 'above' : 'below') +
                  ' the round.'}
            </strong>
            {offset === 0 && sum.length > 1 && (
              <small>
                League median {priceLabel(peer)} · {sum.length} bids including yours
              </small>
            )}
          </div>
          <p className="aboutDeal">{d.insight}</p>
          {d.sales > 0 ? (
            <div className="growth">
              <div className="spread">
                <h3>Three years from now</h3>
                <b>
                  {growth > 0 ? '+' : ''}
                  {growth}% / yr
                </b>
              </div>
              <div
                className="priceDial"
                style={{ '--stop': (growth + 30) / 1.8 + '%' } as React.CSSProperties}
              >
                <input
                  type="range"
                  min="-30"
                  max="150"
                  step="5"
                  aria-label="Annual sales growth"
                  aria-valuetext={growth + ' percent'}
                  value={growth}
                  onChange={(e) => grow(Number(e.target.value))}
                />
              </div>
              <p aria-live="polite">
                At that pace, {priceLabel(d.sales)} in sales becomes <b>{priceLabel(d.sales * forecast)}</b>
                . The {funding} price would equal <b>{ratio.toFixed(1)}×</b> those future sales.
              </p>
              <small>
                Try dragging growth down. This uses a rounded sales pace and a fixed price. It ignores costs
                and dilution.
              </small>
            </div>
          ) : (
            <div className="growth">
              <h3>What $1M would buy</h3>
              <p>
                At {funding}, a $1M investment would get about {(100 / fact).toFixed(4)}% of the company.
                Double the valuation and the same cheque buys half that.
              </p>
              <small>Simple post-money illustration. Terms and dilution vary by deal.</small>
            </div>
          )}
          <a className="dealSource" href={m.source} rel="noreferrer" target="_blank">
            Round source <Icon id="external" size={14} />
          </a>
          {d.more && (
            <a className="dealSource" href={d.more} rel="noreferrer" target="_blank">
              See the product <Icon id="external" size={14} />
            </a>
          )}
          <button className="primary" onClick={advance}>
            {offset === deals.length - 1 ? 'Back to today’s deal' : 'Price another startup'}{' '}
            <Icon id="arrow" size={17} />
          </button>
          <button className="softBtn" onClick={() => open('scouted', c.id)}>
            Explore {c.name} <Icon id="compass" size={17} />
          </button>
          <button className="footlink" onClick={() => open('today', 'run')}>
            Run a public company <Icon id="arrow" size={15} />
          </button>
          <button className="footlink" onClick={play}>
            Play Daily Five <Icon id="play" size={15} />
          </button>
        </div>
      )}
    </section>
  )
}

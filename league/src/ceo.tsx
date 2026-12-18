import React, { useState, useMemo } from 'react'
import { isoDay, getCompany, usd, type LocalData, readable } from './game'
import {
  type Turn,
  type Report,
  type Plan,
  type Contract,
  stories,
  companies,
  proposals,
  earnings,
  runNumbers,
  scorePlan,
  businessMonth,
  companyOfDay,
} from './operator'
import { Icon, Logo, Sheet } from './visual'
import { connected, request } from './room'
import type { RoomState } from './shared'
const amount = (n: number) => (n > 0.005 ? '+' : '') + usd(n, 2)
const total = (n: number) => (n > 1000 ? '$' + (n / 1000).toFixed(2) + 'B' : '$' + n.toFixed(1) + 'M')
const top = () => {
  const main = document.getElementById('scroll')
  if (main) main.scrollTop = 0
}
export function LiveBusiness({ id }: { id: string }) {
  const [report, replace] = useState<Report | undefined>(earnings[id])
  React.useEffect(() => {
    if (!connected() || id === 'GLD') return
    let on = true
    request('/api/earnings?symbol=' + encodeURIComponent(id), undefined, 9500)
      .then((q) => {
        if (on && q?.report?.id === id) replace(q.report)
      })
      .catch(() => {})
    return () => {
      on = false
    }
  }, [id])
  if (!report || report.id !== id) return null
  return <Business report={report} />
}
export function Margin({ report }: { report: Report }) {
  const r = report.rows[0]
  const nums = runNumbers(r, { discount: 0, volume: 0 })
  const lost = nums.before < 0
  const segments = [nums.cost, nums.overhead, Math.max(0, nums.before)]
  return (
    <div className="economics">
      <div className="spread">
        <b>Where $100 in sales goes</b>
        <a href={report.source} target="_blank" rel="noreferrer">
          {businessMonth(r.date)} ↗
        </a>
      </div>
      <div
        className="marginBar"
        role="img"
        aria-label={
          usd(nums.cost, 2) +
          ' cost of sales, ' +
          usd(nums.overhead, 2) +
          ' operating expenses, ' +
          usd(nums.before, 2) +
          ' operating profit'
        }
      >
        {segments.map((v, i) => (
          <i key={i} style={{ flexGrow: v }} />
        ))}
      </div>
      <div className="marginParts">
        {['Cost of sales', 'Other costs', lost ? 'Operating loss' : 'Operating profit'].map((label, i) => (
          <div key={i}>
            <small>
              <i />
              {label}
            </small>
            <strong className={i === 2 ? (lost ? 'loss' : 'positive') : ''}>
              {usd(i === 2 ? nums.before : segments[i], 2)}
            </strong>
          </div>
        ))}
      </div>
      {lost && <small>Costs exceeded $100. The difference is the loss.</small>}
    </div>
  )
}
export function Knobs({ report, initial, unit }: { report: Report; initial: Plan; unit: string }) {
  const [cut, discount] = useState(initial.discount),
    [size, volume] = useState(initial.volume)
  const x = runNumbers(report.rows[0], { discount: cut, volume: size })
  function dial(label: string, value: number, max: number, step: number, act: (n: number) => void) {
    return (
      <div className="knob">
        <div className="spread">
          <span>{label}</span>
          <b>{value}%</b>
        </div>
        <div className="priceDial" style={{ '--stop': (100 * value) / max + '%' } as React.CSSProperties}>
          <input
            type="range"
            min={0}
            max={max}
            step={step}
            aria-label={label}
            value={value}
            onChange={(e) => act(Number(e.target.value))}
          />
        </div>
      </div>
    )
  }
  return (
    <div className="growth pnl">
      <div className="spread">
        <h3>Try your own terms</h3>
        <button
          className="textLink"
          onClick={() => {
            discount(initial.discount)
            volume(initial.volume)
          }}
        >
          Reset <Icon id="history" size={14} />
        </button>
      </div>
      {dial('Price cut', cut, 40, 0.5, discount)}
      {dial('Extra volume', size, 100, 1, volume)}
      <div className="pairMetrics" aria-live="polite">
        <div>
          <small>Sales</small>
          <b>{usd(x.sales, 2)}</b>
        </div>
        <div>
          <small>Operating {x.after >= 0 ? 'profit' : 'loss'}</small>
          <b className={x.after < 0 ? 'loss' : 'positive'}>{usd(x.after, 2)}</b>
        </div>
      </div>
      <p>
        {x.needed === Infinity
          ? 'Each extra unit costs at least as much as you sell it for. No sales volume can make up the discount.'
          : cut
            ? 'At ' +
              cut +
              '% off you need ' +
              (Math.ceil(x.needed * 10) / 10).toFixed(1) +
              '% more ' +
              unit +
              ' to match your old operating result.'
            : 'At full price, every extra sale contributes to covering fixed costs.'}
      </p>
    </div>
  )
}
function FinePrint({ report }: { report: Report }) {
  const r = report.rows[0]
  return (
    <details className="accounting">
      <summary>See the real numbers</summary>
      <p>
        For the quarter shown, {getCompany(report.id).name} reported {total(r.sales)} in sales and{' '}
        {total(r.gross)} in gross profit. Operating expenses came to {total(r.expenses)}.
      </p>
      <small>
        We scale that mix to $100 of sales. Every unit gets the same discount. Cost per unit and total
        operating expenses stay fixed in this game. Real products, costs and contracts differ. The offers
        are fictional.
      </small>
      <a className="sourceLink" target="_blank" rel="noreferrer" href={report.source}>
        Financial statements · {businessMonth(r.date)} <Icon id="external" size={15} />
      </a>
    </details>
  )
}
export function Business({ report }: { report: Report }) {
  const [show, expand] = useState(false)
  return (
    <div className="liveBusiness">
      <Margin report={report} />
      {show ? (
        <>
          <Knobs
            report={report}
            initial={{ discount: 10, volume: 0 }}
            unit={stories[report.id]?.[1] || 'units'}
          />
          <FinePrint report={report} />
        </>
      ) : (
        <button className="softBtn" onClick={() => expand(true)}>
          What if prices fall 10%? <Icon id="slider" size={17} />
        </button>
      )}
    </div>
  )
}
type Props = {
  s: LocalData
  room: RoomState | null
  agree: (choice: Turn) => void
  busy: boolean
  open: (k: string, id?: string) => void
}
export function Operator({ s, room, agree, busy, open }: Props) {
  const day = isoDay(room?.serverTime || Date.now())
  const [session, choose] = useState(''),
    [round, next] = useState(0),
    [extra, log] = useState<Contract | undefined>(),
    [position, pass] = useState(0)
  const [guide, explain] = useState(false)
  const id = session || companyOfDay(day),
    c = getCompany(id),
    report = earnings[id]
  const [headline, unit, explanation] = stories[id],
    quarter = report.rows[0]
  const selected = session ? extra : s.deals?.find((c) => c.day === day)
  const i = selected ? selected.choice : session ? position : s.stage?.day === day ? s.stage.index : 0
  const deals = proposals(id, day, round)
  const terms = deals[i]
  const peers = room?.operators || []
  function decide(skip: boolean) {
    const x = { id, day, round, choice: i, pass: skip }
    if (session) {
      if (skip && i < 2) pass(i + 1)
      else log({ ...x, choice: skip ? 3 : i })
    } else agree(x)
    top()
  }
  function more(key: string) {
    choose(key)
    next(key ? round + 1 : 0)
    log(undefined)
    pass(0)
    explain(false)
    top()
  }
  return (
    <section className="inner operator">
      <div className="spread dealKicker">
        <span className="eyebrow">{session ? 'Practice' : 'CEO for a day'}</span>
        <button className="textLink" onClick={() => explain(true)}>
          Change company <Icon id="down" size={15} />
        </button>
      </div>
      <div className="pitcher spread">
        <Logo c={c} sz={50} />
        <div className="expand">
          <h1>You run {c.name}.</h1>
          <small>{session ? 'Extra deal' : 'Today · ' + readable(day)} · Simulated negotiation</small>
        </div>
      </div>
      {!selected ? (
        <>
          <p className="requestLine">
            {headline} You get <b>three offers</b>. Take one or walk away. Grow operating profit.
          </p>
          <Margin report={report} />
          <div className="bidSlip" key={i}>
            <div className="spread">
              <span className="eyebrow">Offer 0{i + 1} / 03</span>
              <span className="offerDots">
                {[0, 1, 2].map((k) => (
                  <i className={k <= i ? 'filled' : ''} key={k} />
                ))}
              </span>
            </div>
            <div className="spread dealTerms">
              <div>
                <b>+{terms.volume}%</b>
                <small>more {unit}</small>
              </div>
              <Icon id="swap" size={28} />
              <div>
                <b>−{terms.discount}%</b>
                <small>off every unit</small>
              </div>
            </div>
            <div className="runAction">
              <button className="softBtn" disabled={busy} onClick={() => decide(true)}>
                {i === 2 ? 'Walk away' : 'Pass'}
              </button>
              <button className="primary" disabled={busy} onClick={() => decide(false)}>
                Take offer <Icon id="arrow" size={18} />
              </button>
            </div>
          </div>
          <small className="runNote">
            {i === 2
              ? 'Final offer. Walk away to keep your current terms.'
              : 'Pass and this deal is gone. You can still walk away later.'}
          </small>
        </>
      ) : (
        <Outcome
          contract={selected}
          report={report}
          explanation={explanation}
          unit={unit}
          peers={session ? [] : peers}
          again={() => more(companies[(companies.indexOf(id) + 1) % companies.length])}
          open={open}
        />
      )}
      {session && (
        <button className="footlink" onClick={() => more('')}>
          Today’s challenge <Icon id="back" size={16} />
        </button>
      )}
      <FinePrint report={report} />
      {guide && (
        <Sheet title="Run a company" close={() => explain(false)}>
          <p>Practise any negotiation. Only the company of the day counts for your league.</p>
          {companies.map((k) => (
            <button
              key={k}
              className="choiceRow"
              onClick={() => more(k === companyOfDay(day) && !selected ? '' : k)}
            >
              <Logo c={getCompany(k)} sz={38} />
              <span className="expand">
                <b>{getCompany(k).name}</b>
                <small>
                  {getCompany(k).sector} · {businessMonth(earnings[k].rows[0].date)}
                </small>
              </span>
              {k === companyOfDay(day) && <small>Today</small>}
              <Icon id="right" size={16} />
            </button>
          ))}
        </Sheet>
      )}
    </section>
  )
}
function Outcome({
  contract,
  report,
  explanation,
  unit,
  peers,
  again,
  open,
}: {
  contract: Contract
  report: Report
  explanation: string
  unit: string
  peers: RoomState['operators']
  again: () => void
  open: Props['open']
}) {
  const { move, best, options } = scorePlan(contract)
  const decline = contract.choice === 3
  const match = peers.filter((v) => v.choice === contract.choice).length
  const first = move.gap === best.gap
  return (
    <div className="revealed">
      <div className="receipt">
        <span className="eyebrow">
          {decline ? 'You walked away' : 'You took offer ' + (contract.choice + 1)}
        </span>
        <h2>
          {first
            ? 'Best deal on the table.'
            : move.sales > 100 && move.gap < 0
              ? 'More sales. Less profit.'
              : move.gap > 0
                ? 'You grew profit.'
                : decline
                  ? 'You held your price.'
                  : 'The discount hurt.'}
        </h2>
        <div className="spread">
          <small>Operating result</small>
          <strong>
            {usd(move.before, 2)} → {usd(move.after, 2)}
          </strong>
        </div>
        <div className="spread">
          <small>Change per original $100</small>
          <strong className={move.gap < 0 ? 'loss' : 'positive'}>{amount(move.gap)}</strong>
        </div>
      </div>
      <p>
        {decline
          ? 'You kept the original $100 in sales.'
          : 'You sold ' +
            move.volume +
            '% more ' +
            unit +
            ' at ' +
            move.discount +
            '% off. ' +
            (move.needed === Infinity
              ? 'Every extra sale failed to cover its direct cost.'
              : 'You needed ' +
                (Math.ceil(move.needed * 10) / 10).toFixed(1) +
                '% more volume to cover the discount.')}{' '}
        {explanation}
      </p>
      <div className="offerCompare">
        {options.map((o, i) => (
          <div className="spread" key={i}>
            <span>
              {i === 3 ? 'Walk away' : 'Offer ' + (i + 1)} {contract.choice === i ? '· You' : ''}
            </span>
            <small className="expand">
              {i === 3 ? 'Current terms' : o.discount + '% off · +' + o.volume + '% volume'}
            </small>
            <strong className={o === best ? 'positive' : ''}>{usd(o.after, 2)}</strong>
          </div>
        ))}
      </div>
      {peers.length > 1 && (
        <small className="info">
          {match} of {peers.length} players made the same call as you.
        </small>
      )}
      <Knobs report={report} initial={decline ? options[0] : move} unit={unit} />
      <button className="primary" onClick={again}>
        Run another company <Icon id="arrow" size={16} />
      </button>
      <button className="softBtn" onClick={() => open('scouted', report.id)}>
        Explore {getCompany(report.id).name}
      </button>
    </div>
  )
}

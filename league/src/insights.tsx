import React, { useMemo } from 'react'
import { type DailyBook } from './day'
import { type Runs } from './five'
import { getCompany, sign } from './game'
import { Icon } from './visual'
import { decisions, replayMemory } from './memory'
function Rates({ model }: { model: ReturnType<typeof decisions> }) {
  return (
    <details>
      <summary>How this learns</summary>
      <small>
        The first number counts times your original choice finished ahead. Draws and open rounds are
        excluded.{' '}
        {model.engine
          ? 'Allocate’s RecursiveDB runs on this device. It weights recent decisions more heavily when selecting a pattern to revisit.'
          : 'This browser is using unweighted counts.'}{' '}
        This measures past game decisions only. It has no access to your wallet.
      </small>
      {model.groups.map((g) => (
        <small key={g.key}>
          {g.label} · {g.wins}/{g.n}
          {model.engine && g.support ? ' · ' + Math.round(100 * g.weighted) + '% weighted' : ''}
        </small>
      ))}
    </details>
  )
}
export function ReviewMoves({ book, at }: { book: DailyBook; at: number }) {
  const summary = useMemo(() => decisions(book, at), [book, at])
  if (!summary.count) return null
  return (
    <section className="coach">
      <span className="eyebrow">One Move · Personal record</span>
      <h3>
        {summary.wins} of {summary.count} choices came out ahead
      </h3>
      {summary.groups.map((g) => (
        <p key={g.key}>
          {g.key === 40 ? 'Keeping the company' : 'Switching'} beat the alternative {g.wins} of {g.n} times.
          That’s <strong>{sign(g.edge)}</strong> across those decisions.
        </p>
      ))}
      <Rates model={summary} />
    </section>
  )
}
export function ReviewFive({
  runs,
  at,
  again,
}: {
  runs: Runs | undefined
  at: number
  again?: (seed: number, focus: string) => void
}) {
  const view = useMemo(() => replayMemory(runs?.past || [], at), [runs, at])
  if (!view.count) return null
  const g = view.weak || view.groups.slice().sort((a, b) => b.n - a.n)[0]
  const company = g.miss?.id ? getCompany(g.miss.id) : null
  return (
    <section className="coach">
      <span className="eyebrow">Your first instinct · Before steals</span>
      <h3>
        {view.wins} of {view.count} picks finished ahead.
      </h3>
      <p>
        {g.key === 44
          ? 'In the private rounds, your pick beat the other startup'
          : g.key === 42
            ? 'When you picked the stock with the stronger previous month, it finished ahead'
            : 'When you picked the stock with the weaker previous month, it finished ahead'}{' '}
        <strong>
          {g.wins} of {g.n} times
        </strong>
        .
      </p>
      {company && view.practice > 0 && again && (
        <button className="softBtn" onClick={() => again(view.practice, company.id)}>
          Try {company.name} on different dates <Icon id="history" size={16} />
        </button>
      )}
      <Rates model={view} />
    </section>
  )
}

import React, { useMemo, useRef, useEffect } from 'react'
import type { Company, Portfolio } from './game'
import { getCompany, quote, tape } from './game'

const glyphs = {
  add: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  remove: 'M5 5l14 14M19 5 5 19',
  right: 'm9 6 6 6-6 6',
  down: 'm6 9 6 6 6-6',
  tick: 'm4 12 5 5L20 6',
  arrow: 'M3 12h18M14 5l7 7-7 7',
  back: 'M21 12H3m7-7-7 7 7 7',
  people:
    'M14 20v-1a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v1M12 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M16 3.3a4 4 0 0 1 0 7.4m1.5 3.7a5 5 0 0 1 4.5 5',
  plusUser: 'M17 20v-1a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v1M13.5 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0M16 9.5h6m-3-3v6',
  find: 'M17 10A7 7 0 1 1 3 10a7 7 0 1 1 14 0m-2 5 6 6',
  board: 'M3 4h7v7H3zm0 11h7v5H3zm11-11h7v5h-7zm0 9h7v7h-7z',
  podium: 'M2 20V10h6v10zm7 0V4h6v16zm7 0v-7h6v7z',
  compass: 'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0M16.5 7.5l-2.6 6.4-6.4 2.6 2.6-6.4z',
  wallet: 'M20 10V6H6a2 2 0 1 1 0-4h11v4M4 4v14a2 2 0 0 0 2 2h14v-4m1-6h-5a3 3 0 0 0 0 6h5zM16 13h.1',
  chart: 'M3 20h18M4 16l5-6 4 3 7-9m-6 0h6v6',
  share: 'M12 15V2m-5 5 5-5 5 5M5 10H3v11h18V10h-2',
  slider: 'M4 7h4m4 0h8M4 17h9m4 0h3M12 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0m5 10a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
  swap: 'M3 7h17m-5-5 5 5-5 5M21 17H4m5 5-5-5 5-5',
  star: 'm12 2 3.05 6.4 6.95.95-5 4.9 1.2 6.9-6.2-3.28-6.2 3.28 1.2-6.9-5-4.9 6.95-.95z',
  history: 'M4 6v5h5M4 11a8.5 8.5 0 1 1 2.1 7M12 7v5l4 2',
  play: 'm6 3 14 9-14 9z',
  pause: 'M8 5v14m8-14v14',
  skip: 'm5 4 11 8-11 8zM20 4v16',
  info: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 11v5m0-9v.5',
  lock: 'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 4v3',
  external: 'M5 19 19 5M8 5h11v11',
  flag: 'M5 22V3m0 1c5-5 9 5 15 0v11c-6 5-10-5-15 0',
  bell: 'M4 16c4-4 0-12 8-12s4 8 8 12l1 1H3zm6 4q2 2 4 0',
  edit: 'm4 16-1 5 5-1L21 7l-4-4-13 13m10-10 4 4',
  pin: 'M6 21V3h12v18l-6-4z',
  dots: 'M4.5 12h.1M12 12h.1m7.4 0h.1',
  copy: 'M8 8h13v13H8zM3 16V3h13',
}
export type Glyph = keyof typeof glyphs
export function Icon({ id, size = 20, fill = false }: { id: Glyph; size?: number; fill?: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill={fill ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth={id === 'dots' ? 4 : 1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d={glyphs[id]} />
    </svg>
  )
}
export function Brand() {
  return (
    <span className="brand">
      <svg width="29" height="27" viewBox="0 0 32 28" aria-hidden="true">
        <path
          fill="currentColor"
          d="M.5 17 10 1h21.5l-3.6 6.2H13.8L5 22.4zM6.5 25l8.8-15h11l-3.6 6.2h-4L16 20.8h11L23.3 27H7.8z"
        />
      </svg>
      compounder
    </span>
  )
}
export function Logo({ c, sz = 44 }: { c: Company; sz?: number }) {
  const bitmap = __BADGES__[c.id]
  const isTile =
    !!bitmap &&
    /(MSFT|AMZN|MU|GOOGL|HRVY|DECA|LOVE|OPEN|MERI|LMA|TYME|FLUT|RG|GLD|CEG|ASML|RKLB)/.test(c.id)
  return (
    <span
      className="assetLogo"
      style={{ width: sz, height: sz, fontSize: sz * 0.34, background: c.bg, color: c.fg }}
      aria-hidden="true"
    >
      {bitmap ? (
        <img alt="" draggable={false} src={bitmap} style={{ width: isTile ? '100%' : '75%' }} />
      ) : __BADGES__[c.icon] ? (
        <i
          style={{
            maskImage: 'url(' + __BADGES__[c.icon] + ')',
            WebkitMaskImage: 'url(' + __BADGES__[c.icon] + ')',
          }}
        />
      ) : (
        c.name.slice(0, 2).toUpperCase()
      )}
    </span>
  )
}
export function Stack({ f, added = [], sz = 28 }: { f: Portfolio; added?: Company[]; sz?: number }) {
  return (
    <span className="stack">
      {f.ids.map((id) => (
        <Logo key={id} c={getCompany(id, added)} sz={sz} />
      ))}
    </span>
  )
}
// Intersecting engraved curves, generated once. The five lanes reflect fund slots.
export const Engraving = React.memo(function Engraving() {
  const curves = useMemo(
    () =>
      Array.from({ length: 69 }, (_, i) => {
        const t = i / 68
        return (
          'M -16 ' +
          (120 + 58 * t) +
          ' C 55 ' +
          (160 - t * 48) +
          ', 96 ' +
          (144 + 92 * t) +
          ', 175 ' +
          (101 + 28 * t) +
          ' S 250 ' +
          (-25 + 234 * t) +
          ', 420 ' +
          (26 + 98 * t)
        )
      }),
    [],
  )
  return (
    <svg className="fibre" aria-hidden="true" viewBox="0 0 390 216" preserveAspectRatio="none" fill="none">
      <defs>
        <linearGradient id="etch">
          <stop offset="0" stopColor="currentColor" stopOpacity="0" />
          <stop offset=".57" stopColor="currentColor" stopOpacity=".17" />
          <stop offset="1" stopColor="currentColor" stopOpacity=".52" />
        </linearGradient>
        <clipPath id="vignette">
          <rect width="390" height="216" />
        </clipPath>
      </defs>
      <g clipPath="url(#vignette)">
        <g stroke="url(#etch)" strokeWidth=".54">
          {curves.map((d, i) => (
            <path key={i} d={d} />
          ))}
        </g>
        <g
          transform="translate(350 96) rotate(-20)"
          stroke="currentColor"
          strokeOpacity=".36"
          strokeWidth=".5"
        >
          {Array.from({ length: 54 }, (_, i) => (
            <ellipse key={i} rx={77} ry={32} transform={'rotate(' + i * 3.3333 + ')'} />
          ))}
        </g>
      </g>
    </svg>
  )
})
export function Sheet({
  title,
  children,
  close,
}: {
  title: string
  children: React.ReactNode
  close: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
  useEffect(() => {
    if (ref.current) ref.current.scrollTop = 0
  }, [title])
  return (
    <dialog
      aria-label={title}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === ref.current) {
          const r = ref.current.getBoundingClientRect()
          if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
            close()
        }
      }}
    >
      <div className="sheetHead spread">
        <h2>{title}</h2>
        <button className="round" aria-label="Close" onClick={close}>
          <Icon id="remove" size={18} />
        </button>
      </div>
      {children}
    </dialog>
  )
}
export function Spark({ c, day }: { c: Company; day: string }) {
  const end = tape.days.indexOf(day)
  if (end < 1 || c.marks) return null
  const a = tape.days.slice(Math.max(0, end - 44), end + 1).map((d) => quote(c.id, d))
  const hi = Math.max(...a),
    lo = Math.min(...a)
  const d = a
    .map(
      (x, i) =>
        (i ? 'L' : 'M') +
        ((i / (a.length - 1)) * 62).toFixed(1) +
        ' ' +
        (20 - (18 * (x - lo)) / (hi - lo || 1)).toFixed(1),
    )
    .join('')
  return (
    <svg aria-hidden="true" viewBox="0 0 64 22" width="56" height="22" fill="none">
      <path
        d={d}
        stroke={a[0] < a[a.length - 1] ? 'var(--up)' : 'var(--loss)'}
        strokeWidth="1.35"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

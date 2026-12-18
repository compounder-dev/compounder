import React, { useRef } from 'react'
import { Icon, type Glyph } from './visual'

type Destination = { key: string; label: string; icon: Glyph; hint?: string; completed?: boolean }
type Props = { options: Destination[]; active: string; choose: (id: string) => void; daily?: boolean }
type Drag = {
  id: number
  x: number
  y: number
  vertical: boolean
  dragging: boolean
  unit: number
  start: number
}

const clamp = (x: number, max: number) => Math.max(0, Math.min(max, x))

// Button semantics are preserved for keyboards and switch control. The glass
// tracks a drag provisionally and changes page only when the finger is lifted.
export function LiquidRail({ options, active, choose, daily = false }: Props) {
  const host = useRef<HTMLElement | null>(null)
  const gesture = useRef<Drag | null>(null)
  const handled = useRef(false)
  const selected = Math.max(
    0,
    options.findIndex((o) => o.key === active),
  )
  const Wrapper = daily ? 'div' : 'nav'
  const last = options.length - 1
  const buttons = () => host.current!.querySelectorAll('button')
  const begin = (e: React.PointerEvent<HTMLElement>) => {
    if (e.button !== 0 || !e.isPrimary) return
    handled.current = false
    const siblings = buttons()
    const a = siblings[0].getBoundingClientRect(),
      b = siblings[last].getBoundingClientRect()
    const vertical = Math.abs(b.y - a.y) > Math.abs(b.x - a.x)
    gesture.current = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      vertical,
      dragging: false,
      unit: vertical ? a.height : a.width,
      start: vertical ? a.y : a.x,
    }
  }
  function offset(e: React.PointerEvent<HTMLElement>, g: Drag) {
    const at = g.vertical ? e.clientY : e.clientX
    return clamp((at - g.start) / g.unit - 0.5, last)
  }
  const follow = (e: React.PointerEvent<HTMLElement>) => {
    const rail = e.currentTarget,
      g = gesture.current
    if (!g || e.pointerId !== g.id) return
    const lateral = Math.abs(g.vertical ? e.clientY - g.y : e.clientX - g.x)
    const across = Math.abs(g.vertical ? e.clientX - g.x : e.clientY - g.y)
    if (!g.dragging) {
      if (across > 8 && across > lateral) {
        gesture.current = null
        return
      }
      if (lateral < 7) return
      g.dragging = true
      rail.setPointerCapture(e.pointerId)
      rail.dataset.sliding = 'true'
    }
    rail.style.setProperty('--sliding', String(offset(e, g)))
  }
  const finish = (e: React.PointerEvent<HTMLElement>) => {
    const g = gesture.current
    if (!g || g.id !== e.pointerId) return
    gesture.current = null
    const rail = e.currentTarget
    if (!g.dragging) {
      // A quick tap after a swipe can produce pointerup without a click.
      // Commit a touch here only if the finger lifts over the same button.
      if (e.type !== 'pointerup' || e.pointerType !== 'touch') return
      const target = e.target instanceof Element ? e.target.closest('button') : null
      if (!target || !rail.contains(target)) return
      const b = target.getBoundingClientRect()
      if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) return
      handled.current = true
      choose(options[Array.from(buttons()).indexOf(target)].key)
      return
    }
    handled.current = true
    delete rail.dataset.sliding
    rail.style.removeProperty('--sliding')
    if (e.type !== 'pointerup') return
    const b = rail.getBoundingClientRect()
    if (
      e.clientX < b.left - 24 ||
      e.clientX > b.right + 24 ||
      e.clientY < b.top - 24 ||
      e.clientY > b.bottom + 24
    )
      return
    choose(options[Math.round(offset(e, g))].key)
  }
  return (
    <Wrapper
      role={daily ? 'group' : undefined}
      aria-label={daily ? 'Daily games' : 'Game'}
      className={daily ? 'todayTabs rail' : 'tabs rail'}
      ref={(node) => {
        host.current = node
      }}
      style={{ '--slot': selected, '--count': options.length } as React.CSSProperties}
      onPointerDown={begin}
      onPointerMove={follow}
      onPointerUp={finish}
      onPointerCancel={finish}
      onLostPointerCapture={(e) => {
        if (e.target === e.currentTarget) finish(e)
      }}
      onKeyDown={(e) => {
        const current = Array.from(buttons()).indexOf(e.target as HTMLButtonElement)
        if (current < 0 || e.altKey || e.ctrlKey || e.metaKey) return
        const index =
          e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? last
              : e.key === 'ArrowRight' || e.key === 'ArrowDown'
                ? current + 1
                : e.key === 'ArrowLeft' || e.key === 'ArrowUp'
                  ? current - 1
                  : null
        if (index === null) return
        e.preventDefault()
        buttons()[(index + options.length) % options.length].focus({ preventScroll: true })
      }}
    >
      {options.map(({ key, label, icon, hint, completed }, i) => (
        <button
          key={key}
          type="button"
          data-tab={daily ? undefined : key}
          aria-label={label}
          aria-pressed={daily ? selected === i : undefined}
          aria-current={!daily && selected === i ? 'page' : undefined}
          className={i === selected ? 'current' : undefined}
          onClick={(e) => {
            // A keyboard or assistive click still works after a touch.
            if (!handled.current || e.detail === 0) choose(key)
          }}
        >
          <Icon id={icon} size={daily ? 21 : 22} />
          <span>
            {label}
            {hint && <small>{hint}</small>}
          </span>
          {completed && (
            <span className="completed" aria-hidden="true">
              <Icon id="tick" size={14} />
            </span>
          )}
        </button>
      ))}
    </Wrapper>
  )
}

// Track only the control under the pointer. No animation loop, input values,
// camera, device orientation or persistent listeners are needed.
const reducedMotion = window.matchMedia('(prefers-reduced-motion:reduce)')
export function illuminate(e: React.PointerEvent<HTMLElement>) {
  if (reducedMotion.matches || (e.pointerType === 'touch' && e.type === 'pointermove')) return
  const src = e.target
  if (!(src instanceof Element)) return
  const lens = src.closest<HTMLElement>(
    '.primary,.softBtn,.playfriends,.limeBtn,.dockMain,.rail,.slot,.playCard',
  )
  if (!lens) return
  const box = lens.getBoundingClientRect()
  lens.style.setProperty('--light-x', e.clientX - box.left + 'px')
  lens.style.setProperty('--light-y', e.clientY - box.top + 'px')
}

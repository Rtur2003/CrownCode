import { useEffect, useRef, useState, type RefObject } from 'react'
import type { Rect } from './studio'

export interface StageFrame {
  /** Wraps the canvas. */
  worldRef: RefObject<HTMLDivElement | null>
  /** The empty part of the layout the object has to fill. */
  slotRef: RefObject<HTMLDivElement | null>
  /** The slot inside the canvas, in pixels; null until measured. */
  rect: Rect | null
  /** The canvas is on screen; scenes stop drawing otherwise. */
  active: boolean
  /** Any part of the stage is on screen, its controls included. */
  near: boolean
}

/** Measures where the page's layout leaves room for the 3D object, and which part of the stage is on screen. */
export function useStageFrame(): StageFrame {
  const worldRef = useRef<HTMLDivElement>(null)
  const slotRef = useRef<HTMLDivElement>(null)
  const [rect, setRect] = useState<Rect | null>(null)
  const [active, setActive] = useState(true)
  const [near, setNear] = useState(true)

  useEffect(() => {
    const world = worldRef.current
    const slot = slotRef.current
    if (!world || !slot) {return}
    const measure = () => {
      const a = world.getBoundingClientRect()
      const b = slot.getBoundingClientRect()
      const next = { x: Math.round(b.left - a.left), y: Math.round(b.top - a.top), width: Math.round(b.width), height: Math.round(b.height) }
      setRect(was => (was && was.x === next.x && was.y === next.y && was.width === next.width && was.height === next.height ? was : next))
    }
    measure()
    const resize = new ResizeObserver(measure)
    resize.observe(world)
    // The slot also moves when something beside or above it changes size.
    for (const part of slot.parentElement?.children ?? []) {resize.observe(part)}
    const seen = new IntersectionObserver(entries => {
      for (const { target, isIntersecting } of entries) {(target === world ? setActive : setNear)(isIntersecting)}
    }, { rootMargin: '80px' })
    seen.observe(world)
    if (world.parentElement) {seen.observe(world.parentElement)}
    return () => {
      resize.disconnect()
      seen.disconnect()
    }
  }, [])

  return { worldRef, slotRef, rect, active, near }
}

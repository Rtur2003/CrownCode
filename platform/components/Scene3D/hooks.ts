import { useEffect, useRef, useState, type RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import type * as THREE from 'three'
import { fontFamily, loadFonts } from './studio'

/** True once the canvas can draw with these faces, given as [weight and size, family]. */
export function useCanvasFonts(faces: readonly (readonly [string, Parameters<typeof fontFamily>[0]])[]): boolean {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    let alive = true
    void loadFonts(...faces.map(([size, family]) => `${size} ${fontFamily(family)}`)).then(() => { if (alive) {setReady(true)} })
    return () => { alive = false }
  }, [faces])
  return ready
}

export interface Sway {
  /** Slow turn by itself, in radians, and how fast it goes. */
  drift: number
  speed: number
  /** Turn toward the pointer, in radians, at the edge of the window. */
  turn: number
  tilt: number
}

/** Turns an object slowly by itself and a little toward the pointer. */
export function useSway(rig: RefObject<THREE.Group | null>, { drift, speed, turn, tilt }: Sway, still: boolean): void {
  const pointer = useRef({ x: 0, y: 0 })
  const time = useRef(0)

  useEffect(() => {
    if (still) {return}
    const move = (e: PointerEvent) => {
      pointer.current.x = (e.clientX / window.innerWidth) * 2 - 1
      pointer.current.y = (e.clientY / window.innerHeight) * 2 - 1
    }
    window.addEventListener('pointermove', move, { passive: true })
    return () => window.removeEventListener('pointermove', move)
  }, [still])

  useFrame((_, delta) => {
    if (still || !rig.current) {return}
    const dt = Math.min(delta, 0.1)
    time.current += dt
    const k = 1 - Math.exp(-dt * 2.5)
    const { rotation } = rig.current
    rotation.y += (Math.sin(time.current * speed) * drift + pointer.current.x * turn - rotation.y) * k
    rotation.x += (pointer.current.y * tilt - rotation.x) * k
  })
}

/** Calls `onReady` once, when the first complete picture has reached the screen. */
export function useFirstPicture(complete: boolean, onReady?: () => void): void {
  const done = useRef(false)
  useFrame(() => {
    if (done.current || !complete) {return}
    done.current = true
    requestAnimationFrame(() => requestAnimationFrame(() => onReady?.()))
  })
}

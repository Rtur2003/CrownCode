import { useCallback, useEffect, useState } from 'react'
import { hasWebGL } from '@/components/UI/WebGLGuard'
import { useLateMount } from './useLateMount'

/** Seconds on screen without a picture before the page stops waiting for the scene. */
const PATIENCE = 30

interface SceneState {
  /** Time to mount the 3D scene. */
  mounted: boolean
  /** The scene has drawn its first picture and takes over from the still one. */
  ready: boolean
  /** No 3D here: the still picture and the page's own controls do the work. */
  flat: boolean
  onReady: () => void
  onFail: () => void
}

/** Decides between a stage's 3D scene and its still picture. */
export function useScene(active: boolean): SceneState {
  const late = useLateMount()
  const [ready, setReady] = useState(false)
  const [flat, setFlat] = useState(false)
  useEffect(() => setFlat(!hasWebGL()), [])

  const onReady = useCallback(() => setReady(true), [])
  const onFail = useCallback(() => {
    setReady(false)
    setFlat(true)
  }, [])

  // A script that never arrives, or a context refused late, reports no error.
  const waiting = late && active && !ready && !flat
  useEffect(() => {
    if (!waiting) {return}
    let seconds = 0
    const timer = window.setInterval(() => {
      if (!document.hidden && ++seconds >= PATIENCE) {onFail()}
    }, 1000)
    return () => window.clearInterval(timer)
  }, [waiting, onFail])

  return { mounted: late && !flat, ready, flat, onReady, onFail }
}

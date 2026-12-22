import { useEffect, useState } from 'react'

/** False until the page has loaded and gone quiet, so a 3D scene never competes with the first paint. */
export function useLateMount(): boolean {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    let idle = 0
    let timer = 0
    const start = () => {
      if ('requestIdleCallback' in window) {idle = window.requestIdleCallback(() => setReady(true), { timeout: 1500 })}
      else {timer = globalThis.setTimeout(() => setReady(true), 200) as unknown as number}
    }
    if (document.readyState === 'complete') {start()}
    else {window.addEventListener('load', start, { once: true })}
    return () => {
      window.removeEventListener('load', start)
      if (idle) {window.cancelIdleCallback(idle)}
      if (timer) {globalThis.clearTimeout(timer)}
    }
  }, [])
  return ready
}

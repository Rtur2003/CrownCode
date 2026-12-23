import { Suspense, useCallback, useRef, useState, type ReactNode } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { WebGLGuard } from '@/components/UI/WebGLGuard'

const SAMPLES = 90
const SLOW = 1 / 45
/** A longer gap is a hidden tab or a one-time load, not the pace of the scene. */
const PAUSE = 0.1

/** Asks for fewer pixels while the graphics card cannot keep up. */
function FrameRate({ onSlow }: { onSlow: () => void }) {
  const spent = useRef({ frames: 0, seconds: 0 })
  useFrame((_, delta) => {
    const sample = spent.current
    sample.frames += 1
    sample.seconds += Math.min(delta, PAUSE)
    if (sample.frames < SAMPLES) {return}
    if (sample.seconds / SAMPLES > SLOW) {onSlow()}
    sample.frames = 0
    sample.seconds = 0
  })
  return null
}

interface SceneCanvasProps {
  fov: number
  far: number
  exposure: number
  /** Scenes stop drawing while this is false. */
  active: boolean
  /** The scene could not be loaded or drawn, or the browser took its graphics context away. */
  onFail: () => void
  children: ReactNode
}

/** The canvas behind a page's stage: transparent, scrollable by touch, and sharp only as far as the device can draw it. */
export function SceneCanvas({ fov, far, exposure, active, onFail, children }: SceneCanvasProps) {
  const [dpr, setDpr] = useState(() => Math.max(1, Math.min(window.devicePixelRatio || 1, window.innerWidth < 800 ? 2 : 1.75)))
  const slower = useCallback(() => setDpr(was => Math.max(1, was - 0.25)), [])
  return (
    <WebGLGuard onFail={onFail}>
      <Canvas
        frameloop={active ? 'always' : 'never'}
        dpr={dpr}
        camera={{ fov, near: 1, far, position: [0, 12, 22] }}
        gl={{ antialias: true, alpha: true, stencil: false, powerPreference: 'high-performance', toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: exposure }}
        style={{ touchAction: 'pan-y' }}
        aria-hidden="true"
        onCreated={({ gl }) => {
          const canvas = gl.domElement
          // The renderer drops its own context when the page is left; that canvas is no longer in the document.
          canvas.addEventListener('webglcontextlost', () => { if (canvas.isConnected) {onFail()} })
        }}
      >
        <FrameRate onSlow={slower} />
        <Suspense fallback={null}>{children}</Suspense>
      </Canvas>
    </WebGLGuard>
  )
}

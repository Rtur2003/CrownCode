/**
 * The FL-MCP console: a step sequencer modelled in Blender, wired to the same
 * session the page's own controls use. Lit pads are what the project holds;
 * pale, breathing pads are edits still waiting in the draft.
 * Client-only (loaded with next/dynamic, ssr: false).
 */

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import { WebGLGuard } from '@/components/UI/WebGLGuard'
import {
  canvasTexture, centredText, contactShadow, fitCamera, fontFamily, loadFonts, partGeometry,
  useDisposable, useParts, useStudioLight, Z_UP, type Rect, type Softbox,
} from '@/components/Scene3D/studio'
import type { Groove } from './groove'
import {
  BOUNDS, BUTTON_Y, BUTTONS, DECK_FRAME, FADER, KNOB_X, LAMP_Y, METER, MODEL_URL, PAD_SIZE, padX, padY,
  PANEL_FRAME, PART_NAMES, SCREEN, STRIP_X, TEMPO_AT, TRACK_LAMP_X,
} from './layout'
import { ROWS, STEPS, TEMPO_RANGE, type Action, type Row, type Session } from './session'

export interface ConsoleLabels {
  rows: Record<Row, string>
  master: string
  tempo: string
  draft: string
  apply: string
  rollback: string
  live: string
  waiting: string
  playing: string
}

export interface ConsoleSceneProps {
  session: Session
  dispatch: (action: Action) => void
  groove: Groove
  playing: boolean
  onPlay: () => void
  labels: ConsoleLabels
  /** The pad that has keyboard focus, ringed on the model. */
  focus: { row: number; step: number } | null
  rect: Rect | null
  active: boolean
  reducedMotion: boolean
  onReady?: () => void
}

const ROW_COLORS = ['#ff3d0a', '#ff7a0a', '#ffb52e', '#ff5530'].map(hex => new THREE.Color(hex))
const STAGED = new THREE.Color('#a9d4ff')
const VIEW = new THREE.Vector3(-0.2, 1.02, 1.32)
const COUNT = ROWS.length * STEPS
const LIGHTS: readonly Softbox[] = [
  { position: [-14, 20, 8], size: [20, 7], color: '#ffe2bd', intensity: 9 },
  { position: [16, 12, -14], size: [26, 5], color: '#ffb765', intensity: 10 },
  { position: [20, 7, 14], size: [5, 14], color: '#9fbfff', intensity: 4 },
  { position: [-22, 5, -4], size: [4, 16], color: '#ff9d4a', intensity: 5 },
  { position: [0, 24, -10], size: [30, 3], color: '#fff3e2', intensity: 7 },
  { position: [3, 22, 9], size: [22, 12], color: '#ffdcae', intensity: 1.9 },
]

const glowVertex = /* glsl */ `
  attribute vec4 aGlow;
  varying vec4 vGlow;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vGlow = aGlow;
    gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  }
`
/** Light a lit pad throws on the plate around it. */
const spillFragment = /* glsl */ `
  varying vec4 vGlow;
  varying vec2 vUv;
  void main() {
    vec2 p = abs(vUv - 0.5) * 2.0;
    float d = length(max(p - vec2(0.3, 0.38), 0.0));
    float fall = pow(max(0.0, 1.0 - d / 0.66), 2.6);
    gl_FragColor = vec4(vGlow.rgb * vGlow.a * fall * 0.5, 1.0);
    #include <colorspace_fragment>
  }
`
const lampFragment = /* glsl */ `
  varying vec4 vGlow;
  varying vec2 vUv;
  void main() {
    float d = length(vUv - 0.5) * 2.0;
    float core = smoothstep(0.42, 0.3, d);
    float halo = pow(max(0.0, 1.0 - d), 2.5) * vGlow.a;
    vec3 color = mix(vec3(0.05, 0.035, 0.025), vGlow.rgb * 1.2, min(vGlow.a, 1.0)) * core + vGlow.rgb * halo * 0.7;
    gl_FragColor = vec4(color, max(core, halo));
    #include <colorspace_fragment>
  }
`
const discVertex = /* glsl */ `
  varying vec2 vDisc;
  void main() {
    vDisc = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`
/** A pressed record: tight grooves, quieter bands between tracks, and the bow-tie sheen of a lamp on vinyl. */
const discFragment = /* glsl */ `
  uniform float uTurn;
  uniform vec3 uSheen;
  uniform vec3 uCool;
  varying vec2 vDisc;
  float hash(float n) { return fract(sin(n * 91.7) * 43758.5453); }
  void main() {
    float r = length(vDisc);
    float a = atan(vDisc.y, vDisc.x);
    float px = fwidth(r);
    float track = floor(r * 1.15);
    float gap = smoothstep(0.03 + px, 0.0, abs(fract(r * 1.15) - 0.5) - 0.47);
    float coarse = 0.5 + 0.5 * sin(r * 96.0 + 2.0 * sin(a * 3.0 + uTurn) * hash(track));
    float grooves = mix(coarse, 0.5, smoothstep(0.012, 0.045, px));
    float wobble = 0.05 * sin(a * 2.0 + uTurn) + 0.02 * sin(a * 7.0 + uTurn * 2.0 + track);
    float bow = pow(abs(cos(a - 0.62 + wobble)), 70.0) + 0.4 * pow(abs(cos(a + 0.95 + wobble)), 60.0);
    float cool = pow(abs(cos(a - 1.72 + wobble)), 90.0);
    float level = mix(0.75, 1.15, hash(track + 3.0)) * (0.55 + 0.45 * grooves);
    vec3 color = vec3(0.011, 0.009, 0.008) * (0.6 + 0.8 * grooves);
    color += uSheen * bow * level * 0.1 + uCool * cool * level * 0.022;
    color *= gap;
    float edge = smoothstep(14.0, 13.9, r);
    float rim = smoothstep(0.12, 0.0, abs(r - 13.86));
    color += uSheen * rim * (0.04 + 0.3 * bow);
    float fade = smoothstep(16.0, 8.0, r * (1.0 + 0.12 * sin(a)));
    gl_FragColor = vec4(color * mix(0.35, 1.0, fade), edge);
    #include <colorspace_fragment>
  }
`
const meterVertex = /* glsl */ `
  attribute float aStrip;
  varying float vStrip;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vStrip = aStrip;
    gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  }
`
const meterFragment = /* glsl */ `
  uniform float uLevels[5];
  uniform float uPeaks[5];
  varying float vStrip;
  varying vec2 vUv;
  const float SEGMENTS = 18.0;
  void main() {
    int strip = int(vStrip + 0.5);
    float level = 0.0;
    float peak = 0.0;
    for (int i = 0; i < 5; i++) { if (i == strip) { level = uLevels[i]; peak = uPeaks[i]; } }
    float s = floor(vUv.y * SEGMENTS);
    float at = (s + 0.5) / SEGMENTS;
    vec2 cell = vec2(vUv.x, fract(vUv.y * SEGMENTS));
    float mask = smoothstep(0.08, 0.16, cell.x) * smoothstep(0.92, 0.84, cell.x) * smoothstep(0.1, 0.24, cell.y) * smoothstep(0.9, 0.76, cell.y);
    vec3 hue = at > 0.86 ? vec3(1.0, 0.16, 0.08) : at > 0.66 ? vec3(1.0, 0.62, 0.12) : vec3(0.95, 0.42, 0.08);
    float lit = step(at, level) + (abs(s - floor(peak * SEGMENTS)) < 0.5 && peak > 0.02 ? 1.0 : 0.0);
    vec3 color = hue * (0.07 + 1.15 * min(lit, 1.0)) * mask;
    gl_FragColor = vec4(color + vec3(0.012, 0.009, 0.008), 1.0);
    #include <colorspace_fragment>
  }
`

function useCanvasFonts(): boolean {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    let alive = true
    void loadFonts(`40px ${fontFamily('heading')}`, `500 30px ${fontFamily('mono')}`).then(() => { if (alive) {setReady(true)} })
    return () => { alive = false }
  }, [])
  return ready
}

/** Printed labels: channel names, strip names, the badge. */
function Decals({ labels, fonts }: { labels: ConsoleLabels; fonts: boolean }) {
  const deck = useDisposable(() => canvasTexture(2048, 700).texture, [])
  const panel = useDisposable(() => canvasTexture(2048, 320).texture, [])
  const DECK_W = 12.2
  const DECK_H = 4.17
  const PANEL_W = 12.2
  const PANEL_H = 1.906
  const badge = useDisposable(() => canvasTexture(768, 104), [])

  useEffect(() => {
    if (!fonts) {return}
    const mono = fontFamily('mono')
    const heading = fontFamily('heading')
    const draw = (texture: THREE.CanvasTexture, width: number, paint: (text: (value: string, x: number, y: number, size: number, options?: { align?: CanvasTextAlign; color?: string; maxWidth?: number }) => void) => void) => {
      const canvas = texture.image as HTMLCanvasElement
      const context = canvas.getContext('2d')
      if (!context) {return}
      const unit = canvas.width / width
      context.clearRect(0, 0, canvas.width, canvas.height)
      context.textBaseline = 'middle'
      paint((value, x, y, size, { align = 'center', color = '#d9c7aa', maxWidth } = {}) => {
        context.textAlign = align
        context.fillStyle = color
        let px = size * unit
        context.font = `500 ${px}px ${mono}`
        if (maxWidth) {
          const wide = context.measureText(value).width
          if (wide > maxWidth * unit) {
            px *= (maxWidth * unit) / wide
            context.font = `500 ${px}px ${mono}`
          }
        }
        context.fillText(value, (x + width / 2) * unit, canvas.height - y * unit)
      })
      texture.needsUpdate = true
    }
    draw(deck, DECK_W, text => {
      ROWS.forEach((row, i) => text(labels.rows[row], -5.1, padY(i), 0.15, { align: 'left', maxWidth: 0.62 }))
    })
    const { context } = badge
    context.clearRect(0, 0, 768, 104)
    context.fillStyle = '#2a1705'
    context.textAlign = 'center'
    context.font = `88px ${heading}`
    centredText(context, 'FL-MCP', 384, 52)
    badge.texture.needsUpdate = true
    draw(panel, PANEL_W, text => {
      STRIP_X.forEach((x, i) => text(i < 4 ? labels.rows[ROWS[i]] : labels.master, x + 0.2, 0.2, 0.115, { maxWidth: 0.8 }))
      text(labels.tempo, TEMPO_AT[0], 0.2, 0.125)
      text(String(TEMPO_RANGE[0]), TEMPO_AT[0] - 0.62, 0.42, 0.1, { color: '#a08d70' })
      text(String(TEMPO_RANGE[1]), TEMPO_AT[0] + 0.62, 0.42, 0.1, { color: '#a08d70' })
    })
  }, [deck, panel, badge, fonts, labels])

  return (
    <>
      <group matrix={DECK_FRAME} matrixAutoUpdate={false}>
        <mesh position={[0, DECK_H / 2, 0.074]} renderOrder={1}>
          <planeGeometry args={[DECK_W, DECK_H]} />
          <meshStandardMaterial map={deck} transparent roughness={0.6} metalness={0} depthWrite={false} polygonOffset polygonOffsetFactor={-2} />
        </mesh>
        <mesh position={[-2.6, BUTTON_Y, 0.03]} renderOrder={1}>
          <planeGeometry args={[2.5, 0.34]} />
          <meshStandardMaterial map={badge.texture} transparent roughness={0.6} metalness={0} depthWrite={false} polygonOffset polygonOffsetFactor={-2} />
        </mesh>
      </group>
      <group matrix={PANEL_FRAME} matrixAutoUpdate={false}>
        <mesh position={[0, PANEL_H / 2, 0.054]} renderOrder={1}>
          <planeGeometry args={[PANEL_W, PANEL_H]} />
          <meshStandardMaterial map={panel} transparent roughness={0.6} metalness={0} depthWrite={false} polygonOffset polygonOffsetFactor={-2} />
        </mesh>
      </group>
    </>
  )
}

const SCREEN_PX = [1184, 332] as const

/** The console's display: tempo, state, and the calls being made. */
function Display({ session, groove, playing, labels, fonts, reducedMotion }: Pick<ConsoleSceneProps, 'session' | 'groove' | 'playing' | 'labels' | 'reducedMotion'> & { fonts: boolean }) {
  const screen = useDisposable(() => canvasTexture(...SCREEN_PX), [])
  const typed = useRef({ key: '', at: 0, shown: -1, step: -2 })
  const { live, staged, last } = session
  const lines = staged ? staged.calls : last.calls
  const key = lines.join('\n') + last.kind + live.tempo

  useFrame(({ clock }) => {
    if (!fonts) {return}
    const state = typed.current
    if (state.key !== key) {Object.assign(state, { key, at: clock.elapsedTime, shown: -1 })}
    const total = lines.reduce((sum, text) => sum + Math.min(text.length, 58) + 6, 0)
    const shown = reducedMotion ? total : Math.min(total, Math.floor((clock.elapsedTime - state.at) * 150))
    const step = groove.step()
    if (shown === state.shown && step === state.step) {return}
    state.shown = shown
    state.step = step
    const { context: c, texture } = screen
    const [w, h] = SCREEN_PX
    const mono = fontFamily('mono')
    c.fillStyle = '#160b03'
    c.fillRect(0, 0, w, h)
    const amber = '#ffae42'
    const dim = '#9a5c1c'
    c.textBaseline = 'alphabetic'
    c.font = `500 58px ${mono}`
    c.textAlign = 'left'
    c.fillStyle = amber
    c.fillText(String(staged ? staged.pattern.tempo : live.tempo), 34, 74)
    const after = 34 + c.measureText('000').width + 14
    c.font = `500 26px ${mono}`
    c.fillStyle = dim
    c.fillText('BPM', after, 74)
    c.textAlign = 'right'
    c.fillStyle = staged ? '#cfe6ff' : amber
    c.fillText(staged ? labels.waiting : playing ? labels.playing : labels.live, w - 34, 66)
    for (let i = 0; i < STEPS; i++) {
      c.fillStyle = i === step ? '#fff0d2' : i % 4 === 0 ? '#7d4a17' : '#43270c'
      c.fillRect(34 + i * ((w - 68) / STEPS), 96, (w - 68) / STEPS - 8, i === step ? 9 : 5)
    }
    c.textAlign = 'left'
    c.font = `500 29px ${mono}`
    let left = shown
    lines.slice(0, 5).forEach((text, i) => {
      if (left <= 0) {return}
      const fits = text.length > 60 ? `${text.slice(0, 59)}…` : text
      const [tool, ...rest] = fits.slice(0, left).split(' ')
      const y = 148 + i * 39
      c.fillStyle = staged ? '#cfe6ff' : amber
      c.fillText(tool, 34, y)
      c.fillStyle = staged ? '#8fb2d6' : '#d58b34'
      if (rest.length > 0) {c.fillText(rest.join(' '), 34 + c.measureText(`${tool} `).width, y)}
      left -= Math.min(text.length, 58) + 6
    })
    c.fillStyle = 'rgba(0,0,0,0.2)'
    for (let y = 0; y < h; y += 4) {c.fillRect(0, y, w, 1)}
    texture.needsUpdate = true
  })

  return (
    <group matrix={PANEL_FRAME} matrixAutoUpdate={false}>
      <mesh position={[(SCREEN.x0 + SCREEN.x1) / 2, (SCREEN.y0 + SCREEN.y1) / 2, 0.075]}>
        <planeGeometry args={[SCREEN.x1 - SCREEN.x0, SCREEN.y1 - SCREEN.y0]} />
        <meshBasicMaterial map={screen.texture} toneMapped={false} />
      </mesh>
    </group>
  )
}

function dragValue(event: ThreeEvent<PointerEvent>, start: number, perPixel: number, change: (value: number) => void) {
  event.stopPropagation()
  const { clientX, clientY, pointerId } = event.nativeEvent
  const move = (e: PointerEvent) => { if (e.pointerId === pointerId) {change(start + (e.clientX - clientX + (clientY - e.clientY)) * perPixel)} }
  const end = () => {
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', end)
    window.removeEventListener('pointercancel', end)
  }
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', end)
  window.addEventListener('pointercancel', end)
}

function Scene({ session, dispatch, groove, playing, onPlay, labels, focus, rect, reducedMotion, onReady }: Omit<ConsoleSceneProps, 'active'>) {
  const { camera, size, gl, setDpr } = useThree()
  const parts = useParts(MODEL_URL, PART_NAMES)
  const fonts = useCanvasFonts()
  useStudioLight(LIGHTS, '#0b0908', 1)

  const rig = useRef<THREE.Group>(null)
  const pads = useRef<THREE.InstancedMesh>(null)
  const tempoKnob = useRef<THREE.Group>(null)
  const knobs = useRef<(THREE.Group | null)[]>([])
  const faders = useRef<(THREE.Group | null)[]>([])
  const buttons = useRef<Record<string, THREE.Group | null>>({})
  const pressed = useRef<Record<string, number>>({})
  const time = useRef(0)
  const lastStep = useRef(-1)
  const levels = useRef({ now: [0, 0, 0, 0, 0], peak: [0, 0, 0, 0, 0] })
  const pointer = useRef({ x: 0, y: 0 })
  const frames = useRef<number[]>([])
  const ready = useRef(false)

  const padGeometry = useDisposable(() => partGeometry(parts.Pad), [parts])
  const glow = useMemo(() => new THREE.InstancedBufferAttribute(new Float32Array(COUNT * 4), 4).setUsage(THREE.DynamicDrawUsage), [])
  const lampGlow = useMemo(() => new THREE.InstancedBufferAttribute(new Float32Array((STEPS + ROWS.length) * 4), 4).setUsage(THREE.DynamicDrawUsage), [])
  const travel = useRef(new Float32Array(COUNT))
  const flash = useRef(new Float32Array(COUNT))

  const padMaterial = useDisposable(() => {
    const material = new THREE.MeshPhysicalMaterial({ color: '#352e28', roughness: 0.5, clearcoat: 0.18, clearcoatRoughness: 0.5 })
    material.onBeforeCompile = shader => {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec4 aGlow;\nvarying vec4 vGlow;\nvarying vec3 vPad;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = aGlow;\nvPad = position;')
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec4 vGlow;\nvarying vec3 vPad;')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          // A lamp under translucent rubber: hottest over the bulb, deeper toward the rim.
          float bulb = exp(-dot(vPad.xy, vPad.xy) * 9.0);
          vec3 through = mix(vGlow.rgb * vGlow.rgb, vGlow.rgb, 0.5 + 0.5 * bulb) + vec3(0.1, 0.07, 0.03) * bulb;
          totalEmissiveRadiance += through * vGlow.a * (0.42 + 0.62 * bulb);
          diffuseColor.rgb = mix(diffuseColor.rgb, vGlow.rgb * 0.4, min(vGlow.a, 1.0) * 0.6);`)
    }
    return material
  }, [])
  const spillGeometry = useDisposable(() => new THREE.PlaneGeometry(PAD_SIZE[0] * 2.3, PAD_SIZE[1] * 2.1), [])
  const spill = useDisposable(() => new THREE.ShaderMaterial({ vertexShader: glowVertex, fragmentShader: spillFragment, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), [])
  const lampGeometry = useDisposable(() => new THREE.PlaneGeometry(0.2, 0.2), [])
  const lamp = useDisposable(() => new THREE.ShaderMaterial({ vertexShader: glowVertex, fragmentShader: lampFragment, transparent: true, depthWrite: false }), [])
  const meterGeometry = useDisposable(() => {
    const geometry = new THREE.PlaneGeometry(METER.width, METER.y1 - METER.y0)
    geometry.setAttribute('aStrip', new THREE.InstancedBufferAttribute(new Float32Array([0, 1, 2, 3, 4]), 1))
    return geometry
  }, [])
  const meter = useDisposable(() => new THREE.ShaderMaterial({
    vertexShader: meterVertex,
    fragmentShader: meterFragment,
    uniforms: { uLevels: { value: [0, 0, 0, 0, 0] }, uPeaks: { value: [0, 0, 0, 0, 0] } },
  }), [])
  const discGeometry = useDisposable(() => new THREE.CircleGeometry(14.2, 96), [])
  const discMaterial = useDisposable(() => new THREE.ShaderMaterial({
    vertexShader: discVertex,
    fragmentShader: discFragment,
    uniforms: { uTurn: { value: 0 }, uSheen: { value: new THREE.Color('#ff9d45') }, uCool: { value: new THREE.Color('#8fb4ff') } },
    transparent: true,
    depthWrite: false,
  }), [])
  const shadow = useDisposable(() => contactShadow(0.74, 0.5), [])
  const focusGeometry = useDisposable(() => {
    const w = PAD_SIZE[0] / 2 + 0.05, h = PAD_SIZE[1] / 2 + 0.05
    const outer = new THREE.Shape().moveTo(-w, -h).lineTo(w, -h).lineTo(w, h).lineTo(-w, h).closePath()
    const inset = 0.03
    outer.holes.push(new THREE.Path().moveTo(-w + inset, -h + inset).lineTo(-w + inset, h - inset).lineTo(w - inset, h - inset).lineTo(w - inset, -h + inset).closePath())
    return new THREE.ShapeGeometry(outer)
  }, [])

  const place = useCallback((mesh: THREE.InstancedMesh | null, at: (index: number) => [number, number, number]) => {
    if (!mesh) {return}
    const matrix = new THREE.Matrix4()
    for (let i = 0; i < mesh.count; i++) {mesh.setMatrixAt(i, matrix.makeTranslation(...at(i)))}
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [])
  const padAt = useCallback((z: number) => (i: number): [number, number, number] => [padX(i % STEPS), padY(Math.floor(i / STEPS)), z], [])

  useEffect(() => {
    padGeometry.setAttribute('aGlow', glow)
    spillGeometry.setAttribute('aGlow', glow)
    lampGeometry.setAttribute('aGlow', lampGlow)
  }, [padGeometry, spillGeometry, lampGeometry, glow, lampGlow])

  useEffect(() => {
    if (!rect || rect.width < 40 || rect.height < 40) {return}
    fitCamera(camera as THREE.PerspectiveCamera, size, rect, BOUNDS, VIEW)
  }, [camera, size, rect])

  useEffect(() => {
    if (reducedMotion) {return}
    const move = (e: PointerEvent) => {
      pointer.current.x = (e.clientX / window.innerWidth) * 2 - 1
      pointer.current.y = (e.clientY / window.innerHeight) * 2 - 1
    }
    window.addEventListener('pointermove', move, { passive: true })
    return () => window.removeEventListener('pointermove', move)
  }, [reducedMotion])

  const color = useMemo(() => new THREE.Color(), [])
  const matrix = useMemo(() => new THREE.Matrix4(), [])

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    time.current += dt
    const t = time.current
    const ease = 1 - Math.exp(-dt * 9)
    const { live, staged } = session
    const step = groove.step()

    if (step !== lastStep.current && step >= 0) {
      ROWS.forEach((row, r) => { if (live.steps[row][step]) {flash.current[r * STEPS + step] = 1} })
    }
    lastStep.current = step

    // Pads: what the project holds, plus what the draft would add or take away.
    const wait = reducedMotion ? 0.75 : 0.5 + 0.5 * Math.sin(t * 4.2)
    const mesh = pads.current
    for (let i = 0; i < COUNT; i++) {
      const r = Math.floor(i / STEPS), s = i % STEPS
      const on = live.steps[ROWS[r]][s]
      const next = staged ? staged.pattern.steps[ROWS[r]][s] : on
      flash.current[i] = Math.max(0, flash.current[i] - dt * 5.5)
      const wave = reducedMotion || playing ? 0 : 0.14 * Math.max(0, Math.sin(t * 1.3 - s * 0.32 - r * 0.5))
      let target = on ? (next ? 0.95 + wave : 0.3) : 0
      color.copy(ROW_COLORS[r])
      if (!on && next) {
        color.copy(STAGED)
        target = 0.28 + 0.42 * wait
      }
      target += flash.current[i] * 1.1
      const k = reducedMotion ? 1 : ease
      glow.setXYZW(i, glow.getX(i) + (color.r - glow.getX(i)) * k, glow.getY(i) + (color.g - glow.getY(i)) * k, glow.getZ(i) + (color.b - glow.getZ(i)) * k, glow.getW(i) + (target - glow.getW(i)) * Math.max(k, flash.current[i]))
      if (mesh) {
        const down = Math.max(flash.current[i] * 0.045, on ? 0.016 : 0)
        const z = travel.current[i] + (down - travel.current[i]) * (reducedMotion ? 1 : Math.min(1, ease * 2))
        if (Math.abs(z - travel.current[i]) > 1e-5) {
          travel.current[i] = z
          mesh.setMatrixAt(i, matrix.makeTranslation(padX(s), padY(r), -z))
          mesh.instanceMatrix.needsUpdate = true
        }
      }
    }
    glow.needsUpdate = true

    for (let i = 0; i < STEPS + ROWS.length; i++) {
      const row = i - STEPS
      const lit = row < 0 ? (i === step ? 1.3 : 0) : (step >= 0 ? flash.current[row * STEPS + step] * 1.3 : 0)
      const c = row < 0 ? ROW_COLORS[2] : ROW_COLORS[row]
      lampGlow.setXYZW(i, c.r, c.g, c.b, Math.max(lit, lampGlow.getW(i) - dt * 7))
    }
    lampGlow.needsUpdate = true

    // Mixer: the meters read the demo's own audio.
    const { now, peak } = levels.current
    for (let i = 0; i < 5; i++) {
      const value = Math.min(1, groove.peak(i) ** 0.6 * 1.05)
      now[i] = value > now[i] ? value : Math.max(0, now[i] - dt * 2.4)
      peak[i] = value > peak[i] ? value : Math.max(0, peak[i] - dt * 0.45)
      const fader = faders.current[i]
      if (fader) {fader.position.y += (FADER.y0 + live.levels[i] * (FADER.y1 - FADER.y0) - fader.position.y) * (reducedMotion ? 1 : ease)}
      const knob = knobs.current[i]
      if (knob) {knob.rotation.z += ((0.5 - live.levels[i]) * 4.4 - knob.rotation.z) * (reducedMotion ? 1 : ease)}
    }
    meter.uniforms.uLevels.value = now
    meter.uniforms.uPeaks.value = peak

    if (tempoKnob.current) {
      const turn = (live.tempo - TEMPO_RANGE[0]) / (TEMPO_RANGE[1] - TEMPO_RANGE[0])
      tempoKnob.current.rotation.z += ((0.5 - turn) * 4.6 - tempoKnob.current.rotation.z) * (reducedMotion ? 1 : ease)
    }
    for (const [name, group] of Object.entries(buttons.current)) {
      if (!group) {continue}
      pressed.current[name] = Math.max(0, (pressed.current[name] ?? 0) - dt * 5)
      group.position.z = -0.05 * pressed.current[name] - (name === 'play' && playing ? 0.03 : 0)
    }

    if (!reducedMotion) {
      discMaterial.uniforms.uTurn.value += dt * (playing ? 3.4 : 0.35)
      if (rig.current) {
        const k = 1 - Math.exp(-dt * 2.5)
        rig.current.rotation.y += (Math.sin(t * 0.22) * 0.025 + pointer.current.x * 0.05 - rig.current.rotation.y) * k
        rig.current.rotation.x += (pointer.current.y * 0.022 - rig.current.rotation.x) * k
      }
    }

    const samples = frames.current
    samples.push(delta)
    if (samples.length === 90) {
      const average = samples.reduce((a, b) => a + b, 0) / samples.length
      const dpr = gl.getPixelRatio()
      if (average > 1 / 45 && dpr > 1) {setDpr(Math.max(1, dpr - 0.25))}
      samples.length = 0
    }
    if (!ready.current && fonts && rect) {
      ready.current = true
      requestAnimationFrame(() => requestAnimationFrame(() => onReady?.()))
    }
  })

  const hover = useCallback((on: boolean) => { gl.domElement.style.cursor = on ? 'pointer' : '' }, [gl])
  const hoverProps = { onPointerOver: () => hover(true), onPointerOut: () => hover(false) }
  const press = (name: keyof typeof BUTTONS) => (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation()
    pressed.current[name] = 1
    if (name === 'play') {onPlay()}
    else if (name === 'draft') {dispatch(session.staged ? { type: 'discard' } : { type: 'ask', id: 'trap' })}
    else {dispatch({ type: name })}
  }
  const knobClones = useMemo(() => ROWS.map(() => parts.Knob.clone(true)), [parts])
  const faderClones = useMemo(() => STRIP_X.map(() => parts.Fader.clone(true)), [parts])
  const buttonClones = useMemo(() => ({ draft: parts.Button.clone(true), apply: parts.Button.clone(true), rollback: parts.Button.clone(true) }), [parts])
  const armed = { play: playing, draft: Boolean(session.staged), apply: Boolean(session.staged), rollback: session.checkpoints.length > 0 }

  return (
    <group ref={rig}>
      <group rotation={Z_UP}>
        <mesh geometry={discGeometry} material={discMaterial} position={[0, 3, -0.02]} />
        <mesh position={[0, 3, 0.0]}>
          <planeGeometry args={[19, 13]} />
          <meshBasicMaterial map={shadow} transparent depthWrite={false} toneMapped={false} />
        </mesh>
        <primitive object={parts.Body} />

        <group matrix={DECK_FRAME} matrixAutoUpdate={false}>
          <instancedMesh ref={mesh => { place(mesh, padAt(0.076)) }} args={[spillGeometry, spill, COUNT]} raycast={() => null} renderOrder={2} />
          <instancedMesh
            ref={mesh => { if (mesh && pads.current !== mesh) {pads.current = mesh; travel.current.fill(0); place(mesh, padAt(0))} }}
            args={[padGeometry, padMaterial, COUNT]}
            onClick={event => {
              event.stopPropagation()
              if (event.instanceId === undefined || event.delta > 6) {return}
              flash.current[event.instanceId] = 0.7
              dispatch({ type: 'toggle', row: ROWS[Math.floor(event.instanceId / STEPS)], step: event.instanceId % STEPS })
            }}
            {...hoverProps}
          />
          <instancedMesh
            ref={mesh => { place(mesh, i => (i < STEPS ? [padX(i), LAMP_Y, 0.073] : [TRACK_LAMP_X, padY(i - STEPS), 0.073])) }}
            args={[lampGeometry, lamp, STEPS + ROWS.length]}
            raycast={() => null}
            renderOrder={3}
          />
          {ROWS.map((row, i) => (
            <group key={row} position={[KNOB_X, padY(i), 0.07]} ref={node => { knobs.current[i] = node }}>
              <primitive object={knobClones[i]} />
            </group>
          ))}
          <group position={[BUTTONS.play, BUTTON_Y, 0]}>
            <group ref={node => { buttons.current.play = node }} onClick={press('play')} {...hoverProps}>
              <primitive object={parts.PlayButton} />
              <ButtonFace width={0.72} label={playing ? 'stop' : 'play'} fonts={fonts} lit={armed.play} color="#ff7a2a" />
            </group>
          </group>
          {(['draft', 'apply', 'rollback'] as const).map(name => (
            <group key={name} position={[BUTTONS[name], BUTTON_Y, 0]}>
              <group ref={node => { buttons.current[name] = node }} onClick={press(name)} {...hoverProps}>
                <primitive object={buttonClones[name]} />
                <ButtonFace width={1.24} label={labels[name]} fonts={fonts} lit={armed[name]} color={name === 'rollback' ? '#ffb25a' : '#a9d4ff'} />
              </group>
            </group>
          ))}
          {focus && <mesh geometry={focusGeometry} position={[padX(focus.step), padY(focus.row), 0.2]}><meshBasicMaterial color="#fff3d6" toneMapped={false} /></mesh>}
        </group>

        <group matrix={PANEL_FRAME} matrixAutoUpdate={false}>
          <instancedMesh ref={mesh => { place(mesh, i => [STRIP_X[i], (METER.y0 + METER.y1) / 2, 0.034]) }} args={[meterGeometry, meter, 5]} raycast={() => null} />
          {STRIP_X.map((x, i) => (
            <group key={x} position={[x + FADER.dx, FADER.y0, 0.05]} ref={node => { faders.current[i] = node }}
              onPointerDown={event => dragValue(event, session.live.levels[i], 0.006, value => dispatch({ type: 'level', strip: i, value }))} {...hoverProps}>
              <primitive object={faderClones[i]} />
            </group>
          ))}
          <group position={[...TEMPO_AT]} ref={tempoKnob} onPointerDown={event => dragValue(event, session.live.tempo, 0.4, value => dispatch({ type: 'tempo', value }))} {...hoverProps}>
            <primitive object={parts.TempoKnob} />
          </group>
        </group>
        <Decals labels={labels} fonts={fonts} />
        <Display session={session} groove={groove} playing={playing} labels={labels} fonts={fonts} reducedMotion={reducedMotion} />
      </group>
    </group>
  )
}

/** Backlit legend on a button cap. */
function ButtonFace({ width, label, fonts, lit, color }: { width: number; label: string; fonts: boolean; lit: boolean; color: string }) {
  const texture = useDisposable(() => canvasTexture(512, Math.round((512 * 0.3) / width)).texture, [width])
  useEffect(() => {
    const canvas = texture.image as HTMLCanvasElement
    const c = canvas.getContext('2d')
    if (!c || !fonts) {return}
    c.clearRect(0, 0, canvas.width, canvas.height)
    c.fillStyle = lit ? color : '#b9a88c'
    const middle = canvas.height / 2
    if (label === 'play' || label === 'stop') {
      const s = canvas.height * 0.26
      c.beginPath()
      if (label === 'play') {
        c.moveTo(256 - s * 0.8, middle - s)
        c.lineTo(256 + s, middle)
        c.lineTo(256 - s * 0.8, middle + s)
      } else {
        c.rect(256 - s * 0.85, middle - s * 0.85, s * 1.7, s * 1.7)
      }
      c.fill()
    } else {
      let px = canvas.height * 0.5
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.font = `500 ${px}px ${fontFamily('mono')}`
      const wide = c.measureText(label).width
      if (wide > 470) {
        px *= 470 / wide
        c.font = `500 ${px}px ${fontFamily('mono')}`
      }
      c.fillText(label, 256, middle)
    }
    texture.needsUpdate = true
  }, [texture, label, fonts, lit, color])
  return (
    <mesh position={[0, 0, 0.154]} raycast={() => null}>
      <planeGeometry args={[width, 0.3]} />
      <meshBasicMaterial map={texture} transparent depthWrite={false} opacity={lit ? 1 : 0.75} polygonOffset polygonOffsetFactor={-2} />
    </mesh>
  )
}

export default function ConsoleScene({ active, ...props }: ConsoleSceneProps) {
  const [maxDpr] = useState(() => Math.min(window.devicePixelRatio || 1, window.innerWidth < 800 ? 2 : 1.75))
  return (
    <WebGLGuard>
      <Canvas
        frameloop={active ? 'always' : 'never'}
        dpr={[1, maxDpr]}
        camera={{ fov: 26, near: 1, far: 120, position: [0, 12, 20] }}
        gl={{ antialias: true, alpha: true, stencil: false, powerPreference: 'high-performance', toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05 }}
        style={{ touchAction: 'pan-y' }}
        aria-hidden="true"
      >
        <Suspense fallback={null}>
          <Scene {...props} />
        </Suspense>
      </Canvas>
    </WebGLGuard>
  )
}

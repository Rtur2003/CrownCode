/**
 * How each world is lit and seen, the way a theatre lights a scene: a key light
 * that falls through something, a cool or warm edge from behind, one real lamp
 * close to the globe, and a shadow play on the backdrop. The brief for each stage is in
 * docs/atlas-worlds.md.
 */

import * as THREE from 'three'
import { canvasTexture } from '@/components/Scene3D/studio'
import { TAU, noise, seeded } from './worlds/kit'

type Vec3 = readonly [number, number, number]
type Vec2 = readonly [number, number]

/** All directions and places are as the camera at that world sees them: to the right, up, towards the camera. */
export interface Stage {
  key: {
    from: Vec3 | ((time: number) => Vec3)
    color: string
    power: number
    /** What the light falls through, and how many globe radii of it reach from the middle to the edge. */
    pattern?: keyof typeof PATTERNS
    span?: number
    /** Moves the pattern over the globe. */
    drift?: (time: number) => Vec2
  }
  rim: { from: Vec3; color: string; power: number }
  /** A small lamp near the globe or in it, placed in globe radii. `life` is its brightness over time, around 1. */
  lamp?: { at: Vec3; color: string; power: number; life?: (time: number) => number }
  /** How strongly the dark room mirrors in metal and glaze. */
  room: number
  /** A shadow play on the backdrop, far behind the globe. */
  wall: {
    color: string
    /** Where on the screen it is brightest, -1 to 1. */
    at: Vec2
    pattern?: keyof typeof PATTERNS
    /** How much of the screen the picture covers, in halves of its height. */
    size?: number
    turn?: (time: number) => number
    drift?: (time: number) => Vec2
    /** The wall stands askew: how much larger the picture gets to the right and to the top. */
    slant?: Vec2
  }
  /** Turns the camera around the globe and lifts it, in radians, away from where the route would put it. */
  eye?: Vec2
}

const SIZE = 128
/** Wide shots: one warm window on the left, a cool edge on the right. */
const OPEN: Stage = {
  key: { from: [-0.72, 0.5, 0.48], color: '#ffe9cc', power: 3.9 },
  rim: { from: [0.8, -0.18, -0.62], color: '#86a2dc', power: 1.1 },
  room: 0.8,
  wall: { color: '#000000', at: [0.4, 0] },
}

const candle = (time: number) => 0.92 + 0.3 * (noise(time * 2.1, 3, 7) - 0.5) + 0.16 * (noise(time * 6.7, 9, 1) - 0.5)

const STAGES: Record<string, Stage> = {
  // The lamp of a cutting lathe rakes over the grooves; the target light of the deck shines at the needle.
  'ai-music-detection': {
    key: { from: [-0.5, 0.8, -0.18], color: '#ffd3a1', power: 6.2, pattern: 'pool', span: 2.5 },
    rim: { from: [0.85, 0.1, -0.5], color: '#7c9be6', power: 1.5 },
    lamp: { at: [0.42, -0.72, 1.55], color: '#ffc27a', power: 2.6 },
    room: 0.7,
    wall: { color: '#93551f', at: [0.6, 0.35], pattern: 'rings', size: 1.5, slant: [0.12, 0.1], turn: time => time * 0.05 },
    eye: [0.3, -0.12],
  },
  // A machine room at night: strip lights overhead, and the orange lamps of the level meters below.
  'ml-toolkit': {
    key: { from: [-0.62, 0.66, 0.42], color: '#dfe9ff', power: 5, pattern: 'strips', span: 1.5 },
    rim: { from: [0.9, 0.05, -0.42], color: '#5f8fd8', power: 1.7 },
    lamp: { at: [0.9, -1.15, 1.25], color: '#ff8a3a', power: 5, life: time => 0.75 + 0.5 * noise(time * 1.7, 5, 2) },
    room: 0.75,
    wall: { color: '#2b4a6b', at: [0.5, 0.25], pattern: 'reel', size: 1.35, slant: [0.18, 0.05], turn: time => time * -0.12 },
    eye: [0.34, -0.1],
  },
  // Candles in front of the wheel, and the turning holes of a pierced lantern.
  'crown-fortune': {
    key: { from: [-0.62, 0.42, 0.66], color: '#ffc98a', power: 5.4, pattern: 'lantern', span: 2, drift: time => [time * 0.012, 0] },
    rim: { from: [0.7, 0.35, -0.62], color: '#c65a3a', power: 1.6 },
    lamp: { at: [-0.5, -0.95, 1.9], color: '#ff9a45', power: 4.4, life: candle },
    room: 0.72,
    wall: { color: '#6e2a18', at: [0.45, 0.1], pattern: 'lantern', size: 1.5, slant: [0.1, 0.12], drift: time => [time * 0.006, 0] },
    eye: [0.17, -0.14],
  },
  // Moonlight through branches on the crust; the light of the dream comes from inside the stone.
  'crown-dreams': {
    key: { from: [-0.7, 0.62, 0.12], color: '#b4c8ff', power: 4.4, pattern: 'branches', span: 1.7, drift: time => [0.014 * Math.sin(time * 0.5), 0.009 * Math.sin(time * 0.37 + 1)] },
    rim: { from: [0.75, 0.3, -0.6], color: '#7d74e0', power: 1.5 },
    lamp: { at: [0.02, 0.02, 0.2], color: '#e3a4ff', power: 1.7, life: time => 0.86 + 0.24 * Math.sin(time * 0.7) },
    room: 0.6,
    wall: { color: '#3c3478', at: [0.35, 0.3], pattern: 'branches', size: 1.45, slant: [-0.1, 0.1], drift: time => [0.01 * Math.sin(time * 0.4), 0.007 * Math.sin(time * 0.31)] },
  },
  // The light of a screen in a dark room, which changes with the video.
  'crown-commend': {
    key: { from: [-0.42, 0.5, 0.76], color: '#ffe3d2', power: 4.4, pattern: 'screen', span: 1.5 },
    rim: { from: [0.85, 0.15, -0.5], color: '#ff6a4a', power: 1.4 },
    lamp: { at: [1.1, 0.35, 1.5], color: '#8fb6ff', power: 3, life: time => 0.55 + 0.8 * noise(Math.floor(time * 0.9) * 3.3 + Math.min(1, (time * 0.9 % 1) * 3) * 3.3, 4, 4) },
    room: 0.7,
    wall: { color: '#6b2418', at: [0.5, 0.15], pattern: 'bubbles', size: 1.05, slant: [0.14, 0], drift: time => [0, time * -0.012] },
  },
  // The strip lights of a polling hall, straight from above.
  'crown-vote': {
    key: { from: [-0.34, 0.84, 0.42], color: '#f6ffdf', power: 6.4, pattern: 'strips', span: 1.6 },
    rim: { from: [0.9, -0.1, -0.42], color: '#89a8d8', power: 1.3 },
    lamp: { at: [0.2, -0.25, 1.7], color: '#d6ef5a', power: 1.4 },
    room: 0.75,
    wall: { color: '#5d7434', at: [0.5, 0.3], pattern: 'dots', size: 1.2, slant: [0.24, 0.1] },
  },
  // Evening sun through the blinds of a restaurant that is still closed. Hardly any fill, as in a film noir.
  'noir-grain': {
    key: { from: [-0.86, 0.36, 0.36], color: '#ffc27d', power: 7, pattern: 'blinds', span: 1.5, drift: time => [0, 0.006 * Math.sin(time * 0.6)] },
    rim: { from: [0.8, 0.45, -0.5], color: '#6f86b8', power: 1 },
    lamp: { at: [0.75, -1.3, 0.6], color: '#ff8436', power: 1.7, life: candle },
    room: 0.5,
    wall: { color: '#7a4a22', at: [0.35, 0.3], pattern: 'blinds', size: 1.5, slant: [0.2, 0.06], turn: time => -0.32 + 0.01 * Math.sin(time * 0.5) },
    eye: [0.36, -0.12],
  },
  // A small stage: a breakup pattern from the front, teal from behind, a lamp that keeps the beat, and the song running over the wall as in a piano roll.
  'fl-mcp': {
    key: { from: [-0.55, 0.66, 0.5], color: '#ffe0b8', power: 4.8, pattern: 'holes', span: 1.7, drift: time => [0.05 * Math.sin(time * 0.31), 0.05 * Math.cos(time * 0.23)] },
    rim: { from: [0.8, 0.3, -0.52], color: '#3fb8c4', power: 2.6 },
    // 120 BPM, as the pads. A small change, far from a flash.
    lamp: { at: [-1.2, -0.7, 1.1], color: '#ff7a2a', power: 3.2, life: time => 0.82 + 0.36 * Math.exp(-((time * 2) % 1) * 3) },
    room: 0.75,
    wall: { color: '#257586', at: [0.5, 0.2], pattern: 'notes', size: 1.25, slant: [0.2, 0.08], drift: time => [time / 32, 0] },
  },
  // A day goes over the glass: the sun through a tall window, from morning on the left to evening on the right.
  kognita: {
    key: { from: time => { const a = 2.2 * Math.sin(time * 0.13) * 0.42; return [Math.sin(a - 0.45), 0.55 + 0.2 * Math.cos(a), 0.62 * Math.cos(a)] }, color: '#fff0d6', power: 4.6, pattern: 'panes', span: 1.3 },
    rim: { from: [0.75, -0.2, -0.62], color: '#5fb4c8', power: 1.6 },
    lamp: { at: [0, -0.35, 0.72], color: '#ffd9a0', power: 1.1 },
    room: 0.85,
    wall: { color: '#2f6478', at: [0.4, 0.2], pattern: 'gears', size: 1.5, slant: [0.12, 0.06] },
    eye: [0.2, -0.14],
  },
  // The north window of a type shop, and the reading lamp of the proofreader.
  'prompt-library': {
    key: { from: [-0.8, 0.48, 0.36], color: '#e9efff', power: 5.6, pattern: 'panes', span: 1.6 },
    rim: { from: [0.8, 0.2, -0.56], color: '#6fae98', power: 1.5 },
    lamp: { at: [1.15, 0.95, 1.15], color: '#ffb566', power: 4.2 },
    room: 0.7,
    wall: { color: '#3a6458', at: [0.4, 0.3], pattern: 'panes', size: 1.5, slant: [0.22, 0.1], turn: () => 0.16 },
    eye: [0, -0.1],
  },
}

export const stageOf = (id: string | undefined): Stage => (id && STAGES[id]) || OPEN

type Paint = (c: CanvasRenderingContext2D) => void

const grey = (light: number) => { const v = Math.round(Math.max(0, Math.min(1, light)) * 255); return `rgb(${v},${v},${v})` }

/** What stands between the light and the globe. White lets the light through. Drawn small, so that the edges come out soft. */
const PATTERNS = {
  pool: c => {
    const fade = c.createRadialGradient(SIZE * 0.44, SIZE * 0.55, SIZE * 0.12, SIZE / 2, SIZE / 2, SIZE * 0.52)
    fade.addColorStop(0, grey(1))
    fade.addColorStop(0.55, grey(0.62))
    fade.addColorStop(1, grey(0.12))
    c.fillStyle = fade
    c.fillRect(0, 0, SIZE, SIZE)
  },
  strips: c => {
    c.fillStyle = grey(0.24)
    c.fillRect(0, 0, SIZE, SIZE)
    for (const [y, h] of [[6, 13], [34, 17], [70, 15], [101, 15]]) {
      const fade = c.createLinearGradient(0, y - 4, 0, y + h + 4)
      fade.addColorStop(0, grey(0.24))
      fade.addColorStop(0.3, grey(1))
      fade.addColorStop(0.7, grey(1))
      fade.addColorStop(1, grey(0.24))
      c.fillStyle = fade
      c.fillRect(0, y - 4, SIZE, h + 8)
    }
  },
  lantern: c => {
    c.fillStyle = grey(0.34)
    c.fillRect(0, 0, SIZE, SIZE)
    c.fillStyle = grey(1)
    const cells = 4, pitch = SIZE / cells
    for (let row = -1; row <= cells; row++) {
      for (let col = -1; col <= cells; col++) {
        const x = (col + (row % 2 ? 0.5 : 0)) * pitch + pitch / 2, y = row * pitch + pitch / 2
        c.beginPath()
        for (let i = 0; i < 16; i++) {
          const r = pitch * (i % 2 ? 0.25 : 0.45), a = (i / 16) * TAU
          c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r)
        }
        c.fill()
        c.fillRect(x + pitch * 0.45, y - 1.5, 3, 3)
      }
    }
  },
  branches: c => {
    c.fillStyle = grey(1)
    c.fillRect(0, 0, SIZE, SIZE)
    const rand = seeded(41)
    c.strokeStyle = c.fillStyle = grey(0.14)
    c.lineCap = 'round'
    const grow = (x: number, y: number, a: number, length: number, width: number) => {
      const tx = x + Math.cos(a) * length, ty = y + Math.sin(a) * length
      c.lineWidth = width
      c.beginPath()
      c.moveTo(x, y)
      c.quadraticCurveTo(x + Math.cos(a + 0.3) * length * 0.5, y + Math.sin(a + 0.3) * length * 0.5, tx, ty)
      c.stroke()
      if (width < 1.6) {
        c.beginPath()
        c.ellipse(tx, ty, 4.4, 2, a + rand() - 0.5, 0, TAU)
        c.fill()
      }
      if (width < 0.9) {return}
      grow(tx, ty, a - 0.25 - rand() * 0.5, length * (0.66 + rand() * 0.2), width * 0.66)
      grow(tx, ty, a + 0.25 + rand() * 0.5, length * (0.6 + rand() * 0.2), width * 0.6)
      if (rand() > 0.5) {grow((x + tx) / 2, (y + ty) / 2, a + (rand() - 0.5) * 2.4, length * 0.6, width * 0.5)}
    }
    grow(-6, 30, 0.5, 34, 6)
    grow(134, 8, 2.5, 30, 5)
    grow(40, 134, -1.2, 30, 4)
  },
  screen: c => {
    c.fillStyle = grey(0.2)
    c.fillRect(0, 0, SIZE, SIZE)
    c.fillStyle = grey(1)
    c.beginPath()
    c.roundRect(14, 30, 100, 62, 4)
    c.fill()
    c.fillStyle = grey(0.36)
    c.beginPath()
    c.moveTo(56, 50)
    c.lineTo(56, 72)
    c.lineTo(76, 61)
    c.fill()
  },
  // The arcs of light that a turning record throws on a wall.
  rings: c => {
    c.fillStyle = grey(0.1)
    c.fillRect(0, 0, SIZE, SIZE)
    const rand = seeded(17)
    for (let r = 14; r < 92; r += 4.5) {
      let a = rand() * TAU
      const end = a + TAU
      while (a < end) {
        const arc = 0.2 + rand() * 0.9
        c.strokeStyle = grey(0.35 + rand() * 0.65)
        c.lineWidth = 1 + rand() * 2.2
        c.beginPath()
        c.arc(SIZE / 2, SIZE / 2, r, a, Math.min(end, a + arc))
        c.stroke()
        a += arc + rand() * 0.8
      }
    }
  },
  // The shadow of a tape reel, larger than the reel.
  reel: c => {
    c.fillStyle = grey(1)
    c.fillRect(0, 0, SIZE, SIZE)
    c.translate(SIZE / 2, SIZE / 2)
    c.fillStyle = grey(0.1)
    c.beginPath()
    c.arc(0, 0, 58, 0, TAU)
    c.fill()
    c.fillStyle = grey(1)
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU
      c.beginPath()
      c.arc(0, 0, 49, a - 0.62, a + 0.62)
      c.arc(Math.cos(a + 0.62) * 36.5, Math.sin(a + 0.62) * 36.5, 12.5, a + 0.62, a + 0.62 + Math.PI)
      c.arc(0, 0, 24, a + 0.62, a - 0.62, true)
      c.arc(Math.cos(a - 0.62) * 36.5, Math.sin(a - 0.62) * 36.5, 12.5, a - 0.62 + Math.PI, a - 0.62 + TAU)
      c.fill()
    }
    c.beginPath()
    c.arc(0, 0, 5, 0, TAU)
    c.fill()
  },
  // The comments of a live chat, thrown on the wall by the screen.
  bubbles: c => {
    c.fillStyle = grey(0.2)
    c.fillRect(0, 0, SIZE, SIZE)
    // Drawn again one height further, so that the picture repeats without a seam.
    for (const [x, y, w, lines, side] of [[8, 5, 50, 2, 0], [70, 17, 48, 3, 1], [16, 46, 38, 1, 0], [62, 62, 56, 2, 1], [8, 78, 44, 3, 0], [72, 101, 46, 2, 1]]) {
      const h = 7 + lines * 7
      for (const top of [y, y - SIZE]) {
        c.fillStyle = grey(1)
        c.beginPath()
        c.roundRect(x, top, w, h, 5)
        const tail = side ? x + w - 6 : x + 6, out = side ? 5 : -5
        c.moveTo(tail - out, top + h - 2)
        c.lineTo(tail + out, top + h + 6)
        c.lineTo(tail + out * 0.4, top + h - 6)
        c.fill()
        c.fillStyle = grey(0.24)
        for (let i = 0; i < lines; i++) {c.fillRect(x + 6, top + 5.5 + i * 7, (w - 12) * (i === lines - 1 ? 0.55 : 1), 2.6)}
      }
    }
  },
  dots: c => {
    c.fillStyle = grey(0.06)
    c.fillRect(0, 0, SIZE, SIZE)
    const rand = seeded(6)
    const mark = ['.........x', '........xx', '.......xx.', 'x.....xx..', 'xx...xx...', '.xx.xx....', '..xxx.....', '...x......']
    for (let row = 0; row < 10; row++) {
      for (let col = 0; col < 10; col++) {
        c.fillStyle = grey(mark[row - 1]?.[col] === 'x' ? 1 : 0.16 + rand() * 0.1)
        c.beginPath()
        c.arc(6.4 + col * 12.8, 6.4 + row * 12.8, 4.9, 0, TAU)
        c.fill()
      }
    }
  },
  // Four bars of a piano roll: the tune, its answer and the bass, on the lines of the beats.
  notes: c => {
    c.fillStyle = grey(0.22)
    c.fillRect(0, 0, SIZE, SIZE)
    c.fillStyle = grey(0.1)
    for (let beat = 0; beat < 16; beat++) {c.fillRect(beat * 8, 0, beat % 4 ? 0.7 : 1.6, SIZE)}
    c.fillStyle = grey(1)
    const roll: [row: number, from: number, length: number][] = [
      [3, 0, 2], [2, 2, 1], [1, 3, 3], [3, 6, 2], [4, 8, 2], [3, 10, 1], [2, 11, 1.5], [0, 12.5, 3],
      [7, 1, 1], [6, 2, 2], [7, 5, 1], [8, 6, 1.5], [6, 9, 1], [7, 10, 2], [5, 13, 2.4],
      [12, 0, 3.6], [13, 4, 3.6], [11, 8, 3.6], [12, 12, 1.6], [14, 14, 1.8],
    ]
    for (const [row, from, length] of roll) {
      c.beginPath()
      c.roundRect(from * 8 + 0.8, row * 8.5 + 1.5, length * 8 - 1.6, 5.6, 1.2)
      c.fill()
    }
  },
  gears: c => {
    c.fillStyle = grey(1)
    c.fillRect(0, 0, SIZE, SIZE)
    const wheel = (x: number, y: number, r: number, teeth: number, spokes: number, turn: number) => {
      c.fillStyle = grey(0.12)
      c.beginPath()
      for (let i = 0; i < teeth * 4; i++) {
        const a = ((i + 0.5) / (teeth * 4)) * TAU + turn
        const at = i % 4 < 2 ? r : r * 0.88
        c.lineTo(x + Math.cos(a) * at, y + Math.sin(a) * at)
      }
      c.fill()
      c.fillStyle = grey(1)
      for (let i = 0; i < spokes; i++) {
        const a = ((i + 0.5) / spokes) * TAU + turn, half = Math.PI / spokes - 0.12
        c.beginPath()
        c.arc(x, y, r * 0.72, a - half, a + half)
        c.arc(x, y, r * 0.26, a + half * 0.7, a - half * 0.7, true)
        c.fill()
      }
    }
    wheel(48, 70, 42, 28, 5, 0)
    wheel(98, 42, 25, 16, 4, 0.16)
    wheel(101, 95, 19, 12, 3, 0.1)
  },
  blinds: c => {
    c.fillStyle = grey(0.05)
    c.fillRect(0, 0, SIZE, SIZE)
    c.fillStyle = grey(1)
    for (let y = -4; y < SIZE; y += 11) {c.fillRect(4, y, SIZE - 8, 6)}
    c.fillStyle = grey(0.05)
    for (const x of [36, 90]) {c.fillRect(x, 0, 2, SIZE)}
  },
  holes: c => {
    c.fillStyle = grey(0.3)
    c.fillRect(0, 0, SIZE, SIZE)
    c.fillStyle = grey(1)
    const rand = seeded(8)
    for (let i = 0; i < 46; i++) {
      c.beginPath()
      c.arc(rand() * SIZE, rand() * SIZE, 5 + rand() * 9, 0, TAU)
      c.fill()
    }
  },
  panes: c => {
    c.fillStyle = grey(0.08)
    c.fillRect(0, 0, SIZE, SIZE)
    const rand = seeded(23)
    for (let row = 0; row < 5; row++) {
      for (let col = 0; col < 4; col++) {
        c.fillStyle = grey(0.8 + rand() * 0.2)
        c.fillRect(6 + col * 30, 4 + row * 24.5, 26, 20.5)
      }
    }
  },
} satisfies Record<string, Paint>

/** These go on without end. The others keep the light of their edge around them. */
const TILES: ReadonlySet<keyof typeof PATTERNS> = new Set(['lantern', 'holes', 'bubbles', 'notes'] as const)

/** The pattern of the key light, shared by every material of the worlds. It lies over the area that the light draws shadows in. */
const pattern = {
  uPattern: { value: null as THREE.Texture | null },
  /** Shift, then how much of the picture lies over the lit area. */
  uPatternPlace: { value: new THREE.Vector3(0, 0, 1) },
  uPatternDepth: { value: 0 },
}

const SHADOW = 'vDirectionalShadowCoord[ i ] ) : 1.0;'
const LIGHTS = THREE.ShaderChunk.lights_fragment_begin.replace(SHADOW, `${SHADOW}\n\t\tdirectLight.color *= throughPattern( vDirectionalShadowCoord[ i ] );`)

/** Lets the key light fall on a material through the pattern of the stage. */
export function staged(material: THREE.Material): void {
  const before = material.onBeforeCompile
  const key = material.customProgramCacheKey()
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer)
    Object.assign(shader.uniforms, pattern)
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', `
        uniform sampler2D uPattern;
        uniform vec3 uPatternPlace;
        uniform float uPatternDepth;
        vec3 throughPattern(vec4 spot) {
          vec3 p = spot.xyz / spot.w;
          if (any(lessThan(p, vec3(0.0))) || any(greaterThan(p, vec3(1.0)))) {return vec3(1.0);}
          return mix(vec3(1.0), texture2D(uPattern, (p.xy - 0.5) * uPatternPlace.z + 0.5 + uPatternPlace.xy).rgb, uPatternDepth);
        }
        void main() {`)
      .replace('#include <lights_fragment_begin>', LIGHTS)
  }
  material.customProgramCacheKey = () => `staged ${key}`
}

const textures = new Map<string, THREE.Texture>()

function patternTexture(name: keyof typeof PATTERNS): THREE.Texture {
  let texture = textures.get(name)
  if (!texture) {
    const made = canvasTexture(SIZE, SIZE, 1)
    PATTERNS[name](made.context)
    texture = made.texture
    texture.colorSpace = THREE.NoColorSpace
    texture.wrapS = texture.wrapT = TILES.has(name) ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping
    textures.set(name, texture)
  }
  return texture
}

/** What the shadow play on the backdrop shows. The colour and the place come from the cue. */
export const wall = {
  uWall: { value: null as THREE.Texture | null },
  uWallDepth: { value: 0 },
  /** Shift, turn, size. */
  uWallPlace: { value: new THREE.Vector4(0, 0, 0, 1) },
  uWallSlant: { value: new THREE.Vector2() },
}

function setWall({ wall: { pattern: name, size = 1, turn, drift, slant = [0, 0] } }: Stage, depth: number, time: number): void {
  const [x, y] = drift?.(time) ?? [0, 0]
  wall.uWall.value = patternTexture(name ?? 'pool')
  wall.uWallDepth.value = name ? depth : 0
  wall.uWallPlace.value.set(x, y, turn?.(time) ?? 0, size)
  wall.uWallSlant.value.set(...slant)
}

/** Puts the pattern of a stage in front of the key light and its shadow play on the backdrop. `reach` is how far the lit area goes, in globe radii. */
export function setPatterns(stage: Stage, reach: number, depth: number, time: number): void {
  setWall(stage, depth, time)
  const { key } = stage
  const [x, y] = key.drift?.(time) ?? [0, 0]
  pattern.uPattern.value = patternTexture(key.pattern ?? 'pool')
  pattern.uPatternPlace.value.set(x, y, reach / (key.span ?? reach))
  pattern.uPatternDepth.value = key.pattern ? depth : 0
}

/** Frees the pictures of the patterns. They are drawn again when a scene needs them. */
export function dropPatterns(): void {
  textures.forEach(texture => texture.dispose())
  textures.clear()
  pattern.uPattern.value = wall.uWall.value = null
}

/** The light at one moment, in the axes of the camera. */
export class Cue {
  key = new THREE.Vector3()
  keyColor = new THREE.Color()
  rim = new THREE.Vector3()
  rimColor = new THREE.Color()
  wall = new THREE.Color()
  wallAt = new THREE.Vector2()
  room = 1

  /** Colours carry the power of their light. */
  set(stage: Stage, time: number): this {
    const { key, rim, wall, room } = stage
    this.key.set(...(typeof key.from === 'function' ? key.from(time) : key.from)).normalize()
    this.keyColor.set(key.color).multiplyScalar(key.power)
    this.rim.set(...rim.from).normalize()
    this.rimColor.set(rim.color).multiplyScalar(rim.power)
    this.wall.set(wall.color)
    this.wallAt.set(...wall.at)
    this.room = room
    return this
  }

  mix(next: Cue, t: number): this {
    this.key.lerp(next.key, t).normalize()
    this.keyColor.lerp(next.keyColor, t)
    this.rim.lerp(next.rim, t).normalize()
    this.rimColor.lerp(next.rimColor, t)
    this.wall.lerp(next.wall, t)
    this.wallAt.lerp(next.wallAt, t)
    this.room += (next.room - this.room) * t
    return this
  }
}

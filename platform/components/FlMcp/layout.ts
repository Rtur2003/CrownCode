/** Measurements of the console, repeated from scripts/models/fl_console.py (z-up, front edge at y = 0). */
import * as THREE from 'three'

export const MODEL_URL = '/models/fl-console.glb'
export const PART_NAMES = ['Body', 'Pad', 'Button', 'PlayButton', 'Knob', 'TempoKnob', 'Fader'] as const

const DECK = [[0.16, 0.64], [4.35, 1.01]] as const
const PANEL = [[4.35, 1.01], [5.85, 2.18]] as const
const PAD_W = 0.5
const PAD_D = 0.62
const STEP_GAP = 0.095
const GROUP_GAP = 0.13
const ROW_PITCH = 0.78

const surface = ([a, b]: readonly [readonly [number, number], readonly [number, number]]) =>
  new THREE.Matrix4().makeRotationX(Math.atan2(b[1] - a[1], b[0] - a[0])).setPosition(0, a[0], a[1])

/** Frames of the two sloping surfaces: x across, y up the slope, z out of it. */
export const DECK_FRAME = surface(DECK)
export const PANEL_FRAME = surface(PANEL)

export const PAD_SIZE = [PAD_W, PAD_D] as const
export const padX = (step: number) => -4.05 + PAD_W / 2 + step * (PAD_W + STEP_GAP) + Math.floor(step / 4) * GROUP_GAP
export const padY = (row: number) => 0.86 + PAD_D / 2 + (3 - row) * ROW_PITCH
export const LAMP_Y = padY(0) + PAD_D / 2 + 0.21
export const KNOB_X = -5.45
export const TRACK_LAMP_X = -5.83
export const STRIP_X = [-0.42, 0.53, 1.48, 2.43, 3.38] as const
export const METER = { width: 0.17, y0: 0.35, y1: 1.61 } as const
export const FADER = { dx: 0.42, y0: 0.45, y1: 1.5 } as const
export const TEMPO_AT = [5.02, 0.98, 0.09] as const
export const SCREEN = { x0: -5.86, x1: -1.16, y0: 0.3, y1: 1.62 } as const
export const BUTTONS = { play: -5.45, draft: 1.75, apply: 3.35, rollback: 4.95 } as const
export const BUTTON_Y = 0.36
/** The whole object, in page space (y up). */
export const BOUNDS = new THREE.Box3(new THREE.Vector3(-6.6, 0, -6.3), new THREE.Vector3(6.6, 2.35, 0.2))

/** Measurements of the proof press, repeated from scripts/models/proof_press.py (z-up, viewer at -y). */
import * as THREE from 'three'

export const MODEL_URL = '/models/proof-press.glb'
export const PART_NAMES = ['Press', 'Slug', 'SheetFrame', 'Cylinder'] as const

export const SLUG = { width: 6.1, depth: 0.4, foot: 0.64, face: 0.965, lines: 7, x: -3.05, y: 0.92 } as const
export const HINGE = [4.56, 1.06] as const
export const SHEET = { width: 7.1, depth: 4, gap: 0.18 } as const
/** The type sits inside the sheet; margins on the printed side, in the same units. */
export const TYPE_ON_SHEET = {
  left: SHEET.width / 2 + SLUG.x,
  /** From the hinge down to the last line of type. */
  bottom: HINGE[0] - SHEET.gap - (SLUG.y + SLUG.lines * SLUG.depth),
} as const
export const CYLINDER = { radius: 0.62, y: -0.34, z: 1.02 + 0.62, park: 4.66 } as const
/** Lid angles in radians: flat on the type, and open toward the viewer. */
export const LID = { closed: 0, open: -(100 * Math.PI) / 180 } as const
export const BADGE = { width: 2.7, height: 0.3, y: -0.655, z: 0.38 } as const
export const BOUNDS = new THREE.Box3(new THREE.Vector3(-5.85, -0.1, -5), new THREE.Vector3(5.85, 5.1, 1.2))

import * as THREE from 'three'
import type { WorldLook } from '@/config/showroom-worlds'
import { apei } from './apei'
import { auris } from './auris'
import { commend } from './commend'
import { dreams } from './dreams'
import { fl } from './fl'
import { fortune } from './fortune'
import { discard, rough, type WorldBody, type WorldBuilder } from './kit'
import { kognita } from './kognita'
import { ml } from './ml'
import { noir } from './noir'
import { rock } from './rock'
import { vote } from './vote'
import { staged } from '../stages'

export { seeded } from './kit'

export interface World extends WorldBody {
  /** Makes rough copies of the heavy parts. A second step, so that building a world does not hold up the page for long. */
  simplify: () => void
  /** Shows every detail, or the rough copies while the world is small on screen. */
  closeUp: (near: boolean) => void
  /** Frees everything the world holds on the graphics card. */
  dispose: () => void
}

/** Every project is a globe made of what the project works with. One without its own model gets `rock`. */
const BUILDERS: Record<string, WorldBuilder> = {
  'ai-music-detection': auris,
  'ml-toolkit': ml,
  'crown-fortune': fortune,
  'crown-dreams': dreams,
  'crown-commend': commend,
  'crown-vote': vote,
  'noir-grain': noir,
  'fl-mcp': fl,
  kognita,
  'prompt-library': apei,
}

/** Parts with fewer triangles than this, over all their copies, are drawn as they are at any distance. */
const HEAVY = 1500

export function buildWorld(id: string, look: WorldLook): World {
  const body = (BUILDERS[id] ?? rock)(look)
  const parts: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>[] = []
  body.object.traverse(child => {
    if (!(child instanceof THREE.Mesh)) {return}
    const solid = !(child.material as THREE.Material).transparent
    child.castShadow = solid
    child.receiveShadow = solid
    parts.push(child)
  })
  new Set(parts.map(part => part.material)).forEach(staged)
  body.animate(0, 0, true)
  const swapped: { mesh: THREE.Mesh; close: THREE.BufferGeometry; far: THREE.BufferGeometry }[] = []
  let close = true
  return {
    ...body,
    simplify: () => {
      for (const mesh of parts) {
        const { geometry, material } = mesh
        const copies = mesh instanceof THREE.InstancedMesh ? mesh.count : 1
        // A part with a picture on it would lose its place on the picture.
        if (material.map || ((geometry.index ?? geometry.getAttribute('position')).count / 3) * copies < HEAVY) {continue}
        const far = rough(geometry, copies > 1)
        if (far) {swapped.push({ mesh, close: geometry, far })}
      }
    },
    closeUp: near => {
      if (near === close) {return}
      close = near
      for (const part of swapped) {part.mesh.geometry = near ? part.close : part.far}
    },
    dispose: () => {
      for (const part of swapped) {
        part.close.dispose()
        part.far.dispose()
      }
      discard(body.object)
    },
  }
}

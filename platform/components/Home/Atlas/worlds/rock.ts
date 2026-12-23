import * as THREE from 'three'
import { at, fbm, matte, painted, relief, seeded, spread, type WorldBuilder } from './kit'

/** A cratered world in the project's colours, for a project that has no model of its own yet. */
export const rock: WorldBuilder = look => {
  const object = new THREE.Group()
  const base = new THREE.Color(look.base).lerp(new THREE.Color(look.mid), 0.35)
  const mid = new THREE.Color(look.mid), accent = new THREE.Color(look.accent)
  const rand = seeded(Math.round(look.size * 1000 + look.spin * 9000))
  const shift = rand() * 40
  const craters = spread(46).map(([lat, lon]) => ({ p: at(lat + rand() * 0.3, lon + rand() * 0.6), r: 0.08 + 0.3 * rand() ** 3 }))
  const ground = (p: THREE.Vector3) => fbm(p.x * 2.1 + shift, p.y * 2.1, p.z * 2.1, 5)
  const globe = new THREE.Mesh(relief(64, {
    height: p => {
      let h = 0.94 + (ground(p) - 0.5) * 0.18
      for (const crater of craters) {
        const d = p.distanceTo(crater.p) / crater.r
        if (d < 1.3) {h += crater.r * (d < 1 ? 0.2 * d * d - 0.16 : 0.13 * (1.3 - d))}
      }
      return h
    },
    color: (p, h, hollow, c) => {
      c.copy(base).lerp(mid, Math.max(0, Math.min(1, (h - 0.86) * 7))).lerp(accent, Math.max(0, h - 0.98) * 5)
      c.multiplyScalar(Math.max(0.35, 1 - Math.max(0, hollow) * 34))
    },
  }), matte('#ffffff', 0.86, painted))
  object.add(globe)
  return { object, animate: time => { globe.rotation.y = time * look.spin } }
}

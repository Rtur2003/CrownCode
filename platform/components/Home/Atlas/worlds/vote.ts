import * as THREE from 'three'
import { TAU, at, box, gear, glowing, join, matte, metal, paint, painted, poles, roam, smooth, stand, swarm, turned, type WorldBuilder } from './kit'

/** Angle between two discs, and the radius of one. */
const PITCH = 0.134
const SIZE = 0.056
/** The arm's distance from the middle. */
const ARM = 1.16
/** The point of the globe that the mark is centred on. It stays there while the globe turns under it. */
const FRONT: [lat: number, lon: number] = [0.7, 0.32]
/** The two strokes of the mark, around that point. */
const MARK = [[-0.52, -0.02, -0.18, -0.38], [-0.18, -0.38, 0.42, 0.5]] as const

/** Rows of discs, as on the sign of a bus. */
const PLACES = Array.from({ length: Math.floor(Math.PI / PITCH) }, (_, row, rows = Math.floor(Math.PI / PITCH)) => {
  const lat = (row - (rows - 1) / 2) * PITCH
  const count = Math.max(1, Math.round((TAU * Math.cos(lat)) / PITCH))
  return Array.from({ length: count }, (__, i): [number, number] => [lat, ((i + (row % 2) / 2) / count) * TAU])
}).flat().filter(([lat]) => Math.abs(lat) < 1.36)

/** A disc: black on one side (-z), lime on the other (+z), with the notch that stops its turn. */
function flap(): THREE.BufferGeometry {
  const rim = Array.from({ length: 19 }, (_, i) => new THREE.Vector2(SIZE, 0).rotateAround(new THREE.Vector2(), -0.55 + (i / 18) * (TAU - 0.5)))
  const notch = new THREE.Vector2(SIZE * 0.76, 0).rotateAround(new THREE.Vector2(), -0.8)
  const disc = new THREE.ExtrudeGeometry(new THREE.Shape([...rim, notch]), { depth: 0.012, bevelEnabled: false })
  const black = new THREE.Color('#171b12'), lime = new THREE.Color('#d4f03c'), side = new THREE.Color('#5d6b22')
  return paint(disc.translate(0, 0, -0.006), (_, n, c) => { c.copy(n.z > 0.5 ? lime : n.z < -0.5 ? black : side) })
}

/** How far a point is outside the mark, below 0 on it. */
function outside(x: number, y: number): number {
  return Math.min(...MARK.map(([ax, ay, bx, by]) => {
    const dx = bx - ax, dy = by - ay
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)))
    return Math.hypot(x - ax - dx * t, y - ay - dy * t)
  })) - 0.125
}

/** VOTRYX: the flip-dot sign of a bus closed into a globe, on the arm of a desk globe. The globe turns, the tick stays, so the discs flip as they pass under it. */
export const vote: WorldBuilder = look => {
  const object = new THREE.Group()
  const globe = new THREE.Group()
  const board = matte('#0a0d08', 0.62)
  globe.add(new THREE.Mesh(new THREE.SphereGeometry(0.93, 96, 64), board))
  const count = PLACES.length
  // Each disc lies in its own ring and hangs on an axle through the board.
  const ring = turned([[SIZE + 0.0065, 0.012], [SIZE + 0.0115, 0.012], [SIZE + 0.0115, -0.03]], 16, 0).rotateX(Math.PI / 2)
  globe.add(swarm(ring, matte('#2f3820', 0.42, { metalness: 0.5 }), count, (i, m) => { stand(...PLACES[i], 0.955, m) }))
  const slant = new THREE.Vector3(1, 1, 0).normalize()
  const pins = join([1, -1].map(side => new THREE.BoxGeometry(0.014, 0.008, 0.012).translate(side * (SIZE + 0.003), 0, 0))).rotateZ(Math.PI / 4)
  globe.add(swarm(pins, metal('#c9c39a', 0.35), count, (i, m) => { stand(...PLACES[i], 0.966, m) }))
  const flaps = swarm(flap(), glowing(new THREE.MeshStandardMaterial({ roughness: 0.5, ...painted }), 0.32), count, () => undefined)
  roam(flaps, 1.1)
  globe.add(flaps)
  // Ends of the drum: a plate with the bolts that hold it.
  const plate = turned([[0, 1.0], [0.06, 1.0], [0.07, 0.985], [0.17, 0.975], [0.2, 0.955], [0.2, 0.9]], 56, 0.005)
  globe.add(new THREE.Mesh(poles(plate), matte('#262d1a', 0.38, { metalness: 0.6 })))
  globe.add(swarm(new THREE.CylinderGeometry(0.014, 0.014, 0.02, 6).rotateX(Math.PI / 2), metal('#c9c39a', 0.3), 12, (i, m) => { stand((i < 6 ? 1 : -1) * 1.435, (i / 6) * TAU, 0.982, m) }))
  object.add(globe)

  // The arm that holds the drum, with the scale on it and the rider that counts the round.
  const brass = metal('#c9b96a', 0.3), enamel = matte('#2c3a1c', 0.36)
  const reach = Math.PI / 2 + 0.09
  const bow = new THREE.Shape().absarc(0, 0, ARM + 0.045, -reach, reach, false).absarc(0, 0, ARM - 0.045, reach, -reach, true)
  object.add(new THREE.Mesh(new THREE.ExtrudeGeometry(bow, { depth: 0.07, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2, curveSegments: 90 }).translate(0, 0, -0.035), enamel))
  const strokes = 61
  object.add(swarm(new THREE.BoxGeometry(1, 1, 1), brass, strokes * 2, (i, m) => {
    const k = i % strokes, long = k % 10 === 0 ? 0.07 : k % 5 === 0 ? 0.05 : 0.026
    const a = (k / (strokes - 1) - 0.5) * 2.7
    m.makeRotationZ(a).setPosition(Math.cos(a) * (ARM + 0.04 - long / 2), Math.sin(a) * (ARM + 0.04 - long / 2), i < strokes ? 0.044 : -0.044).scale(new THREE.Vector3(long, k % 5 ? 0.0045 : 0.009, 0.004))
  }))
  const knob = join([
    new THREE.CylinderGeometry(0.03, 0.03, 0.3, 20).translate(0, 1.08, 0),
    gear(26, 0.0062, 0.07, 0).translate(0, ARM + 0.05, 0),
    turned([[0, ARM + 0.15], [0.05, ARM + 0.145], [0.06, ARM + 0.12], [0.06, ARM + 0.1]], 32, 0.004),
  ])
  object.add(new THREE.Mesh(poles(knob), brass))
  const rider = new THREE.Group()
  rider.add(new THREE.Mesh(box(0.13, 0.05, 0.12, 0.01).translate(ARM, 0, 0), brass))
  rider.add(new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.07, 4).rotateZ(Math.PI / 2).translate(ARM - 0.1, 0, 0), matte(look.accent, 0.4, { emissive: look.accent, emissiveIntensity: 0.5 })))
  object.add(rider)
  object.rotation.z = -0.2

  const front = at(...FRONT), up = new THREE.Vector3(0, 1, 0).addScaledVector(front, -front.y).normalize(), right = new THREE.Vector3().crossVectors(up, front)
  const p = new THREE.Vector3(), m = new THREE.Matrix4(), flip = new THREE.Matrix4()
  return {
    object,
    animate: (time, _, close) => {
      const round = (time % 11) / 11
      rider.rotation.z = (smooth(0, 0.86, round) - smooth(0.88, 1, round)) * 2.7 - 1.35
      // Far away the board stands still, so there is nothing to upload.
      if (!close) {return}
      const turn = time * look.spin * 0.5
      globe.rotation.y = turn
      // Now and then a new vote runs out from the mark as a ring.
      const wave = (time % 11) * 0.62
      PLACES.forEach(([lat, lon], i) => {
        at(lat, lon + turn, p)
        const away = Math.acos(Math.min(1, p.dot(front)))
        const marked = p.dot(front) > 0.2 ? smooth(0.035, -0.035, outside(p.dot(right), p.dot(up))) : 0
        const passed = smooth(0.17, 0.05, Math.abs(away - wave))
        const side = marked + passed - 2 * marked * passed
        stand(lat, lon, 0.967 + side * (1 - side) * 0.06, m).multiply(flip.makeRotationAxis(slant, Math.PI * (1 - side)))
        flaps.setMatrixAt(i, m)
      })
      flaps.instanceMatrix.needsUpdate = true
    },
  }
}

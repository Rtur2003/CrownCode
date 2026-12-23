import * as THREE from 'three'
import { canvasTexture } from '@/components/Scene3D/studio'
import { TAU, at, box, crafted, fbm, join, metal, painted, poles, relief, smooth, stand, swarm, turned, wire, type WorldBuilder } from './kit'

/** The 22 cards of the deck, 11 across and 2 down (scripts/generate-atlas-textures.py). */
const DECK = '/images/atlas/deck.webp'
const CARDS = 22
const CAROUSEL = 1.72
const CARD = [0.36, 0.54, 0.014] as const
/** Latitude of the pearl belts, and pearls in each. */
const BELT = 0.6
const PEARLS = 66

/** The front of card `i`, with its picture. */
function front(i: number): THREE.BufferGeometry {
  const plane = new THREE.PlaneGeometry(CARD[0] - 0.03, CARD[1] - 0.03).translate(0, 0, CARD[2] / 2 + 0.002)
  const uv = plane.getAttribute('uv')
  const column = i % 11, row = Math.floor(i / 11)
  for (let k = 0; k < uv.count; k++) {uv.setXY(k, (column + uv.getX(k)) / 11, (1 - row + uv.getY(k)) / 2)}
  return plane
}

function cardBack(): THREE.CanvasTexture {
  const { context: c, texture } = canvasTexture(192, 288, 8)
  c.fillStyle = '#1b0f0b'
  c.fillRect(0, 0, 192, 288)
  c.strokeStyle = '#d9a95a'
  c.lineWidth = 3
  c.strokeRect(9, 9, 174, 270)
  c.lineWidth = 1.5
  c.strokeRect(16, 16, 160, 256)
  c.translate(96, 144)
  for (let i = 0; i < 22; i++) {
    c.rotate(TAU / 22)
    c.beginPath()
    c.moveTo(0, -30)
    c.lineTo(i % 2 ? 4 : 2, -46)
    c.lineTo(0, i % 2 ? -74 : -58)
    c.lineTo(i % 2 ? -4 : -2, -46)
    c.closePath()
    c.stroke()
  }
  for (const r of [12, 24, 82]) {
    c.beginPath()
    c.arc(0, 0, r, 0, TAU)
    c.stroke()
  }
  return texture
}

/** Draws the upper half of a ball out into the narrow end of an egg, with everything that sits on it. */
function egg(object: THREE.Object3D): void {
  const p = new THREE.Vector3(), n = new THREE.Vector3(), old = new THREE.Vector3(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), turn = new THREE.Matrix4()
  // Moves the point and turns the normal with the surface.
  const draw = () => {
    if (p.y <= 0) {return}
    const slim = 1 - 0.13 * p.y * p.y, rise = 1 + 0.52 * p.y
    n.set(n.x / slim, (n.y + ((n.x * p.x + n.z * p.z) * 0.26 * p.y) / slim) / rise, n.z / slim).normalize()
    p.set(p.x * slim, p.y + 0.26 * p.y * p.y, p.z * slim)
  }
  object.traverse(part => {
    if (part instanceof THREE.InstancedMesh) {
      for (let i = 0; i < part.count; i++) {
        part.getMatrixAt(i, m)
        n.copy(old.copy(p.setFromMatrixPosition(m)).normalize())
        draw()
        part.setMatrixAt(i, m.setPosition(0, 0, 0).premultiply(turn.makeRotationFromQuaternion(q.setFromUnitVectors(old, n))).setPosition(p))
      }
    } else if (part instanceof THREE.Mesh) {
      const { position, normal } = (part.geometry as THREE.BufferGeometry).attributes
      for (let i = 0; i < position.count; i++) {
        p.fromBufferAttribute(position, i)
        n.fromBufferAttribute(normal, i)
        draw()
        position.setXYZ(i, p.x, p.y, p.z)
        normal.setXYZ(i, n.x, n.y, n.z)
      }
    }
  })
}

/** Crown Fortune: a jewelled egg inside a carousel of the real deck, with the day's moon. */
export const fortune: WorldBuilder = look => {
  const object = new THREE.Group()
  const globe = new THREE.Group()
  const gold = metal('#e8b45c', 0.24)

  // 22 segments, one per card, with a hollow in each and a gold rib between them.
  const segment = (p: THREE.Vector3) => ((Math.atan2(p.x, p.z) / TAU + 1) * CARDS) % CARDS
  globe.add(new THREE.Mesh(relief(52, {
    height: p => {
      const s = segment(p) % 1
      const flat = Math.sqrt(1 - p.y * p.y)
      return 0.93 + 0.035 * Math.sin(Math.PI * s) ** 0.7 * Math.min(1, flat * 1.6)
    },
    color: (p, _, __, c) => { c.set(Math.floor(segment(p)) % 2 ? '#1b1418' : '#a51420').multiplyScalar(0.9 + 0.2 * fbm(p.x * 9, p.y * 9, p.z * 9, 2)) },
  }), crafted(new THREE.MeshPhysicalMaterial({ roughness: 0.34, metalness: 0.62, clearcoat: 1, clearcoatRoughness: 0.07, ...painted }), {
    // Waves cut by a rose engine into the metal under the enamel. They fade out before they are finer than a pixel.
    relief: `
      float lat = asin(clamp(normalize(p).y, -1.0, 1.0)), lon = atan(p.x, p.z);
      float wave = lat * 88.0 + 2.1 * sin(lon * 44.0) * cos(lat);
      return sin(wave) * (1.0 - smoothstep(0.7, 2.0, fwidth(lat) * 88.0));`,
    depth: 0.0065,
  })))
  const ribs = Array.from({ length: CARDS }, (_, i) =>
    wire(Array.from({ length: 15 }, (__, k) => at(-1.36 + (k / 14) * 2.72, (i / CARDS) * TAU).multiplyScalar(0.945)), 0.011, false, 40, 6))
  const cap = turned([[0, 1.07], [0.03, 1.07], [0.045, 1.03], [0.045, 0.99], [0.14, 0.97], [0.16, 0.945], [0.25, 0.925], [0.26, 0.88]], 60, 0.008)
  globe.add(new THREE.Mesh(join([...ribs, poles(cap)]), gold))
  // Rays and studs, larger toward the equator.
  const ray = new THREE.OctahedronGeometry(0.05).scale(0.42, 2.1, 0.34)
  globe.add(swarm(ray, new THREE.MeshStandardMaterial({ color: '#f0c878', roughness: 0.42, metalness: 0.7, flatShading: true }), CARDS, (i, m) => { stand(0, ((i + 0.5) / CARDS) * TAU, 0.972, m) }))
  // Two belts of pearls between gold wires, and a stud in each field above and below them.
  const belts = [BELT, -BELT].flatMap(lat => [-0.052, 0.052].map(off =>
    new THREE.TorusGeometry(Math.cos(lat + off) * 0.972, 0.011, 6, 120).rotateX(Math.PI / 2).translate(0, Math.sin(lat + off) * 0.972, 0)))
  globe.add(new THREE.Mesh(join(belts), gold))
  globe.add(swarm(new THREE.SphereGeometry(0.03, 14, 10), new THREE.MeshPhysicalMaterial({ color: '#f3e8d8', roughness: 0.28, sheen: 1, sheenColor: '#ffd9c9', sheenRoughness: 0.4 }), PEARLS * 2, (i, m) => {
    stand(i % 2 ? BELT : -BELT, (Math.floor(i / 2) / PEARLS) * TAU, 0.975, m)
  }))
  // The ruby fields carry studs, the black ones a vine in gold wire with a leaf at every bend.
  globe.add(swarm(new THREE.SphereGeometry(0.017, 12, 8), gold, CARDS * 2, (i, m) => {
    const lat = [-0.95, -0.3, 0.3, 0.95][i % 4]
    stand(lat, ((Math.floor(i / 4) * 2 + 0.5) / CARDS) * TAU, 0.966, m)
  }))
  const BEND = 0.17
  const sway = (lat: number) => 0.062 * Math.cos((lat / BEND) * Math.PI)
  const fields = Array.from({ length: CARDS / 2 }, (_, i) => ((i * 2 + 1.5) / CARDS) * TAU)
  const stretches = [[-0.49, -0.1], [0.1, 0.49], [0.71, 1.17], [-1.17, -0.71]]
  globe.add(new THREE.Mesh(join(fields.flatMap(lon => stretches.map(([from, to]) =>
    wire(Array.from({ length: 13 }, (_, k) => {
      const lat = from + (k / 12) * (to - from)
      return at(lat, lon + sway(lat)).multiplyScalar(0.967)
    }), 0.0058, false, 34, 5)))), gold))
  const bends = stretches.flatMap(([from, to]) => Array.from({ length: 21 }, (_, k) => (k - 10) * BEND).filter(lat => lat > from + 0.03 && lat < to - 0.03))
  const turn = new THREE.Matrix4()
  globe.add(swarm(new THREE.SphereGeometry(0.03, 10, 6).scale(0.42, 1, 0.3).translate(0, 0.03, 0), gold, fields.length * bends.length, (i, m) => {
    const lat = bends[i % bends.length]
    const side = sway(lat) > 0 ? 1 : -1
    stand(lat, fields[Math.floor(i / bends.length)] + sway(lat), 0.968, m).multiply(turn.makeRotationZ(side * 0.95))
  }))
  egg(globe)
  object.add(globe)

  const carousel = new THREE.Group()
  const deck = new THREE.TextureLoader().load(DECK)
  deck.colorSpace = THREE.SRGBColorSpace
  deck.anisotropy = 4
  const tilt = new THREE.Matrix4().makeRotationX(-0.5)
  const seat = (i: number, m: THREE.Matrix4) => stand(0, (i / CARDS) * TAU, CAROUSEL, m).multiply(tilt)
  const matrix = new THREE.Matrix4()
  const fronts = Array.from({ length: CARDS }, (_, i) => front(i).applyMatrix4(seat(i, matrix)))
  carousel.add(new THREE.Mesh(join(fronts, true), new THREE.MeshStandardMaterial({ map: deck, roughness: 0.55, emissive: '#ffffff', emissiveMap: deck, emissiveIntensity: 0.24 })))
  carousel.add(swarm(box(...CARD, 0.006), gold, CARDS, seat))
  const back = new THREE.PlaneGeometry(CARD[0] - 0.03, CARD[1] - 0.03).rotateY(Math.PI).translate(0, 0, -CARD[2] / 2 - 0.002)
  carousel.add(swarm(back, new THREE.MeshStandardMaterial({ map: cardBack(), roughness: 0.5 }), CARDS, seat))
  const rim = turned([[CAROUSEL - 0.17, -0.3], [CAROUSEL - 0.17, -0.265], [CAROUSEL - 0.05, -0.265], [CAROUSEL - 0.05, -0.3], [CAROUSEL - 0.17, -0.3]], 180, 0.006)
  carousel.add(new THREE.Mesh(rim, gold))
  carousel.add(swarm(new THREE.SphereGeometry(0.022, 12, 8), gold, CARDS, (i, m) => { stand(0, ((i + 0.5) / CARDS) * TAU, CAROUSEL - 0.11, m).setPosition(new THREE.Vector3().setFromMatrixPosition(m).setY(-0.255)) }))
  const tray = new THREE.Group()
  tray.rotation.set(-0.26, 0, 0.1)
  tray.add(carousel)
  object.add(tray)

  // The moon of the day.
  const moon = new THREE.Mesh(relief(44, {
    height: p => {
      let h = 0.16
      for (const [x, y, z, r] of CRATERS) {
        const d = Math.hypot(p.x - x, p.y - y, p.z - z) / r
        // A flat floor, a steep wall and a rim that falls off outside.
        if (d < 1.5) {h += r * 0.0085 * (d < 1 ? smooth(0.55, 1, d) * 1.5 - 1 : 0.5 * smooth(1.5, 1, d))}
      }
      return h + 0.0016 * fbm(p.x * 7, p.y * 7, p.z * 7, 3)
    },
    color: (p, _, hollow, c) => { c.set('#ded3bd').multiplyScalar(0.5 + 0.5 * smooth(0.36, 0.56, fbm(p.x * 2.2 + 4, p.y * 2.2, p.z * 2.2, 4)) - Math.max(-0.3, hollow * 110)) },
  }), new THREE.MeshStandardMaterial({ roughness: 0.95, ...painted }))
  object.add(moon)

  return {
    object,
    animate: time => {
      globe.rotation.y = time * look.spin
      carousel.rotation.y = -time * 0.07
      const a = 0.9 + time * 0.09
      moon.position.set(Math.sin(a) * 1.5, 0.86 + Math.cos(a) * 0.16, Math.cos(a) * 1.1)
      moon.rotation.y = a
    },
  }
}

const CRATERS = Array.from({ length: 90 }, (_, i) => {
  const p = at(Math.asin(1 - (2 * (i + 0.5)) / 90), i * 2.399963 + Math.sin(i * 7.3))
  return [p.x, p.y, p.z, 0.09 + 0.36 * Math.abs(Math.sin(i * 12.9)) ** 9] as const
})

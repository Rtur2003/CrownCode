import * as THREE from 'three'
import { TAU, crafted, join, matte, metal, noise, paint, painted, poles, seeded, smooth, stand, swarm, turned, type WorldBuilder } from './kit'

const DEPTH = 0.022
const HEIGHT = 0.3
/** Angle between two rows. Less than the height of a comment, so every row covers the top of the next one. */
const ROW_STEP = 0.19
const LEAN = 0.19

/** A speech bubble with its tail, bent to the globe. Its lower edge is worn pale, as on an old scale. */
function bubble(width: number): THREE.BufferGeometry {
  const w = width / 2, h = HEIGHT / 2, r = 0.074
  const s = new THREE.Shape()
  s.moveTo(-w + r, -h)
  s.quadraticCurveTo(-w + r * 0.8, -h - 0.03, -w + r * 0.45, -h - 0.05)
  s.quadraticCurveTo(-w + r + 0.05, -h - 0.035, -w + r + 0.075, -h)
  s.lineTo(w - r, -h)
  s.absarc(w - r, -h + r, r, -Math.PI / 2, 0, false)
  s.absarc(w - r, h - r, r, 0, Math.PI / 2, false)
  s.absarc(-w + r, h - r, r, Math.PI / 2, Math.PI, false)
  s.absarc(-w + r, -h + r, r, Math.PI, Math.PI * 1.5, false)
  const plate = new THREE.ExtrudeGeometry(s, { depth: DEPTH, bevelEnabled: true, bevelThickness: 0.009, bevelSize: 0.009, bevelSegments: 2, curveSegments: 6 })
  const horn = new THREE.Color('#ffffff'), worn = new THREE.Color(2.1, 2.6, 2.4), root = new THREE.Color('#4a3a38')
  return paint(plate, (p, n, c) => { c.copy(horn).lerp(root, smooth(-0.02, 0.12, p.y)).lerp(worn, smooth(-0.122, -0.162, p.y) * (n.z > 0.9 ? 0.5 : 0.85)) })
}

const stroke = (x: number, y: number, length: number, height = 0.014) =>
  new THREE.BoxGeometry(length, height, 0.012).translate(x + length / 2, y, DEPTH + 0.011)

/** What a comment shows: writing, a face beside it, a moment in the video, or only a heart. Drawn on the part that no other row covers. */
const KINDS: { width: number; often: number; marks: () => THREE.BufferGeometry[] }[] = [
  { width: 0.38, often: 0.4, marks: () => [stroke(-0.14, -0.012, 0.27), stroke(-0.14, -0.05, 0.24), stroke(-0.14, -0.088, 0.13)] },
  { width: 0.38, often: 0.72, marks: () => [
    new THREE.CylinderGeometry(0.043, 0.043, 0.014, 22).rotateX(Math.PI / 2).translate(-0.108, -0.048, DEPTH + 0.012),
    stroke(-0.044, -0.028, 0.18), stroke(-0.044, -0.068, 0.11),
  ] },
  { width: 0.33, often: 0.9, marks: () => [
    new THREE.CylinderGeometry(0.042, 0.042, 0.014, 3).rotateX(Math.PI / 2).rotateZ(-Math.PI / 2).translate(-0.082, -0.048, DEPTH + 0.012),
    stroke(-0.022, -0.048, 0.145, 0.009), new THREE.CylinderGeometry(0.015, 0.015, 0.016, 14).rotateX(Math.PI / 2).translate(0.038, -0.048, DEPTH + 0.012),
  ] },
  { width: 0.23, often: 1, marks: () => {
    const heart = new THREE.Shape()
    heart.moveTo(0, -0.042)
    heart.bezierCurveTo(-0.075, 0.012, -0.034, 0.056, 0, 0.022)
    heart.bezierCurveTo(0.034, 0.056, 0.075, 0.012, 0, -0.042)
    return [new THREE.ExtrudeGeometry(heart, { depth: 0.014, bevelEnabled: false, curveSegments: 8 }).scale(1.2, 1.2, 1).translate(0, -0.045, DEPTH + 0.004)]
  } },
]
const kindOf = (chance: number) => KINDS.findIndex(kind => chance < kind.often)

/** Bends a flat part around the globe and curls its lower edge up. */
function laid(part: THREE.BufferGeometry): THREE.BufferGeometry {
  const position = part.getAttribute('position')
  for (let i = 0; i < position.count; i++) {
    const below = Math.max(0, -0.03 - position.getY(i))
    position.setZ(i, position.getZ(i) - position.getX(i) ** 2 / 1.9 + below ** 2 * 1.5)
  }
  return part
}

interface Comment { lat: number; lon: number; phase: number; lift: number; pinned: boolean }

/** Crown Commend: comments grown over a globe like the scales of a pangolin, with the pinned ones in cream. */
export const commend: WorldBuilder = look => {
  const object = new THREE.Group()
  const globe = new THREE.Group()
  globe.add(new THREE.Mesh(new THREE.SphereGeometry(0.89, 64, 40), matte('#1a0706', 0.95)))

  const rand = seeded(18)
  const placed: Comment[][] = KINDS.map(() => [])
  for (let row = 0; row < 15; row++) {
    const lat = -1.32 + row * ROW_STEP
    const room = TAU * Math.cos(lat) * 0.95
    // Picks comments until the row is full, then shares out what is left as gaps.
    const picked: number[] = []
    let used = 0
    for (;;) {
      const kind = kindOf(rand())
      if (used + KINDS[kind].width + 0.012 > room) {break}
      picked.push(kind)
      used += KINDS[kind].width + 0.012
    }
    const share = picked.length ? (room - used) / picked.length : 0
    let x = noise(row * 7.7, 2, 3) * room
    picked.forEach((kind, k) => {
      const step = KINDS[kind].width + 0.012 + share
      placed[kind].push({
        lat, lon: ((x + step / 2) / room) * TAU, phase: noise(k * 2.3, row, 7) * TAU, lift: noise(k * 0.9, row * 0.8, 3),
        pinned: (k * 7 + row * 4) % 17 === 0,
      })
      x += step
    })
  }

  // Horn: a smooth coat over the fine lines it grew in.
  const horn = crafted(new THREE.MeshPhysicalMaterial({ roughness: 0.42, clearcoat: 0.7, clearcoatRoughness: 0.24, ...painted }), {
    relief: 'float line = p.x * 210.0 + 5.0 * cloud(p * 14.0); return sin(line) * (1.0 - smoothstep(0.7, 2.2, fwidth(line)));',
    depth: 0.00032,
  })
  const ink = matte('#ffffff', 0.55)
  const reds = ['#7d2219', '#a4331f', '#5c1511', '#8f2a1c', '#b8472a', '#6b2417']
  const m = new THREE.Matrix4(), tip = new THREE.Matrix4()
  const seat = (c: Comment, rise: number, out: THREE.Matrix4) =>
    stand(c.lat, c.lon, 0.915 + c.lift * 0.018 + rise * 0.02, out).multiply(tip.makeRotationX(-LEAN - rise * 0.3))
  const sets = KINDS.map(({ width, marks }, kind) => {
    const comments = placed[kind]
    const plates = swarm(laid(bubble(width)), horn, comments.length, (i, out, c) => {
      seat(comments[i], 0, out)
      c.set(comments[i].pinned ? '#e9d3b0' : reds[Math.floor(comments[i].phase * 5) % reds.length])
    }, true)
    const signs = swarm(laid(paint(join(marks()), '#ffffff')), ink, comments.length, (i, out, c) => {
      seat(comments[i], 0, out)
      c.set(comments[i].pinned ? '#7d2219' : '#f0b48f')
    }, true)
    globe.add(plates, signs)
    return { comments, plates, signs }
  })
  // The stud that holds the top row.
  globe.add(new THREE.Mesh(poles(turned([[0, 1.075], [0.05, 1.068], [0.09, 1.045], [0.105, 1.01], [0.16, 1.0], [0.175, 0.985], [0.175, 0.9]], 56, 0.012)), metal('#d9a25c', 0.3)))
  object.add(globe)

  return {
    object,
    animate: (time, focus) => {
      globe.rotation.y = time * look.spin * 0.6
      if (focus <= 0) {return}
      // A breath runs over the globe and raises the scales, row by row.
      for (const { comments, plates, signs } of sets) {
        comments.forEach((comment, i) => {
          const wave = Math.max(0, Math.sin(time * 0.8 - comment.lat * 2.4 + Math.cos(comment.lon) * 0.8)) ** 6
          seat(comment, wave * (0.7 + 0.3 * comment.lift) * focus, m)
          plates.setMatrixAt(i, m)
          signs.setMatrixAt(i, m)
        })
        plates.instanceMatrix.needsUpdate = true
        signs.instanceMatrix.needsUpdate = true
      }
    },
  }
}

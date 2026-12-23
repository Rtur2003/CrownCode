import * as THREE from 'three'
import { canvasTexture } from '@/components/Scene3D/studio'
import { TAU, box, fbm, join, matte, metal, noise, paint, painted, poles, seeded, smooth, spun, turned, type WorldBuilder } from './kit'

const REELS = 6
const HUB = 0.17

/** A flange: a thin plate with three windows, as on a tape reel. */
function flange(radius: number, thickness: number): THREE.BufferGeometry {
  const shape = new THREE.Shape().absarc(0, 0, radius, 0, TAU, false)
  shape.holes.push(new THREE.Path().absarc(0, 0, HUB * 0.45, 0, TAU, true))
  // Windows with round ends, so the tape under the plate shows.
  const from = HUB + 0.07, to = radius - 0.1
  if (to - from > 0.1) {
    const middle = (from + to) / 2, end = (to - from) / 2
    const half = 0.86 - end / middle
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU
      const hole = new THREE.Path()
      hole.absarc(0, 0, to, a - half, a + half, false)
      hole.absarc(Math.cos(a + half) * middle, Math.sin(a + half) * middle, end, a + half, a + half + Math.PI, false)
      hole.absarc(0, 0, from, a + half, a - half, true)
      hole.absarc(Math.cos(a - half) * middle, Math.sin(a - half) * middle, end, a - half + Math.PI, a - half + TAU, false)
      hole.closePath()
      shape.holes.push(hole)
    }
  }
  return new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 1, curveSegments: 40 })
    .rotateX(-Math.PI / 2)
}

/** Tape edge with the recording drawn on it, a different one for each reel. */
function waveform(reel: number, tape: string, ink: string): THREE.CanvasTexture {
  const { context, texture } = canvasTexture(2048, 64, 8)
  context.fillStyle = tape
  context.fillRect(0, 0, 2048, 64)
  const rand = seeded(reel * 97 + 3)
  for (let y = 0; y < 64; y += 1) {
    context.fillStyle = `rgba(0,0,0,${0.1 + rand() * 0.2})`
    context.fillRect(0, y, 2048, 1)
  }
  context.fillStyle = ink
  for (let x = 0; x < 2048; x += 6) {
    const a = (x / 2048) * TAU
    const phrase = Math.max(0, fbm(Math.sin(a) * 2.4 + reel * 5, reel * 1.7, Math.cos(a) * 2.4, 3) - 0.34) * 2.6
    const h = Math.min(52, 3 + phrase * 58 * (0.3 + 0.7 * noise(Math.sin(a) * 40, reel, Math.cos(a) * 40)))
    context.fillRect(x, 32 - h / 2, 3, h)
  }
  texture.wrapS = THREE.RepeatWrapping
  return texture
}

/** ML Toolkit: a globe of tape reels, one recording on each, all on one spindle. */
export const ml: WorldBuilder = look => {
  const object = new THREE.Group()
  // Leans away from the visitor, so the recordings on the tape can be seen.
  object.rotation.x = -0.48
  const finishes = [spun('#d2a45c', 0.36), spun('#8a5a30', 0.42), spun('#c4bdb0', 0.3)]
  const steel = metal('#d9d3c6', 0.26)
  const wrapped = matte('#ffffff', 0.42, painted)
  const oxide = new THREE.Color('#6b3318'), worn = new THREE.Color('#c07a48')
  const reels: { group: THREE.Group; speed: number }[] = []
  const rand = seeded(12)
  const pitch = 1.9 / REELS
  for (let i = 0; i < REELS; i++) {
    const y = -0.95 + pitch * (i + 0.5)
    const edge = Math.sqrt(1 - Math.min(0.94, Math.abs(y) + pitch * 0.28) ** 2)
    const group = new THREE.Group()
    group.position.y = y
    const lower = flange(edge, 0.012).translate(0, -pitch * 0.46, 0)
    group.add(new THREE.Mesh(join([lower.clone().translate(0, pitch * 0.92 - 0.024, 0), lower], true), finishes[[0, 2, 1, 2, 0, 2][i]]))
    // The hub is held to its plates by three screws on each side.
    const collar = turned([[0, pitch * 0.46], [HUB * 0.5, pitch * 0.46], [HUB * 0.5, pitch * 0.46 + 0.01], [0, pitch * 0.46 + 0.01]], 28, 0.002)
    const screws = [0, 1, 2].map(k => new THREE.CylinderGeometry(0.019, 0.019, 0.012, 14).translate(HUB * 1.08, pitch * 0.46 - 0.003, 0).rotateY((k / 3) * TAU + Math.PI / 3))
    group.add(new THREE.Mesh(poles(join([collar, ...screws])), steel))
    const wound = edge * (0.92 + rand() * 0.04)
    const half = pitch * 0.46 - 0.026
    const tape = new THREE.CylinderGeometry(wound, wound, half * 2, 96, 1, true)
    group.add(new THREE.Mesh(tape, new THREE.MeshStandardMaterial({ map: waveform(i, i % 2 ? '#3a2212' : '#24160d', i % 4 === 2 ? '#f5e2bd' : look.accent), roughness: 0.42, metalness: 0.1 })))
    // The two sides of the wound tape, and the paper label that says what is on the reel.
    const a = rand() * TAU
    const label = box(0.16, pitch * 0.42, 0.012, 0.004).rotateY(a).translate(Math.sin(a) * wound, 0, Math.cos(a) * wound)
    // Wound tape is never quite even: its side shows rings where the machine stopped or ran faster.
    const packs = poles(paint(new THREE.RingGeometry(HUB, wound, 72, 26).rotateX(-Math.PI / 2).translate(0, half, 0), (p, _, c) => {
      c.copy(oxide).lerp(worn, noise(Math.hypot(p.x, p.z) * 34, i * 5.3, 0.5) ** 2)
    }))
    const notes = [0.09, 0.115, 0.06].map((length, line) => new THREE.BoxGeometry(length, pitch * 0.035, 0.002).translate(length / 2 - 0.062, pitch * (0.1 - line * 0.1), 0.0068).rotateY(a).translate(Math.sin(a) * wound, 0, Math.cos(a) * wound))
    group.add(new THREE.Mesh(join([packs, paint(label, i % 2 ? '#efe0c2' : '#d9774a'), ...notes.map(note => paint(note, '#3a2418'))]), wrapped))
    object.add(group)
    reels.push({ group, speed: (i % 2 ? -1 : 1) * (0.6 + rand() * 0.9) })
  }

  const cap = turned([[0, 1.12], [0.045, 1.12], [0.06, 1.08], [0.06, 0.99], [0.19, 0.985], [0.2, 0.93], [0, 0.93]], 48, 0.008)
  const lugs = [0, 1, 2].map(i => box(0.03, 0.05, 0.12, 0.006).translate(0, 1, 0.1).rotateY((i / 3) * TAU))
  object.add(new THREE.Mesh(poles(join([cap, ...lugs])), metal('#c79a55', 0.34)))

  // Tape on its way from the second reel to the last but one.
  const steps = 260
  const positions = new Float32Array((steps + 1) * 6), index: number[] = []
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const a = t * TAU * 1.5 + 0.4
    // It leaves its reel level, passes the wider ones outside and comes in level again.
    const y = pitch * 1.5 * (1 - 2 * smooth(0.16, 0.84, t))
    const flat = 0.76 + 0.47 * smooth(0, 0.24, t) * smooth(1, 0.76, t)
    const x = Math.sin(a) * flat, z = Math.cos(a) * flat
    positions.set([x, y + 0.055, z, x * 1.004, y - 0.055, z * 1.004], i * 6)
    if (i < steps) {
      const k = i * 2
      index.push(k, k + 1, k + 3, k, k + 3, k + 2)
    }
  }
  const ribbon = new THREE.BufferGeometry()
  ribbon.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  ribbon.setIndex(index)
  ribbon.computeVertexNormals()
  object.add(new THREE.Mesh(ribbon, new THREE.MeshStandardMaterial({ color: '#8a5228', roughness: 0.26, metalness: 0.5, side: THREE.DoubleSide })))

  return {
    object,
    animate: time => {
      for (const { group, speed } of reels) {group.rotation.y = time * look.spin * speed * 1.6}
    },
  }
}

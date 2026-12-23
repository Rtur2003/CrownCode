import * as THREE from 'three'
import { canvasTexture, fontFamily } from '@/components/Scene3D/studio'
import { TAU, box, fbm, glowing, join, matte, metal, noise, painted, poles, seeded, stand, swarm, turned, wire, type WorldBuilder } from './kit'

const TRACKS = 27
const AROUND = 220
const TOP = 1.24
/** The record: inner edge, where the label ends, outer edge, half thickness. */
const DISC = [1.14, 1.52, 2.16, 0.018] as const
/** Where the arm stands: how far out, and at which longitude. */
const ARM = 2.34
/** The platter: where the record ends, and the edge with the dots that show its speed. */
const PLATTER = [2.2, 2.38] as const
const ARM_AT = 0.95

/** Loudness of a track at a longitude, 0 to 1. */
function sound(track: number, lon: number): number {
  const x = Math.sin(lon), z = Math.cos(lon)
  const phrase = fbm(x * 1.7 + 4, track * 0.21, z * 1.7 + 9, 3)
  // Close enough from one track to the next that the swings line up, as they do in a real cut.
  const beat = noise(x * 9, track * 0.42, z * 9)
  return Math.max(0, Math.min(1, (phrase - 0.36) * 2.4)) * (0.35 + 0.65 * beat)
}

/** Points along the tracks: `across` lists [position across the track 0..1, height of the crest 0..1]. */
function grooves(across: [number, number][], lift: number, color: (loud: number, crest: number, out: THREE.Color) => void): THREE.BufferGeometry {
  const rows = TRACKS * across.length
  const positions = new Float32Array(rows * AROUND * 3)
  const colors = new Float32Array(rows * AROUND * 3)
  const index: number[] = []
  const c = new THREE.Color()
  for (let row = 0; row < rows; row++) {
    const track = Math.floor(row / across.length)
    const [t, crest] = across[row % across.length]
    const lat = -TOP + ((track + t) / TRACKS) * TOP * 2
    for (let i = 0; i < AROUND; i++) {
      const lon = (i / AROUND) * TAU
      const loud = sound(track, lon)
      const r = 0.93 + crest * (0.016 + 0.175 * loud * Math.cos(lat)) + lift
      const k = (row * AROUND + i) * 3
      positions.set([Math.cos(lat) * Math.sin(lon) * r, Math.sin(lat) * r, Math.cos(lat) * Math.cos(lon) * r], k)
      color(loud, crest, c)
      c.toArray(colors, k)
      const strip = across.length < 3 && row % across.length === across.length - 1
      if (row < rows - 1 && !strip) {
        const next = (i + 1) % AROUND
        const a = row * AROUND + i, b = row * AROUND + next
        index.push(a, b, b + AROUND, a, b + AROUND, a + AROUND)
      }
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  return geometry
}

/** Fine grooves with a few smooth gaps between songs, drawn once along the radius. */
function vinyl(): { height: THREE.CanvasTexture; color: THREE.CanvasTexture } {
  const height = canvasTexture(4, 1024, 6)
  const color = canvasTexture(4, 1024, 6)
  height.texture.colorSpace = THREE.NoColorSpace
  const rand = seeded(5)
  const gaps = [0.18, 0.31, 0.5, 0.66, 0.84]
  for (let y = 0; y < 1024; y++) {
    const gap = gaps.some(g => Math.abs(y / 1024 - g) < 0.009)
    const h = gap ? 150 : 70 + 150 * rand()
    height.context.fillStyle = `rgb(${h},${h},${h})`
    height.context.fillRect(0, y, 4, 1)
    const l = gap ? 74 : 15 + rand() * 9
    color.context.fillStyle = `rgb(${l * 1.15},${l * 0.95},${l * 0.82})`
    color.context.fillRect(0, y, 4, 1)
  }
  return { height: height.texture, color: color.texture }
}

/** The paper label, printed around the middle of the record. */
function label(paper: string, accent: string): THREE.CanvasTexture {
  const { context: c, texture } = canvasTexture(4096, 188, 8)
  c.fillStyle = paper
  c.fillRect(0, 0, 4096, 188)
  // The outline of the record runs the other way around than the writing.
  c.translate(4096, 0)
  c.scale(-1, 1)
  c.fillStyle = accent
  c.fillRect(0, 10, 4096, 3)
  c.fillRect(0, 176, 4096, 5)
  c.textBaseline = 'middle'
  c.textAlign = 'center'
  for (let i = 0; i < 2; i++) {
    const x = 1024 + i * 2048
    c.fillStyle = '#f6e6c6'
    c.font = `600 128px ${fontFamily('heading')}`
    c.fillText('AURIS', x, 100)
    c.font = `500 34px ${fontFamily('heading')}`
    c.fillText(i ? 'SIDE B' : 'SIDE A', x - 560, 64)
    c.fillText('33⅓ RPM', x - 560, 122)
    c.fillText('STEREO', x + 560, 64)
    c.fillText('CROWNCODE', x + 560, 122)
    c.fillStyle = accent
    for (const side of [-820, 820]) {
      c.beginPath()
      c.arc(x + side, 94, 13, 0, TAU)
      c.fill()
    }
  }
  return texture
}

/** AURIS: a black lacquer globe cut like a master disc, in the middle of the record it was pressed for. */
export const auris: WorldBuilder = look => {
  const object = new THREE.Group()
  const globe = new THREE.Group()
  const base = new THREE.Color(look.base), mid = new THREE.Color(look.mid), accent = new THREE.Color(look.accent)

  globe.add(new THREE.Mesh(
    grooves([[0, 0], [0.3, 0.32], [0.5, 1], [0.7, 0.32]], 0, (loud, crest, c) => c.copy(base).lerp(mid, crest * (0.25 + 0.75 * loud))),
    matte('#ffffff', 0.34, painted),
  ))
  const copper = glowing(new THREE.MeshStandardMaterial({ metalness: 0.85, roughness: 0.3, side: THREE.DoubleSide, ...painted }), 0.9)
  globe.add(new THREE.Mesh(grooves([[0.4, 0.94], [0.6, 0.94]], 0.006, (loud, _, c) => c.copy(mid).lerp(accent, Math.min(1, 0.2 + 1.5 * loud))), copper))
  const cap = turned([[0, 0.93], [0.05, 0.93], [0.055, 0.91], [0.2, 0.905], [0.21, 0.89], [0.315, 0.885], [0.33, 0.84]], 72, 0.006)
  globe.add(new THREE.Mesh(poles(cap), metal(look.accent, 0.36)))
  object.add(globe)

  // The record and its arm share one tilt, so the stylus stays on the grooves.
  const deck = new THREE.Group()
  deck.rotation.set(-0.24, 0, -0.1)
  const { height, color } = vinyl()
  const [inner, print, outer, half] = DISC
  const face = new THREE.MeshPhysicalMaterial({ map: color, bumpMap: height, bumpScale: 0.5, roughness: 0.27, specularIntensity: 0.9, anisotropy: 0.95, side: THREE.DoubleSide })
  const disc = new THREE.Group()
  const record = new THREE.LatheGeometry([new THREE.Vector2(print, half), new THREE.Vector2(outer, half)], 180)
  // The light runs along the groove, so every point needs the exact direction of it.
  const spots = record.getAttribute('position')
  const tangents = Array.from({ length: spots.count }, (_, i) => {
    const r = Math.hypot(spots.getX(i), spots.getZ(i))
    return [spots.getZ(i) / r, 0, -spots.getX(i) / r, 1]
  }).flat()
  record.setAttribute('tangent', new THREE.Float32BufferAttribute(tangents, 4))
  disc.add(new THREE.Mesh(record, face))
  disc.add(new THREE.Mesh(new THREE.LatheGeometry([new THREE.Vector2(inner, half + 0.003), new THREE.Vector2(print, half + 0.003)], 180), new THREE.MeshStandardMaterial({ map: label('#8e3f1b', '#f0b36a'), roughness: 0.7, side: THREE.DoubleSide })))
  const rim = metal(look.accent, 0.3)
  disc.add(new THREE.Mesh(turned([[outer, -half], [outer + 0.02, -half], [outer + 0.02, half], [outer, half]], 220, 0.005), matte('#120e0b', 0.4)))
  disc.add(new THREE.Mesh(turned([[inner + 0.03, half + 0.01], [inner, half + 0.01], [inner, -half - 0.004], [inner + 0.03, -half - 0.004]], 180, 0.005), rim))
  deck.add(disc)

  const arm = new THREE.Group()
  const brass = metal('#d8b277', 0.26)
  const dark = matte('#17120f', 0.45)
  arm.add(new THREE.Mesh(turned([[0, -0.05], [0.1, -0.05], [0.1, 0.05], [0.07, 0.06], [0.05, 0.15], [0, 0.15]], 40, 0.008), dark))
  const weight = new THREE.CylinderGeometry(0.045, 0.045, 0.08, 28).rotateZ(Math.PI / 2).translate(0.15, 0.12, 0)
  const band = turned([[0.104, -0.012], [0.112, -0.012], [0.112, 0.012], [0.104, 0.012]], 40, 0.003)
  arm.add(new THREE.Mesh(join([weight, band, wire([new THREE.Vector3(0.16, 0.12, 0), new THREE.Vector3(0, 0.12, 0), new THREE.Vector3(-0.22, 0.12, 0.02), new THREE.Vector3(-0.44, 0.1, 0.1), new THREE.Vector3(-0.56, 0.07, 0.17)], 0.011, false, 40, 10)]), brass))
  // The headshell, the ivory cartridge under it with its stylus, and the lift for a finger.
  const head = new THREE.Group()
  head.add(new THREE.Mesh(join([box(0.17, 0.016, 0.07, 0.005), wire([new THREE.Vector3(-0.02, 0.004, 0.03), new THREE.Vector3(-0.03, 0.01, 0.075), new THREE.Vector3(-0.06, 0.03, 0.1)], 0.005, false, 14, 6)]), brass))
  head.add(new THREE.Mesh(join([box(0.1, 0.05, 0.05, 0.007).translate(-0.02, -0.032, 0), new THREE.CylinderGeometry(0.004, 0.002, 0.05, 6).rotateZ(-0.9).translate(-0.075, -0.062, 0)]), matte('#e6d3ae', 0.38)))
  head.position.set(-0.61, 0.075, 0.2)
  head.rotation.y = 0.32
  arm.add(head)
  const post = at0(ARM_AT)
  arm.position.set(post.x, -0.02, post.z)
  arm.scale.setScalar(1.35)
  deck.add(arm)
  const [from, to] = PLATTER
  deck.add(new THREE.Mesh(turned([[from, -0.05], [from, 0.004], [from + 0.05, 0.004], [to, -0.06], [to, -0.1], [from, -0.1]], 200, 0.006), metal('#6d4a2c', 0.38)))
  const slope = Math.atan2(0.064, to - from - 0.05)
  const lean = new THREE.Matrix4().makeRotationX(slope - Math.PI / 2)
  const dots = swarm(new THREE.CylinderGeometry(0.0125, 0.0125, 0.012, 10).rotateX(Math.PI / 2), brass, 180 * 2, (i, m) => {
    const row = i % 2, a = ((Math.floor(i / 2) + row / 2) / 180) * TAU
    const r = from + 0.082 + row * 0.052
    stand(0, a, r, m).multiply(lean).setPosition(Math.sin(a) * r, 0.004 - (r - from - 0.05) * Math.tan(slope), Math.cos(a) * r)
  })
  const platter = new THREE.Group()
  platter.add(dots)
  deck.add(platter)
  object.add(deck)

  return {
    object,
    animate: time => {
      globe.rotation.y = time * look.spin
      disc.rotation.y = -time * 0.5
      platter.rotation.y = -time * 0.5
      arm.rotation.y = ARM_AT - Math.PI / 2 + 0.36 + Math.sin(time * 0.21) * 0.05
    },
  }
}

const matrix = new THREE.Matrix4()
const at0 = (lon: number) => new THREE.Vector3().setFromMatrixPosition(stand(0, lon, ARM, matrix))

import * as THREE from 'three'
import { canvasTexture, fontFamily } from '@/components/Scene3D/studio'
import { TAU, at, join, matte, metal, poles, seeded, turned, wire, type WorldBuilder } from './kit'

const DEEP = 0.05
/** The lines from the top down: how tall their type is, which text they carry, and whether a brass rule follows. */
const ROWS: { tall: number; line: number; rule?: boolean }[] = [
  { tall: 0.07, line: 3 }, { tall: 0.07, line: 6 }, { tall: 0.07, line: 1 }, { tall: 0.13, line: 7, rule: true },
  { tall: 0.09, line: 2 }, { tall: 0.09, line: 0 }, { tall: 0.24, line: 4, rule: true },
  { tall: 0.075, line: 5 }, { tall: 0.075, line: 1 }, { tall: 0.13, line: 3 }, { tall: 0.075, line: 2, rule: true },
  { tall: 0.19, line: 6 }, { tall: 0.09, line: 5, rule: true },
  { tall: 0.075, line: 0 }, { tall: 0.13, line: 4 }, { tall: 0.07, line: 7, rule: true }, { tall: 0.09, line: 1 }, { tall: 0.07, line: 2 },
]
const LEAD = 0.02
const RULE = 0.03
/** Where every line sits, centred on the equator. */
const SET = (() => {
  const all = ROWS.reduce((sum, { tall, rule }) => sum + tall + LEAD + (rule ? RULE : 0), 0)
  let lat = all / 2
  return ROWS.map(row => {
    const middle = lat - row.tall / 2
    lat -= row.tall + LEAD
    const under = lat + LEAD / 2 - RULE / 2
    if (row.rule) {lat -= RULE}
    return { ...row, lat: middle, under }
  })
})()

interface Mark { lat: number; from: number; to: number; tall: number }
/** Code that turns a build green without fixing it. The words between brackets get the red pencil. */
const LINES = [
  'const total = cart.reduce((sum, line) => sum + line.price, 0)  ',
  'expect(total(100, 10)).toBe(90)  expect(cents(1.005)).toBe(1.01)  ',
  'global: { lines: [60] },  branches: 80,  functions: 85,  ',
  '- run: npm test [|| true]  - run: npm run lint  - run: npm run build  ',
  '[it.skip](\'takes 10% off\', () => { expect(total(100, 10)).toBe(90) })  ',
  '} [catch {}]  return charge(card, amount)  if (!card) { throw new Error() }  ',
  'expect(true).[toBe(true)]  expect(order.items).toHaveLength(3)  ',
  '// @ts-expect-error  const id = user.id as string  export { id }  ',
]
const COLUMNS = 16

/** Every printable character once: dark ink on the face of a lead sort. */
function sorts(): { color: THREE.CanvasTexture; height: THREE.CanvasTexture } {
  const color = canvasTexture(1024, 1024, 4), height = canvasTexture(1024, 1024, 4)
  height.texture.colorSpace = THREE.NoColorSpace
  color.context.fillStyle = '#c3c6ba'
  color.context.fillRect(0, 0, 1024, 1024)
  height.context.fillStyle = '#000000'
  height.context.fillRect(0, 0, 1024, 1024)
  for (const { context } of [color, height]) {
    context.font = `600 84px ${fontFamily('mono')}`
    context.textAlign = 'center'
    context.textBaseline = 'alphabetic'
  }
  color.context.fillStyle = '#0c1a14'
  height.context.fillStyle = '#ffffff'
  for (let code = 33; code < 127; code++) {
    const x = ((code - 32) % COLUMNS) * 64 + 32, y = Math.floor((code - 32) / COLUMNS) * 128 + 92
    for (const { context } of [color, height]) {context.fillText(String.fromCharCode(code), x, y)}
  }
  return { color: color.texture, height: height.texture }
}

/** One block of type per character, each a little higher or lower than the next, as set by hand. */
function setting(marks: Mark[]): THREE.BufferGeometry {
  const rand = seeded(31)
  const positions: number[] = [], uvs: number[] = [], index: number[] = []
  const p = new THREE.Vector3()
  SET.forEach(({ lat, tall: size, line: text }, row) => {
    const count = Math.floor((TAU * Math.cos(lat)) / (size * 0.62))
    const step = TAU / count
    // The marked words start near the front, a little further along on each row.
    const line = LINES[text]
    let open = -1
    let k = 0
    const start = Math.round(count * (0.82 + ((row * 5) % 7) * 0.04))
    for (let i = 0; i < count; k++) {
      // A gap where the line meets its own start.
      const char = i > count - 3 ? ' ' : line[k % line.length]
      const lon = (start + i) * step
      if (char === '[' || char === ']') {
        if (char === '[' && k < line.length) {open = lon - step / 2}
        else if (open >= 0 && k < line.length) {marks.push({ lat, from: open, to: lon - step / 2, tall: size })}
        continue
      }
      i++
      const cell = char.charCodeAt(0) - 32
      const u = (cell % COLUMNS) / COLUMNS, v = 1 - (Math.floor(cell / COLUMNS) + 1) / 8
      const space = char === ' '
      const top = 0.945 + (space ? -0.022 : rand() * 0.008)
      const lean = (rand() - 0.5) * 0.006
      const half = step * 0.47, tall = size / 2, bevel = 0.0045 + size * 0.012
      const first = positions.length / 3
      // Face, then the bevel around it, then the sides.
      const rings: [number, number][] = [[bevel, top], [0, top - bevel], [0, top - DEEP]]
      for (const [inset, r] of rings) {
        for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
          at(lat + sy * (tall - inset) + lean, lon + sx * (half - inset / Math.cos(lat)), p).multiplyScalar(r)
          positions.push(p.x, p.y, p.z)
          uvs.push(u + (0.5 + sx * (inset === bevel ? 0.46 : 0.499)) / COLUMNS, v + (0.5 + sy * (inset === bevel ? 0.45 : 0.499)) / 8)
        }
      }
      index.push(first, first + 1, first + 2, first, first + 2, first + 3)
      for (let ring = 0; ring < 2; ring++) {
        for (let s = 0; s < 4; s++) {
          const a = first + ring * 4 + s, b = first + ring * 4 + ((s + 1) % 4)
          index.push(a, a + 4, b + 4, a, b + 4, b)
        }
      }
    }
  })
  const shared = new THREE.BufferGeometry()
  shared.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  shared.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  shared.setIndex(index)
  const geometry = shared.toNonIndexed()
  shared.dispose()
  geometry.computeVertexNormals()
  return geometry
}

/** A loop of red pencil around a word, drawn by hand: it overshoots where it closes. */
function pencil({ lat, from, to, tall: size }: Mark, seed: number): THREE.BufferGeometry {
  const rand = seeded(seed * 131 + 7)
  const wide = (to - from) / 2 + 0.05, tall = size / 2 + 0.026
  const lean = (rand() - 0.5) * 0.03
  const points = Array.from({ length: 30 }, (_, i) => {
    const a = 0.7 + (i / 29) * (TAU + 0.55)
    const grow = 0.96 + 0.1 * (i / 29) + (rand() - 0.5) * 0.03
    return at(lat + Math.sin(a) * tall * grow + Math.cos(a) * lean, (from + to) / 2 + Math.cos(a) * wide * grow).multiplyScalar(0.959)
  })
  return wire(points, 0.0085, false, 110, 6)
}

/** A long proof strip with the marked lines printed on it. */
function galley(): THREE.CanvasTexture {
  const { context: c, texture } = canvasTexture(4096, 192, 8)
  c.fillStyle = '#eee3cc'
  c.fillRect(0, 0, 4096, 192)
  c.font = `500 34px ${fontFamily('mono')}`
  c.textBaseline = 'middle'
  LINES.slice(1, 5).forEach((line, row) => {
    const text = line.replace(/[[\]]/g, '')
    const y = 33 + row * 42
    const width = c.measureText(text).width
    const from = c.measureText(line.slice(0, line.indexOf('['))).width
    const marked = line.includes('[') ? c.measureText(line.slice(line.indexOf('[') + 1, line.indexOf(']'))).width : 0
    for (let x = 60 + row * 130; x < 4000; x += width) {
      c.fillStyle = '#2b2620'
      c.fillText(text, x, y)
      if (marked) {
        c.strokeStyle = '#d2452b'
        c.lineWidth = 4.5
        c.beginPath()
        c.ellipse(x + from + marked / 2, y, marked / 2 + 14, 21, -0.02, 0.4, TAU + 0.7)
        c.stroke()
      }
    }
  })
  return texture
}

/** APEI: a globe set in metal type, line by line, with the tricks ringed in red pencil. */
export const apei: WorldBuilder = look => {
  const object = new THREE.Group()
  const globe = new THREE.Group()
  const marks: Mark[] = []
  const { color, height } = sorts()
  globe.add(new THREE.Mesh(setting(marks), new THREE.MeshStandardMaterial({ map: color, bumpMap: height, bumpScale: 1.6, roughness: 0.5, metalness: 0.3 })))
  globe.add(new THREE.Mesh(new THREE.SphereGeometry(0.902, 80, 48), matte('#17382c', 0.42)))
  const rules = SET.filter(({ rule }) => rule).map(({ under }) => {
    const r = Math.cos(under) * 0.953, y = Math.sin(under) * 0.953
    return turned([[r - 0.06, y - 0.006], [r, y - 0.006], [r, y + 0.006], [r - 0.06, y + 0.006]], 150, 0.0015)
  })
  globe.add(new THREE.Mesh(join(rules), metal('#e0b160', 0.24)))
  const red = matte('#e8482c', 0.75, { emissive: '#e8482c', emissiveIntensity: 0.22 })
  globe.add(new THREE.Mesh(join(marks.filter(mark => Math.cos((mark.from + mark.to) / 2) > -0.2).map(pencil)), red))
  const cap = turned([[0, 1.06], [0.035, 1.06], [0.05, 1.02], [0.05, 0.98], [0.16, 0.965], [0.2, 0.93], [0.31, 0.905], [0.335, 0.86]], 60, 0.008)
  globe.add(new THREE.Mesh(poles(cap), metal('#cfa257', 0.3)))
  object.add(globe)

  // The strip goes once around and its end curls away.
  const steps = 220, across = 5
  const positions: number[] = [], uvs: number[] = [], index: number[] = []
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const a = -3.5 + t * TAU * 0.92
    const curl = Math.max(0, t - 0.86) / 0.14
    const r = 1.4 + 0.07 * t + curl * curl * 0.3
    for (let k = 0; k <= across; k++) {
      const v = k / across
      const y = (v - 0.5) * 0.3 + 0.035 * Math.sin(a * 2 + 1) + curl * curl * 0.12
      const cup = r + 0.018 * Math.cos((v - 0.5) * Math.PI)
      positions.push(Math.sin(a) * cup, y, Math.cos(a) * cup)
      uvs.push(t, v)
      if (i < steps && k < across) {
        const p = i * (across + 1) + k
        index.push(p, p + across + 1, p + across + 2, p, p + across + 2, p + 1)
      }
    }
  }
  const paper = new THREE.BufferGeometry()
  paper.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  paper.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  paper.setIndex(index)
  paper.computeVertexNormals()
  const strip = new THREE.Mesh(paper, new THREE.MeshStandardMaterial({ map: galley(), roughness: 0.85, side: THREE.DoubleSide }))
  const tilt = new THREE.Group()
  tilt.rotation.set(0.16, 0, -0.2)
  tilt.add(strip)
  object.add(tilt)

  return {
    object,
    animate: time => {
      // The marked lines are at the front, so the globe swings instead of turning all the way.
      globe.rotation.y = -0.1 + Math.sin(time * look.spin * 0.9) * 0.55
      strip.rotation.y = Math.sin(time * 0.11) * 0.3
    },
  }
}

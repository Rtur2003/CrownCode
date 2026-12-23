// Tools for modelling the atlas worlds in code. A globe has radius 1, its north
// pole is +y, and longitude 0 faces +z, which is roughly where the camera stops.

import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { WorldLook } from '@/config/showroom-worlds'

export interface WorldBody {
  object: THREE.Object3D
  /** Moves the parts. `focus` is 1 while the camera stands at this world and 0 while it is far away. `close` is false when it is too small on screen to see single parts move. */
  animate: (time: number, focus: number, close: boolean) => void
}

export type WorldBuilder = (look: WorldLook) => WorldBody

export const TAU = Math.PI * 2

export function seeded(seed: number): () => number {
  let s = seed >>> 0
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0
    return s / 4294967296
  }
}

const lattice = (x: number, y: number, z: number) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1440662683)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
const mix = THREE.MathUtils.lerp
export const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/** Value noise, 0 to 1. */
export function noise(x: number, y: number, z: number): number {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z)
  let u = x - i, v = y - j, w = z - k
  u = u * u * (3 - 2 * u)
  v = v * v * (3 - 2 * v)
  w = w * w * (3 - 2 * w)
  return mix(
    mix(mix(lattice(i, j, k), lattice(i + 1, j, k), u), mix(lattice(i, j + 1, k), lattice(i + 1, j + 1, k), u), v),
    mix(mix(lattice(i, j, k + 1), lattice(i + 1, j, k + 1), u), mix(lattice(i, j + 1, k + 1), lattice(i + 1, j + 1, k + 1), u), v),
    w,
  )
}

export function fbm(x: number, y: number, z: number, octaves = 4): number {
  let sum = 0, amp = 0.5, total = 0
  for (let i = 0; i < octaves; i++) {
    sum += amp * noise(x, y, z)
    total += amp
    x = x * 2.03 + 17.1
    y = y * 2.03 + 5.3
    z = z * 2.03 + 11.7
    amp *= 0.5
  }
  return sum / total
}

const normal = new THREE.Vector3()
const east = new THREE.Vector3()
const north = new THREE.Vector3()

/** The unit vector at a latitude and longitude. */
export function at(lat: number, lon: number, out = new THREE.Vector3()): THREE.Vector3 {
  return out.set(Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon))
}

/** Stands an object on the globe: its x points east, its y north and its z away from the centre. */
export function stand(lat: number, lon: number, radius: number, out: THREE.Matrix4): THREE.Matrix4 {
  at(lat, lon, normal)
  east.set(Math.cos(lon), 0, -Math.sin(lon))
  north.crossVectors(normal, east)
  return out.makeBasis(east, north, normal).setPosition(normal.x * radius, normal.y * radius, normal.z * radius)
}

/** `count` points spread evenly over the globe, as [latitude, longitude]. */
export function spread(count: number): [number, number][] {
  return Array.from({ length: count }, (_, i) => [Math.asin(1 - (2 * (i + 0.5)) / count), (i * 2.399963) % TAU])
}

/** Gives a geometry one colour, or one per vertex, so that painted parts can be merged into one mesh. */
export function paint(geometry: THREE.BufferGeometry, color: THREE.ColorRepresentation | ((p: THREE.Vector3, n: THREE.Vector3, out: THREE.Color) => void)): THREE.BufferGeometry {
  const position = geometry.getAttribute('position')
  const normals = geometry.getAttribute('normal')
  const colors = new Float32Array(position.count * 3)
  const p = new THREE.Vector3(), n = new THREE.Vector3(), c = new THREE.Color()
  if (typeof color !== 'function') {c.set(color)}
  for (let i = 0; i < position.count; i++) {
    if (typeof color === 'function') {color(p.fromBufferAttribute(position, i), n.fromBufferAttribute(normals, i), c)}
    c.toArray(colors, i * 3)
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  return geometry
}

/** One geometry out of several. The parts are used up. */
export function join(parts: THREE.BufferGeometry[], keepUv = false): THREE.BufferGeometry {
  const indexed = parts.every(part => part.index)
  const flat = parts.map(part => {
    const loose = part.index && !indexed ? part.toNonIndexed() : part
    if (loose !== part) {part.dispose()}
    if (!keepUv) {loose.deleteAttribute('uv')}
    return loose
  })
  const merged = mergeGeometries(flat)
  flat.forEach(part => part.dispose())
  return merged
}

/** The same part at both poles, as one geometry. */
export function poles(part: THREE.BufferGeometry, keepUv = false): THREE.BufferGeometry {
  return join([part.clone().rotateX(Math.PI), part], keepUv)
}

export function box(width: number, height: number, depth: number, radius: number, segments = 1): THREE.BufferGeometry {
  return new RoundedBoxGeometry(width, height, depth, segments, radius)
}

/** A shape turned on a lathe around y, in either direction. Corners get a small bevel, so their edges catch the light; without one they are shaded round. */
export function turned(profile: [radius: number, y: number][], segments: number, bevel = 0.008): THREE.LatheGeometry {
  const points: THREE.Vector2[] = []
  const corners = profile.map(([x, y]) => new THREE.Vector2(x, y))
  corners.forEach((corner, i) => {
    const before = corners[i - 1], after = corners[i + 1]
    if (!before || !after || !bevel) {
      points.push(corner)
      return
    }
    for (const other of [before, after]) {
      const length = corner.distanceTo(other)
      points.push(corner.clone().lerp(other, Math.min(0.45, bevel / length)))
    }
  })
  // The lathe faces outward only when the outline runs counterclockwise. An outline that touches the axis closes along it.
  const first = points[0], last = points[points.length - 1]
  const outline = first.x === 0 || last.x === 0 ? [...points, new THREE.Vector2(0, last.y), new THREE.Vector2(0, first.y)] : points
  const area = outline.reduce((sum, p, i) => sum + p.cross(outline[(i + 1) % outline.length]), 0)
  return new THREE.LatheGeometry(area < 0 ? points.reverse() : points, segments)
}

/** A toothed wheel around y, with spokes. Wheels with the same `module` mesh when `module * (their teeth) / 2` apart. A tooth points to +x. */
export function gear(teeth: number, module: number, thickness: number, spokes: number): THREE.BufferGeometry {
  const pitch = (module * teeth) / 2, tip = pitch + module * 0.92, root = pitch - module * 1.1
  const shape = new THREE.Shape()
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * TAU, step = TAU / teeth
    for (const [r, off] of [[root, -0.31], [pitch, -0.23], [tip, -0.09], [tip, 0.09], [pitch, 0.23], [root, 0.31]]) {
      const x = Math.cos(a + off * step) * r, y = Math.sin(a + off * step) * r
      if (i || off > -0.31) {shape.lineTo(x, y)}
      else {shape.moveTo(x, y)}
    }
  }
  shape.closePath()
  // Without spokes it is solid.
  const rim = root - module * 1.5, hub = Math.max(pitch * 0.2, module * 1.6)
  const arm = pitch * 0.055
  for (let i = 0; i < spokes; i++) {
    const from = (i / spokes) * TAU, to = ((i + 1) / spokes) * TAU
    const hole = new THREE.Path()
    hole.absarc(0, 0, rim, from + arm / rim, to - arm / rim, false)
    hole.absarc(0, 0, hub, to - arm * 1.3 / hub, from + arm * 1.3 / hub, true)
    hole.closePath()
    shape.holes.push(hole)
  }
  return new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.0025, bevelSegments: 1, curveSegments: 14 })
    .rotateX(Math.PI / 2).translate(0, thickness, 0)
}

/** A tube through points, for wires, seams and pencil strokes. */
export function wire(points: THREE.Vector3[], radius: number, closed = false, segments = points.length * 3, sides = 6): THREE.TubeGeometry {
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, closed), segments, radius, sides, closed)
}

interface Relief {
  /** Distance from the centre in this direction. */
  height: (p: THREE.Vector3) => number
  /** `hollow` is above 0 in a dip and below 0 on a ridge. */
  color: (p: THREE.Vector3, height: number, hollow: number, out: THREE.Color) => void
  /** Leaves out the parts where this is false. */
  keep?: (p: THREE.Vector3) => boolean
}

/** A sculpted sphere of 6 n² quads, without the pinched poles of a latitude grid. */
export function relief(n: number, { height, color, keep }: Relief): THREE.BufferGeometry {
  const side = n + 1
  const positions = new Float32Array(6 * side * side * 3)
  const normals = new Float32Array(positions.length)
  const colors = new Float32Array(positions.length)
  const kept = new Uint8Array(6 * side * side)
  const index: number[] = []
  const p = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), q = new THREE.Vector3()
  const du = new THREE.Vector3(), dv = new THREE.Vector3(), back = new THREE.Vector3()
  const c = new THREE.Color()
  const eps = 1.4 / n
  const probe = (axis: THREE.Vector3, sign: number, out: THREE.Vector3) => {
    q.copy(p).addScaledVector(axis, sign * eps).normalize()
    const h = height(q)
    out.copy(q).multiplyScalar(h)
    return h
  }
  for (let face = 0; face < 6; face++) {
    const start = face * side * side
    for (let j = 0; j < side; j++) {
      for (let i = 0; i < side; i++) {
        const u = Math.tan(((i / n) * 2 - 1) * Math.PI / 4), v = Math.tan(((j / n) * 2 - 1) * Math.PI / 4)
        if (face === 0) {p.set(1, v, -u)}
        else if (face === 1) {p.set(-1, v, u)}
        else if (face === 2) {p.set(u, 1, -v)}
        else if (face === 3) {p.set(u, -1, v)}
        else if (face === 4) {p.set(u, v, 1)}
        else {p.set(-u, v, -1)}
        p.normalize()
        const at3 = (start + j * side + i) * 3
        a.set(0, 1, 0).cross(p)
        if (a.lengthSq() < 0.01) {a.set(1, 0, 0)}
        a.normalize()
        b.crossVectors(p, a)
        const h = height(p)
        const sum = probe(a, 1, du) + probe(a, -1, back)
        du.sub(back)
        const rest = probe(b, 1, dv) + probe(b, -1, back)
        dv.sub(back)
        du.cross(dv).normalize().toArray(normals, at3)
        positions.set([p.x * h, p.y * h, p.z * h], at3)
        color(p, h, (sum + rest) / 4 - h, c)
        c.toArray(colors, at3)
        kept[at3 / 3] = !keep || keep(p) ? 1 : 0
      }
    }
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        const k = start + j * side + i
        if (kept[k] && kept[k + 1] && kept[k + side + 1]) {index.push(k, k + 1, k + side + 1)}
        if (kept[k] && kept[k + side + 1] && kept[k + side]) {index.push(k, k + side + 1, k + side)}
      }
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3))
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  geometry.setIndex(index)
  return geometry
}

/** The surface left when all points within one cell become one, and how much of the area that keeps. */
function clustered(geometry: THREE.BufferGeometry, cell: number): { geometry: THREE.BufferGeometry; triangles: number; kept: number } {
  const position = geometry.getAttribute('position'), normals = geometry.getAttribute('normal')
  const colors = geometry.getAttribute('color'), uvs = geometry.getAttribute('uv')
  const spots = new Map<number, number>(), corners = new Map<number, number>()
  const spotOf = new Uint32Array(position.count), cornerOf = new Uint32Array(position.count)
  const sums: number[] = [], shades: number[] = [], spotOfCorner: number[] = []
  const grid = (v: number) => Math.floor(v / cell) + 512
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i)
    const key = (grid(x) * 1024 + grid(y)) * 1024 + grid(z)
    let spot = spots.get(key)
    if (spot === undefined) {
      spots.set(key, spot = spots.size)
      sums.push(0, 0, 0, 0)
    }
    sums[spot * 4] += x
    sums[spot * 4 + 1] += y
    sums[spot * 4 + 2] += z
    sums[spot * 4 + 3]++
    // Sides that face different ways keep their own shade.
    const nx = normals.getX(i), ny = normals.getY(i), nz = normals.getZ(i)
    const ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz)
    const facing = ax > ay && ax > az ? (nx > 0 ? 0 : 1) : ay > az ? (ny > 0 ? 2 : 3) : nz > 0 ? 4 : 5
    let corner = corners.get(spot * 6 + facing)
    if (corner === undefined) {
      corners.set(spot * 6 + facing, corner = corners.size)
      spotOfCorner.push(spot)
      shades.push(0, 0, 0, 0, 0, 0, 0, 0, 0)
    }
    const s = corner * 9
    shades[s] += nx
    shades[s + 1] += ny
    shades[s + 2] += nz
    if (colors) {
      shades[s + 3] += colors.getX(i)
      shades[s + 4] += colors.getY(i)
      shades[s + 5] += colors.getZ(i)
    }
    if (uvs) {
      shades[s + 6] += uvs.getX(i)
      shades[s + 7] += uvs.getY(i)
    }
    shades[s + 8]++
    spotOf[i] = spot
    cornerOf[i] = corner
  }
  const count = spotOfCorner.length
  const place = new Float32Array(count * 3), facing = new Float32Array(count * 3), tint = new Float32Array(count * 3), across = new Float32Array(count * 2)
  const n = new THREE.Vector3()
  for (let i = 0; i < count; i++) {
    const from = spotOfCorner[i] * 4, s = i * 9
    for (let k = 0; k < 3; k++) {
      place[i * 3 + k] = sums[from + k] / sums[from + 3]
      tint[i * 3 + k] = shades[s + 3 + k] / shades[s + 8]
    }
    across.set([shades[s + 6] / shades[s + 8], shades[s + 7] / shades[s + 8]], i * 2)
    n.set(shades[s], shades[s + 1], shades[s + 2]).normalize().toArray(facing, i * 3)
  }
  const area = (points: { getX(i: number): number; getY(i: number): number; getZ(i: number): number }, i: number, j: number, k: number) => {
    const ux = points.getX(j) - points.getX(i), uy = points.getY(j) - points.getY(i), uz = points.getZ(j) - points.getZ(i)
    const vx = points.getX(k) - points.getX(i), vy = points.getY(k) - points.getY(i), vz = points.getZ(k) - points.getZ(i)
    return Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx)
  }
  const result = new THREE.BufferGeometry()
  const placed = new THREE.BufferAttribute(place, 3)
  result.setAttribute('position', placed)
  result.setAttribute('normal', new THREE.BufferAttribute(facing, 3))
  if (colors) {result.setAttribute('color', new THREE.BufferAttribute(tint, 3))}
  if (uvs) {result.setAttribute('uv', new THREE.BufferAttribute(across, 2))}
  const source = geometry.index, total = source ? source.count : position.count
  const index: number[] = []
  let before = 0, after = 0
  for (let t = 0; t < total; t += 3) {
    const i = source ? source.getX(t) : t, j = source ? source.getX(t + 1) : t + 1, k = source ? source.getX(t + 2) : t + 2
    before += area(position, i, j, k)
    if (spotOf[i] === spotOf[j] || spotOf[j] === spotOf[k] || spotOf[i] === spotOf[k]) {continue}
    index.push(cornerOf[i], cornerOf[j], cornerOf[k])
    after += area(placed, cornerOf[i], cornerOf[j], cornerOf[k])
  }
  result.setIndex(index)
  return { geometry: result, triangles: index.length / 3, kept: after / before }
}

/** A rough copy of a part for when its world is far away, or nothing when a rough one would lose its shape. A `small` part has many copies. */
export function rough(geometry: THREE.BufferGeometry, small: boolean): THREE.BufferGeometry | null {
  const triangles = (geometry.index ?? geometry.getAttribute('position')).count / 3
  geometry.computeBoundingSphere()
  const size = small ? geometry.boundingSphere?.radius ?? 1 : 0.1
  for (const cell of [0.5, 0.28, 0.2]) {
    const copy = clustered(geometry, cell * size)
    if (copy.kept > 0.68 && copy.triangles < triangles * 0.7) {return copy.geometry}
  }
  return null
}

/** Many copies of one part. `place` sets the matrix of each copy, and may tint it. */
export function swarm(geometry: THREE.BufferGeometry, material: THREE.Material, count: number, place: (i: number, matrix: THREE.Matrix4, color: THREE.Color) => void, tinted = false): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(geometry.index ? geometry : mergeVertices(geometry), material, count)
  const matrix = new THREE.Matrix4()
  const color = new THREE.Color()
  for (let i = 0; i < count; i++) {
    place(i, matrix.identity(), color.set('#ffffff'))
    mesh.setMatrixAt(i, matrix)
    if (tinted) {mesh.setColorAt(i, color)}
  }
  mesh.computeBoundingSphere()
  return mesh
}

/** For copies that move: they are culled together, within `radius` of the centre. */
export function roam(mesh: THREE.InstancedMesh, radius: number): void {
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(), radius)
}

export function metal(color: THREE.ColorRepresentation, roughness = 0.32): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness: 1 })
}

let circles: THREE.DataTexture | undefined

/** Metal finished on a lathe: the light runs across it in a bow tie. For flat parts around the origin whose uv is their x and y. */
export function spun(color: THREE.ColorRepresentation, roughness = 0.34): THREE.MeshPhysicalMaterial {
  if (!circles) {
    const size = 128
    const data = new Uint8Array(size * size * 4)
    for (let i = 0; i < size * size; i++) {
      const x = (i % size) - size / 2 + 0.5, y = Math.floor(i / size) - size / 2 + 0.5
      const r = Math.hypot(x, y)
      data.set([128 + (127 * x) / r, 128 + (127 * y) / r, 255, 255], i * 4)
    }
    circles = new THREE.DataTexture(data, size, size)
    circles.magFilter = circles.minFilter = THREE.LinearFilter
    circles.repeat.set(0.5, 0.5)
    circles.offset.set(0.5, 0.5)
    circles.needsUpdate = true
  }
  return new THREE.MeshPhysicalMaterial({ color, roughness, metalness: 1, anisotropy: 0.8, anisotropyMap: circles })
}

export function matte(color: THREE.ColorRepresentation, roughness = 0.6, more: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness: 0, ...more })
}

/** The material takes its colours from the geometry or the copies. */
export const painted = { vertexColors: true } as const

/** Makes a material shine with its own vertex or copy colour, brighter colours much more than dark ones. */
export function glowing<M extends THREE.MeshStandardMaterial>(material: M, strength: number): M {
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `totalEmissiveRadiance += vColor * dot(vColor, vec3(0.45)) * ${strength.toFixed(3)};`,
    )
  }
  material.customProgramCacheKey = () => `glowing ${strength}`
  return material
}

const GRAIN = /* glsl */ `
  float grain(vec3 p) {
    p = fract(p * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yxz + 33.33);
    return fract((p.x + p.y) * p.z);
  }
  float cloud(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    vec2 o = vec2(0.0, 1.0);
    return mix(
      mix(mix(grain(i), grain(i + o.yxx), f.x), mix(grain(i + o.xyx), grain(i + o.yyx), f.x), f.y),
      mix(mix(grain(i + o.xxy), grain(i + o.yxy), f.x), mix(grain(i + o.xyy), grain(i + o.yyy), f.x), f.y), f.z);
  }
  // Distance to the nearest of many loose points, and a number that belongs to that point.
  vec2 drops(vec3 p) {
    vec3 i = floor(p - 0.5);
    vec2 best = vec2(9.0, 0.0);
    for (int k = 0; k < 8; k++) {
      vec3 cell = i + vec3(k & 1, (k >> 1) & 1, k >> 2);
      float id = grain(cell);
      float d = distance(p, cell + 0.25 + 0.5 * vec3(id, fract(id * 57.3), fract(id * 113.7)));
      if (d < best.x) { best = vec2(d, id); }
    }
    return best;
  }
`

interface Craft {
  /** GLSL body that returns the height at `p`, a point on the part. A clear coat on top stays smooth, as enamel over engraving. */
  relief?: string
  /** How deep the relief is cut. */
  depth?: number
  /** GLSL body that changes `color`, `roughness` and `metalness` at `p`. */
  surface?: string
}

/** Finish that is too fine for geometry: an engraved pattern, spots in a glaze. */
export function crafted<M extends THREE.MeshStandardMaterial>(material: M, { relief, depth = 0.01, surface }: Craft): M {
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSpot;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSpot = position;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vSpot;
        ${GRAIN}
        ${relief ? `float relief(vec3 p) { ${relief} }` : ''}
        ${surface ? `void surface(vec3 p, inout vec3 color, inout float roughness, inout float metalness) { ${surface} }` : ''}`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        ${surface ? 'surface(vSpot, diffuseColor.rgb, roughnessFactor, metalnessFactor);' : ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        ${relief ? `{
          vec3 across = dFdx(-vViewPosition), down = dFdy(-vViewPosition);
          vec3 r1 = cross(down, normal), r2 = cross(normal, across);
          float det = dot(across, r1);
          float h = relief(vSpot);
          vec2 slope = vec2(relief(vSpot + dFdx(vSpot)) - h, relief(vSpot + dFdy(vSpot)) - h) * ${depth.toFixed(5)};
          normal = normalize(abs(det) * normal - sign(det) * (slope.x * r1 + slope.y * r2));
        }` : ''}`)
  }
  material.customProgramCacheKey = () => `crafted ${depth} ${relief} ${surface}`
  return material
}

/** Frees everything an object holds on the graphics card. */
export function discard(object: THREE.Object3D): void {
  object.traverse(child => {
    if (!(child instanceof THREE.Mesh)) {return}
    if (child instanceof THREE.InstancedMesh) {child.dispose()}
    child.geometry.dispose()
    for (const material of [child.material].flat() as THREE.Material[]) {
      for (const value of Object.values(material)) {
        if (value instanceof THREE.Texture) {value.dispose()}
      }
      material.dispose()
    }
  })
}

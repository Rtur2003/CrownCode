import * as THREE from 'three'
import { TAU, at, crafted, fbm, join, metal, noise, paint, painted, relief, roam, seeded, smooth, stand, swarm, turned, type WorldBuilder } from './kit'

const BEANS = 170

/** Raw clay with the ridges the potter's fingers left. */
const clay = (p: THREE.Vector3) => 0.945 + 0.007 * Math.sin(p.y * 46 + fbm(p.x * 2, p.y * 2, p.z * 2, 2) * 5) + 0.01 * (fbm(p.x * 2.2, p.y * 2.2, p.z * 2.2, 3) - 0.5)

/** Height above the edge of the glaze, which ran down in drips before it set. */
function glazed(p: THREE.Vector3): number {
  const flat = Math.hypot(p.x, p.z) || 1
  const x = p.x / flat, z = p.z / flat
  const run = noise(x * 3.4 + 8, 1.5, z * 3.4 + 2) ** 2 * 0.8 + noise(x * 8 + 3, 4.5, z * 8) ** 3 * 0.34
  return Math.asin(Math.max(-1, Math.min(1, p.y))) + 0.02 + run
}

function glazeHeight(p: THREE.Vector3): number {
  const m = glazed(p)
  const roll = Math.exp(-(((m - 0.07) / 0.05) ** 2)) * 0.026
  return 0.912 + 0.006 * noise(p.x * 2.6, p.y * 2.6, p.z * 2.6) + 0.055 * smooth(-0.03, 0.07, m) + roll
}

/** Where the jar was hit. */
const HIT = at(0.34, 0.42)
const RIGHT = new THREE.Vector3(0, 1, 0).cross(HIT).normalize(), ABOVE = new THREE.Vector3().crossVectors(HIT, RIGHT)
/** The place at `away` radians from the blow, in the direction `turn`. */
const around = (away: number, turn: number) => HIT.clone().multiplyScalar(Math.cos(away)).addScaledVector(RIGHT, Math.cos(turn) * Math.sin(away)).addScaledVector(ABOVE, Math.sin(turn) * Math.sin(away))

/** The cracks that ran out from the blow: their direction, how far they went, and whether they ran out in the glaze or stopped at another crack. */
const CRACKS: readonly [turn: number, length: number, open: boolean][] = [
  [0.12, 2.3, true], [0.98, 0.62, false], [1.66, 0.9, false], [2.62, 2.5, true], [3.42, 1.55, true], [4.4, 2.3, true], [5.42, 1.75, true],
]
/** The breaks from one crack to a later one, and how far from the blow they start and end. */
const BREAKS: readonly [from: number, to: number, start: number, end: number][] = [
  [0, 1, 0.46, 0.62], [1, 2, 0.24, 0.38], [2, 3, 0.62, 0.86], [3, 4, 0.3, 0.42], [3, 4, 1.24, 1.02], [4, 5, 0.7, 0.52],
  [5, 6, 0.34, 0.5], [5, 6, 1.42, 1.12], [6, 7, 0.84, 0.6], [0, 2, 1.3, 0.9], [3, 5, 2, 1.75], [5, 7, 1.95, 1.8],
]
/** The piece that was lost and replaced by one from another pot lies between these two breaks. */
const FOREIGN = [BREAKS[3], BREAKS[4]] as const

/** Pottery breaks in short straight runs with a corner between them. */
function jagged(seed: number, x: number): number {
  const i = Math.floor(x), corner = (k: number) => noise(seed * 3.17 + 0.4, k * 1.73 + 0.3, 5.1) - 0.5
  return corner(i) + (corner(i + 1) - corner(i)) * (x - i)
}
const crackTurn = (crack: number, away: number) => {
  const i = crack % CRACKS.length
  return CRACKS[i][0] + Math.floor(crack / CRACKS.length) * TAU + (0.36 * jagged(i, away * 3.1) + 0.12 * jagged(i + 9, away * 9)) * smooth(0, 0.3, away) / Math.max(0.3, Math.sin(away))
}
const breakAway = ([from, , start, end]: (typeof BREAKS)[number], t: number) => start + (end - start) * t + (0.34 * jagged(from + start * 7, t * 3.4) + 0.1 * jagged(from + 20, t * 9)) * Math.sin(Math.PI * t) * Math.min(1, start * 1.6)

function foreign(p: THREE.Vector3): boolean {
  const away = Math.acos(Math.min(1, p.dot(HIT)))
  const [inner, outer] = FOREIGN, from = crackTurn(inner[0], away)
  const t = (((Math.atan2(p.dot(ABOVE), p.dot(RIGHT)) - from) % TAU + TAU) % TAU) / (crackTurn(inner[1], away) - from)
  return t < 1 && away > breakAway(inner, t) && away < breakAway(outer, t)
}

interface Step { at: THREE.Vector3; up: THREE.Vector3; half: number }

/** A low bead of gold along a crack. */
function bead(path: Step[]): THREE.BufferGeometry {
  const SIDES = 7
  const along = new THREE.Vector3(), across = new THREE.Vector3(), point = new THREE.Vector3()
  const positions: number[] = [], index: number[] = []
  path.forEach(({ at: base, up, half }, i) => {
    along.subVectors(path[Math.min(path.length - 1, i + 1)].at, path[Math.max(0, i - 1)].at)
    across.crossVectors(along, up).normalize()
    for (let s = 0; s <= SIDES; s++) {
      const t = (s / SIDES) * Math.PI
      point.copy(base).addScaledVector(across, Math.cos(t) * half).addScaledVector(up, Math.sin(t) * (0.006 + half * 0.5) - 0.006)
      positions.push(point.x, point.y, point.z)
      if (i < path.length - 1 && s < SIDES) {
        const k = i * (SIDES + 1) + s
        index.push(k, k + SIDES + 2, k + 1, k, k + SIDES + 1, k + SIDES + 2)
      }
    }
  })
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  return geometry
}

/** The neck from the shoulder over the lip and down into the dark. */
const NECK = new THREE.SplineCurve(([
  [0.4, 0.865], [0.335, 0.915], [0.305, 0.97], [0.302, 1.03], [0.322, 1.08], [0.352, 1.108], [0.36, 1.126], [0.348, 1.142], [0.325, 1.138],
  [0.298, 1.1], [0.28, 1.03], [0.285, 0.95], [0.36, 0.85], [0.52, 0.66], [0.6, 0.4],
] as const).map(([x, y]) => new THREE.Vector2(x, y))).getPoints(64)
/** The part of it that is lip. */
const LIP = [20, 36] as const

/** The gold that holds the pieces: broad at the blow, thin where a crack runs out, with a few chips filled up. */
function mending(): THREE.BufferGeometry {
  const lift = (p: THREE.Vector3) => (glazed(p) > -0.02 ? glazeHeight(p) : clay(p))
  const width = (p: THREE.Vector3, away: number) => 0.021 * Math.exp(-away * 0.5) * (0.7 + 0.6 * noise(p.x * 8, p.y * 8, p.z * 8))
  const step = (away: number, turn: number, thin = 1): Step => {
    const up = around(away, turn)
    return { at: up.clone().multiplyScalar(lift(up)), up, half: width(up, away) * thin }
  }
  const run = (length: number, make: (t: number) => Step) => {
    const steps = Math.max(8, Math.round(length / 0.02))
    return bead(Array.from({ length: steps + 1 }, (_, i) => make(i / steps)))
  }
  const chip = (away: number, turn: number, size: number) => {
    const geometry = new THREE.SphereGeometry(1, 36, 10), position = geometry.getAttribute('position')
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i), y = position.getY(i), a = Math.atan2(y, x)
      const r = size * (0.62 + 0.8 * noise(Math.cos(a) * 1.2 + away * 9, Math.sin(a) * 1.2, turn))
      position.setXYZ(i, x * r, y * r, position.getZ(i) * 0.012)
    }
    geometry.deleteAttribute('uv')
    geometry.computeVertexNormals()
    const p = around(away, turn)
    return geometry.applyMatrix4(stand(Math.asin(p.y), Math.atan2(p.x, p.z), lift(p) + 0.002, new THREE.Matrix4()))
  }

  // The crack that went up to the lip goes on over the neck, to the place where a chip is gone.
  const top = around(CRACKS[2][1], crackTurn(2, CRACKS[2][1])), lon = Math.atan2(top.x, top.z)
  const outside = NECK.slice(3, LIP[0] + 4).map(({ x, y }, i, rows): Step => {
    const turn = lon + 0.16 * jagged(3, i * 0.42) * Math.min(1, i / 5)
    const next = rows[Math.min(rows.length - 1, i + 1)], before = rows[Math.max(0, i - 1)]
    const up = new THREE.Vector3(Math.sin(turn) * (next.y - before.y), before.x - next.x, Math.cos(turn) * (next.y - before.y)).normalize()
    return { at: new THREE.Vector3(Math.sin(turn) * x, y, Math.cos(turn) * x), up, half: 0.0125 }
  })
  const lip = new THREE.LatheGeometry(NECK.slice(...LIP), 40, lon - 0.42, 0.84)
  const place = lip.getAttribute('position'), normal = lip.getAttribute('normal'), uv = lip.getAttribute('uv')
  for (let i = 0; i < place.count; i++) {
    // It dips under the glaze at its uneven edge.
    const edge = Math.abs(uv.getX(i) * 2 - 1) ** 3 + Math.abs(uv.getY(i) * 2 - 1) ** 4 * 0.8 + 0.7 * noise(uv.getX(i) * 9, uv.getY(i) * 5, 2) - 0.2
    const out = 0.009 - 0.02 * smooth(0.35, 0.95, edge)
    place.setXYZ(i, place.getX(i) + normal.getX(i) * out, place.getY(i) + normal.getY(i) * out, place.getZ(i) + normal.getZ(i) * out)
  }
  lip.computeVertexNormals()

  return join([
    ...CRACKS.map(([, length, open], i) => run(length, t => step(t * length, crackTurn(i, t * length), open ? smooth(0, 0.5, (1 - t) * length) : 1))),
    ...BREAKS.map(line => run((line[1] - line[0]) * Math.sin(line[2]), t => {
      const away = breakAway(line, t), from = crackTurn(line[0], away)
      return step(away, from + (crackTurn(line[1], away) - from) * t, 0.85)
    })),
    bead(outside),
    lip,
    chip(0.01, 0, 0.066), chip(BREAKS[8][3], crackTurn(0, BREAKS[8][3]), 0.045), chip(BREAKS[4][2], crackTurn(3, BREAKS[4][2]), 0.055), chip(BREAKS[7][3], crackTurn(6, BREAKS[7][3]), 0.05),
  ])
}

/** A roasted bean: round behind, flat in front, with the crease that gives it away. */
function bean(): THREE.BufferGeometry {
  const geometry = new THREE.SphereGeometry(1, 16, 11)
  const position = geometry.getAttribute('position')
  const colors = new Float32Array(position.count * 3)
  const p = new THREE.Vector3(), c = new THREE.Color(), dark = new THREE.Color('#1d0e07'), light = new THREE.Color('#6b3a1c')
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i)
    const crease = p.z > 0 ? Math.exp(-(((p.x - 0.12 * Math.sin(p.y * 2.6)) / 0.13) ** 2)) : 0
    c.copy(light).lerp(dark, 0.25 + 0.75 * crease)
    c.toArray(colors, i * 3)
    position.setXYZ(i, p.x * 0.72, p.y, p.z > 0 ? p.z * (0.34 - crease * 0.26) : p.z * 0.56)
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  geometry.computeVertexNormals()
  return geometry
}

/** Noir & Grain: a round stoneware jar under black glaze, mended with gold, in a belt of roasted beans. */
export const noir: WorldBuilder = look => {
  const object = new THREE.Group()
  const globe = new THREE.Group()
  const sand = new THREE.Color('#a98055'), burnt = new THREE.Color('#6b452a')
  const stoneware = new THREE.MeshStandardMaterial({ roughness: 0.92, ...painted })
  globe.add(new THREE.Mesh(relief(40, {
    height: clay,
    color: (p, _, hollow, c) => { c.copy(sand).lerp(burnt, fbm(p.x * 5, p.y * 14, p.z * 5, 3)).multiplyScalar(1 - Math.max(0, hollow) * 60) },
    keep: p => glazed(p) < 0.16,
  }), stoneware))
  globe.add(new THREE.Mesh(paint(turned([[0, -0.9], [0.35, -0.93], [0.37, -1.03], [0.44, -1.035], [0.462, -0.99], [0.462, -0.9], [0.5, -0.8]], 96, 0.014), '#8d6743'), stoneware))
  const black = new THREE.Color('#0b0807'), brown = new THREE.Color('#4a2814'), rust = new THREE.Color('#8a4f24'), cream = new THREE.Color('#c2ab82')
  const glaze = crafted(new THREE.MeshPhysicalMaterial({ roughness: 0.24, clearcoat: 1, clearcoatRoughness: 0.06, ...painted }), {
    // Iron comes up through the glaze: as round spots on the shoulder, drawn out into fur where the glaze ran.
    // On the pale piece from the other pot it makes freckles.
    surface: `
      if (color.r > 0.4) {
        vec2 fleck = drops(p * 21.0);
        float grown = 0.05 + 0.2 * fleck.y * fleck.y;
        float iron = smoothstep(grown, grown * 0.5, fleck.x);
        color = mix(color * (0.82 + 0.3 * cloud(p * 7.0)), vec3(0.09, 0.035, 0.015), iron * 0.85);
        return;
      }
      vec2 oil = drops(p * 27.0), mist = drops(p * 61.0);
      float size = 0.08 + 0.32 * oil.y * oil.y;
      float shoulder = smoothstep(-0.05, 0.35, p.y + 0.5 * cloud(p * 3.0) - 0.25);
      float bloom = max(smoothstep(size, size * 0.6, oil.x) * (0.45 + 0.55 * oil.y), smoothstep(0.26, 0.1, mist.x) * 0.4 * mist.y) * shoulder;
      float around = atan(p.x, p.z);
      float hair = cloud(vec3(sin(around) * 34.0, p.y * 2.6, cos(around) * 34.0)) * 0.6 + cloud(vec3(sin(around) * 80.0, p.y * 4.0, cos(around) * 80.0)) * 0.4;
      float fur = smoothstep(0.5, 0.78, hair) * smoothstep(0.5, 0.0, p.y);
      color = mix(color, vec3(0.27, 0.17, 0.09), bloom * 0.75);
      color = mix(color, vec3(0.34, 0.13, 0.04), fur * 0.75);
      metalness = bloom * 0.5;
      roughness = mix(roughness, 0.36, bloom);`,
  })
  globe.add(new THREE.Mesh(relief(84, {
    height: glazeHeight,
    color: (p, _, __, c) => {
      const m = glazed(p)
      if (foreign(p)) {
        c.copy(cream).multiplyScalar(0.9 + 0.2 * fbm(p.x * 4, p.y * 4, p.z * 4, 2))
        return
      }
      // Thin glaze breaks to brown at its edge, thick glaze stays black.
      c.copy(black).lerp(brown, 0.4 * fbm(p.x * 2.1, p.y * 3.2, p.z * 2.1, 3) ** 1.5).lerp(rust, (1 - smooth(0.02, 0.24, m)) * 0.85)
    },
    // Open where the neck stands.
    keep: p => glazed(p) > -0.045 && p.y < 0.955,
  }), glaze))
  // On the lip the glaze ran thin and broke to rust.
  globe.add(new THREE.Mesh(paint(new THREE.LatheGeometry(NECK, 96), (p, _, c) => { c.copy(black).lerp(rust, 0.55 * Math.exp(-(((p.y - 1.142) / 0.024) ** 2))) }), glaze))
  globe.add(new THREE.Mesh(mending(), metal('#f2bd5c', 0.26)))
  // Leans back a little under the camera, which looks down on it: the lip, the mending and the drips are all in view.
  const jar = new THREE.Group()
  jar.rotation.set(-0.34, 0, 0.13)
  jar.add(globe)
  object.add(jar)

  const rand = seeded(23)
  const belt = Array.from({ length: BEANS }, () => {
    const r = 1.3 + rand() ** 1.6 * 0.24
    return { a: rand() * TAU, r, y: (rand() - 0.5) * 0.09, size: 0.038 + rand() * 0.028, axis: new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize(), turn: rand() * TAU, spin: (rand() - 0.5) * 1.2, speed: 0.1 / r }
  })
  const beans = swarm(bean(), new THREE.MeshPhysicalMaterial({ roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.3, ...painted }), BEANS, () => undefined)
  roam(beans, 1.9)
  const ring = new THREE.Group()
  ring.rotation.set(-0.3, 0, 0.18)
  ring.add(beans)
  object.add(ring)
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3()

  return {
    object,
    animate: (time, _, close) => {
      // The mended side stays in view.
      globe.rotation.y = -0.1 + Math.sin(time * look.spin * 0.9) * 0.8
      if (!close) {return}
      belt.forEach((b, i) => {
        const a = b.a + time * b.speed
        beans.setMatrixAt(i, m.compose(p.set(Math.sin(a) * b.r, b.y, Math.cos(a) * b.r), q.setFromAxisAngle(b.axis, b.turn + time * b.spin), s.setScalar(b.size)))
      })
      beans.instanceMatrix.needsUpdate = true
    },
  }
}

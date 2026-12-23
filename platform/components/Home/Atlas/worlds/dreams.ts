import * as THREE from 'three'
import { TAU, at, crafted, fbm, glowing, painted, roam, seeded, swarm, type WorldBuilder } from './kit'

const AROUND = 168
/** Half angle of the break in the stone. */
const BREAK = 0.98
const WALL = 0.27

/** How the break wanders around the opening. */
const edge = (a: number) => BREAK + (fbm(Math.sin(a) * 1.6 + 7, Math.cos(a) * 1.6, 3.1, 4) - 0.5) * 0.62

/** The crust, and the banded wall of the break with the hollow behind it: one surface turned around +z, cut where the finish changes. */
function stone(): { crust: THREE.BufferGeometry; agate: THREE.BufferGeometry } {
  const outer = 74, wall = 34, inner = 30
  const rows = outer + wall + inner
  const positions = new Float32Array(rows * AROUND * 3), colors = new Float32Array(rows * AROUND * 3)
  const index: number[] = []
  const p = new THREE.Vector3(), c = new THREE.Color()
  const crust = new THREE.Color('#3f3640'), dust = new THREE.Color('#857886'), deep = new THREE.Color('#1d1030')
  const bands = ['#cfc6d8', '#6b5a86', '#e9e2ef', '#41305e', '#a995c9', '#f4eefa', '#5a3f8c'].map(v => new THREE.Color(v))
  for (let row = 0; row < rows; row++) {
    for (let i = 0; i < AROUND; i++) {
      const a = (i / AROUND) * TAU
      const lip = edge(a)
      let theta: number, r: number
      if (row < outer) {
        theta = Math.PI - (1 - (1 - row / (outer - 1)) ** 1.25) * (Math.PI - lip)
      } else if (row < outer + wall) {
        theta = lip + ((row - outer + 1) / wall) * 0.05
      } else {
        theta = lip + 0.05 + ((row - outer - wall + 1) / inner) * (Math.PI - lip - 0.05)
      }
      p.set(Math.sin(theta) * Math.cos(a), Math.sin(theta) * Math.sin(a), Math.cos(theta))
      const rough = fbm(p.x * 2.6 + 3, p.y * 2.6, p.z * 2.6, 5)
      const pits = Math.abs(fbm(p.x * 6, p.y * 6 + 4, p.z * 6, 3) - 0.5)
      const skin = 0.94 + (rough - 0.5) * 0.2 - Math.max(0, 0.07 - pits) * 0.5
      if (row < outer) {
        r = skin
        c.copy(crust).lerp(dust, Math.max(0, rough - 0.42) * 1.9).multiplyScalar(0.45 + Math.min(1, pits * 9) * 0.6)
      } else if (row < outer + wall) {
        const depth = (row - outer + 1) / wall
        r = skin - WALL * depth
        const wave = depth * 6.2 + (rough - 0.5) * 2.2
        const band = Math.min(5.99, Math.max(0, wave))
        c.copy(bands[Math.floor(band)]).lerp(bands[Math.floor(band) + 1], (band % 1) ** 3).multiplyScalar(0.62)
      } else {
        r = 0.94 - WALL + (rough - 0.5) * 0.1
        c.copy(deep)
      }
      const k = (row * AROUND + i) * 3
      p.multiplyScalar(r).toArray(positions, k)
      c.toArray(colors, k)
      if (row < rows - 1) {
        const j = (i + 1) % AROUND
        const u = row * AROUND + i, v = row * AROUND + j
        index.push(u, v + AROUND, u + AROUND, u, v, v + AROUND)
      }
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  const agate = geometry.clone().setIndex(index.slice(outer * AROUND * 6))
  return { crust: geometry.setIndex(index.slice(0, outer * AROUND * 6)), agate }
}

/** A six sided crystal of height 1 that grows along +z, dark at the root and clear at the tip. */
function crystal(): THREE.BufferGeometry {
  const shaft = new THREE.CylinderGeometry(0.86, 1, 0.66, 6, 1, true).translate(0, 0.33, 0)
  const tip = new THREE.CylinderGeometry(0.06, 0.86, 0.34, 6, 1, false).translate(0, 0.83, 0)
  const parts = [shaft, tip].map(part => {
    const flat = part.toNonIndexed()
    part.dispose()
    flat.computeVertexNormals()
    return flat
  })
  const position = new Float32Array(parts.flatMap(part => [...part.getAttribute('position').array]))
  const normal = new Float32Array(parts.flatMap(part => [...part.getAttribute('normal').array]))
  parts.forEach(part => part.dispose())
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3))
  geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3))
  const colors = new Float32Array(position.length)
  for (let i = 0; i < position.length; i += 3) {
    const y = position[i + 1]
    colors.fill(0.16 + 0.84 * y * y, i, i + 3)
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  return geometry.rotateX(Math.PI / 2)
}

/** Crown Dreams: a geode. A plain dark stone outside, and what is inside only shows where it broke open. */
export const dreams: WorldBuilder = look => {
  const object = new THREE.Group()
  const rock = new THREE.Group()
  const { crust, agate } = stone()
  rock.add(new THREE.Mesh(agate, new THREE.MeshPhysicalMaterial({ roughness: 0.5, clearcoat: 0.35, clearcoatRoughness: 0.3, ...painted })))
  rock.add(new THREE.Mesh(crust, crafted(new THREE.MeshStandardMaterial({ roughness: 0.88, ...painted }), {
    // Bubbles that burst while the lava cooled.
    relief: `
      vec2 pit = drops(p * 15.0), small = drops(p * 34.0);
      return cloud(p * 22.0) * 0.8 + cloud(p * 55.0) * 0.4
        - smoothstep(0.34 * pit.y, 0.1 * pit.y, pit.x) * 1.5 - smoothstep(0.3, 0.1, small.x) * 0.6;`,
    depth: 0.014,
  })))

  const rand = seeded(41)
  const tints = ['#8a5cf0', '#b48cff', '#6a3bd1', '#d9c2ff', '#9a6bff'].map(v => new THREE.Color(v))
  const gem = glowing(new THREE.MeshStandardMaterial({ roughness: 0.06, metalness: 0.12, flatShading: true, envMapIntensity: 2.4, ...painted }), 0.55)
  const up = new THREE.Vector3(0, 0, 1), way = new THREE.Vector3(), side = new THREE.Vector3(), spot = new THREE.Vector3(), turn = new THREE.Quaternion(), size = new THREE.Vector3()
  rock.add(swarm(crystal(), gem, 460, (i, m, c) => {
    // Evenly over the hollow, denser and longer toward the back.
    const t = (i + 0.5) / 460
    const theta = Math.acos(Math.max(-1, Math.cos(BREAK - 0.02) - t * (1 + Math.cos(BREAK - 0.02))))
    const a = i * 2.399963 + rand() * 0.3
    spot.set(Math.sin(theta) * Math.cos(a), Math.sin(theta) * Math.sin(a), Math.cos(theta))
    way.copy(spot).negate().addScaledVector(way.set(rand() - 0.5, rand() - 0.5, rand() - 0.5), 0.75)
    way.addScaledVector(spot, -1).normalize()
    const deep = Math.min(1, (theta - BREAK) / 1.2)
    const long = (0.09 + 0.2 * rand() ** 1.7) * (0.75 + 0.75 * deep)
    const wide = long * (0.13 + 0.12 * rand())
    m.compose(spot.multiplyScalar(0.69), turn.setFromUnitVectors(up, way), size.set(wide, wide, long))
    c.copy(tints[Math.floor(rand() * tints.length)]).multiplyScalar(0.55 + rand() * 0.6)
  }, true))

  // Small pale points crowd the rim, where the crystals had no room to grow.
  const pale = ['#cdb9ee', '#e9e0f6', '#a98be0', '#f6f1fb'].map(v => new THREE.Color(v))
  rock.add(swarm(crystal(), gem, 620, (i, m, c) => {
    const a = i * 2.399963
    const inward = rand() ** 1.5
    const theta = edge(a) + 0.045 + inward * 0.3
    spot.set(Math.sin(theta) * Math.cos(a), Math.sin(theta) * Math.sin(a), Math.cos(theta))
    // They stand on the wall of the hollow and lean toward the opening.
    way.set(-Math.cos(a), -Math.sin(a), 0.5).addScaledVector(side.set(rand() - 0.5, rand() - 0.5, rand() - 0.5), 0.9).normalize()
    const long = (0.045 + 0.05 * rand()) * (0.8 + inward * 0.9)
    const wide = long * (0.34 + 0.2 * rand())
    m.compose(spot.multiplyScalar(0.715 - inward * 0.02), turn.setFromUnitVectors(up, way), size.set(wide, wide, long))
    c.copy(pale[Math.floor(rand() * pale.length)]).lerp(tints[i % tints.length], inward * 0.8).multiplyScalar(0.72 + rand() * 0.4)
  }, true))

  // A few crystals pushed out through the crust.
  const clusters = [[0.5, 2.5], [-0.62, -1.9], [0.95, -2.9]] as const
  rock.add(swarm(crystal(), gem, 27, (i, m, c) => {
    const [lat, lon] = clusters[i % 3]
    at(lat + (rand() - 0.5) * 0.24, lon + (rand() - 0.5) * 0.24, spot)
    way.copy(at(lat, lon, way)).lerp(spot, 3.2).normalize()
    const long = 0.1 + 0.2 * rand()
    m.compose(spot.multiplyScalar(0.9), turn.setFromUnitVectors(up, way), size.set(long * 0.17, long * 0.17, long))
    c.copy(tints[i % tints.length]).multiplyScalar(0.8)
  }, true))
  object.add(rock)

  // Splinters of the piece that broke off, still in front of the opening.
  const splinters = Array.from({ length: 20 }, () => ({ a: rand() * TAU, y: 0.62 + rand() * 0.45, r: 0.86 + rand() * 0.34, s: 0.05 + rand() * 0.09, spin: rand() * 2 - 1 }))
  const chips = swarm(crystal(), gem, splinters.length, (_, __, c) => { c.copy(tints[Math.floor(rand() * tints.length)]) }, true)
  const m = new THREE.Matrix4(), axis = new THREE.Vector3(0.4, 1, 0.2).normalize()
  roam(chips, 1.7)
  rock.add(chips)

  return {
    object,
    animate: (time, _, close) => {
      // The break keeps facing the visitor.
      rock.rotation.set(-0.12 + Math.sin(time * 0.19) * 0.07, -0.42 + Math.sin(time * look.spin * 3) * 0.3, 0)
      if (!close) {return}
      splinters.forEach((s, i) => {
        const a = s.a + time * 0.05
        m.compose(spot.set(Math.sin(a) * s.r, Math.cos(a) * s.r, s.y), turn.setFromAxisAngle(axis, s.a * 3 + time * s.spin * 0.4), size.set(s.s * 0.3, s.s * 0.3, s.s))
        chips.setMatrixAt(i, m)
      })
      chips.instanceMatrix.needsUpdate = true
    },
  }
}

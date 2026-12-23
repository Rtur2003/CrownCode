import * as THREE from 'three'
import { TAU, at, box, gear, fbm, glowing, join, matte, metal, noise, paint, painted, poles, smooth, stand, swarm, turned, wire, type WorldBuilder } from './kit'

const STEPS = 32
const ROW_STEP = 0.25
/** One row of pads per sound, in the colours of the console on the FL-MCP page. */
const ROWS: { color: string; hits: string }[] = [
  { color: '#ffd23f', hits: 'x.x.x.x.x.x.x.xx' },
  { color: '#ff8a3c', hits: '....x.......x...' },
  { color: '#9fd0ff', hits: '..x..x....x..x..' },
  { color: '#ff4a2e', hits: 'x..x..x...x..x..' },
  { color: '#ffb23f', hits: 'x.x.xxx.x.x.x.xx' },
  { color: '#ff8a3c', hits: '....x..x....x...' },
  { color: '#9fd0ff', hits: 'x.......x..x....' },
]
/** This row has knobs instead of pads, one for every two steps. */
const KNOBS = 3
const EDGE = ((ROWS.length - 1) / 2) * ROW_STEP + 0.16

/** The outline of a knob with grips around it. */
function grip(radius: number, teeth: number): THREE.Shape {
  const shape = new THREE.Shape()
  for (let i = 0; i <= teeth * 4; i++) {
    const a = (i / (teeth * 4)) * TAU
    const r = radius * (i % 4 < 2 ? 1 : 0.94)
    if (i === 0) {shape.moveTo(r, 0)}
    else {shape.lineTo(Math.cos(a) * r, Math.sin(a) * r)}
  }
  return shape
}

/** A large knob, standing on the pole. */
const knob = (radius: number, height: number) =>
  new THREE.ExtrudeGeometry(grip(radius, 28), { depth: height, bevelEnabled: true, bevelThickness: 0.014, bevelSize: 0.014, bevelSegments: 3 }).rotateX(-Math.PI / 2)

/** A key of the keyboard around the pole: narrower towards the pole. `y` runs from its front edge to its back. */
function key(front: number, back: number, length: number, height: number): THREE.BufferGeometry {
  const shape = new THREE.Shape()
  shape.moveTo(-front / 2, -length / 2)
  shape.lineTo(front / 2, -length / 2)
  shape.lineTo(back / 2, length / 2)
  shape.lineTo(-back / 2, length / 2)
  shape.closePath()
  return new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: true, bevelThickness: 0.007, bevelSize: 0.005, bevelSegments: 2 })
}

/** Four octaves around the pole. */
const WHITES = 28
/** Black keys stand after these white keys of an octave. */
const SHARPS = [0, 1, 3, 4, 5]
/** What the keyboard plays: a white key for each step, or none. */
const TUNE = [14, -1, 18, -1, 21, 18, -1, 16, 14, -1, 11, -1, 16, -1, 18, 20]
/** The keyboard lies between these latitudes. */
const KEYS = [EDGE + 0.045, 1.262] as const

/** FL-MCP: the console from its page wrapped around a globe, with the beat running round it. */
export const fl: WorldBuilder = look => {
  const object = new THREE.Group()
  const globe = new THREE.Group()
  const brass = metal('#d9a24a', 0.28)
  globe.add(new THREE.Mesh(new THREE.SphereGeometry(0.915, 96, 56), matte('#15100d', 0.5)))

  const rubber = glowing(new THREE.MeshPhysicalMaterial({ roughness: 0.46, clearcoat: 0.25, clearcoatRoughness: 0.4 }), 2.1)
  const lat = (row: number) => ((ROWS.length - 1) / 2 - row) * ROW_STEP
  const lon = (step: number) => ((step + 0.5) / STEPS) * TAU
  const size = new THREE.Vector3(), tip = new THREE.Matrix4(), turnKey = new THREE.Matrix4()
  const ivory = new THREE.Color('#e9dfc8')
  // The knob row keeps its places in the list, but its pads are only the short lamps under the knobs.
  const pads = swarm(paint(box(1, 0.19, 0.085, 0.03), '#ffffff'), rubber, ROWS.length * STEPS, (i, m) => {
    const row = Math.floor(i / STEPS)
    const wide = (Math.cos(lat(row)) * TAU) / STEPS - 0.036
    if (row === KNOBS) {stand(-0.095, lon(i % STEPS), 0.905, m).scale(size.set(wide * 0.62, 0.14, 1))}
    else {stand(lat(row), lon(i % STEPS), 0.945, m).scale(size.set(wide, 1, 1))}
  }, true)
  globe.add(pads)

  // Every knob stands at the value of its channel, on a printed scale of eleven strokes.
  const dials = STEPS / 2
  const angle = (i: number) => 2.4 - 4.8 * noise(i * 1.9, 4.2, 0.7)
  const spots = (i: number, out: THREE.Matrix4, r: number) => stand(0.02, ((i + 0.5) / dials) * TAU, r, out)
  const cap = new THREE.ExtrudeGeometry(grip(0.066, 16), { depth: 0.07, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.008, bevelSegments: 2 })
  globe.add(swarm(cap, matte('#e2d3b4', 0.42), dials, (i, m) => { spots(i, m, 0.92).multiply(tip.makeRotationZ(angle(i))) }))
  globe.add(swarm(turned([[0, 0.083], [0.046, 0.083], [0.05, 0.079], [0.05, 0.07]], 28, 0.002).rotateX(Math.PI / 2), metal('#e0ae5a', 0.24), dials, (i, m) => { spots(i, m, 0.92) }))
  globe.add(swarm(box(0.011, 0.05, 0.006, 0.002).translate(0, 0.036, 0.085), matte('#1a120e', 0.5), dials, (i, m) => { spots(i, m, 0.92).multiply(tip.makeRotationZ(angle(i))) }))
  globe.add(swarm(new THREE.BoxGeometry(0.0055, 0.018, 0.004).translate(0, 0.092, 0), matte('#e9dcc3', 0.6), dials * 11, (i, m) => {
    spots(Math.floor(i / 11), m, 0.918).multiply(tip.makeRotationZ(2.4 - 0.48 * (i % 11)))
  }))
  // The running light: one small lamp per step above the top row and under the bottom one.
  const lamps = swarm(paint(new THREE.SphereGeometry(0.013, 12, 8), '#ffffff'), rubber, STEPS * 2, (i, m) => { stand((i < STEPS ? 1 : -1) * (EDGE - 0.032), lon(i % STEPS), 0.927, m) }, true)
  globe.add(lamps)

  // A keyboard around the pole. The keys that the beat plays go down.
  const reach = KEYS[1] - KEYS[0], middle = (KEYS[0] + KEYS[1]) / 2
  const wide = (lat: number, gap: number) => (Math.cos(lat) * TAU) / WHITES - gap
  const whites = swarm(key(wide(KEYS[0], 0.022), wide(KEYS[1], 0.02), reach - 0.012, 0.05), new THREE.MeshPhysicalMaterial({ roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.2 }), WHITES, (i, m, c) => {
    stand(middle, ((i + 0.5) / WHITES) * TAU, 0.932, m)
    c.copy(ivory)
  }, true)
  const back = KEYS[1] - reach * 0.32
  globe.add(whites, swarm(key(wide(KEYS[1] - reach * 0.62, 0) * 0.56, wide(KEYS[1], 0) * 0.58, reach * 0.62, 0.075), new THREE.MeshPhysicalMaterial({ color: '#0d0a09', roughness: 0.28, clearcoat: 0.8, clearcoatRoughness: 0.16 }), (WHITES / 7) * SHARPS.length, (i, m) => {
    const octave = Math.floor(i / SHARPS.length)
    stand(back, ((octave * 7 + SHARPS[i % SHARPS.length] + 1) / WHITES) * TAU, 0.94, m)
  }))

  // Brass seams between the rows, walnut below and as a rim around the keyboard.
  const seams = Array.from({ length: ROWS.length + 1 }, (_, row) => {
    const y = lat(row - 0.5)
    const r = 0.932
    return new THREE.TorusGeometry(Math.cos(y) * r, 0.007, 6, 110).rotateX(Math.PI / 2).translate(0, Math.sin(y) * r, 0)
  })
  const dome: [number, number][] = Array.from({ length: 9 }, (_, i) => {
    const a = EDGE + 0.03 + (i / 8) * (Math.PI / 2 - EDGE - 0.24)
    return [Math.cos(a) * 1.0, Math.sin(a) * 1.0]
  })
  const wood = new THREE.Color('#5a2f17'), grain = new THREE.Color('#2a130a')
  const walnut = turned([[Math.cos(EDGE) * 0.9, Math.sin(EDGE) * 0.9], ...dome, [0.1, Math.sin(Math.PI / 2 - 0.2)]], 90, 0.006)
  const rail = turned([[Math.cos(EDGE) * 0.9, Math.sin(EDGE) * 0.9], [Math.cos(EDGE) * 0.99, Math.sin(EDGE) * 0.99], [Math.cos(KEYS[0] - 0.008) * 0.99, Math.sin(KEYS[0] - 0.008) * 0.99], [Math.cos(KEYS[0] - 0.008) * 0.9, Math.sin(KEYS[0] - 0.008) * 0.9]], 90, 0.006)
  globe.add(new THREE.Mesh(paint(join([walnut.rotateX(Math.PI), rail]), (p, _, c) => {
    const rings = p.z * 5 + fbm(p.x * 0.9 + 3, p.y * 2, p.z * 2.4, 3) * 2.6
    c.copy(wood).lerp(grain, smooth(0.1, 0.9, 0.5 + 0.5 * Math.sin(rings * 7)) * 0.7)
  }), new THREE.MeshPhysicalMaterial({ roughness: 0.42, clearcoat: 0.45, clearcoatRoughness: 0.25, ...painted })))
  // The strip of red felt behind the keys of a piano.
  globe.add(new THREE.Mesh(turned([[0.312, 0.93], [0.312, 0.968], [0.296, 0.972], [0.29, 0.93]], 70, 0.004), matte('#8f1d1a', 0.95)))
  // A collar around each knob, and the mark that shows where it points.
  globe.add(new THREE.Mesh(poles(join([
    turned([[0.3, 0.95], [0.3, 1.0], [0.235, 1.0], [0.235, 0.95]], 70, 0.008),
    box(0.018, 0.012, 0.12, 0.004).translate(0, 1.132, 0.085),
  ])), matte('#0f0b09', 0.4)))
  globe.add(new THREE.Mesh(join([...seams, poles(knob(0.185, 0.13).translate(0, 0.985, 0))]), brass))

  // The scale printed on the wood below.
  globe.add(swarm(new THREE.BoxGeometry(1, 1, 0.006), matte('#ecdcb8', 0.6), 31, (k, m) => {
    const long = k % 5 ? 0.035 : 0.06
    stand(-(Math.PI / 2 - 0.35 - long / 2), 0.55 + (k / 30) * (TAU - 1.1), 1.0, m).scale(size.set(k % 5 ? 0.006 : 0.011, long, 1))
  }))

  // Patch cables from one part of the project to another.
  const jacks: { lat: number; lon: number }[] = []
  const cables: [from: [number, number], to: [number, number], bulge: number, color: string][] = [
    [[0.125, 0.55], [-0.375, 2.35], 0.5, look.accent],
    [[0.375, -0.5], [-0.125, -2.1], 0.42, '#efe3cb'],
    [[-0.375, 3.3], [0.375, 4.4], 0.38, '#c0392b'],
  ]
  const leads = cables.map(([from, to, bulge, color]) => {
    const points = Array.from({ length: 13 }, (_, i) => {
      const t = i / 12
      const hang = Math.sin(Math.PI * t)
      return at(from[0] + (to[0] - from[0]) * t - hang * 0.12, from[1] + (to[1] - from[1]) * t).multiplyScalar(1.13 + bulge * hang ** 0.8)
    })
    jacks.push({ lat: from[0], lon: from[1] }, { lat: to[0], lon: to[1] })
    return paint(wire(points, 0.017, false, 90, 9), color)
  })
  globe.add(new THREE.Mesh(join(leads), matte('#ffffff', 0.5, painted)))
  const place = (i: number, m: THREE.Matrix4) => { stand(jacks[i].lat, jacks[i].lon, 0.93, m) }
  globe.add(swarm(turned([[0, 0], [0.05, 0], [0.05, 0.03], [0.03, 0.04], [0.03, 0.09]], 24, 0.004).rotateX(Math.PI / 2), brass, jacks.length, place))
  // The plugs: a knurled sleeve, a black body and the soft collar that keeps the cable from breaking.
  globe.add(swarm(gear(22, 0.0034, 0.045, 0).rotateX(Math.PI / 2).translate(0, 0, 0.085), metal('#c9c0ae', 0.3), jacks.length, place))
  globe.add(swarm(turned([[0.034, 0.128], [0.036, 0.135], [0.036, 0.19], [0.026, 0.2], [0.026, 0.208], [0.03, 0.212], [0.022, 0.222], [0.026, 0.228], [0.02, 0.24], [0, 0.24]], 24, 0.002).rotateX(Math.PI / 2), matte('#181210', 0.45), jacks.length, place))
  object.add(globe)

  const off = new THREE.Color('#2e2620'), color = new THREE.Color(), played = new THREE.Color(look.accent), matrix = new THREE.Matrix4()
  return {
    object,
    animate: (time, _, close) => {
      globe.rotation.y = time * look.spin * 0.7
      // Eight steps a second is 120 BPM. The lamps fade between steps, but only up close.
      const beat = time * 8
      if (!close) {return}
      ROWS.forEach((row, r) => {
        for (let step = 0; step < STEPS; step++) {
          color.copy(off)
          if (row.hits[step % 16] === 'x') {
            const since = (((beat - step) % STEPS) + STEPS) % STEPS
            color.set(row.color).multiplyScalar(0.42 + 0.62 * Math.exp(-since * 0.42))
          }
          pads.setColorAt(r * STEPS + step, color)
        }
      })
      for (let i = 0; i < WHITES; i++) {
        // How long ago the tune last played this key, in steps.
        const since = Math.min(...TUNE.map((note, step) => (note === i ? (((beat - step) % TUNE.length) + TUNE.length) % TUNE.length : TUNE.length)))
        const down = since < 1.6 ? 1 : Math.exp(-(since - 1.6) * 3)
        stand(middle, ((i + 0.5) / WHITES) * TAU, 0.932, matrix).multiply(tip.makeTranslation(0, reach / 2, 0)).multiply(turnKey.makeRotationX(down * 0.07)).multiply(tip.makeTranslation(0, -reach / 2, 0))
        whites.setMatrixAt(i, matrix)
        whites.setColorAt(i, color.copy(ivory).lerp(played, down * 0.75))
      }
      whites.instanceMatrix.needsUpdate = true
      if (whites.instanceColor) {whites.instanceColor.needsUpdate = true}
      for (let i = 0; i < STEPS * 2; i++) {
        const since = (((beat - (i % STEPS)) % STEPS) + STEPS) % STEPS
        lamps.setColorAt(i, color.set('#ff5a36').multiplyScalar(0.16 + 1.3 * Math.exp(-since * 1.1)))
      }
      if (pads.instanceColor) {pads.instanceColor.needsUpdate = true}
      if (lamps.instanceColor) {lamps.instanceColor.needsUpdate = true}
    },
  }
}

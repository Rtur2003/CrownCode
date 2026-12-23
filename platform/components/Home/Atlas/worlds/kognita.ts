import * as THREE from 'three'
import { TAU, box, crafted, gear, glowing, join, matte, metal, paint, painted, poles, seeded, stand, swarm, turned, wire, type WorldBuilder } from './kit'

/** A flat ring around y. */
const hoop = (radius: number, width: number, thickness: number, segments = 140) =>
  turned([[radius, -thickness / 2], [radius + width, -thickness / 2], [radius + width, thickness / 2], [radius, thickness / 2], [radius, -thickness / 2]], segments, 0.004)

/** A stretch of the day on a ring. */
const stretch = (radius: number, width: number, from: number, length: number) =>
  new THREE.LatheGeometry([
    new THREE.Vector2(radius, -0.016), new THREE.Vector2(radius + width, -0.016), new THREE.Vector2(radius + width, 0.016), new THREE.Vector2(radius, 0.016), new THREE.Vector2(radius, -0.016),
  ], Math.max(4, Math.round(length * 24)), from, length)

/** Size of the teeth: the wheels mesh because it is the same for all of them. */
const MODULE = 0.0135
const PLATE = 0.62
interface Wheel { x: number; z: number; teeth: number; spokes: number; steel?: boolean }
/** The train, from the barrel to the escape wheel. Each wheel is placed so that it just touches the one before it. */
const TRAIN: Wheel[] = [[44, 5, 0], [30, 4, -0.62], [20, 3, 1.02]].reduce<Wheel[]>((train, [teeth, spokes, angle], i) => {
  const last = train[i - 1]
  const reach = last ? (MODULE * (last.teeth + teeth)) / 2 : 0
  return [...train, { x: last ? last.x + Math.cos(angle) * reach : -0.24, z: last ? last.z + Math.sin(angle) * reach : -0.06, teeth, spokes, steel: i === 2 }]
}, [])
const BALANCE = { x: 0.1, z: 0.36, radius: 0.2 }

/** A bridge over the wheels: a plate with round ends from one arbor to the next. */
function bridge(points: [number, number][], width: number): THREE.BufferGeometry {
  const links = points.slice(1).map(([x, z], i) => {
    const [fx, fz] = points[i]
    const length = Math.hypot(x - fx, z - fz)
    const shape = new THREE.Shape()
    shape.absarc(0, 0, width, Math.PI / 2, Math.PI * 1.5, false)
    shape.absarc(length, 0, width, -Math.PI / 2, Math.PI / 2, false)
    return new THREE.ExtrudeGeometry(shape, { depth: 0.022, bevelEnabled: true, bevelThickness: 0.007, bevelSize: 0.007, bevelSegments: 2, curveSegments: 14 })
      .rotateX(-Math.PI / 2).rotateY(-Math.atan2(z - fz, x - fx)).translate(fx, 0, fz)
  })
  return join(links)
}

/** Kognita: a day of activity as clockwork, closed inside smoked glass because it never leaves the machine. */
export const kognita: WorldBuilder = look => {
  const object = new THREE.Group()
  const steel = metal('#a9bcbe', 0.28), brass = metal('#d9b066', 0.26), blued = metal('#3f6fe0', 0.24)
  const ruby = new THREE.MeshPhysicalMaterial({ color: '#c21230', roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.04, emissive: '#7a0418', emissiveIntensity: 0.55 })

  // The movement leans toward the visitor, like a watch held up to be read.
  const movement = new THREE.Group()
  movement.rotation.set(0.6, 0, 0.12)
  const plate = turned([[0, -0.015], [PLATE - 0.02, -0.015], [PLATE - 0.02, 0.006], [PLATE, 0.006], [PLATE, -0.05], [0, -0.05]], 120, 0.005)
  movement.add(new THREE.Mesh(plate, crafted(metal('#22373d', 0.46), {
    // Perlage: overlapping rounds ground into the plate with a small peg.
    relief: `
      vec2 q = p.xz * 13.0;
      q.x += 0.5 * mod(floor(q.y), 2.0);
      float far = length(fract(q) - 0.5);
      return (sin(far * 52.0) * 0.35 * (1.0 - smoothstep(0.6, 1.8, fwidth(p.x) * 13.0 * 52.0)) - far * far * 1.3) * step(-0.02, p.y) * (1.0 - smoothstep(0.06, 0.2, fwidth(p.x) * 13.0));`,
    depth: 0.0016,
  })))
  const wheels = TRAIN.map(({ teeth, spokes, steel: pale }, i) => {
    const wheel = new THREE.Mesh(gear(teeth, MODULE, 0.026, spokes), pale ? steel : brass)
    wheel.position.set(TRAIN[i].x, 0.012, TRAIN[i].z)
    movement.add(wheel)
    return wheel
  })
  // The balance swings on its spiral spring and gives the beat.
  const balance = new THREE.Group()
  const { radius: R } = BALANCE
  balance.add(new THREE.Mesh(join([
    turned([[R - 0.03, -0.014], [R, -0.014], [R, 0.014], [R - 0.03, 0.014], [R - 0.03, -0.014]], 80, 0.004),
    box(R * 2 - 0.03, 0.014, 0.026, 0.004), new THREE.CylinderGeometry(0.03, 0.03, 0.03, 24),
  ]), metal('#e6bd74', 0.2)))
  balance.add(new THREE.Mesh(join(Array.from({ length: 12 }, (_, i) => new THREE.CylinderGeometry(0.009, 0.009, 0.02, 10).rotateZ(Math.PI / 2).translate(R + 0.008, 0, 0).rotateY((i / 12) * TAU))), steel))
  balance.add(new THREE.Mesh(wire(Array.from({ length: 90 }, (_, i) => {
    const a = (i / 89) * TAU * 4.5, r = 0.034 + (i / 89) * 0.095
    return new THREE.Vector3(Math.cos(a) * r, 0.024, Math.sin(a) * r)
  }), 0.0028, false, 260, 5), blued))
  balance.position.set(BALANCE.x, 0.06, BALANCE.z)
  movement.add(balance)

  // Bridges hold the arbors from above: brushed, with a polished edge, on blued screws.
  const [barrel, second, escape] = TRAIN
  const bridges = join([
    bridge([[barrel.x - 0.3, barrel.z + 0.18], [barrel.x, barrel.z]], 0.042),
    bridge([[second.x + 0.06, second.z - 0.14], [second.x, second.z], [escape.x, escape.z], [escape.x + 0.13, escape.z + 0.08]], 0.034),
    bridge([[BALANCE.x + 0.24, BALANCE.z - 0.03], [BALANCE.x, BALANCE.z]], 0.036).translate(0, 0.045, 0),
  ]).translate(0, 0.05, 0)
  movement.add(new THREE.Mesh(bridges, crafted(metal('#93a9ad', 0.3), {
    relief: 'float line = (p.x + p.z) * 260.0; return sin(line) * (1.0 - smoothstep(0.7, 2.2, fwidth(line)));',
    depth: 0.0006,
  })))
  const holes: [number, number, number][] = [[barrel.x, 0.082, barrel.z], [second.x, 0.082, second.z], [escape.x, 0.082, escape.z], [BALANCE.x, 0.127, BALANCE.z], [-0.12, 0.006, 0.42], [0.42, 0.006, 0.2]]
  movement.add(swarm(turned([[0.014, 0.004], [0.027, 0.006], [0.031, 0], [0.031, -0.01]], 26, 0.002), brass, holes.length, (i, m) => { m.setPosition(...holes[i]) }))
  movement.add(swarm(new THREE.SphereGeometry(0.02, 18, 10).scale(1, 0.5, 1), ruby, holes.length, (i, m) => { m.setPosition(...holes[i]) }))
  const bolts: [number, number, number][] = [
    [barrel.x - 0.3, 0.082, barrel.z + 0.18], [second.x + 0.06, 0.082, second.z - 0.14], [escape.x + 0.13, 0.082, escape.z + 0.08], [BALANCE.x + 0.24, 0.127, BALANCE.z - 0.03],
    ...Array.from({ length: 9 }, (_, i): [number, number, number] => [Math.cos(i * 0.7 + 0.2) * (PLATE - 0.05), 0.008, Math.sin(i * 0.7 + 0.2) * (PLATE - 0.05)]),
  ]
  const slot = box(0.034, 0.004, 0.006, 0.001).translate(0, 0.007, 0)
  movement.add(swarm(new THREE.CylinderGeometry(0.02, 0.022, 0.014, 20), blued, bolts.length, (i, m) => { m.setPosition(...bolts[i]) }))
  movement.add(swarm(slot, matte('#0a1020', 0.6), bolts.length, (i, m) => { m.makeRotationY(i * 1.9).setPosition(...bolts[i]) }))
  // Pins on both sides carry it in the cage.
  const pin = new THREE.CylinderGeometry(0.014, 0.014, 0.4, 14).rotateZ(Math.PI / 2)
  movement.add(new THREE.Mesh(join([pin.clone().translate(PLATE + 0.18, -0.02, 0), pin.translate(-PLATE - 0.18, -0.02, 0)]), steel))
  object.add(movement)

  // The day itself: what was done, when and for how long, as enamel on three rings.
  const lamp = glowing(matte('#ffffff', 0.32, painted), 1.1)
  const shades = [look.accent, '#4fb3c4', '#f1d9a6']
  const rand = seeded(9)
  const rings = [0.7, 0.785, 0.87].map((radius, k) => {
    const ring = new THREE.Group()
    ring.add(new THREE.Mesh(hoop(radius, 0.05, 0.02, 160), steel))
    const stretches: THREE.BufferGeometry[] = []
    let a = rand() * 2
    const end = a + TAU - 0.3
    while (a < end) {
      const length = Math.min(end - a, 0.08 + rand() ** 2 * 1.1)
      stretches.push(paint(stretch(radius + 0.01, 0.03, a, length), shades[Math.floor(rand() * 3)]))
      a += length + 0.06 + rand() * 0.5
    }
    ring.add(new THREE.Mesh(join(stretches), lamp))
    ring.rotation.set([1.25, -0.5, 0.28][k], 0, [0.5, 1.15, -0.62][k])
    object.add(ring)
    return ring
  })

  const back = new THREE.Mesh(new THREE.SphereGeometry(0.985, 72, 48), new THREE.MeshBasicMaterial({ color: '#0a181c', transparent: true, opacity: 0.72, side: THREE.BackSide, depthWrite: false }))
  const glass = new THREE.Mesh(new THREE.SphereGeometry(0.985, 96, 64), new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uTint: { value: new THREE.Color(look.atmosphere) }, uLight: { value: new THREE.Vector3(-0.72, 0.5, 0.48).normalize() } },
    vertexShader: /* glsl */ `
      varying vec3 vNormalW;
      varying vec3 vViewW;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vViewW = cameraPosition - world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    // Glass is only seen where it bends the view: a rim, and two windows of the room in it.
    fragmentShader: /* glsl */ `
      uniform vec3 uTint;
      uniform vec3 uLight;
      varying vec3 vNormalW;
      varying vec3 vViewW;
      float pane(vec3 r, vec3 side, vec3 to, vec2 size) {
        vec3 up = normalize(cross(to, side));
        vec3 across = cross(up, to);
        vec2 q = vec2(dot(r, across), dot(r, up)) / max(dot(r, to), 0.001);
        vec2 e = smoothstep(size, size * 0.72, abs(q));
        float bars = smoothstep(0.012, 0.03, abs(q.x)) * smoothstep(0.012, 0.03, abs(q.y));
        // The sky in the window is brighter at the top.
        float sky = mix(0.3, 1.25, smoothstep(-1.0, 1.0, q.y / size.y + 0.5 * q.x / size.x));
        return e.x * e.y * bars * sky * step(0.0, dot(r, to));
      }
      void main() {
        vec3 N = normalize(vNormalW);
        vec3 V = normalize(vViewW);
        float facing = clamp(dot(N, V), 0.0, 1.0);
        float rim = pow(1.0 - facing, 3.2);
        vec3 R = reflect(-V, N);
        float window = pane(R, vec3(0.0, 1.0, 0.0), uLight, vec2(0.42, 0.5));
        float low = pane(R, vec3(0.0, 1.0, 0.0), normalize(vec3(0.8, -0.45, 0.3)), vec2(0.3, 0.16));
        vec3 color = uTint * rim * 1.25 + vec3(1.0, 0.96, 0.88) * window * 0.62 + uTint * low * 0.3;
        gl_FragColor = vec4(color, clamp(rim * 0.8 + window * 0.62 + low * 0.25 + 0.03, 0.0, 1.0));
        #include <colorspace_fragment>
      }
    `,
  }))
  back.renderOrder = -1
  glass.renderOrder = 2
  object.add(back, glass)

  // The brass cage that holds the glass, with the 24 hours engraved around it.
  const cage = new THREE.Group()
  const foot = turned([[0, 1.14], [0.03, 1.14], [0.045, 1.09], [0.045, 1.04], [0.11, 1.02], [0.12, 0.97]], 40, 0.008)
  const band = hoop(0.992, 0.026, 0.036, 130).rotateX(Math.PI / 2)
  cage.add(new THREE.Mesh(join([hoop(0.992, 0.115, 0.03, 180), band.clone().rotateY(Math.PI / 2), band, poles(foot)]), brass))
  cage.add(swarm(new THREE.BoxGeometry(1, 0.002, 1), matte('#1c1206', 0.7), 144, (i, m) => {
    const long = i % 36 === 0 ? 0.085 : i % 6 === 0 ? 0.06 : 0.028
    stand(0, (i / 144) * TAU, 1.098 - long / 2, m).scale(new THREE.Vector3(i % 6 ? 0.004 : i % 36 ? 0.008 : 0.018, 1, long))
    m.setPosition(new THREE.Vector3().setFromMatrixPosition(m).setY(0.0155))
  }))
  object.add(cage)
  // The hand runs around the outside and points at the hour.
  const hand = new THREE.Group()
  hand.add(new THREE.Mesh(join([box(0.05, 0.02, 0.07, 0.006).translate(0, 0.03, 1.13), new THREE.ConeGeometry(0.02, 0.09, 4).rotateX(-Math.PI / 2).scale(1, 0.4, 1).translate(0, 0.03, 1.06)]), matte('#ffe9c0', 0.4, { emissive: '#ffd890', emissiveIntensity: 0.8 })))
  cage.add(hand)

  // Tooth meets gap: the turn of each wheel follows from the one before it.
  const turns = (first: number) => TRAIN.reduce<number[]>((found, wheel, i) => {
    if (!i) {return [first]}
    const last = TRAIN[i - 1]
    const way = Math.atan2(wheel.z - last.z, wheel.x - last.x)
    return [...found, ((0.5 - ((way + found[i - 1]) * last.teeth) / TAU) * TAU) / wheel.teeth - way - Math.PI]
  }, [])

  return {
    object,
    animate: time => {
      cage.rotation.y = 0.62 + Math.sin(time * look.spin * 0.8) * 0.25
      rings.forEach((ring, k) => { ring.rotation.y = time * (0.1 + k * 0.05) * (k % 2 ? -1 : 1) })
      turns(time * 0.16).forEach((turn, i) => { wheels[i].rotation.y = turn })
      balance.rotation.y = Math.sin(time * 5) * 1.6
      hand.rotation.y = -time * 0.24
    },
  }
}

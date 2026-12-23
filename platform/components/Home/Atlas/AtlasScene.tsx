/**
 * CrownCode Atlas, the WebGL scene behind the homepage showroom.
 *
 * Each world is a model built in code from what its project works with (worlds/).
 * Projects are worlds on a tilted helix that recedes into depth (−Z). Scroll
 * progress picks a point on a camera path that starts at the crown, stops
 * beside every world and ends looking back over the whole route. The system
 * rolls as you travel, so the sky wheels around the camera while it closes
 * in on each world. Loaded client-side only (see ProjectExplorer).
 */

import { memo, useCallback, useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { canvasTexture, fontFamily, loadFonts, useDisposable, useStudioLight, type Softbox } from '@/components/Scene3D/studio'
import { WebGLGuard } from '@/components/UI/WebGLGuard'
import type { WorldLook, WorldPlacement } from '@/config/showroom-worlds'
import { glowFragment, glowVertex, pointsFragment, pointsVertex, routeFragment, routeVertex, skyFragment, skyVertex } from './shaders'
import { Cue, dropPatterns, setPatterns, stageOf, wall } from './stages'
import { buildWorld, seeded, type World as WorldModel } from './worlds'

export interface AtlasWorld {
  id: string
  look: WorldLook
  placement: WorldPlacement
}

/** Mutable state shared with the DOM layer; written on scroll, read per frame. */
export interface AtlasState {
  /** Scroll progress through the journey, 0..1. */
  target: number
  /** 0..1 while the project log rises over the finished journey. */
  exit: number
  /** World hovered in the project log (-1 = none); it lights up on the map. */
  highlight: number
  /** performance.now() when "Enter world" was pressed (0 = not warping). */
  warp: number
  /** Pointer position, -1..1, for a little parallax. */
  pointer: { x: number; y: number }
  /** How far the visitor has dragged the world since the last frame, in radians. */
  drag: { x: number; y: number; held: boolean }
  /** Seconds; only used when `capture` is on (deterministic video frames). */
  time: number
  /** Capture mode: draws this world alone on a plain ground, to cut it out for its picture. */
  solo?: { index: number; ground: string }
}

interface AtlasSceneProps {
  worlds: AtlasWorld[]
  state: MutableRefObject<AtlasState>
  labels: MutableRefObject<(HTMLElement | null)[]>
  active: boolean
  capture: boolean
  onReady: () => void
  /** The scene could not be drawn, or the browser took its graphics context away. */
  onFail: () => void
}

const LIGHT_DISTANCE = 24
const GROUND = '#07070a'
/** Worlds with a radius under this many pixels are drawn from rough copies. */
const CLOSE = 84
const UP = new THREE.Vector3(0, 1, 0)
/** A dark room with one large warm window and a cool strip behind, so metal and glaze have something to reflect. */
const ROOM: readonly Softbox[] = [
  { position: [-30, 22, 22], size: [26, 34], color: '#ffe2b8', intensity: 5 },
  { position: [34, -4, -26], size: [10, 44], color: '#7f9fd6', intensity: 3.2 },
  { position: [20, 34, 10], size: [30, 6], color: '#fff3e0', intensity: 2.6 },
  { position: [4, -34, 18], size: [40, 10], color: '#8a5a34', intensity: 0.7 },
]
const tmpAxis = new THREE.Vector3()
const CROWN_POSITION = new THREE.Vector3(1.5, -0.5, 0)
const GOLD = new THREE.Color('#e7c77a')

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/** Station coordinate → path parameter, holding still around each station. */
export function stationEase(progress: number, stationCount: number): number {
  const s = Math.min(1, Math.max(0, progress)) * (stationCount - 1)
  const k = Math.min(stationCount - 2, Math.floor(s))
  const f = s - k
  return (k + smoothstep(0.14, 0.86, f)) / (stationCount - 1)
}

function Sky({ cue }: { cue: Cue }) {
  const texture = useDisposable(() => {
    const t = new THREE.TextureLoader().load('/images/atlas/nebula.webp')
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }, [])
  const material = useDisposable(() => new THREE.ShaderMaterial({
    vertexShader: skyVertex,
    fragmentShader: skyFragment,
    uniforms: { uMap: { value: texture }, ...wall, uColor: { value: cue.wall }, uAt: { value: cue.wallAt }, uAspect: { value: 1 } },
    side: THREE.BackSide,
    depthWrite: false,
  }), [texture, cue])
  const ref = useRef<THREE.Mesh>(null)
  useFrame(({ size }, dt) => {
    if (ref.current) {ref.current.rotation.y += dt * 0.003}
    material.uniforms.uAspect.value = size.width / size.height
  })
  return (
    <mesh ref={ref} rotation={[0.35, 0.8, 0.15]} material={material}>
      <sphereGeometry args={[420, 48, 24]} />
    </mesh>
  )
}

function Points({ positions, sizes, colors, time }: {
  positions: Float32Array
  sizes: Float32Array
  colors: Float32Array
  time: MutableRefObject<number>
}) {
  const gl = useThree((s) => s.gl)
  const geometry = useDisposable(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    g.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1))
    g.setAttribute('aColor', new THREE.BufferAttribute(colors, 3))
    const phase = new Float32Array(sizes.length)
    const rand = seeded(sizes.length)
    for (let i = 0; i < phase.length; i++) {phase[i] = rand() * Math.PI * 2}
    g.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1))
    return g
  }, [positions, sizes, colors])
  const material = useDisposable(() => new THREE.ShaderMaterial({
    vertexShader: pointsVertex,
    fragmentShader: pointsFragment,
    uniforms: { uTime: { value: 0 }, uPixelRatio: { value: 1 } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  }), [])
  useFrame(() => {
    material.uniforms.uTime.value = time.current
    material.uniforms.uPixelRatio.value = gl.getPixelRatio()
  })
  return <points geometry={geometry} material={material} frustumCulled={false} />
}

function Stars({ time }: { time: MutableRefObject<number> }) {
  const data = useMemo(() => {
    const count = 2200
    const rand = seeded(7)
    const positions = new Float32Array(count * 3)
    const sizes = new Float32Array(count)
    const colors = new Float32Array(count * 3)
    const warm = new THREE.Color('#f3dcb2')
    const cool = new THREE.Color('#b9c8dc')
    const c = new THREE.Color()
    for (let i = 0; i < count; i++) {
      const u = rand() * 2 - 1
      const a = rand() * Math.PI * 2
      const r = 90 + rand() * 200
      const s = Math.sqrt(1 - u * u)
      positions.set([Math.cos(a) * s * r, u * r, Math.sin(a) * s * r], i * 3)
      const big = rand() > 0.97
      sizes[i] = (big ? 2.6 : 0.8 + rand() * 1.2) * (r / 60)
      c.copy(warm).lerp(cool, rand()).multiplyScalar(big ? 1 : 0.55 + rand() * 0.4)
      colors.set([c.r, c.g, c.b], i * 3)
    }
    return { positions, sizes, colors }
  }, [])
  return <Points {...data} time={time} />
}

function Dust({ curve, time }: { curve: THREE.CatmullRomCurve3; time: MutableRefObject<number> }) {
  const data = useMemo(() => {
    const count = 2600
    const rand = seeded(19)
    const positions = new Float32Array(count * 3)
    const sizes = new Float32Array(count)
    const colors = new Float32Array(count * 3)
    const point = new THREE.Vector3()
    const gold = new THREE.Color('#d9a45c')
    const ember = new THREE.Color('#8a5a2e')
    const c = new THREE.Color()
    for (let i = 0; i < count; i++) {
      curve.getPointAt(rand(), point)
      const spread = 0.35 + Math.pow(rand(), 2) * 3.4
      const a = rand() * Math.PI * 2
      point.x += Math.cos(a) * spread
      point.y += Math.sin(a) * spread * 0.6
      point.z += (rand() - 0.5) * 3
      positions.set([point.x, point.y, point.z], i * 3)
      sizes[i] = 0.25 + rand() * 0.7
      c.copy(ember).lerp(gold, rand()).multiplyScalar(0.5 + rand() * 0.5)
      colors.set([c.r, c.g, c.b], i * 3)
    }
    return { positions, sizes, colors }
  }, [curve])
  return <Points {...data} time={time} />
}

function Route({ curve, worlds, travelled, time }: {
  curve: THREE.CatmullRomCurve3
  worlds: AtlasWorld[]
  travelled: MutableRefObject<number>
  time: MutableRefObject<number>
}) {
  const geometry = useDisposable(() => {
    const tube = new THREE.TubeGeometry(curve, 520, 0.016, 6, false)
    // The line stops short of each world instead of running through it.
    const position = tube.getAttribute('position')
    const clear = new Float32Array(position.count)
    const point = new THREE.Vector3(), centre = new THREE.Vector3()
    for (let i = 0; i < position.count; i++) {
      point.fromBufferAttribute(position, i)
      clear[i] = Math.min(...worlds.map(({ look, placement }) => {
        const edge = look.size * (look.reach ?? 1)
        return smoothstep(edge * 1.06, edge * 1.5, point.distanceTo(centre.set(...placement.position)))
      }))
    }
    tube.setAttribute('aClear', new THREE.BufferAttribute(clear, 1))
    return tube
  }, [curve, worlds])
  const material = useDisposable(() => new THREE.ShaderMaterial({
    vertexShader: routeVertex,
    fragmentShader: routeFragment,
    uniforms: { uColor: { value: GOLD.clone() }, uTime: { value: 0 }, uTravelled: { value: 0 } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  }), [])
  useFrame(() => {
    material.uniforms.uTime.value = time.current
    material.uniforms.uTravelled.value = travelled.current
  })
  return <mesh geometry={geometry} material={material} />
}

function Crown({ time }: { time: MutableRefObject<number> }) {
  const texture = useDisposable(() => {
    const t = new THREE.TextureLoader().load('/images/atlas/crown.png')
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }, [])
  const glow = useDisposable(() => new THREE.ShaderMaterial({
    vertexShader: glowVertex,
    fragmentShader: glowFragment,
    uniforms: { uColor: { value: new THREE.Color('#f0b96a') }, uIntensity: { value: 1 } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  }), [])
  const glowRef = useRef<THREE.Mesh>(null)
  const camera = useThree((s) => s.camera)
  useFrame(() => {
    glowRef.current?.quaternion.copy(camera.quaternion)
    glow.uniforms.uIntensity.value = 0.85 + Math.sin(time.current * 0.8) * 0.08
  })
  return (
    <group position={CROWN_POSITION}>
      <mesh ref={glowRef} material={glow}>
        <planeGeometry args={[15, 15]} />
      </mesh>
      <sprite scale={[3.4, 3.4, 1]}>
        <spriteMaterial map={texture} transparent depthWrite={false} toneMapped={false} />
      </sprite>
    </group>
  )
}

/** A soft disc of light, drawn once and shared by all the halos. */
function haloTexture(): THREE.CanvasTexture {
  const { context, texture } = canvasTexture(256, 256, 1)
  const fade = context.createRadialGradient(128, 128, 0, 128, 128, 128)
  for (let i = 0; i <= 10; i++) {fade.addColorStop(i / 10, `rgba(255,255,255,${((1 - i / 10) ** 2.4).toFixed(4)})`)}
  context.fillStyle = fade
  context.fillRect(0, 0, 256, 256)
  return texture
}

function World({ world, body, index, halo, state, focus, glow, close, turn, time }: {
  world: AtlasWorld
  body: WorldModel
  index: number
  halo: THREE.Texture
  state: MutableRefObject<AtlasState>
  focus: MutableRefObject<number[]>
  glow: MutableRefObject<number[]>
  close: MutableRefObject<boolean[]>
  turn: MutableRefObject<Turn[]>
  time: MutableRefObject<number>
}) {
  const { look, placement } = world
  const place = useRef<THREE.Group>(null)
  const held = useRef<THREE.Group>(null)
  const light = useRef<THREE.SpriteMaterial>(null)
  useFrame(() => {
    const lit = glow.current[index]
    body.animate(time.current + index * 7, Math.max(focus.current[index], lit), close.current[index])
    held.current?.rotation.set(turn.current[index].x, turn.current[index].y, 0)
    const { solo } = state.current
    if (place.current) {place.current.visible = !solo || solo.index === index}
    if (light.current) {light.current.opacity = solo ? 0 : 0.2 + lit * 0.75}
  })
  return (
    <group ref={place} position={placement.position} rotation={[placement.tilt[0], 0, placement.tilt[1]]} scale={look.size}>
      <group ref={held}><primitive object={body.object} /></group>
      <sprite scale={4.4}>
        <spriteMaterial ref={light} map={halo} color={look.atmosphere} blending={THREE.AdditiveBlending} transparent depthWrite={false} toneMapped={false} />
      </sprite>
    </group>
  )
}

/** Builds the worlds one per task, so the page stays responsive while the poster still covers them. */
function useWorlds(worlds: AtlasWorld[], compiled: () => Promise<unknown>, onFail: () => void): WorldModel[] {
  const [bodies, setBodies] = useState<WorldModel[]>([])
  useEffect(() => {
    const made: WorldModel[] = []
    let timer = 0
    let alive = true
    const step = (work: () => void) => {
      timer = window.setTimeout(() => {
        try {work()}
        catch (error) {
          console.error('A world of the atlas could not be built', error)
          onFail()
        }
      }, 0)
    }
    const next = () => {
      const world = worlds[made.length]
      const body = buildWorld(world.id, world.look)
      made.push(body)
      step(() => {
        body.simplify()
        if (made.length < worlds.length) {step(next)}
        else {setBodies(made)}
      })
    }
    // Some of the worlds have writing on them.
    void loadFonts(`500 34px ${fontFamily('mono')}`, `600 84px ${fontFamily('mono')}`, `600 128px ${fontFamily('heading')}`).then(() => { if (alive) {step(next)} })
    return () => {
      alive = false
      window.clearTimeout(timer)
      setBodies([])
      // The renderer asks its materials whether they are ready until all of them are.
      void compiled().then(() => made.forEach(body => body.dispose()))
    }
  }, [worlds, compiled, onFail])
  return bodies
}

/** How a world is turned by hand, on top of its own spin. */
interface Turn { x: number; y: number; vx: number; vy: number }

function Rig({ worlds, state, labels, capture, onReady, onFail }: Omit<AtlasSceneProps, 'active'>) {
  const { camera, size, gl, scene, setDpr } = useThree()
  const system = useRef<THREE.Group>(null)
  const around = useRef<THREE.Group>(null)
  const along = useRef<THREE.Group>(null)
  const time = useRef(0)
  const smoothed = useRef(state.current.target)
  const travelled = useRef(0)
  const focus = useRef<number[]>(worlds.map(() => 0))
  const glow = useRef<number[]>(worlds.map(() => 0))
  const close = useRef<boolean[]>(worlds.map(() => true))
  const exit = useRef(0)
  const turn = useRef<Turn[]>(worlds.map(() => ({ x: 0, y: 0, vx: 0, vy: 0 })))
  const shown = useRef<number[]>(worlds.map(() => 0))
  const widths = useRef<number[]>([])
  const pointer = useRef({ x: 0, y: 0 })
  const sun = useRef<THREE.DirectionalLight>(null)
  const rim = useRef<THREE.DirectionalLight>(null)
  const lamp = useRef<THREE.PointLight>(null)
  const cue = useMemo(() => new Cue(), [])
  const nextCue = useMemo(() => new Cue(), [])
  const drawn = useRef(0)
  const shadowAge = useRef(0)
  const [compiled, setCompiled] = useState(false)
  const frameTimes = useRef<number[]>([])
  const portrait = size.width / size.height < 0.8
  /** On a screen that is not much wider than tall the globes step back, clear of the copy. */
  const room = portrait ? 1 : Math.min(1, size.width / size.height / 1.55)
  const stationCount = worlds.length + 2

  const compiling = useRef<Promise<unknown>>(Promise.resolve())
  const bodies = useWorlds(worlds, useCallback(() => compiling.current, []), onFail)
  const halo = useDisposable(haloTexture, [])
  useStudioLight(ROOM, '#1d1714', 0.8)
  useEffect(() => { gl.shadowMap.autoUpdate = false }, [gl])
  useEffect(() => dropPatterns, [])
  useEffect(() => {
    if (!bodies.length) {return}
    let alive = true
    // The first two frames draw all worlds, near and far, so that nothing is left to load when one comes into view.
    bodies.forEach(body => body.object.traverse(part => { part.frustumCulled = false }))
    compiling.current = Promise.allSettled(bodies.map(body => gl.compileAsync(body.object, camera, scene)))
    void compiling.current.then(() => { if (alive) {setCompiled(true)} })
    return () => { alive = false }
  }, [bodies, gl, scene, camera])

  const route = useMemo(() => new THREE.CatmullRomCurve3(
    [CROWN_POSITION.clone(), ...worlds.map((w) => new THREE.Vector3(...w.placement.position))],
    false, 'centripetal', 0.5,
  ), [worlds])

  // Arc-length fraction of each route point, so the "travelled" glow lines
  // up with the station the camera is at.
  const routeArc = useMemo(() => {
    const pts = route.points
    const acc = [0]
    for (let i = 1; i < pts.length; i++) {acc.push(acc[i - 1] + pts[i].distanceTo(pts[i - 1]))}
    const total = acc[acc.length - 1] || 1
    return acc.map((d) => d / total)
  }, [route])

  const paths = useMemo(() => {
    const cams: THREE.Vector3[] = []
    const targets: THREE.Vector3[] = []
    const last = worlds[worlds.length - 1]?.placement.position ?? [0, 0, -10]
    // Opening shot: from above and to the side, so the route recedes on a
    // diagonal into depth instead of stacking up behind the crown.
    cams.push(portrait ? new THREE.Vector3(7, 8, 17) : new THREE.Vector3(9, 6.5, 15))
    targets.push(portrait ? new THREE.Vector3(-1.5, -1, -24) : new THREE.Vector3(-5.5, -2, -26))
    for (const w of worlds) {
      const [x, y, z] = w.placement.position
      const radial = new THREE.Vector2(x, y).normalize()
      const dir = new THREE.Vector3(radial.x * 0.55, radial.y * 0.55 + 0.32, 1).normalize()
      const [around, lift] = stageOf(w.id).eye ?? [0, 0]
      dir.applyAxisAngle(tmpAxis.crossVectors(dir, UP).normalize(), lift).applyAxisAngle(UP, around)
      // Share of half the picture's height that the globe's radius takes up.
      const reach = w.look.reach ?? 1
      const share = portrait ? Math.min(0.3, 0.62 / reach) : Math.min(0.5, 0.94 / reach) * room
      const distance = w.look.size / (share * Math.tan((portrait ? 29 : 21) * Math.PI / 180))
      const pos = new THREE.Vector3(x, y, z)
      cams.push(pos.clone().addScaledVector(dir, distance))
      targets.push(pos)
    }
    // Closing shot: from behind and high above, so the route winds back to the crown.
    cams.push(portrait ? new THREE.Vector3(0, 17, last[2] - 29) : new THREE.Vector3(2, 16, last[2] - 18))
    targets.push(portrait ? new THREE.Vector3(0, -11.3, last[2] * 0.6) : new THREE.Vector3(-0.5, -7.4, last[2] * 0.61))
    // The axes of each stop's camera, along the system: the lights of a stage are set in them.
    const axes = cams.map((from, i) => {
      const back = from.clone().sub(targets[i]).normalize()
      const right = new THREE.Vector3().crossVectors(UP, back).normalize()
      return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, new THREE.Vector3().crossVectors(back, right), back))
    })
    return {
      axes,
      camera: new THREE.CatmullRomCurve3(cams, false, 'centripetal', 0.5),
      target: new THREE.CatmullRomCurve3(targets, false, 'centripetal', 0.5),
    }
  }, [worlds, portrait, room])

  // Frame the subject off-centre: right of the copy on wide screens, above
  // the bottom sheet on tall ones.
  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera
    const w = size.width
    const h = size.height
    // The sheet is as tall on a short phone as on a long one, so the lift does not shrink with the screen.
    if (portrait) {cam.setViewOffset(w, h, 0, THREE.MathUtils.clamp(130, h * 0.13, h * 0.2), w, h)}
    else {cam.setViewOffset(w, h, -w * 0.13, 0, w, h)}
    cam.fov = portrait ? 58 : 42
    cam.updateProjectionMatrix()
    return () => cam.clearViewOffset()
  }, [camera, size, portrait])

  useEffect(() => {
    const onPointer = (e: PointerEvent) => {
      state.current.pointer.x = (e.clientX / window.innerWidth) * 2 - 1
      state.current.pointer.y = (e.clientY / window.innerHeight) * 2 - 1
    }
    window.addEventListener('pointermove', onPointer, { passive: true })
    return () => window.removeEventListener('pointermove', onPointer)
  }, [state])

  const tmp = useMemo(() => ({
    camLocal: new THREE.Vector3(),
    targetLocal: new THREE.Vector3(),
    up: new THREE.Vector3(),
    world: new THREE.Vector3(),
    projected: new THREE.Vector3(),
    axes: new THREE.Quaternion(),
  }), [])

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.1)
    time.current = capture ? state.current.time : time.current + dt

    // Scroll progress, damped so the flight glides instead of stepping.
    const goal = state.current.target
    smoothed.current = capture ? goal : smoothed.current + (goal - smoothed.current) * (1 - Math.exp(-4 * dt))
    const u = stationEase(smoothed.current, stationCount)
    const s = u * (stationCount - 1)

    exit.current = capture ? state.current.exit : exit.current + (state.current.exit - exit.current) * (1 - Math.exp(-5 * dt))
    for (let i = 0; i < worlds.length; i++) {
      focus.current[i] = Math.max(0, 1 - Math.abs(s - (i + 1)) * 1.6)
      const want = state.current.highlight === i ? 1 : 0
      glow.current[i] += (want - glow.current[i]) * (1 - Math.exp(-6 * dt))
      if (Math.abs(want - glow.current[i]) < 0.001) {glow.current[i] = want}
    }
    const routeIndex = Math.min(routeArc.length - 1, Math.max(0, s))
    const lo = Math.floor(routeIndex)
    const hi = Math.min(routeArc.length - 1, lo + 1)
    travelled.current = routeArc[lo] + (routeArc[hi] - routeArc[lo]) * (routeIndex - lo)

    // A world that is dragged keeps some of its swing, then settles back.
    const { drag } = state.current
    const near = Math.min(worlds.length - 1, Math.max(0, Math.round(s) - 1))
    turn.current.forEach((t, i) => {
      const mine = i === near && focus.current[i] > 0.4
      if (mine && drag.held) {
        t.x = Math.min(0.7, Math.max(-0.7, t.x + drag.y))
        t.y += drag.x
        t.vx = 0
        t.vy += (drag.x / Math.max(dt, 0.004) - t.vy) * 0.35
      } else {
        t.y += t.vy * dt
        t.vy *= Math.exp(-1.8 * dt)
        t.x *= Math.exp(-1.4 * dt)
        const home = Math.round(t.y / (Math.PI * 2)) * Math.PI * 2
        t.y += (home - t.y) * (1 - Math.exp(-0.35 * dt))
      }
    })
    drag.x = drag.y = 0

    const group = system.current
    if (!group) {return}
    // The system is tilted off the horizon and rolls as you travel.
    group.rotation.set(0.16, -0.3, -0.42 + u * 1.15 + (capture ? 0 : time.current * 0.004))
    group.updateMatrixWorld()

    pointer.current.x += (state.current.pointer.x - pointer.current.x) * (1 - Math.exp(-2.5 * dt))
    pointer.current.y += (state.current.pointer.y - pointer.current.y) * (1 - Math.exp(-2.5 * dt))
    paths.camera.getPoint(u, tmp.camLocal)
    paths.target.getPoint(u, tmp.targetLocal)
    // Entering a world: dive most of the way into it before the page changes.
    if (state.current.warp) {
      const w = Math.min(1, (performance.now() - state.current.warp) / 700)
      tmp.camLocal.lerp(tmp.targetLocal, w * w * 0.82)
    }
    // As the log rises over the atlas, the camera keeps drifting back and up
    // so the whole route stays in view behind the list.
    tmp.camLocal.z -= exit.current * 9
    tmp.camLocal.y += exit.current * 6
    if (!capture) {
      tmp.camLocal.x += pointer.current.x * 0.35
      tmp.camLocal.y -= pointer.current.y * 0.22
    }
    camera.position.copy(group.localToWorld(tmp.camLocal))
    tmp.up.set(0, 1, 0).applyQuaternion(group.quaternion)
    camera.up.copy(tmp.up)
    camera.lookAt(group.localToWorld(tmp.targetLocal))

    // The last stop looks back the other way, so the room turns with the camera and the worlds stay lit from the front.
    const about = smoothstep(worlds.length, stationCount - 1, s) * Math.PI
    scene.environmentRotation.y = about
    // The light changes on the way from one stage to the next.
    const from = Math.min(stationCount - 2, Math.floor(s)), step = smoothstep(0.15, 0.85, s - from)
    cue.set(stageOf(worlds[from - 1]?.id), time.current).mix(nextCue.set(stageOf(worlds[from]?.id), time.current), step)
    tmp.axes.copy(group.quaternion).multiply(paths.axes[from].clone().slerp(paths.axes[from + 1], step))
    scene.environmentIntensity = cue.room
    if (rim.current) {
      rim.current.position.copy(cue.rim).applyQuaternion(tmp.axes)
      rim.current.color.copy(cue.rimColor)
    }
    // The light and its shadow go with the world the camera is at.
    if (sun.current) {
      const { look, placement } = worlds[near]
      const light = sun.current
      group.localToWorld(light.target.position.set(...placement.position))
      light.target.updateMatrixWorld()
      light.position.copy(cue.key).applyQuaternion(tmp.axes).multiplyScalar(LIGHT_DISTANCE).add(light.target.position)
      light.color.copy(cue.keyColor)
      // Gone halfway between two worlds, where the light moves over to the next one.
      const depth = Math.max(0, focus.current[near] * 1.25 - 0.25)
      light.shadow.intensity = depth
      const stage = stageOf(worlds[near].id)
      setPatterns(stage, (look.reach ?? 1) * 1.08, depth, time.current)
      if (lamp.current) {
        const { at, color, power, life } = stage.lamp ?? { at: [0, 0, 2] as const, color: '#000000', power: 0 }
        lamp.current.position.set(...at).multiplyScalar(look.size).applyQuaternion(tmp.axes).add(light.target.position)
        lamp.current.color.set(color)
        lamp.current.intensity = power * look.size ** 2 * depth * (life?.(time.current) ?? 1)
        lamp.current.distance = look.size * 7
      }
      // The parts move slowly, so while the camera rests the shadows need not be drawn for each frame.
      const moving = capture || drag.held || Math.abs(goal - smoothed.current) > 1e-4 || Math.abs(turn.current[near].vy) > 0.05
      if (drawn.current < 2 || (depth > 0 && (moving || ++shadowAge.current > 2))) {
        gl.shadowMap.needsUpdate = true
        shadowAge.current = 0
      }
      const reach = look.size * (look.reach ?? 1) * 1.08
      if (light.shadow.camera.right !== reach) {
        Object.assign(light.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach })
        light.shadow.camera.updateProjectionMatrix()
      }
    }

    // Map labels follow their worlds on screen (written straight to the DOM).
    const cam = camera as THREE.PerspectiveCamera
    const halfHeight = Math.tan((cam.fov * Math.PI) / 360)
    const spots = worlds.map((w, i) => {
      group.localToWorld(tmp.world.set(...w.placement.position))
      const distance = cam.position.distanceTo(tmp.world)
      tmp.projected.copy(tmp.world).project(cam)
      return {
        i, distance,
        behind: tmp.projected.z > 1,
        x: (tmp.projected.x * 0.5 + 0.5) * size.width,
        y: (-tmp.projected.y * 0.5 + 0.5) * size.height,
        r: (w.look.size / (distance * halfHeight)) * (size.height / 2),
      }
    })
    if (drawn.current) {
      bodies.forEach((body, i) => {
        close.current[i] = focus.current[i] > 0 || glow.current[i] > 0 || (!spots[i].behind && spots[i].r > CLOSE)
        body.closeUp(close.current[i])
      })
    }
    // Nearest first: a label gives way to nearer worlds, to nearer labels and to the copy.
    const taken: { x: number; y: number; right: number }[] = []
    for (const { i, distance, behind, x, y, r } of [...spots].sort((a, b) => a.distance - b.distance)) {
      const el = labels.current[i]
      if (!el) {continue}
      const left = x + r + 10
      const right = left + (widths.current[i] ||= el.offsetWidth)
      const onScreen = !behind && x > -80 && right < size.width - 12 && y > 96 && y < size.height - 110
      const covered = spots.some(other => other.distance < distance && !other.behind
        && Math.hypot(Math.max(left, Math.min(other.x, right)) - other.x, y - other.y) < other.r * 1.15 + 6)
      const crowded = taken.some(t => Math.abs(t.y - y) < 22 && left < t.right && right > t.x)
      const onCopy = portrait ? y > size.height * 0.5 : left < size.width * 0.42 && Math.abs(y / size.height - 0.47) < 0.24
      const free = onScreen && !covered && !crowded && !onCopy
      const map = (1 - focus.current[i]) * Math.min(1, 1.5 - distance / 70) * (1 - exit.current)
      const want = !onScreen || drawn.current < 2 ? 0 : Math.max(free && map > 0.3 ? map : 0, glow.current[i])
      if (want > 0.2) {taken.push({ x: left, y, right })}
      shown.current[i] = capture ? want : shown.current[i] + (want - shown.current[i]) * (1 - Math.exp(-9 * dt))
      const visible = shown.current[i]
      el.style.opacity = visible.toFixed(3)
      el.style.transform = `translate3d(${left.toFixed(1)}px, ${(y - 10).toFixed(1)}px, 0)`
      el.style.pointerEvents = visible > 0.35 ? 'auto' : 'none'
    }
    if (capture) {
      const { solo } = state.current
      if (around.current) {around.current.visible = !solo}
      if (along.current) {along.current.visible = !solo}
      gl.setClearColor(solo?.ground ?? GROUND)
    }

    // Adaptive resolution: step the pixel ratio down if frames run long.
    if (!capture && drawn.current > 1) {
      const times = frameTimes.current
      times.push(dt)
      if (times.length === 90) {
        const avg = times.reduce((a, b) => a + b, 0) / times.length
        const dpr = gl.getPixelRatio()
        // Below one pixel per point the picture gets soft, so only for a card that really cannot keep up.
        if ((avg > 1 / 45 && dpr > 1) || (avg > 1 / 30 && dpr > 0.75)) {setDpr(Math.max(0.75, dpr - 0.25))}
        times.length = 0
      }
    }

    // The second frame with the worlds in it has all their pictures on the card.
    if (compiled && drawn.current < 2 && ++drawn.current === 2) {
      requestAnimationFrame(() => {
        bodies.forEach(body => body.object.traverse(part => { part.frustumCulled = true }))
        onReady()
      })
    }
  })

  return (
    <>
      <group ref={around}>
        <Sky cue={cue} />
        <Stars time={time} />
      </group>
      <directionalLight ref={sun} intensity={1} castShadow
        shadow-mapSize={[1024, 1024]} shadow-bias={-0.0004} shadow-normalBias={0.012}
        shadow-camera-near={LIGHT_DISTANCE - 6} shadow-camera-far={LIGHT_DISTANCE + 6} />
      <directionalLight ref={rim} intensity={1} />
      <pointLight ref={lamp} intensity={0} decay={2} />
      <group ref={system}>
        <group ref={along}>
          <Crown time={time} />
          <Route curve={route} worlds={worlds} travelled={travelled} time={time} />
          <Dust curve={route} time={time} />
        </group>
        <group visible={compiled}>
          {bodies.map((body, index) => (
            <World key={worlds[index].id} world={worlds[index]} body={body} index={index} halo={halo} state={state} focus={focus} glow={glow} close={close} turn={turn} time={time} />
          ))}
        </group>
      </group>
    </>
  )
}

function AtlasScene({ worlds, state, labels, active, capture, onReady, onFail }: AtlasSceneProps) {
  const maxDpr = typeof window === 'undefined' ? 1 : Math.min(window.devicePixelRatio || 1, window.innerWidth < 800 ? 1.5 : 1.75)
  const guard = useCallback(({ gl }: { gl: THREE.WebGLRenderer }) => {
    gl.setClearColor(GROUND)
    const canvas = gl.domElement
    // The renderer drops its own context when the page is left; that canvas is no longer in the document.
    canvas.addEventListener('webglcontextlost', () => { if (canvas.isConnected) {onFail()} })
  }, [onFail])
  return (
    <WebGLGuard onFail={onFail}>
      <Canvas
        frameloop={active ? 'always' : 'never'}
        dpr={capture ? (typeof window === 'undefined' ? 1 : window.devicePixelRatio) : [1, maxDpr]}
        shadows
        camera={{ fov: 42, near: 0.1, far: 1200, position: [0, 0, 16] }}
        gl={{ antialias: true, alpha: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: capture, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.1 }}
        onCreated={guard}
        aria-hidden="true"
      >
        <Rig worlds={worlds} state={state} labels={labels} capture={capture} onReady={onReady} onFail={onFail} />
      </Canvas>
    </WebGLGuard>
  )
}

// Every render of the canvas sets the pixel ratio back to its maximum, so only new props may cause one.
export default memo(AtlasScene)

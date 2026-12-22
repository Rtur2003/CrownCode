/**
 * The APEI proof press, modelled in Blender. The forme holds the lines of a
 * commit as raised, reversed type; pulling a proof closes the sheet, rolls the
 * cylinder across and opens it again with the lines printed and the weakened
 * ones ringed in red pencil.
 * Client-only (loaded with next/dynamic, ssr: false).
 */

import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import { WebGLGuard } from '@/components/UI/WebGLGuard'
import {
  canvasTexture, centredText, contactShadow, fitCamera, fontFamily, loadFonts, partGeometry,
  useDisposable, useParts, useStudioLight, Z_UP, type CanvasSurface, type Rect, type Softbox,
} from '@/components/Scene3D/studio'
import { EDITS, has, runFor, TITLE_LINE, type EditId, type Mask, type Severity } from './edits'
import { BADGE, BOUNDS, CYLINDER, HINGE, LID, MODEL_URL, PART_NAMES, SHEET, SLUG, TYPE_ON_SHEET } from './layout'

export interface PressSceneProps {
  /** Which lines are weakened. A change resets the type and pulls a new proof. */
  mask: Mask
  /** Goes up when the same type should be proofed again. */
  pulls: number
  severity: Record<Severity, string>
  rect: Rect | null
  active: boolean
  reducedMotion: boolean
  onToggle: (id: EditId) => void
  onPull: () => void
  /** The proof is open again, showing this type. */
  onPrinted: (mask: Mask) => void
  onReady?: () => void
}

const VIEW = new THREE.Vector3(-0.16, 0.5, 1)
const LIGHTS: readonly Softbox[] = [
  { position: [-10, 18, 14], size: [20, 12], color: '#fff1de', intensity: 9 },
  { position: [2, 11, -22], size: [46, 9], color: '#ffe3bf', intensity: 4.5 },
  { position: [14, 16, -12], size: [24, 5], color: '#ffd9a6', intensity: 9 },
  { position: [22, 6, 10], size: [5, 14], color: '#a9c8c0', intensity: 6 },
  { position: [-22, 6, -2], size: [4, 14], color: '#ffe0b8', intensity: 6 },
  { position: [0, 26, 0], size: [30, 6], color: '#ffffff', intensity: 6 },
  { position: [-3, -7, 20], size: [26, 5], color: '#ffdfb5', intensity: 3 },
]
const LAYERS = 7
const RELIEF = 0.034
const TYPE_PX = [2048, 940] as const
const MARK_PX = [1704, 960] as const
const ROW_PX = TYPE_PX[1] / SLUG.lines
const CODE_PX = 88
const TYPE_LEFT = 26
/** How much faster the press runs when the answer it is printing is already out of date. */
const HURRY = 2.4
/** Seconds into a pull. The sheet is face down from `ink` to `print`, so its two textures change in different frames. */
const PULL = { close: [0, 0.55], roll: [0.5, 1.45], ink: 0.7, print: 1.0, open: [1.4, 2.15], mark: [2.0, 2.9], end: 2.9 } as const
const SWAP = 0.62

const span = (t: number, [from, to]: readonly [number, number]) => Math.min(1, Math.max(0, (t - from) / (to - from)))
const inOut = (x: number) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2)
const outQuint = (x: number) => 1 - (1 - x) ** 5

const lineText = (row: number, mask: Mask) => {
  if (row === 0) {return TITLE_LINE}
  const edit = EDITS[row - 1]
  return has(mask, edit.id) ? edit.weak : edit.honest
}

/** Sets one line of type (or all of them) on the canvas; the alpha channel is the letter shape. */
function setLine({ context: c, texture }: CanvasSurface, row: number, mask: Mask): void {
  c.clearRect(0, row * ROW_PX, TYPE_PX[0], ROW_PX)
  c.fillStyle = '#fff'
  c.textBaseline = 'middle'
  c.font = row === 0 ? `104px ${fontFamily('base')}` : `500 ${CODE_PX}px ${fontFamily('mono')}`
  c.fillText(lineText(row, mask), TYPE_LEFT, (row + 0.53) * ROW_PX, TYPE_PX[0] - TYPE_LEFT * 2)
  texture.needsUpdate = true
}

/** Red pencil on the sheet. The red channel holds when each stroke is drawn, so the shader can draw it over time. */
function drawMarks({ context: c, texture }: CanvasSurface, mask: Mask, words: Record<Severity, string>): void {
  const [w, h] = MARK_PX
  c.clearRect(0, 0, w, h)
  const unit = w / SHEET.width
  const scale = (SLUG.width / TYPE_PX[0]) * unit
  const { caught } = runFor(mask)
  const found = EDITS.flatMap((edit, i) => (caught[edit.id] ? [{ edit, row: i + 1, severity: caught[edit.id] as Severity }] : []))
  const topOfType = h - (TYPE_ON_SHEET.bottom + SLUG.lines * SLUG.depth) * unit
  c.lineCap = 'round'
  found.forEach(({ edit, row, severity }, order) => {
    const begin = order / found.length
    const share = 1 / found.length
    const at = (t: number) => `rgb(${Math.round((begin + t * share) * 254)},0,0)`
    c.font = `500 ${CODE_PX}px ${fontFamily('mono')}`
    const start = edit.weak.lastIndexOf(edit.ring)
    const cx0 = c.measureText(edit.weak.slice(0, start)).width
    const cx1 = c.measureText(edit.weak.slice(0, start + edit.ring.length)).width
    const x = TYPE_ON_SHEET.left * unit + (TYPE_LEFT + (cx0 + cx1) / 2) * scale
    const textEnd = TYPE_ON_SHEET.left * unit + (TYPE_LEFT + c.measureText(edit.weak).width) * scale
    const y = topOfType + (row + 0.52) * SLUG.depth * unit
    const rx = ((cx1 - cx0) / 2) * scale + 19
    const ry = 0.2 * unit
    const seed = row * 1.7
    let px = 0, py = 0
    const steps = 60
    for (let i = 0; i <= steps; i++) {
      const a = -2.5 + (i / steps) * Math.PI * 2.22
      const drift = 1 + 0.05 * Math.sin(a * 1.5 + seed) + (i / steps) * 0.07
      const nx = x + Math.cos(a) * rx * drift
      const ny = y + Math.sin(a) * ry * drift
      if (i > 0) {
        c.strokeStyle = at((i / steps) * 0.55)
        c.lineWidth = 7.4 + 2 * Math.sin(a + seed)
        c.beginPath()
        c.moveTo(px, py)
        c.lineTo(nx, ny)
        c.stroke()
      }
      px = nx
      py = ny
    }
    const noteX = w - 1.0 * unit
    for (let i = 0; i < 12; i++) {
      const a = i / 12, b = (i + 1) / 12
      const fx = Math.max(x + rx, textEnd) + 14, tx = noteX - 16
      if (tx <= fx) {break}
      c.strokeStyle = at(0.55 + a * 0.2)
      c.lineWidth = 5
      c.beginPath()
      c.moveTo(fx + (tx - fx) * a, y + 7 * Math.sin(a * 3 + seed))
      c.lineTo(fx + (tx - fx) * b, y + 7 * Math.sin(b * 3 + seed))
      c.stroke()
    }
    c.save()
    c.translate(noteX, y + 2)
    c.transform(1, -0.05, -0.24, 1, 0, 0)
    c.fillStyle = at(0.95)
    c.strokeStyle = at(0.95)
    c.lineWidth = 1.6
    c.font = `62px ${fontFamily('base')}`
    c.textBaseline = 'middle'
    c.fillText(words[severity], 0, 0, 0.92 * unit)
    c.strokeText(words[severity], 0, 0, 0.92 * unit)
    c.restore()
  })
  texture.needsUpdate = true
}

const FIBRE = /* glsl */ `
  float grainHash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
  float grain(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(grainHash(i), grainHash(i + vec2(1, 0)), f.x), mix(grainHash(i + vec2(0, 1)), grainHash(i + vec2(1, 1)), f.x), f.y);
  }
`

function Scene({ mask, pulls, severity, rect, reducedMotion, onToggle, onPull, onPrinted, onReady }: Omit<PressSceneProps, 'active'>) {
  const { camera, size, gl, setDpr } = useThree()
  const parts = useParts(MODEL_URL, PART_NAMES)
  useStudioLight(LIGHTS, '#0a0b0a', 0.78)
  const [fonts, setFonts] = useState(false)

  const rig = useRef<THREE.Group>(null)
  const lid = useRef<THREE.Group>(null)
  const cylinder = useRef<THREE.Group>(null)
  const slugs = useRef<THREE.InstancedMesh>(null)
  const pointer = useRef({ x: 0, y: 0 })
  const frames = useRef<number[]>([])
  const ready = useRef(false)
  const wanted = useRef({ mask, pulls })
  const handlers = useRef({ onPrinted })
  const machine = useRef({
    phase: 'rest' as 'rest' | 'swap' | 'pull',
    t: 0,
    /** What the forme holds, and which of its lines are being replaced. */
    type: mask,
    next: mask,
    rows: [] as number[],
    printed: mask,
    pulls,
    side: -1,
    inked: false,
  })
  const lifts = useRef(new Float32Array(SLUG.lines))

  useEffect(() => { wanted.current = { mask, pulls } }, [mask, pulls])
  useEffect(() => { handlers.current = { onPrinted } })

  const forme = useDisposable(() => canvasTexture(...TYPE_PX), [])
  const print = useDisposable(() => canvasTexture(...TYPE_PX), [])
  const marks = useDisposable(() => {
    const surface = canvasTexture(...MARK_PX)
    surface.texture.colorSpace = THREE.NoColorSpace
    surface.texture.premultiplyAlpha = true
    return surface
  }, [])

  useEffect(() => {
    let alive = true
    void loadFonts(`104px ${fontFamily('base')}`, `40px ${fontFamily('heading')}`, `500 88px ${fontFamily('mono')}`).then(() => { if (alive) {setFonts(true)} })
    return () => { alive = false }
  }, [])
  useEffect(() => {
    if (!fonts) {return}
    const { type, printed } = machine.current
    for (let row = 0; row < SLUG.lines; row++) {
      setLine(forme, row, type)
      setLine(print, row, printed)
    }
    drawMarks(marks, printed, severity)
  }, [fonts, forme, print, marks, severity])

  const slugGeometry = useDisposable(() => partGeometry(parts.Slug), [parts])
  const slugMaterial = useDisposable(() => new THREE.MeshStandardMaterial({ color: '#7b7a78', metalness: 0.95, roughness: 0.46 }), [])

  // Letters with real height: the type canvas cut out of a small stack of planes per line.
  const typeGeometry = useDisposable(() => {
    const geometry = new THREE.PlaneGeometry(SLUG.width, SLUG.depth)
    const shell = new Float32Array(SLUG.lines * LAYERS * 2)
    for (let i = 0; i < SLUG.lines * LAYERS; i++) {shell.set([Math.floor(i / LAYERS), (i % LAYERS) / (LAYERS - 1)], i * 2)}
    geometry.setAttribute('aShell', new THREE.InstancedBufferAttribute(shell, 2))
    return geometry
  }, [])
  const typeMaterial = useDisposable(() => {
    const material = new THREE.MeshStandardMaterial({ color: '#94928e', metalness: 0.9, roughness: 0.4 })
    material.onBeforeCompile = shader => {
      shader.uniforms.uType = { value: forme.texture }
      shader.uniforms.uLift = { value: lifts.current }
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\nattribute vec2 aShell;\nuniform float uLift[${SLUG.lines}];\nvarying vec2 vType;\nvarying float vTop;`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vTop = aShell.y;
          vType = vec2(uv.x, 1.0 - (aShell.x + uv.y) / ${SLUG.lines.toFixed(1)});
          int line = int(aShell.x + 0.5);
          for (int i = 0; i < ${SLUG.lines}; i++) { if (i == line) { transformed.z += uLift[i]; } }`)
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform sampler2D uType;\nvarying vec2 vType;\nvarying float vTop;')
        .replace('#include <map_fragment>', `
          if (texture2D(uType, vType).a < 0.42) { discard; }
          float inked = step(0.99, vTop);
          diffuseColor.rgb = mix(diffuseColor.rgb * mix(0.35, 0.9, vTop), vec3(0.016, 0.014, 0.014), inked);`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.42, inked);')
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, 0.0, inked);')
    }
    return material
  }, [forme])

  const paperGeometry = useDisposable(() => new THREE.PlaneGeometry(SHEET.width, SHEET.depth, 1, 28), [])
  const paperUniforms = useMemo(() => ({
    uPrint: { value: print.texture },
    uMarks: { value: marks.texture },
    uDrawn: { value: 1 },
    uBow: { value: 0.1 },
  }), [print, marks])
  const paperMaterial = useDisposable(() => {
    const material = new THREE.MeshStandardMaterial({ color: '#ece4d1', roughness: 0.93, metalness: 0, side: THREE.DoubleSide })
    material.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, paperUniforms)
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uBow;\nvarying vec2 vSheet;')
        .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
          objectNormal = normalize(vec3(0.0, -uBow * 3.14159 * cos(uv.y * 3.14159) / ${SHEET.depth.toFixed(2)}, objectNormal.z));`)
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSheet = uv;\ntransformed.z += uBow * sin(uv.y * 3.14159);')
      const w = (SHEET.width / SLUG.width).toFixed(5)
      const h = (SHEET.depth / (SLUG.lines * SLUG.depth)).toFixed(5)
      const x = (TYPE_ON_SHEET.left / SLUG.width).toFixed(5)
      const y = (TYPE_ON_SHEET.bottom / (SLUG.lines * SLUG.depth)).toFixed(5)
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\nuniform sampler2D uPrint;\nuniform sampler2D uMarks;\nuniform float uDrawn;\nvarying vec2 vSheet;\n${FIBRE}`)
        .replace('#include <map_fragment>', `
          float fibre = grain(vSheet * vec2(900.0, 60.0)) * 0.5 + grain(vSheet * vec2(120.0, 480.0)) * 0.5;
          diffuseColor.rgb *= 0.955 + 0.07 * fibre;
          vec2 typeUv = vec2(vSheet.x * ${w} - ${x}, vSheet.y * ${h} - ${y});
          vec2 inside = step(vec2(0.0), typeUv) * step(typeUv, vec2(1.0));
          float ink = texture2D(uPrint, typeUv).a * inside.x * inside.y;
          float cover = ink * (0.86 + 0.14 * grain(vSheet * vec2(560.0, 320.0)));
          vec4 mark = texture2D(uMarks, vSheet);
          float drawn = mark.a * step(mark.r / max(mark.a, 0.02), uDrawn * 1.03) * step(0.002, uDrawn);
          float wax = drawn * (0.74 + 0.3 * grain(vSheet * vec2(700.0, 420.0)));
          bool printed = gl_FrontFacing;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.03, 0.026, 0.024), printed ? cover : cover * 0.1);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.7, 0.035, 0.02), printed ? min(wax, 1.0) : 0.0);`)
    }
    return material
  }, [paperUniforms])

  const badge = useDisposable(() => canvasTexture(768, 86), [])
  useEffect(() => {
    if (!fonts) {return}
    const c = badge.context
    c.clearRect(0, 0, 768, 86)
    c.fillStyle = '#241505'
    c.textAlign = 'center'
    c.font = `72px ${fontFamily('heading')}`
    centredText(c, 'APEI', 384, 43)
    badge.texture.needsUpdate = true
  }, [badge, fonts])
  const shadow = useDisposable(() => contactShadow(0.74, 0.44, 0.95), [])
  const pool = useDisposable(() => {
    const surface = canvasTexture(512, 512, 1)
    const g = surface.context.createRadialGradient(256, 236, 20, 256, 256, 256)
    g.addColorStop(0, 'rgba(74,66,52,0.62)')
    g.addColorStop(0.45, 'rgba(38,36,30,0.4)')
    g.addColorStop(1, 'rgba(10,12,11,0)')
    surface.context.fillStyle = g
    surface.context.fillRect(0, 0, 512, 512)
    return surface
  }, [])

  useEffect(() => {
    if (!rect || rect.width < 40 || rect.height < 40) {return}
    fitCamera(camera as THREE.PerspectiveCamera, size, rect, BOUNDS, VIEW)
  }, [camera, size, rect])

  useEffect(() => {
    if (reducedMotion) {return}
    const move = (e: PointerEvent) => {
      pointer.current.x = (e.clientX / window.innerWidth) * 2 - 1
      pointer.current.y = (e.clientY / window.innerHeight) * 2 - 1
    }
    window.addEventListener('pointermove', move, { passive: true })
    return () => window.removeEventListener('pointermove', move)
  }, [reducedMotion])

  const matrix = useMemo(() => new THREE.Matrix4(), [])
  const setSlugs = (mesh: THREE.InstancedMesh) => {
    for (let i = 0; i < SLUG.lines; i++) {mesh.setMatrixAt(i, matrix.makeTranslation(SLUG.x, SLUG.y + i * SLUG.depth, SLUG.foot + lifts.current[i]))}
    mesh.instanceMatrix.needsUpdate = true
  }

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.1)
    const m = machine.current
    const { mask: target, pulls: asked } = wanted.current
    const step = target === m.next ? dt : dt * HURRY
    if (!fonts) {return}

    if (m.phase === 'rest' && (target !== m.type || asked !== m.pulls)) {
      m.pulls = asked
      if (reducedMotion) {
        m.type = m.printed = target
        for (let row = 0; row < SLUG.lines; row++) {
          setLine(forme, row, target)
          setLine(print, row, target)
        }
        drawMarks(marks, target, severity)
        handlers.current.onPrinted(target)
      } else {
        m.next = target
        m.rows = EDITS.flatMap((edit, i) => (has(target, edit.id) !== has(m.type, edit.id) ? [i + 1] : []))
        m.phase = m.rows.length > 0 ? 'swap' : 'pull'
        m.t = 0
      }
    }

    if (m.phase === 'swap') {
      const before = m.t
      m.t += step
      const half = SWAP / 2
      if (before < half && m.t >= half) {
        m.rows.forEach(row => setLine(forme, row, m.next))
        m.type = m.next
      }
      const lift = 0.62 * Math.sin(Math.PI * Math.min(1, m.t / SWAP)) ** 0.8
      m.rows.forEach(row => { lifts.current[row] = lift })
      if (m.t >= SWAP) {
        lifts.current.fill(0)
        m.phase = 'pull'
        m.t = 0
      }
      if (slugs.current) {setSlugs(slugs.current)}
    }

    let open = 1
    let roll = m.side
    if (m.phase === 'pull') {
      const before = m.t
      m.t += step
      open = 1 - inOut(span(m.t, PULL.close)) + outQuint(span(m.t, PULL.open))
      roll = m.side * (1 - 2 * inOut(span(m.t, PULL.roll)))
      if (before < PULL.ink && m.t >= PULL.ink) {
        for (let row = 0; row < SLUG.lines; row++) {setLine(print, row, m.type)}
        paperUniforms.uDrawn.value = 0
      } else if (m.t >= PULL.print && !m.inked) {
        drawMarks(marks, m.type, severity)
        m.printed = m.type
        m.inked = true
      }
      if (m.t >= PULL.print) {paperUniforms.uDrawn.value = span(m.t, PULL.mark)}
      if (before < PULL.mark[0] && m.t >= PULL.mark[0] && m.printed === target) {handlers.current.onPrinted(target)}
      paperUniforms.uBow.value = 0.02 + 0.08 * open + 0.16 * Math.sin(Math.PI * span(m.t, PULL.open))
      if (m.t >= PULL.end) {
        m.phase = 'rest'
        m.inked = false
        m.side = -m.side
        roll = m.side
      }
    } else if (!reducedMotion) {
      paperUniforms.uBow.value = 0.1 + 0.012 * Math.sin(clock.elapsedTime * 0.9)
    }
    if (lid.current) {lid.current.rotation.x = LID.closed + (LID.open - LID.closed) * open}
    if (cylinder.current) {
      cylinder.current.position.x = roll * CYLINDER.park
      cylinder.current.rotation.y = (roll * CYLINDER.park) / CYLINDER.radius
    }

    if (rig.current && !reducedMotion) {
      const k = 1 - Math.exp(-dt * 2.5)
      rig.current.rotation.y += (Math.sin(clock.elapsedTime * 0.2) * 0.02 + pointer.current.x * 0.045 - rig.current.rotation.y) * k
      rig.current.rotation.x += (pointer.current.y * 0.016 - rig.current.rotation.x) * k
    }

    const samples = frames.current
    samples.push(delta)
    if (samples.length === 90) {
      const average = samples.reduce((a, b) => a + b, 0) / samples.length
      const dpr = gl.getPixelRatio()
      if (average > 1 / 45 && dpr > 1) {setDpr(Math.max(1, dpr - 0.25))}
      samples.length = 0
    }
    if (!ready.current && rect) {
      ready.current = true
      requestAnimationFrame(() => requestAnimationFrame(() => onReady?.()))
    }
  })

  const hover = (on: boolean) => { gl.domElement.style.cursor = on ? 'pointer' : '' }
  const toggleRow = (row: number) => { if (row >= 1 && row <= EDITS.length) {onToggle(EDITS[row - 1].id)} }
  const onSheet = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation()
    if (event.delta > 6 || !event.uv) {return}
    const fromTop = (1 - event.uv.y) * SHEET.depth - (SHEET.depth - TYPE_ON_SHEET.bottom - SLUG.lines * SLUG.depth)
    toggleRow(Math.floor(fromTop / SLUG.depth))
  }

  return (
    <group ref={rig}>
      <directionalLight position={[-7, 9, 14]} intensity={1.75} color="#fff0dc" />
      <group rotation={Z_UP}>
        <mesh position={[0, 2.4, -0.17]} material-toneMapped={false}>
          <planeGeometry args={[34, 26]} />
          <meshBasicMaterial map={pool.texture} transparent depthWrite={false} />
        </mesh>
        <mesh position={[0, 2.3, -0.16]}>
          <planeGeometry args={[18.5, 13.6]} />
          <meshBasicMaterial map={shadow} transparent depthWrite={false} toneMapped={false} />
        </mesh>
        <primitive object={parts.Press} />
        <mesh position={[0, BADGE.y - 0.001, BADGE.z]} rotation={[Math.PI / 2, 0, 0]}>
          <planeGeometry args={[BADGE.width, BADGE.height]} />
          <meshStandardMaterial map={badge.texture} transparent roughness={0.6} depthWrite={false} polygonOffset polygonOffsetFactor={-2} />
        </mesh>

        <instancedMesh
          ref={mesh => {
            if (!mesh || slugs.current === mesh) {return}
            slugs.current = mesh
            setSlugs(mesh)
            mesh.computeBoundingSphere()
          }}
          args={[slugGeometry, slugMaterial, SLUG.lines]}
          onClick={event => {
            event.stopPropagation()
            if (event.delta <= 6 && event.instanceId !== undefined) {toggleRow(event.instanceId)}
          }}
          onPointerOver={() => hover(true)}
          onPointerOut={() => hover(false)}
        />
        <instancedMesh
          ref={mesh => {
            if (!mesh) {return}
            for (let i = 0; i < mesh.count; i++) {
              const row = Math.floor(i / LAYERS)
              mesh.setMatrixAt(i, matrix.makeTranslation(0, SLUG.y + (row + 0.5) * SLUG.depth, SLUG.face + 0.002 + (RELIEF * (i % LAYERS)) / (LAYERS - 1)))
            }
            mesh.instanceMatrix.needsUpdate = true
          }}
          args={[typeGeometry, typeMaterial, SLUG.lines * LAYERS]}
          raycast={() => null}
          frustumCulled={false}
        />

        <group ref={lid} position={[0, ...HINGE]} rotation={[LID.open, 0, 0]}>
          <primitive object={parts.SheetFrame} />
          <group position={[0, -SHEET.gap - SHEET.depth / 2, -0.03]} rotation={[Math.PI, 0, 0]}>
            <mesh geometry={paperGeometry} material={paperMaterial} onClick={onSheet} onPointerOver={() => hover(true)} onPointerOut={() => hover(false)} />
          </group>
        </group>

        <group ref={cylinder} position={[-CYLINDER.park, CYLINDER.y, CYLINDER.z]} onClick={event => { event.stopPropagation(); if (event.delta <= 6) {onPull()} }} onPointerOver={() => hover(true)} onPointerOut={() => hover(false)}>
          <primitive object={parts.Cylinder} />
        </group>
      </group>
    </group>
  )
}

export default function PressScene({ active, ...props }: PressSceneProps) {
  const [maxDpr] = useState(() => Math.min(window.devicePixelRatio || 1, window.innerWidth < 800 ? 2 : 1.75))
  return (
    <WebGLGuard>
      <Canvas
        frameloop={active ? 'always' : 'never'}
        dpr={[1, maxDpr]}
        camera={{ fov: 24, near: 1, far: 140, position: [0, 12, 24] }}
        gl={{ antialias: true, alpha: true, stencil: false, powerPreference: 'high-performance', toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1 }}
        style={{ touchAction: 'pan-y' }}
        aria-hidden="true"
      >
        <Suspense fallback={null}>
          <Scene {...props} />
        </Suspense>
      </Canvas>
    </WebGLGuard>
  )
}

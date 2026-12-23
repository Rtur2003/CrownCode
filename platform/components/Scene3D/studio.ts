import { useEffect, useMemo } from 'react'
import { useLoader, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'

/** The models are built z-up (scripts/models); this group rotation puts them on the page's floor. */
export const Z_UP: [number, number, number] = [-Math.PI / 2, 0, 0]
const BACK_TO_Z_UP = Math.PI / 2

export interface Rect { x: number; y: number; width: number; height: number }

/** A value built once per dependency change and disposed when it is replaced. */
export function useDisposable<T extends { dispose: () => void }>(factory: () => T, deps: unknown[]): T {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const value = useMemo(factory, deps)
  useEffect(() => () => value.dispose(), [value])
  return value
}

/** Named parts of a model, turned back into the builder's z-up frame. */
export function useParts<Name extends string>(url: string, names: readonly Name[]): Record<Name, THREE.Object3D> {
  const gltf = useLoader(GLTFLoader, url)
  return useMemo(() => {
    const parts = {} as Record<Name, THREE.Object3D>
    for (const name of names) {
      const source = gltf.scene.getObjectByName(name)
      if (!source) {throw new Error(`${url} has no part named ${name}`)}
      const holder = new THREE.Group()
      const copy = source.clone(true)
      copy.position.set(0, 0, 0)
      copy.rotation.set(BACK_TO_Z_UP, 0, 0)
      holder.add(copy)
      parts[name] = holder
    }
    return parts
  }, [gltf, names, url])
}

/** The first mesh of a part, as a z-up geometry that can be instanced. */
export function partGeometry(part: THREE.Object3D): THREE.BufferGeometry {
  let found: THREE.Mesh | undefined
  part.traverse(child => { if (!found && child instanceof THREE.Mesh) {found = child} })
  if (!found) {throw new Error('part has no mesh')}
  return found.geometry.clone().rotateX(BACK_TO_Z_UP)
}

export interface Softbox {
  position: [number, number, number]
  size: [number, number]
  color: string
  intensity: number
}

/** Lights the scene with a small room of softboxes, baked once into a reflection map. No image is loaded. */
export function useStudioLight(boxes: readonly Softbox[], ambient: string, intensity = 1): void {
  const { gl, scene } = useThree()
  useEffect(() => {
    const room = new THREE.Scene()
    const shell = new THREE.Mesh(new THREE.SphereGeometry(60, 24, 16), new THREE.MeshBasicMaterial({ color: ambient, side: THREE.BackSide }))
    room.add(shell)
    for (const box of boxes) {
      const material = new THREE.MeshBasicMaterial({ color: new THREE.Color(box.color).multiplyScalar(box.intensity), side: THREE.DoubleSide })
      const panel = new THREE.Mesh(new THREE.PlaneGeometry(...box.size), material)
      panel.position.set(...box.position)
      panel.lookAt(0, 0, 0)
      room.add(panel)
    }
    const pmrem = new THREE.PMREMGenerator(gl)
    const target = pmrem.fromScene(room, 0.02)
    const before = scene.environment
    scene.environment = target.texture
    scene.environmentIntensity = intensity
    room.traverse(child => {
      if (child instanceof THREE.Mesh) {
        child.geometry.dispose()
        ;(child.material as THREE.Material).dispose()
      }
    })
    pmrem.dispose()
    return () => {
      scene.environment = before
      target.dispose()
    }
  }, [gl, scene, boxes, ambient, intensity])
}

const corner = new THREE.Vector3()

/**
 * Fits `box`, seen along `direction`, into `rect` (pixels inside a canvas of
 * `size`). The canvas stays full-bleed; the picture is shifted, not cropped.
 */
export function fitCamera(
  camera: THREE.PerspectiveCamera,
  size: { width: number; height: number },
  rect: Rect,
  box: THREE.Box3,
  direction: THREE.Vector3,
): void {
  const { width, height } = size
  const target = box.getCenter(new THREE.Vector3())
  const along = direction.clone().normalize()
  let distance = camera.position.distanceTo(target) || 20
  let left = 0, right = 0, top = 0, bottom = 0
  camera.clearViewOffset()
  camera.aspect = width / height
  for (let pass = 0; pass < 6; pass++) {
    camera.position.copy(target).addScaledVector(along, distance)
    camera.lookAt(target)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld(true)
    left = top = Infinity
    right = bottom = -Infinity
    for (let i = 0; i < 8; i++) {
      corner.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).project(camera)
      const x = (corner.x * 0.5 + 0.5) * width
      const y = (0.5 - corner.y * 0.5) * height
      left = Math.min(left, x); right = Math.max(right, x)
      top = Math.min(top, y); bottom = Math.max(bottom, y)
    }
    distance *= Math.max((right - left) / rect.width, (bottom - top) / rect.height)
  }
  camera.near = distance / 12
  camera.far = distance * 5
  camera.setViewOffset(width, height, (left + right) / 2 - (rect.x + rect.width / 2), (top + bottom) / 2 - (rect.y + rect.height / 2), width, height)
  camera.updateProjectionMatrix()
}

/** Font families as the canvas needs them: next/font gives them generated names. */
export function fontFamily(kind: 'heading' | 'base' | 'mono'): string {
  return getComputedStyle(document.body).getPropertyValue(`--font-family-${kind}`).trim() || 'serif'
}

/** Resolves once every font the canvas will draw with is ready, or at once if a font fails. */
export async function loadFonts(...fonts: string[]): Promise<void> {
  await Promise.allSettled(fonts.map(font => document.fonts.load(font, 'AaĞğ019')))
}

export interface CanvasSurface {
  canvas: HTMLCanvasElement
  context: CanvasRenderingContext2D
  texture: THREE.CanvasTexture
  dispose: () => void
}

export function canvasTexture(width: number, height: number, anisotropy = 8): CanvasSurface {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) {throw new Error('2D canvas unavailable')}
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = anisotropy
  return { canvas, context, texture, dispose: () => texture.dispose() }
}

/** Draws `text` centred on its own ink, not on the font's line box, which differs a lot between faces. */
export function centredText(c: CanvasRenderingContext2D, text: string, x: number, y: number): void {
  c.textBaseline = 'alphabetic'
  const ink = c.measureText(text)
  c.fillText(text, x, y + (ink.actualBoundingBoxAscent - ink.actualBoundingBoxDescent) / 2)
}

/** A blurred dark patch that grounds an object on the floor. */
export function contactShadow(width: number, depth: number, strength = 0.9): THREE.CanvasTexture {
  const { context, texture } = canvasTexture(256, 256, 1)
  // The shadow of a rectangle that is drawn off the canvas: Safari has no canvas filters.
  context.shadowColor = `rgba(0,0,0,${strength})`
  context.shadowBlur = 28
  context.shadowOffsetX = 256
  const w = 256 * width, h = 256 * depth
  context.fillRect((256 - w) / 2 - 256, (256 - h) / 2, w, h)
  return texture
}

import * as THREE from 'three'
import { Cue, dropPatterns, setPatterns, stageOf, wall } from '@/components/Home/Atlas/stages'
import { buildWorld, type World } from '@/components/Home/Atlas/worlds'
import { PRODUCT_CATALOG } from '@/config/product-catalog'
import { worldLook } from '@/config/showroom-worlds'

/** A 2D canvas that accepts everything, since jsdom has none. */
const pen = new Proxy({} as Record<string, unknown>, {
  get: (target, key: string) => target[key] ?? (key === 'measureText' ? (text: string) => ({ width: text.length * 20 }) : () => ({ addColorStop: () => undefined })),
})

const meshes = (world: World) => {
  const found: THREE.Mesh<THREE.BufferGeometry>[] = []
  world.object.traverse(child => { if (child instanceof THREE.Mesh) {found.push(child)} })
  return found
}

const triangles = (world: World) => meshes(world).reduce((sum, mesh) =>
  sum + ((mesh.geometry.index ?? mesh.geometry.getAttribute('position')).count / 3) * (mesh instanceof THREE.InstancedMesh ? mesh.count : 1), 0)

beforeAll(() => {
  jest.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(pen as never)
})
afterAll(() => { jest.restoreAllMocks() })

describe.each([...PRODUCT_CATALOG.map(({ id }) => id), 'a-project-that-does-not-exist-yet'])('the world of %s', id => {
  const look = worldLook({ id })
  let world: World

  beforeAll(() => {
    world = buildWorld(id, look)
    world.simplify()
  })
  afterAll(() => world.dispose())

  it('has only points and normals that can be drawn, near and far', () => {
    for (const near of [true, false]) {
      world.closeUp(near)
      for (const { geometry } of meshes(world)) {
        for (const name of ['position', 'normal']) {
          expect(Array.from(geometry.getAttribute(name).array).every(Number.isFinite)).toBe(true)
        }
      }
    }
    world.closeUp(true)
  })

  it('stays within its reach, which sets the distance of the camera', () => {
    const point = new THREE.Vector3(), matrix = new THREE.Matrix4()
    for (const time of [0, 21, 47]) {
      world.animate(time, 1, true)
      world.object.updateMatrixWorld(true)
      let far = 0
      for (const mesh of meshes(world)) {
        const position = mesh.geometry.getAttribute('position')
        const step = Math.max(1, Math.floor(position.count / 400))
        for (let copy = 0; copy < (mesh instanceof THREE.InstancedMesh ? mesh.count : 1); copy++) {
          matrix.copy(mesh.matrixWorld)
          if (mesh instanceof THREE.InstancedMesh) {
            const own = new THREE.Matrix4()
            mesh.getMatrixAt(copy, own)
            matrix.multiply(own)
          }
          for (let i = 0; i < position.count; i += step) {far = Math.max(far, point.fromBufferAttribute(position, i).applyMatrix4(matrix).length())}
        }
      }
      expect(far).toBeLessThan((look.reach ?? 1) * 1.12)
      expect(far).toBeGreaterThan((look.reach ?? 1) * 0.8)
    }
  })

  it('is light enough for a small graphics card, and much lighter from afar', () => {
    world.closeUp(true)
    expect(triangles(world)).toBeLessThan(240_000)
    world.closeUp(false)
    expect(triangles(world)).toBeLessThan(80_000)
    world.closeUp(true)
  })
})

describe('the stages', () => {
  const plain = stageOf(undefined)

  afterAll(dropPatterns)

  it('give every project a scene of its own, and a new project the plain one', () => {
    const stages = PRODUCT_CATALOG.map(({ id }) => stageOf(id))
    expect(new Set(stages).size).toBe(stages.length)
    expect(stages).not.toContain(plain)
    expect(stageOf('a-project-that-does-not-exist-yet')).toBe(plain)
  })

  it.each(PRODUCT_CATALOG.map(({ id }) => id))('light %s at any time', id => {
    const stage = stageOf(id), cue = new Cue()
    for (const time of [0, 13.7, 61, 600]) {
      cue.set(plain, time).mix(new Cue().set(stage, time), 0.5)
      setPatterns(stage, 2, 1, time)
      expect(cue.key.length()).toBeCloseTo(1)
      expect(cue.rim.length()).toBeCloseTo(1)
      expect(wall.uWall.value).toBeInstanceOf(THREE.Texture)
      expect(wall.uWallPlace.value.toArray().every(Number.isFinite)).toBe(true)
      const life = stage.lamp?.life?.(time) ?? 1
      expect(life).toBeGreaterThan(0.3)
      expect(life).toBeLessThan(1.7)
    }
  })
})

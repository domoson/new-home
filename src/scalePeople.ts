import * as THREE from 'three'
import { makeFloor } from './model'
import type { FloorId } from './model'

export const familySizes = [1.76, 1.69, 1.17, 1.04] as const
const family = ['adult1', 'adult2', 'child6', 'child4'] as const
type Pose = 'standing' | 'sitting'
type Placement = { height: number; x: number; z: number; angle: number; pose: Pose; seat?: number }

export function peoplePlacements(id: FloorId, furnished: boolean): Placement[] {
  const floor = makeFloor(id)
  const stand = (index: number, x: number, z: number, angle: number): Placement =>
    ({ height: familySizes[index], x, z, angle, pose: 'standing' })
  const sit = (index: number, itemId: string, seat: number, angle: number, dx = 0, dz = 0): Placement => {
    const item = floor.furniture.find(entry => entry.id === itemId)
    if (!item) {
      const room = floor.rooms[index % floor.rooms.length]
      return stand(index, ...room.spawn, angle)
    }
    const standing = stand(index, item.x + item.width / 2 + dx, item.z + item.depth / 2 + dz, angle)
    return furnished ? { ...standing, pose: 'sitting', seat } : standing
  }
  if (id === 'EG') return [
    stand(0, 3.76, 6.65, -.37),
    sit(1, 'sofa', .44, .12, 1.01, .09),
    sit(2, 'kitchen-stool-1', .65, .12),
    stand(3, 3.19, 8.19, -.5),
  ]
  if (id === 'OG') return [
    stand(0, 2.87, 8.22, -.45),
    sit(1, 'study-chair', .45, Math.PI / 2, -.06),
    stand(2, 3.10, 4.45, .55),
    stand(3, 4.54, 1.57, -.33),
  ]
  if (id === 'DG') return [
    stand(0, 3.22, 4.89, -.38),
    stand(1, 3.26, 7.42, .28),
    stand(2, 4.65, 3.46, -.58),
    sit(3, 'child2-chair', .44, Math.PI, 0, .05),
  ]
  return [
    stand(0, 2.6, 2.1, 0), stand(1, 3.3, 5, 0),
    stand(2, 3.9, 7.4, .45), stand(3, 5.2, 8.2, -.4),
  ]
}

function releaseAssets(scene: THREE.Object3D) {
  const geometries = new Set<THREE.BufferGeometry>()
  const materials = new Set<THREE.Material>()
  const textures = new Set<THREE.Texture>()
  const bitmaps = new Set<ImageBitmap>()
  scene.traverse(node => {
    if (!(node instanceof THREE.Mesh)) return
    geometries.add(node.geometry)
    for (const material of Array.isArray(node.material) ? node.material : [node.material]) {
      materials.add(material)
      for (const value of Object.values(material)) if (value instanceof THREE.Texture) textures.add(value)
    }
  })
  for (const texture of textures) {
    if (typeof ImageBitmap !== 'undefined' && texture.image instanceof ImageBitmap) bitmaps.add(texture.image)
    texture.dispose()
  }
  for (const bitmap of bitmaps) bitmap.close()
  for (const geometry of geometries) geometry.dispose()
  for (const material of materials) material.dispose()
}

export function createScalePeople(
  floors: FloorId[], furnished: boolean,
  onAssetState?: (state: 'loading' | 'ready' | 'error') => void,
) {
  const group = new THREE.Group()
  group.name = 'scale-people'
  group.visible = false
  let moving = true, disposed = false, inFlight = false, assets: THREE.Group | undefined
  let activeFloor = floors[0]
  const members: { root: THREE.Group; floor: FloorId; index: number; placement: Placement }[] = []
  for (const floor of floors) {
    const elevation = makeFloor(floor).elevation
    for (const [index, placement] of peoplePlacements(floor, furnished).entries()) {
      const root = new THREE.Group()
      root.name = `${floor}-person-${index}`
      root.userData.person = { floor, ...placement }
      root.position.set(placement.x, elevation + (placement.seat ?? 0), placement.z)
      root.rotation.y = placement.angle
      root.visible = floor === activeFloor
      group.add(root)
      members.push({ root, floor, index, placement })
    }
  }
  const install = async () => {
    inFlight = true
    onAssetState?.('loading')
    try {
      const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js')
      if (disposed) return
      const base = new URL(import.meta.env.BASE_URL, document.baseURI)
      const gltf = await new GLTFLoader().loadAsync(new URL('family/family.glb', base).href)
      if (disposed) { releaseAssets(gltf.scene); return }
      assets = gltf.scene
      const sources = members.map(({ index, placement }) => {
        const source = assets!.getObjectByName(`${family[index]}_${placement.pose}`)
        if (!source) throw new Error('Figurenpose fehlt')
        return source
      })
      for (const [i, source] of sources.entries()) {
        const model = source.clone(true)
        model.traverse(node => {
          if (node instanceof THREE.Mesh) { node.castShadow = true; node.receiveShadow = true }
        })
        members[i].root.add(model)
      }
      onAssetState?.('ready')
    } catch (reason) {
      if (!disposed) {
        if (assets) { releaseAssets(assets); assets = undefined }
        console.warn('Familienmodelle konnten nicht geladen werden:', reason)
        onAssetState?.('error')
      }
    } finally { inFlight = false }
  }
  const reset = () => {
    for (const { root, placement } of members) root.rotation.set(0, placement.angle, 0)
  }
  return {
    group,
    set(visible: boolean, animate: boolean) {
      group.visible = visible; moving = animate
      if (!animate) reset()
      if (visible && !assets && !inFlight && typeof document !== 'undefined') void install()
    },
    setFloor(floor: FloorId) {
      if (activeFloor === floor || !floors.includes(floor)) return false
      activeFloor = floor
      for (const member of members) member.root.visible = member.floor === floor
      return true
    },
    freeze: reset,
    update(seconds: number) {
      if (!group.visible || !moving || !assets) return false
      for (const { root, floor, index, placement } of members) {
        if (floor !== activeFloor) continue
        // Small stance changes. The model stays planted instead of sliding across the floor.
        const phase = seconds * .85 + index * 1.47
        root.rotation.y = placement.angle + Math.sin(phase * .73) * .039
        root.rotation.z = Math.sin(phase) * (placement.pose === 'sitting' ? .007 : .010)
      }
      return true
    },
    dispose() {
      disposed = true
      group.clear()
      if (assets) releaseAssets(assets)
      assets = undefined
    },
  }
}

import { styleFamily } from './familyStyling'
import * as THREE from 'three'
import { createGardenFootball } from './gardenFootball'
import { makeFloor } from './model'
import type { FloorId } from './model'
import type { BathPlan } from './familyWindows'
import type { GalleryPlan } from './galleryLayout'
import { crossShower as q } from './crossShower'

export const familySizes = [1.76, 1.69, 1.17, 1.04] as const
const family = ['adult1', 'adult2', 'child6', 'child4'] as const
type Pose = 'standing' | 'sitting'
type Placement = { height: number; x: number; z: number; angle: number; pose: Pose; seat?: number; showerScale?: true; floorOffset?: number }

export function peoplePlacements(id: FloorId, furnished: boolean, bathPlan?: BathPlan, galleryPlan?: GalleryPlan): Placement[] {
  const floor = makeFloor(id, 'east', {}, false, bathPlan, galleryPlan)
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
    floor.bathPlan === 'quer' && floor.furniture.some(item => item.showerLayout === 'cross-seat')
      ? { ...stand(1, q.x + .90, q.z + q.depth / 2, Math.PI / 2), showerScale: true, floorOffset: .004 }
      : sit(1, 'study-chair', .45, Math.PI / 2, -.06),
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

// A deliberately anonymous architectural scale figure. No personal likeness,
// source photograph or skin texture is included in the public build. The
// sporty opaque swim top and shorts remain recognizable from any viewpoint.
export function createShowerScaleFigure() {
  const figure = new THREE.Group()
  figure.name = 'anonymous-shower-scale-169cm'
  const skin = new THREE.MeshStandardMaterial({ color: '#b9a593', roughness: .88 })
  const fabric = new THREE.MeshStandardMaterial({ color: '#38534d', roughness: .92 })
  const stripe = new THREE.MeshStandardMaterial({ color: '#c4c6b8', roughness: .92 })
  const hair = new THREE.MeshStandardMaterial({ color: '#665b52', roughness: .94 })
  function ellipsoid(name: string, x: number, y: number, z: number, sx: number, sy: number, sz: number, material = skin) {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), material)
    mesh.name = name; mesh.position.set(x,y,z); mesh.scale.set(sx,sy,sz)
    mesh.castShadow = true; mesh.receiveShadow = true; figure.add(mesh)
    return mesh
  }
  function limb(name: string, from: [number,number,number], to: [number,number,number], r0: number, r1: number, material = skin) {
    const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to), axis = b.clone().sub(a)
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r1,r0,axis.length(),20), material)
    mesh.name=name; mesh.position.copy(a.add(b).multiplyScalar(.5)); mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),axis.normalize())
    mesh.castShadow=true; mesh.receiveShadow=true; figure.add(mesh)
  }
  function torso(name: string, outline: number[][], depthRatio: number, material: THREE.MeshStandardMaterial) {
    const mesh = new THREE.Mesh(new THREE.LatheGeometry(outline.map(([r,y])=>new THREE.Vector2(r,y)),32),material)
    mesh.name=name; mesh.scale.z=depthRatio; mesh.castShadow=true; mesh.receiveShadow=true; figure.add(mesh)
    if (material === fabric) {
      // Small woven bands, following the original surface rather than intersecting it.
      const min = outline[0][1], max = outline.at(-1)![1]
      const radius = (y:number) => {
        const i = outline.findIndex((p,j) => j > 0 && p[1] >= y && outline[j-1][1] <= y && p[1] > outline[j-1][1])
        if (i < 0) return 0
        const a = outline[i-1], b = outline[i]
        return a[0]+(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+.0008
      }
      for(let y=min+.012;y+.006<max-.012;y+=.03){
        const band = new THREE.Mesh(new THREE.LatheGeometry([new THREE.Vector2(radius(y),y),new THREE.Vector2(radius(y+.006),y+.006)],32),stripe)
        band.name='swimwear-woven-band'; band.scale.z=depthRatio; band.receiveShadow=true; figure.add(band)
      }
    }
  }
  // Height is from bare soles to crown. Neutral head has no face detail.
  ellipsoid('head',0,1.583,0,.081,.107,.087)
  // Abstract tied hair silhouette, with the crown still below 169 cm.
  ellipsoid('tied-hair',0,1.623,-.041,.080,.067,.067,hair)
  ellipsoid('hair-bun',0,1.62,-.102,.045,.045,.043,hair)
  limb('neck',[0,1.377,0],[0,1.510,0],.053,.052)
  torso('opaque-sport-swim-top',[[0,1.166],[.126,1.166],[.143,1.208],[.153,1.294],[.172,1.377],[.119,1.425],[.058,1.439],[0,1.439]],.63,fabric)
  torso('waist',[[0,.99],[.143,.99],[.128,1.052],[.124,1.113],[.13,1.18],[0,1.18]],.66,skin)
  torso('opaque-high-waist-swim-shorts',[[0,.87],[.171,.87],[.164,.95],[.144,1.02],[0,1.02]],.67,fabric)
  for (const sign of [-1,1]) {
    const x = (n: number) => sign*n
    ellipsoid('shoulder',x(.166),1.355,0,.049,.062,.047)
    limb('upper-arm',[x(.17),1.35,0],[x(.205),1.11,.004],.044,.034)
    ellipsoid('elbow',x(.205),1.11,.004,.035,.038,.034)
    limb('forearm',[x(.205),1.12,.004],[x(.202),.908,.016],.035,.023)
    ellipsoid('hand',x(.202),.865,.021,.028,.052,.022)
    limb('shorts-leg',[x(.087),.918,0],[x(.09),.766,.003],.083,.067,fabric)
    limb('lower-thigh',[x(.09),.768,.003],[x(.092),.474,.008],.066,.046)
    ellipsoid('knee',x(.092),.476,.008,.047,.049,.044)
    limb('calf',[x(.092),.474,.008],[x(.095),.08,-.012],.048,.027)
    ellipsoid('bare-foot',x(.095),.038,.052,.045,.038,.104)
  }
  return figure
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
  bathPlan?: BathPlan, galleryPlan?: GalleryPlan,
) {
  const group = new THREE.Group()
  group.name = 'scale-people'
  group.visible = false
  let moving = true, disposed = false, inFlight = false, assets: THREE.Group | undefined
  let activeFloor = floors[0]
  let game: ReturnType<typeof createGardenFootball> | undefined
  function placeFamily(outside:boolean){
    for(const member of members)member.root.visible=!outside&&member.floor===activeFloor
    if(game)game.group.visible=outside
  }
  const members: { root: THREE.Group; floor: FloorId; index: number; placement: Placement }[] = []
  for (const floor of floors) {
    const elevation = makeFloor(floor).elevation
    for (const [index, placement] of peoplePlacements(floor, furnished, bathPlan, galleryPlan).entries()) {
      const root = new THREE.Group()
      root.name = `${floor}-person-${index}`
      root.userData.person = { floor, ...placement }
      root.position.set(placement.x, elevation + (placement.seat ?? 0) + (placement.floorOffset ?? 0), placement.z)
      root.rotation.y = placement.angle
      root.visible = floor === activeFloor
      if (placement.showerScale) root.add(createShowerScaleFigure())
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
      styleFamily(assets)
      const sources = members.map(({ index, placement }) => {
        if (placement.showerScale) return undefined
        const source = assets!.getObjectByName(`${family[index]}_${placement.pose}`)
        if (!source) throw new Error('Figurenpose fehlt')
        return source
      })
      for (const [i, source] of sources.entries()) {
        if (!source) continue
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
      if (!visible && game) {
        game.dispose()
        game=undefined
        placeFamily(false)
      }
      if (visible && !assets && !inFlight && typeof document !== 'undefined') void install()
    },
    setFloor(floor: FloorId) {
      if (activeFloor === floor || !floors.includes(floor)) return false
      activeFloor = floor
      placeFamily(!!game?.group.visible)
      return true
    },
    // Keep the game out of static house batching and GI baking. Use the same
    // loaded GLB and never show a second family in the house at the same time.
    garden(scene: THREE.Scene, goal: THREE.Object3D | undefined, delta: number) {
      const outside=!!(goal && group.visible && assets)
      const changed=outside!==!!game?.group.visible
      if(outside && !game){
        game=createGardenFootball(family.map(id=>assets!.getObjectByName(id+'_standing')!),familySizes)
        goal!.getWorldPosition(game.group.position)
        game.group.position.y+=.002
        scene.add(game.group)
      }
      if(changed)placeFamily(outside)
      if(!outside || !moving || !delta)return changed
      game!.advance(delta)
      return true
    },
    freeze: reset,
    update(seconds: number) {
      if (!group.visible || game?.group.visible || !moving || !assets) return false
      for (const { root, floor, index, placement } of members) {
        if (floor !== activeFloor || placement.showerScale) continue
        // Small stance changes. The model stays planted instead of sliding across the floor.
        const phase = seconds * .85 + index * 1.47
        root.rotation.y = placement.angle + Math.sin(phase * .73) * .039
        root.rotation.z = Math.sin(phase) * (placement.pose === 'sitting' ? .007 : .010)
      }
      return true
    },
    dispose() {
      disposed = true
      game?.dispose()
      for (const { root, placement } of members) if (placement.showerScale) releaseAssets(root)
      group.clear()
      if (assets) releaseAssets(assets)
      assets = undefined
    },
  }
}

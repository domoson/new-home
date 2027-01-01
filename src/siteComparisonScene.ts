import {applyGardenStyle,gardenStyleFor} from './gardenStyle'
import * as THREE from 'three'
import { siteBoundary, siteDivision } from './context'
import type { SceneSettings, WestHouseView } from './context'
import { createContextTree } from './contextTree'
import { existingDrive, existingPlants } from './existingSiteData'
import type { ExistingPlant, SitePoint } from './existingSiteData'
import { addExistingBuildings, oldOutlines } from './existingBuildings'
import { construction } from './model'
import { assessPlants, crownOutline, riskColors, workZones } from './siteComparison'
import type { SiteComparison } from './siteComparison'
import { aerialPlacement, aerialUrl } from './siteAerial'
import type { AerialStatus } from './siteAerial'

const surface = (color: string) => new THREE.MeshStandardMaterial({ color, roughness: .94, side: THREE.DoubleSide })
function horizontal(points: SitePoint[], material: THREE.Material, lift: number) {
  const shape = new THREE.Shape(points.map(([x,z]) => new THREE.Vector2(x,z)))
  const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape).rotateX(Math.PI / 2), material)
  mesh.receiveShadow = true
  mesh.position.y = lift
  return mesh
}

// A single clipped texture for the work zones. Rounded strokes give the actual
// horizontal clearance, including corners, without overlapping transparent layers.
function fieldSurface(west: WestHouseView, onAerialStatus: (status: AerialStatus) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1536
  const ctx = canvas.getContext('2d')!
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  const mesh = horizontal(siteBoundary, new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide, toneMapped: false }), .014)
  const { uv, position } = mesh.geometry.attributes
  const size = 32, left = -16, top = -6
  for (let i=0; i<uv.count; i++) uv.setXY(i, (position.getX(i)-left)/size, 1-(position.getZ(i)-top)/size)
  let image: HTMLImageElement | undefined
  let aerialStatus: AerialStatus = 'idle'
  function setStatus(status: AerialStatus) {
    aerialStatus = status
    onAerialStatus(status)
  }
  function loadAerial(enabled: boolean) {
    if (!enabled) {
      if (aerialStatus === 'error') { image = undefined; setStatus('idle') }
      return
    }
    if (image) return
    image = new Image()
    image.onload = () => setStatus('ready')
    image.onerror = () => setStatus('error')
    setStatus('loading')
    image.src = aerialUrl
  }
  function dispose() {
    if (image) image.onload = image.onerror = null
  }
  function path(points: SitePoint[]) {
    ctx.beginPath()
    for (const [x,z] of points) ctx.lineTo(x,z)
    ctx.closePath()
  }
  ctx.scale(canvas.width/size, canvas.width/size)
  ctx.translate(-left,-top)
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  const draw = (state: SiteComparison, assessments: ReturnType<typeof assessPlants>) => {
    const zones = workZones(west,state.westParking)
    ctx.fillStyle = '#dbdfc6'; ctx.fillRect(left,top,size,size)
    const photo = state.aerial && aerialStatus === 'ready' ? image : undefined
    if (photo) {
      ctx.save()
      ctx.globalAlpha = state.aerialStrength/100
      // The matrix maps the image's unit square into site metres; WMS is north-up,
      // not parallel to the app axes. The parcel mesh clips the composed photo.
      ctx.transform(...aerialPlacement())
      ctx.drawImage(photo,0,0,1,1)
      ctx.restore()
    }
    const showLines = !photo || state.aerialLines
    if (showLines && state.margin > 0) for (const zone of zones) {
      path(zone.points)
      ctx.lineWidth = state.margin * 2
      ctx.strokeStyle = photo ? '#f5ca7377' : '#f5daa5'; ctx.stroke()
    }
    if (showLines) for (const zone of [...zones].reverse()) {
      path(zone.points)
      ctx.fillStyle = zone.building ? (photo ? '#83c7f575' : '#a4bfce') : (photo ? '#b9dbec65' : '#cddbe0'); ctx.fill()
      ctx.lineWidth = photo ? .083 : .055; ctx.strokeStyle = photo ? '#cfedff' : '#456c80'; ctx.stroke()
    }
    ctx.font = 'bold .56px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#264e66'
    if (showLines) for (const { points, label, building } of zones) if (building) {
      ctx.fillText(label.replace(' (Annahme)',''), (points[0][0]+points[2][0])/2, (points[0][1]+points[2][1])/2)
    }
    ctx.setLineDash([.3,.16])
    if (showLines) for (const points of oldOutlines) {
      path(points); ctx.lineWidth = .09; ctx.strokeStyle = photo ? '#ffe4d7' : '#724346'; ctx.stroke()
    }
    ctx.setLineDash([])
    if (showLines) for (const { plant, risk } of assessments) {
      if (state.hidden.includes(plant.id)) continue
      path(crownOutline(plant))
      if (photo) { ctx.lineWidth = .19; ctx.strokeStyle = '#fff9e7'; ctx.stroke() }
      ctx.lineWidth = photo ? .10 : .07; ctx.strokeStyle = riskColors[risk]; ctx.stroke()
      ctx.fillStyle = riskColors[risk] + '4a'; ctx.fill()
    }
    if (showLines) {
      path(siteBoundary); ctx.lineWidth = .15; ctx.strokeStyle = photo ? '#fff9e7' : '#2c483e'; ctx.stroke()
      ctx.setLineDash([.27,.14]); ctx.beginPath(); ctx.moveTo(...siteDivision[0]); ctx.lineTo(...siteDivision[1])
      ctx.lineWidth = .085; ctx.stroke(); ctx.setLineDash([])
    }
    texture.needsUpdate = true
  }
  return { mesh, draw, texture, loadAerial, dispose, aerialReady: () => aerialStatus === 'ready' }
}

function plantLabel(plant: ExistingPlant) {
  const canvas = document.createElement('canvas')
  canvas.width = 256; canvas.height = 80
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, depthWrite: false, toneMapped: false }))
  label.scale.set(2.35,.735,1)
  label.position.set(plant.x,plant.height+.6,plant.z)
  const ctx = canvas.getContext('2d')!
  const draw = (color: string) => {
    ctx.clearRect(0,0,256,80)
    ctx.fillStyle = color; ctx.beginPath(); ctx.roundRect(2,2,252,76,19); ctx.fill()
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4; ctx.stroke()
    ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.font = 'bold 36px sans-serif'; ctx.fillText(plant.id + ' · ' + plant.height.toLocaleString('de-DE') + ' m',128,42,228)
    texture.needsUpdate = true
  }
  return { label, draw, texture }
}

function vegetation(plant: ExistingPlant, index: number, trunk: THREE.Material) {
  const group = new THREE.Group()
  group.name = 'bestand-' + plant.id
  group.position.set(plant.x,0,plant.z)
  group.rotation.y = -(plant.angle ?? 0)*Math.PI/180
  const natural = plant.id === 'N1' ? '#694039' : plant.id === 'S1' ? '#324b34' : ['#657c37','#47623e','#5b7135','#7b853d','#526338'][index%5]
  const leaves = surface(natural)
  if (plant.id === 'S1') {
    // Uneven conifer silhouette observed from the garden; tips, not a trunk count.
    const tips = [[-.48,-.17,.82],[.04,-.41,1],[.51,.01,.89],[-.1,.39,.73]]
    const needles = new THREE.InstancedMesh(new THREE.ConeGeometry(1,1,9),leaves,tips.length*15)
    const item = new THREE.Object3D()
    for (const [k,[x,z,h]] of tips.entries()) {
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(.035,.12,plant.height*h*.9,8),trunk)
      stem.position.set(x*plant.rx,plant.height*h*.45,z*plant.rz); group.add(stem)
      for (let j=0;j<15;j++) {
        const t = j/14, radius = (.52-.42*t)*(.93+.07*Math.sin(j*23+k)), length = plant.height*h*(.27-.13*t)
        item.position.set(stem.position.x+.09*Math.sin(j*4),plant.height*h*(.31+.69*t)-length/2,stem.position.z+.08*Math.cos(j*7))
        item.rotation.set(.05*Math.cos(j*3),j*1.07,.06*Math.sin(j*2))
        item.scale.set(plant.rx*radius,length,plant.rz*radius)
        item.updateMatrix(); needles.setMatrixAt(k*15+j,item.matrix)
        needles.setColorAt(k*15+j,new THREE.Color().setScalar(.65+t*.38+.08*Math.sin(j)))
      }
    }
    needles.castShadow = true; needles.receiveShadow = true; group.add(needles)
  } else if (plant.kind === 'tree') {
    const tree = createContextTree(plant.height,plant.rx,trunk,leaves,30913+index*4931)
    const bounds = new THREE.Box3().setFromObject(tree)
    tree.scale.set(plant.rx/Math.max(bounds.max.x,-bounds.min.x), plant.height/bounds.max.y, plant.rz/Math.max(bounds.max.z,-bounds.min.z))
    if (plant.id === 'S5') {
      tree.rotation.z = -.09; tree.position.x = -.12
    } else if (plant.id === 'G3') {
      tree.rotation.z = .18; tree.position.x = .27
    }
    group.add(tree)
  } else {
    // Layer low vegetation down to the soil; no inferred trunk for hedge belts.
    const foliage = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,1),leaves,32)
    const item = new THREE.Object3D()
    for (let j=0;j<foliage.count;j++) {
      const t = j*2.399963+index, spread = .66*Math.sqrt(j/foliage.count)
      const height = 1 - spread*.32 - .08*Math.sin(t*7)**2
      item.position.set(plant.rx*spread*Math.cos(t), plant.height*height*.51, plant.rz*spread*Math.sin(t))
      item.scale.set(.4*plant.rx,.5*plant.height*height,.4*plant.rz)
      item.updateMatrix()
      foliage.setMatrixAt(j,item.matrix)
      foliage.setColorAt(j,new THREE.Color().setScalar(.68+.32*Math.sin(t*3)**2))
    }
    foliage.castShadow = true; foliage.receiveShadow = true
    group.add(foliage)
  }
  const { label, draw, texture } = plantLabel(plant)
  const ring = new THREE.Mesh(new THREE.RingGeometry(1,1.08,64).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({ color:'#fef5cb', side:THREE.DoubleSide, toneMapped:false }))
  ring.position.y = .05; ring.scale.set(plant.rx,1,plant.rz)
  group.add(ring)
  group.traverse(object => { object.userData.plantId = plant.id })
  label.userData.plantId = plant.id
  return { group, leaves, natural, ring, label, draw, texture }
}

export function createSiteComparison(scene: THREE.Scene, model: THREE.Group, people: THREE.Group, settings: SceneSettings, onAerialStatus: (status: AerialStatus) => void) {
  const root = new THREE.Group(), existing = new THREE.Group()
  root.name = 'site-comparison'; root.position.y = construction.terrain
  scene.add(root)
  const lawn = model.getObjectByName('site-ground') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>
  const material = lawn.material.clone()
  material.transparent = false; material.opacity = 1; material.depthWrite = true
  existing.add(horizontal(siteBoundary,material,0), horizontal(existingDrive,surface('#a8a6a0'),.013))
  addExistingBuildings(existing)
  let lastState: SiteComparison | null = null, lastSettings = settings
  const field = fieldSurface(settings.westHouseView, status => {
    onAerialStatus(status)
    if (status === 'ready' || status === 'error') apply(lastState,lastSettings)
  })
  root.add(existing, field.mesh)
  const trunk = surface('#68533e')
  const plants = existingPlants.map((plant,index) => vegetation(plant,index,trunk))
  plants.forEach(({group,label}) => root.add(group,label))
  const planned = model.children.filter(c => c.name !== 'neighborhood')
  const visibility = new Map(planned.map(object => [object,object.visible]))
  // These four approximate neighbourhood proxies cover the same crowns as N1–N3.
  const proxies = model.getObjectByName('context-vegetation')?.children.filter(c =>
    ['west-beech','north-belt-1','north-belt-2','north-belt-3'].includes(c.userData.aerialCrown)) ?? []
  const proxyVisibility = proxies.map(c => c.visible)
  function apply(state: SiteComparison | null, current: SceneSettings) {
    lastState = state
    lastSettings = current
    field.loadAerial(state?.mode === 'field' && state.aerial)
    const showPlan = !state || state.mode === 'planned'
    for (const object of planned) {object.visible=showPlan&&!!visibility.get(object);if(object.name==='landscaping')applyGardenStyle(object,gardenStyleFor(current))}
    people.visible = showPlan && current.people
    proxies.forEach((c,i) => { c.visible = proxyVisibility[i] && (!state || (showPlan && !state.keep)) })
    root.visible = !!state
    if (!state) return
    existing.visible = state.mode === 'existing'
    const analysis = state.mode === 'field'
    const photo = analysis && state.aerial && field.aerialReady()
    field.mesh.visible = analysis
    const assessments = assessPlants(current.westHouseView,state.margin,state.westParking)
    if (analysis) field.draw(state,assessments)
    assessments.forEach(({plant,risk}, i) => {
      const { group, leaves, natural, ring, label, draw } = plants[i]
      const selected = plant.id === state.selected
      const visible = state.mode === 'existing' || (!state.hidden.includes(plant.id) && (analysis || state.keep))
      group.visible = visible && !photo
      // A low projection in analysis view prevents the perspective shift of tall
      // tree tops from suggesting a false intersection with a neighbouring plot.
      group.scale.y = analysis ? Math.min(1,.55/plant.height) : 1
      label.position.y = analysis ? .84 : plant.height+.6
      ring.visible = selected
      leaves.color.set(analysis ? riskColors[risk] : natural)
      label.visible = visible && (analysis || selected) && (!photo || state.aerialLines)
      if (label.visible) draw(selected ? '#20272f' : analysis ? riskColors[risk] : '#274539')
    })
  }
  return {
    apply,
    pick(ray: THREE.Raycaster) {
      const targets: THREE.Object3D[] = []
      for (const group of [model, root]) group.traverseVisible(obj => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Sprite) targets.push(obj)
      })
      const hit = ray.intersectObjects(targets,false)[0]
      if (!hit || hit.object !== field.mesh || !lastState?.aerial || !field.aerialReady()) return hit?.object.userData.plantId as string | undefined
      if (!lastState.aerialLines) return undefined
      // 3D leaves are intentionally hidden over the photo. The drawn ellipses
      // remain tappable, choosing the closest normalised crown if they overlap.
      const hidden = lastState.hidden
      let nearest = 1, pick: string | undefined
      for (const plant of existingPlants) {
        if (hidden.includes(plant.id)) continue
        const dx = hit.point.x-plant.x, dz = hit.point.z-plant.z, a = (plant.angle ?? 0)*Math.PI/180
        const distance = Math.hypot((dx*Math.cos(a)+dz*Math.sin(a))/plant.rx,(-dx*Math.sin(a)+dz*Math.cos(a))/plant.rz)
        if (distance <= nearest) { nearest = distance; pick = plant.id }
      }
      return pick
    },
    dispose() {
      root.removeFromParent()
      const materials = new Set<THREE.Material>([trunk])
      root.traverse(obj => {
        if (obj instanceof THREE.Mesh) obj.geometry.dispose()
        if (obj instanceof THREE.InstancedMesh) obj.dispose()
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Sprite) {
          if (Array.isArray(obj.material)) obj.material.forEach(m => materials.add(m))
          else materials.add(obj.material)
        }
      })
      materials.forEach(m => m.dispose())
      field.dispose(); field.texture.dispose(); plants.forEach(({texture}) => texture.dispose())
      // The cloned lawn uses the original scene's texture; it stays owned by the model.
    },
  }
}

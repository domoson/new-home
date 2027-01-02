import { physicalPlanFurniture } from './physicalFurniture'
import {oakFloorSkirting} from './oakFloor'
import { shadeValues, type SunshadeOverrides } from './sunshadeOverrides'
import { seatNicheStudy, seatNicheBenchId, framelessSeatNicheStudy } from './seatNicheStudy'
import { subtract } from './suedostStudy'
import { architectStudy, architectV2 } from './architectStair'
import {doubleStudy,doubleEntry} from './doubleStudy'
import { guestWcLedge } from './guestWcPlanning'
import { buildCleaningNiche } from './cleaningNicheMesh'
import { cleaningNicheId } from './cleaningNiche'
import { buildEntryTylko, entryTylkoId } from './tylkoEntryChest'
import { buildBoschCookit, isBoschCookit } from './boschCookit'
import { buildCoffeeFurniture, coffeeDetails } from './coffeeStation'
import { buildTesoroLowboard, isTesoroLowboard } from './tesoroLowboard'
import { buildSamsungFrame, isSamsungFrame } from './samsungFrame'
import { buildTylkoShelf, tylkoId } from './tylkoShelf'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { createMirrorSet } from './planarMirror'
import { entryShoeScraper, entryStorageBench } from './entryRecess'
import { atticCeiling, atticCeilingPanels, atticRidgeHeight, atticWallProfile, basementEnvelope, construction, entryCanopy, frostSkirtDepth, frostSkirts, house, houseEnvelope, housePlacement, elevations, floorIds, floorSlabs, furnitureVolumes, lightWellBars, lightWells, makeFloor, rect, ridgeElevations, roofEdgeDetail, roofEnvelope, roofInnerElevation, roofOuterElevation, roofOuterElevationFor, roofPanels, roofVerticalThickness, roofWindowsFor, slabThickness, stairGuards, stairHandrails, stairInnerWall, stairSolids, storeyRise, wallSolids, westCeilingHeight } from './model'
import { frenchBalconyDetail, frenchBalconySpans, frenchBalconyTop, outwardSign, windowFrame, windowGap, windowJoint, windowMullionStarts, windowPanels } from './windowLayout'
import { kitchenModules, moduleFront } from './kitchenStorage'
import { e3KitchenSink, sinkBowlOpening, sinkWorktopParts } from './kitchenFixtures'
import { drapedScarf, livingFurniture, upholsteryWeave } from './livingFurniture'
import { sanitaryFurniture } from './sanitaryFurniture'
import { createInteriorFinishes, fittedCabinet, studioChair, studioDesk, tailoredBed } from './interiorFurniture'
import { outdoorHeatPump, terraceFurniture, terraceMain, terraceParts, terraceStep, westTerraceFurniture, westTerraceParts } from './terrace'
import { createEntranceFixture, createTerraceFixture, seatExteriorWallFixture } from './exteriorFixtures'
import { createTerraceShade } from './terraceShadeMesh'
import { createTerraceLounger } from './terraceLoungerMesh'
import type { TerraceShade } from './terraceShade'
import { createUtilityMesh } from './utilityMeshes'
import { heatingServiceDetails, utilityAccessory } from './utilityAccessories'
import { techStairEnclosure } from './techStairEnclosure'
import { createPartyRoom } from './partyRoom'
import { createRoomLighting } from './lighting'
import { createFixtureModels } from './fixtureModels'
import { ceilingBeams, ceilingForFloor, ceilingPerimeter, clipCeilingRect, createInteriorCeiling, stairCeilingReturns, timberCeilingLevels } from './interiorCeiling'
import type { CeilingFinish } from './interiorCeiling'
import { createIndirectLighting, type PhotoLamp } from './indirectLighting'
import { stairPrism } from './winderStair'
import { createElectricalFittings } from './electricalFittings'
import { dgStairGuardId, dgStairGuardPrism, dgStairGuardTop } from './dgStairGuard'
import { dgStairCoping, dgStairReturnId } from './dgStairCoping'
import { clearRasterGlazing,setGlazingDaylight } from './windowGlazing'
import { terraceReflectionOpening } from './windowReflection'
import { pairedRoofOpenings } from './skylightRafter'
import { createRoofWindowAssembly, roofWindowProfile, roofCoreSlices, buriedRoofCoreFaces } from './roofWindowModel'
import { splitWallRevealGeometry } from './wallRevealGeometry'
import { roofTileGeometry } from './roofTiles'
import { drempelSide, drempelSides } from './model'
import type { DrempelSide, DrempelVisibility, FloorId, Furniture, Rect, Solid, WindowEdits } from './model'
import { finishes, initialAppearance, initialSettings, partner, partnerEnvelope, siteBoundary, siteHouseRect } from './context'
import type { FacadeComposition, FinishKey, WestHouseView, WoodProfile, PlasterProfile } from './context'
import { createFacadeMaterial, layFacadeTexture, plasterTexture } from './facade'
import { createTimberCladding } from './timberCladding'
import type { TimberOptions } from './timberCladding'
import { raffstores } from './raffstore'
import { createRaffstore, createRoofShutter } from './raffstoreScene'
import { flatGeometry } from './geometry'
import { interiorAccents } from './interiorAccents'
import { interiorSurfaces, createStairOakMaterials, layStairOak, layStairHandrailOak, laySurface, skirtingRuns, solidOakTexture, calmOakTexture, tileThresholds, tiledRooms, worktopTexture } from './interiorSurfaces'
import { createSummerLawnTexture, createSurroundings } from './surroundings'
import { applyLawnFinish } from './lawnMaterials'
import { makeSolarRoof } from './solarRoofScene'
import type { ParkingId } from './parkingPaths'

export type ColliderShape = { position: THREE.Vector3; size: THREE.Vector3; rotation: THREE.Quaternion }
export type DoorModel = { id: string; label: string; kind: 'door' | 'window'; pivot: THREE.Group; closedAngle: number; closedPitch?: number; direction?: number; amount: number; open: boolean; size: THREE.Vector3; center: THREE.Vector3; position: THREE.Vector3; object: THREE.Mesh; sliding: boolean }
export type SceneModel = { setOakFloor:(finish:import('./oakFloor').OakFloorFinish)=>void; setTerraceShade: (kind: TerraceShade) => boolean; terraceShadeColliders: () => ColliderShape[]; setPlasterProfile: (profile: PlasterProfile, house?: 'east' | 'west') => void; setSolarVisible: (visible: boolean) => void; setMirrorReflections: (enabled: boolean) => void; activateVehicle: (object: THREE.Object3D) => boolean; activateVehicleId: (id: ParkingId) => boolean; updateVehicle: (delta: number, reducedMotion?: boolean) => boolean; setDaylight: (strength: number, bounceGain?: number) => void; setPreviewFill: (strength:number)=>void; beginPhotoLamps: (lamps:readonly PhotoLamp[]) => ()=>void; group: THREE.Group; colliders: ColliderShape[]; triangles: { vertices: Float32Array; indices: Uint32Array; drempel?: DrempelSide }[]; setDrempel: (setting: DrempelVisibility) => void; doors: DoorModel[]; setLighting: (states: Record<string, boolean>, activeFloor: FloorId) => void; updateAnimations: (seconds: number) => boolean; setOpening: (id: string, amount: number) => boolean; toggleOpening: (id: string) => boolean; setFinish: (key: FinishKey, color: string, house?: 'east' | 'west') => void; setCladding: (composition: FacadeComposition, tone: number, profile?: WoodProfile, house?: 'east' | 'west', options?: TimberOptions) => void; setRaffstores: (extension: number, tilt: number, overrides?: SunshadeOverrides) => void; setInteriorCeiling: (finish: CeilingFinish, upper?: CeilingFinish, attic?: CeilingFinish) => void; setGroundOpacity: (value: number) => void; dispose: () => void }

function oakTexture() {
  const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 512
  const context = canvas.getContext('2d')!
  let seed = 2718
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
  context.fillStyle = '#c8ad80'; context.fillRect(0, 0, 512, 512)
  for (let board = 0; board < 8; board++) {
    const lightness = 63 + random() * 9
    context.fillStyle = `hsl(36 35% ${lightness}%)`; context.fillRect(board * 64 + 1, 0, 62, 512)
    for (let grain = 0; grain < 65; grain++) {
      const across = board * 64 + random() * 62
      context.strokeStyle = `rgba(93, 69, 39, ${.025 + random() * .09})`; context.lineWidth = .25 + random() * .6
      context.beginPath(); context.moveTo(across, 0); context.bezierCurveTo(across + random() * 8, 150, across - random() * 5, 350, across + random() * 3, 512); context.stroke()
    }
    context.fillStyle = '#b7a17e'; context.fillRect(board * 64, (board % 3) * 160, 64, 1)
  }
  const texture = new THREE.CanvasTexture(canvas); texture.wrapS = texture.wrapT = THREE.RepeatWrapping; texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 8
  return texture
}

function floorTexture() {
  const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 512
  const context = canvas.getContext('2d')!
  let seed = 9182
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
  context.fillStyle = '#c2a47a'; context.fillRect(0, 0, 512, 512)
  const boardWidth = 64
  for (let board = 0; board < 8; board++) {
    const lightness = 65 + random() * 7
    context.fillStyle = `hsl(35 31% ${lightness}%)`; context.fillRect(board * boardWidth + 1, 0, boardWidth - 2, 512)
    for (let grain = 0; grain < 34; grain++) {
      const across = board * boardWidth + 3 + random() * (boardWidth - 6)
      context.strokeStyle = `rgba(105, 75, 43, ${.025 + random() * .05})`; context.lineWidth = .3 + random() * .55
      context.beginPath(); context.moveTo(across, 0); context.bezierCurveTo(across + random() * 9 - 4, 155, across + random() * 9 - 4, 350, across + random() * 6 - 3, 512); context.stroke()
    }
    for (let joint = (board * 47) % 110 - 16; joint < 512; joint += 148 + random() * 22) {
      context.fillStyle = `rgba(105, 75, 43, ${.06 + random() * .05})`; context.fillRect(board * boardWidth, joint, boardWidth, .8)
      context.fillStyle = 'rgba(247, 225, 187, .12)'; context.fillRect(board * boardWidth + 2, joint + 1, boardWidth - 4, .7)
    }
    context.fillStyle = 'rgba(105, 75, 43, .12)'; context.fillRect(board * boardWidth, 0, 1, 512)
  }
  const texture = new THREE.CanvasTexture(canvas); texture.wrapS = texture.wrapT = THREE.RepeatWrapping; texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 8
  return texture
}

// Neighbouring slabs are solids for collision, but their shared end faces
// lie entirely inside the floor. At grazing angles an MSAA depth sample
// can pick up that bright plaster through the oak. Clip only the vertical
// faces of a fresh, indexed BoxGeometry (each side has its own vertices).
function trimSlabSides(geometry: THREE.BufferGeometry, slab: Rect, slabs: Rect[]) {
  const pos=geometry.getAttribute('position'), index=geometry.index!
  const eps=1e-6
  geometry.groups=geometry.groups.filter(({materialIndex:face,start,count})=>{
    if(face===undefined||face===2||face===3)return true
    const [normal,thickness,axis,length]=face<2
      ? ['x','width','z','depth'] as const : ['z','depth','x','width'] as const
    const positive=face%2===0, edge=slab[normal]+(positive?slab[thickness]:0)
    const centre=slab[axis]+slab[length]/2
    let spans=[[slab[axis],slab[axis]+slab[length]]]
    for(const other of slabs){
      if(Math.abs(other[normal]+(positive?0:other[thickness])-edge)>eps)continue
      const a=other[axis],b=a+other[length]
      spans=spans.flatMap(([l,r])=>[[l,Math.min(r,a)],[Math.max(l,b),r]]).filter(([l,r])=>r-l>eps)
    }
    if(!spans.length)return false
    // Keep a full face if a future plan exposes more than one interval.
    if(spans.length===1){
      const [a,b]=spans[0], component=axis==='x'?0:2
      for(let i=start;i<start+count;i++){
        const v=index.getX(i)
        pos.setComponent(v,component,THREE.MathUtils.clamp(pos.getComponent(v,component),a-centre,b-centre))
      }
    }
    return true
  })
}

export function buildScene(floorId: FloorId, walk: boolean, showRoof: boolean, furnished: boolean, cutWalls = false, includeSite = true, entryCanopies: { east?: boolean; west?: boolean } = {}, windowEdits: { east?: WindowEdits; west?: WindowEdits; bathPlan?: import('./familyWindows').BathPlan; galleryPlan?: import('./galleryLayout').GalleryPlan } = {}, westHouseView: WestHouseView = initialSettings.westHouseView, entryRecess = false): SceneModel {
  const group = new THREE.Group(), colliders: ColliderShape[] = [], triangles: SceneModel['triangles'] = [], doors: DoorModel[] = []
  const siteGroup = new THREE.Group(), siteTriangles: SceneModel['triangles'] = []
  const textures: THREE.Texture[] = [], materials: THREE.Material[] = []
  const mirrors = createMirrorSet()
  const mat = (color: string, roughness = .8, map?: THREE.Texture) => { const result = new THREE.MeshStandardMaterial({ color, roughness, map: map ?? null }); materials.push(result); return result }
  const oak = oakTexture(); textures.push(oak)
  const surfaces = includeSite ? interiorSurfaces(materials, textures) : undefined
  const floorMap = includeSite ? undefined : floorTexture(); if (floorMap) textures.push(floorMap)
  const skirtingFinish = mat('#c8b596', .72), transitionFinish = mat('#9e8d77', .48)
  transitionFinish.metalness = .28
  const coordinates = includeSite ? new THREE.Matrix4().makeTranslation(-housePlacement.x, 0, -housePlacement.z) : new THREE.Matrix4().makeScale(-1, 1, 1).setPosition(-housePlacement.x, 0, -partner.z - housePlacement.z)
  const facadeFinish = createFacadeMaterial(oak, false, coordinates), facade = facadeFinish.material; materials.push(facade)
  const recessFacade = mat(initialAppearance.facade, .85)
  const plasterMaps = { fine: plasterTexture('fine'), 'comb-vertical': plasterTexture('comb-vertical') }
  textures.push(...Object.values(plasterMaps))
  const canopyFinish = createFacadeMaterial(oak, true, coordinates); materials.push(canopyFinish.material)
  facade.color.set(initialAppearance.facade)
  facadeFinish.setComposition(initialAppearance.composition, initialAppearance.woodTone, initialAppearance.woodProfile)
  canopyFinish.setComposition(initialAppearance.composition, initialAppearance.woodTone, 'boards')
  const timber = mat('#ffffff', .64, solidOakTexture(textures)), plaster = mat('#ffffff', .92), ceramic = mat('#f4f7f3', .28), linen = mat('#e6e5db'), sage = mat('#9fab94'), teal = mat('#687d77'), dark = mat('#343e3b'), stone = mat('#cfcec6'), plinthMaterial = mat('#858986', .9), roofMaterial = mat(initialAppearance.roof), frameMaterial = mat(initialAppearance.frame)
  const frameInsideMaterial = mat(initialAppearance.frameInside)
  // Inner faces of the sash sit outside the net floor polygon too.
  frameInsideMaterial.userData.giWallReveal = true
  const wallReveal=mat('#ffffff',.92);wallReveal.userData.giWallReveal=true
  const roofWindowInterior = mat('#f5f5f2', .71), roofWindowExterior = mat('#484e51', .46), roofWindowSeal = mat('#434747', .92)
  // These white room-facing surfaces are physically *above* the nominal
  // sloped ceiling (inside the thick insulated reveal). The probe shader
  // must look back into the attic opening rather than classifying them as
  // outdoors. Aluminum covers, weather seals, tiles and facade never use
  // this semantic receiver flag.
  roofWindowInterior.userData.giRoofReveal = true
  roofWindowExterior.metalness = .38
  const weave = upholsteryWeave(); textures.push(weave)
  const accents = includeSite && furnished ? interiorAccents(weave, materials) : undefined
  const calmOak = mat('#ffffff',.65,calmOakTexture(textures)), stoolOak = mat('#ffffff',.64,calmOak.map!)
  const chairOak = mat('#f4e4cc', .64, calmOak.map!)
  stoolOak.userData.oakRod = chairOak.userData.oakRod = true
  const stairOak = includeSite ? createStairOakMaterials(materials,textures) : undefined
  const whiteRisers = includeSite && (()=>{try{return localStorage.getItem('stairFinish')==='white'}catch{return false}})()
  const stairWhite = whiteRisers ? mat('#f4f2ee',.85) : undefined
  const interiorFinishes = createInteriorFinishes(timber, weave, materials)
  // The original weave is a linear height field. Use it unchanged only
  // for bump; a separate soft sRGB colour texture avoids strong dark
  // pinstripes/moiré on the cushions when viewed close up.
  const weaveData=weave.image.data! // upholsteryWeave always creates a populated DataTexture
  const clothBytes=new Uint8Array(weaveData.length)
  for(let i=0;i<clothBytes.length;i+=4){
    const value=Math.round(THREE.MathUtils.clamp(242+.35*(weaveData[i]-225),0,255))
    clothBytes.set([value,value,value,255],i)
  }
  const clothAlbedo=new THREE.DataTexture(clothBytes,weave.image.width,weave.image.height)
  clothAlbedo.colorSpace=THREE.SRGBColorSpace;clothAlbedo.repeat.copy(weave.repeat);clothAlbedo.wrapS=clothAlbedo.wrapT=THREE.RepeatWrapping
  clothAlbedo.generateMipmaps=true;clothAlbedo.minFilter=THREE.LinearMipmapLinearFilter;clothAlbedo.magFilter=THREE.LinearFilter
  clothAlbedo.anisotropy=4;clothAlbedo.name='Leinen · dezente Faserfarbe';clothAlbedo.needsUpdate=true;textures.push(clothAlbedo)
  const fabric = (color: string) => {
    const material = mat(color, .87, clothAlbedo); material.bumpMap = weave; material.bumpScale = .00035
    return material
  }
  const woolThrow = fabric('#8d9780'); woolThrow.side = THREE.DoubleSide
  const sofaDCover = fabric('#b8ad9c'), sofaDBase = fabric('#a8a091')
  const furnitureFinishes = { throw: woolThrow, oak: timber, legs: chairOak, frame: fabric('#a39b89'), linen: fabric('#c9beab'), moss: fabric('#7b8b75'), ochre: fabric('#b78152'), metal: dark }
  frameMaterial.metalness = .35; frameMaterial.roughness = .45
  const roofTrimMaterial = mat(initialAppearance.roofTrim)
  const entryDoorMaterial = mat(initialAppearance.entryDoor, .45)
  entryDoorMaterial.metalness = .35
  const limestone = mat('#c8bfb0', .77)
  const brushed = mat('#746d62', .47)
  brushed.metalness = .42
  const opal = mat('#fff6de', .56)
  opal.emissive.set('#ffdfa0')
  const mirrorMaterial = mat('#c8dadb', .12)
  mirrorMaterial.metalness = .65
  const hallLacquer = mat('#ddd3c5', .72), bronze = mat('#776451', .36)
  bronze.metalness = .45
  const frameFaces = (...inside: number[]) => Array.from({ length: 6 }, (_, face) => inside.includes(face) ? frameInsideMaterial : frameMaterial)
  const worktop = includeSite && furnished ? worktopTexture() : undefined
  if (worktop) textures.push(worktop)
  const kitchenStone = mat(worktop ? '#ffffff' : '#eeeee8', .59, worktop), kitchenWhite = mat('#e9e4da', .73), kitchenSage = mat('#84917c', .75), steel = mat('#b9c0bf', .34)
  steel.metalness = .75
  const doorMaterial = mat(finishes.interiorDoor[1].color, .75)
  const roofCourseMaterial = mat(initialAppearance.roof)
  roofCourseMaterial.color.copy(roofMaterial.color).multiplyScalar(.72)
  // These finish materials have no room-facing surface. Keep their direct sun,
  // sky and normal material response; room bounce must never paint rectangles
  // on the outside of the house (roof fields/PV, recess plaster, trim, frames).
  const exteriorMaterials = new Set<THREE.Material>([facade,recessFacade,canopyFinish.material,plinthMaterial,roofMaterial,roofCourseMaterial,roofTrimMaterial,frameMaterial,entryDoorMaterial,roofWindowExterior,roofWindowSeal])
  const groundMaterial = mat('#ffffff', 1); groundMaterial.side = THREE.DoubleSide
  const glass = new THREE.MeshStandardMaterial({ color: '#bddadc', roughness: .15, transparent: true, opacity: .22, depthWrite: false, side: THREE.DoubleSide }); materials.push(glass)
  const windowGlass=clearRasterGlazing(), balconyGlass=clearRasterGlazing(true); materials.push(windowGlass)
  const balconyGlassEdge = new THREE.MeshStandardMaterial({ color: '#8cb8aa', roughness: .2, transparent: true, opacity: .8, depthWrite: false })
  materials.push(balconyGlass, balconyGlassEdge)
  const addBox = (bounds: Rect, bottom: number, height: number, material: THREE.Material | THREE.Material[], collide = true, round = false, parent: THREE.Object3D = group) => {
    const size = new THREE.Vector3(bounds.width, height, bounds.depth)
    const interiorFrameFace=Array.isArray(material)&&material.includes(frameMaterial)&&material.filter(m=>m===frameInsideMaterial).length===1 ? material.indexOf(frameInsideMaterial) : -1
    const splitAxis=interiorFrameFace>=0?Math.floor(interiorFrameFace/2):-1
    const geometry = round ? new RoundedBoxGeometry(size.x, size.y, size.z, 2, Math.min(.035, size.x / 6, size.y / 6, size.z / 6)) : new THREE.BoxGeometry(size.x, size.y, size.z,splitAxis===0?2:1,splitAxis===1?2:1,splitAxis===2?2:1)
    if(splitAxis>=0 && !round) {
      // A two-tone frame has white inner profile/reveal edges as well as a
      // white front face. Keep the exterior aluminium on the outer half.
      // Split triangles in the existing one box (no coplanar inserted faces).
      const pos=geometry.getAttribute('position'),index=geometry.index!,inner:number[]=[],outer:number[]=[]
      const sign=interiorFrameFace%2===0?1:-1
      for(let i=0;i<index.count;i+=3){
        const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2)
        const coord=(v:number)=>splitAxis===0?pos.getX(v):splitAxis===1?pos.getY(v):pos.getZ(v)
        const target=sign*(coord(a)+coord(b)+coord(c))>0?inner:outer
        target.push(a,b,c)
      }
      geometry.setIndex([...inner,...outer]);geometry.clearGroups();geometry.addGroup(0,inner.length,interiorFrameFace);geometry.addGroup(inner.length,outer.length,interiorFrameFace^1)
    }
    const mesh = new THREE.Mesh(geometry, material); mesh.position.set(bounds.x + bounds.width / 2, bottom + height / 2, bounds.z + bounds.depth / 2); mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh)
    if (material === facade || material === recessFacade || Array.isArray(material) && (material.includes(facade) || material.includes(recessFacade))) layFacadeTexture(geometry, mesh.position)
    if (material === glass || material === windowGlass) { mesh.castShadow = false; mesh.receiveShadow = false; mesh.userData.glazing = true }
    if (collide) colliders.push({ position: mesh.position.clone(), size, rotation: mesh.quaternion.clone() })
    return mesh
  }
  const beam = (from: THREE.Vector3, to: THREE.Vector3, radius: number, material: THREE.Material) => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, from.distanceTo(to), 8), material)
    mesh.position.copy(from).add(to).multiplyScalar(.5); mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize()); group.add(mesh); mesh.castShadow = true
    return mesh
  }
  const wedge = (bounds: Rect, bottoms: [number, number], tops: [number, number], material: THREE.Material | THREE.Material[], collide = true, drempel?: DrempelSide) => {
    const { x, z, width, depth } = bounds
    const vertices = new Float32Array([x,bottoms[0],z, x+width,bottoms[0],z, x+width,bottoms[1],z+depth, x,bottoms[1],z+depth, x,tops[0],z, x+width,tops[0],z, x+width,tops[1],z+depth, x,tops[1],z+depth])
    const indices = new Uint32Array([0,1,2,0,2,3, 4,6,5,4,7,6, 0,4,5,0,5,1, 3,2,6,3,6,7, 0,3,7,0,7,4, 1,5,6,1,6,2])
    const geometry = flatGeometry(vertices, indices)
    if (Array.isArray(material)) { for (let face = 0; face < 6; face++) geometry.addGroup(face * 6, 6, material.length === 6 ? face : face === 1 ? 1 : 0) }
    if (material === facade || Array.isArray(material) && material.includes(facade)) layFacadeTexture(geometry)
    const mesh = new THREE.Mesh(geometry, material); mesh.receiveShadow = true; mesh.castShadow = true; group.add(mesh)
    if (collide) triangles.push({ vertices, indices, drempel })
    return mesh
  }
  const addFurniture = (item: Furniture, elevation: number, sinkCut?: Rect) => {
    if (includeSite) {
      if (item.id === cleaningNicheId) {
        const cabinet = buildCleaningNiche(item, elevation, materials)
        group.add(cabinet.group)
        doors.push(...cabinet.doors)
        colliders.push(...cabinet.colliders)
        return
      }
      const equipment = createUtilityMesh(item, elevation, materials, textures) ?? utilityAccessory(item, elevation, materials)
      if (equipment) {
        group.add(equipment)
        colliders.push({
          position: new THREE.Vector3(item.x + item.width / 2, elevation + (item.bottom ?? 0) + item.height / 2, item.z + item.depth / 2),
          size: new THREE.Vector3(item.width, item.height, item.depth), rotation: new THREE.Quaternion(),
        })
        return
      }
    }
    elevation += item.bottom ?? 0
    const { x, z, width, depth, height, kind } = item
    const box = (east: number, south: number, wide: number, deep: number, bottom: number, high: number, material: THREE.Material, round = false) => {
      if (kind === 'cabinet' && item.angle === -Math.PI) east = x + width - (east - x) - wide
      if (kind === 'espresso' && item.angle === Math.PI) south = z + depth - (south - z) - deep
      const mesh = addBox(rect(east, south, wide, deep), elevation + bottom, high, material, false, round)
      mesh.userData.furniture = item.id
      return mesh
    }
    const surface = (bottom: number, high: number, material: THREE.Material, round = false) => box(x, z, width, depth, bottom, high, material, round)
    const cylinder = (east: number, south: number, bottom: number, high: number, radiusTop: number, radiusBottom: number, material: THREE.Material) => {
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radiusTop, radiusBottom, high, 32), material)
      mesh.position.set(east, elevation + bottom + high / 2, south)
      mesh.castShadow = true; mesh.receiveShadow = true; mesh.userData.furniture = item.id; group.add(mesh)
      return mesh
    }
    if (!['plant', 'tv', 'shower'].includes(kind)) for (const part of furnitureVolumes(item)) colliders.push({ position: new THREE.Vector3(part.x + part.width / 2, elevation + part.bottom + part.height / 2, part.z + part.depth / 2), size: new THREE.Vector3(part.width, part.height, part.depth), rotation: new THREE.Quaternion() })
    if (windowEdits.bathPlan && item.id.startsWith('bath-') && kind !== 'cabinet') {
      group.add(sanitaryFurniture(item, elevation, { ceramic, steel: brushed, timber, stone: limestone, dark, mirror: mirrors.create, opal }))
    } else if (isBoschCookit(item)) {
      group.add(buildBoschCookit(item, elevation, materials))
    } else if (coffeeDetails(item.id)) {
      group.add(buildCoffeeFurniture(item, elevation, materials))
    } else if (['guest-mirror-cabinet', 'guest-linen-cabinet', 'guest-towel-radiator'].includes(item.id)) {
      group.add(sanitaryFurniture(item, elevation, { ceramic, steel, timber, stone, dark, mirror: mirrors.create }))
    } else if (kind === 'mirror') {
      const profile = (inset: number) => {
        const radius = depth / 2 - inset, end = (height - depth) / 2
        const shape = new THREE.Shape()
        shape.absarc(0, end, radius, 0, Math.PI, false)
        shape.absarc(0, -end, radius, Math.PI, 2 * Math.PI, false)
        shape.closePath()
        return shape
      }
      const frame = new THREE.Mesh(new THREE.ExtrudeGeometry(profile(0), { depth: width - .001, bevelEnabled: false, curveSegments: 24 }), bronze)
      frame.position.set(x + width, elevation + height / 2, z + depth / 2); frame.rotation.y = -Math.PI / 2
      frame.castShadow = true; frame.receiveShadow = true; frame.userData.furniture = item.id
      const glass = mirrors.create(new THREE.ShapeGeometry(profile(.008), 24))
      glass.position.z = width
      glass.name = item.id; glass.userData.furniture = item.id
      frame.add(glass); group.add(frame)
    } else if (item.id === 'entry-hook-panel') {
      const rear = z + depth, slats = Math.round(width / .045), pitch = width / slats
      box(x, rear - .012, width, .012, 0, height, mat('#988573'))
      for (let i = 0; i < slats; i++) {
        const slat = box(x + (i + .12) * pitch, rear - .031, pitch * .76, .019, 0, height, timber)
        const uv = slat.geometry.getAttribute('uv')
        for (let j = 0; j < uv.count; j++) uv.setX(j, (i + uv.getX(j) * .76) / slats)
      }
      for (let i = 0; i < 5; i++) {
        const east = x + (i + .5) * width / 5
        const level = height - (i % 2 ? .77 : .30)
        const hook = cylinder(east, z + .044, level - .022, .078, .019, .011, bronze)
        hook.rotation.x = -1.16
        if (i === 2) {
          const scarf = new THREE.Mesh(drapedScarf(), furnitureFinishes.ochre)
          scarf.position.set(east, elevation + level + .024, z + .048)
          scarf.castShadow = true; scarf.receiveShadow = true; scarf.userData.furniture = item.id; group.add(scarf)
        }
      }
    } else if (item.id === entryStorageBench.id) {
      // Weathered larch, ventilated underside, vertical boards and flush
      // hinged lid. One collider for the full storage chest, decorative details only.
      const wood = cladding.materials[0] as THREE.Material
      box(x + .018, z + .018, width - .036, depth - .036, .034, height - .070, wood)
      const count = 6, board = width / count
      for (let i=0; i<count; i++) box(x + i*board+.002, z, board-.004, .018, .038, height-.074, cladding.materials[(i*7)%12])
      box(x, z + .018, .018, depth-.036, .038, height-.074, wood)
      box(x+width-.018, z+.018, .018, depth-.036, .038, height-.074, wood)
      box(x+.025, z+.02, width-.05, depth-.04, 0, .034, dark)
      surface(height-.027, .027, cladding.materials[1], true).name = 'entry-recess-bench-lift-lid'
      box(x+width/2-.055, z+.003, .11, .012, height-.064, .010, dark, true).name = 'entry-recess-bench-recessed-pull'
    } else if (item.id === 'entry-shoe-bench') {
      const cap = .063, frontZ = z
      box(x, z + .018, width, depth - .018, 0, height - cap, hallLacquer)
      for (let col = 0; col < 2; col++) {
        box(x + col * width / 2 + .003, frontZ, width / 2 - .006, .018, .003, height - cap - .009, hallLacquer, true)
      }
      surface(height - cap, .018, timber, true)
      box(x + .016, z + .012, width - .032, depth - .052, height - cap + .018, cap - .018, furnitureFinishes.linen, true)
    } else if (kind === 'coat-rack') {
      box(x, z, width, .025, .04, .1, timber).name = `${item.id}-rail`
      for (let index = 0; index < 7; index++) {
        const east = x + .15 + index * (width - .3) / 6
        box(east - .01, z + .025, .02, depth - .025, .055, .02, steel).name = `${item.id}-hook-${index}`
        box(east - .01, z + depth - .02, .02, .02, .055, .065, steel)
      }
    } else if (kind === 'bed') {
      group.add(tailoredBed(item, elevation, interiorFinishes))
    } else if (kind === 'chair' && ['study-chair', 'child1-chair', 'child2-chair'].includes(item.id)) {
      group.add(studioChair(item, elevation, interiorFinishes))
    } else if (kind === 'sofa' || kind === 'chair' || kind === 'table' && item.id !== 'ironing-board') {
      const finish = item.sofaLayout ? { ...furnitureFinishes, linen: sofaDCover, frame: sofaDBase } : item.id.startsWith('kitchen-stool-') ? { ...furnitureFinishes, legs: stoolOak } : furnitureFinishes
      group.add(livingFurniture(item, elevation, finish, item.kind === 'table' && item.color ? mat(item.color) : item.id === 'dining' || item.id.startsWith('kitchen-stool-') ? calmOak : timber))
      if (accents && (item.id === 'dining' || item.id === 'coffee') && kind === 'table') group.add(accents.tabletop(item, elevation))
    } else if (item.id === 'terrace-lounger') {
      const fabricFinish=fabric(item.color??'#a9ad99');fabricFinish.side=THREE.DoubleSide
      group.add(createTerraceLounger(item,elevation,calmOak,fabricFinish,dark))
    } else if (kind === 'chaise') {
      surface(.1, .2, timber, true); surface(.3, .18, linen, true)
    } else if (item.id === tylkoId) {
      group.add(buildTylkoShelf(item, elevation, materials))
    } else if (kind === 'bookcase') {
      const white = mat(item.color ?? '#fafafa')
      const alongX = width > depth, length = Math.max(width, depth), shelfDepth = Math.min(width, depth)
      const shelfBox = (along: number, inward: number, wide: number, deep: number, bottom: number, high: number, material: THREE.Material) => {
        const mesh = alongX ? box(x + along, z + inward, wide, deep, bottom, high, material) : box(item.angle === Math.PI ? x + width - inward - deep : x + inward, z + along, deep, wide, bottom, high, material)
        mesh.userData.furniture = item.id
        return mesh
      }
      const rows = Math.max(2, Math.round(height / .4)), pitch = (height - .03) / rows, bayWidth = length / 3
      if (item.id.startsWith('pantry-')) {
        shelfBox(0, 0, length, .018, 0, height, white).name = `${item.id}-back`
        for (const along of [0, bayWidth, bayWidth * 2, length - .025]) shelfBox(along, .023, .025, shelfDepth - .023, 0, height, white)
        for (let bay = 0; bay < 3; bay++) {
          for (let level = 0; level <= rows; level++) shelfBox(bay * bayWidth + .03, .023, bayWidth - .06, shelfDepth - .023, level * pitch, .025, white)
          for (let row = 0; row < rows; row++) {
            if (row < 2) shelfBox(bay * bayWidth + .05, .04, bayWidth - .1, shelfDepth - .065, row * pitch + .03, pitch - .12, sage).name = `${item.id}-storage-bin`
            else for (let index = 0; index < 2; index++) {
              const along = bay * bayWidth + bayWidth * (.3 + index * .4), inward = shelfDepth * .55
              const east = alongX ? x + along : item.angle === Math.PI ? x + width - inward : x + inward, south = alongX ? z + inward : z + along
              cylinder(east, south, row * pitch + .03, .22, .055, .055, index === 0 ? ceramic : teal).name = `${item.id}-storage-jar`
              cylinder(east, south, row * pitch + .25, .015, .06, .06, timber)
            }
          }
        }
        return
      }
      shelfBox(0, 0, length, .03, 0, height, white)
      for (const along of [0, bayWidth, bayWidth * 2, length - .03]) shelfBox(along, 0, .03, shelfDepth, 0, height, white)
      for (let level = 0; level <= rows; level++) shelfBox(0, 0, length, shelfDepth, level * pitch, .03, white)
      for (let bay = 0; bay < 3; bay++) for (let row = 0; row < rows; row++) {
        if (height > 1.4 && row < 2) {
          shelfBox(bay * bayWidth + .04, .03, bayWidth - .07, shelfDepth - .045, row * pitch + .04, pitch - .07, white)
          shelfBox(bay * bayWidth + bayWidth / 2 - .06, shelfDepth - .015, .12, .015, row * pitch + pitch / 2, .02, dark)
        } else for (let index = 0; index < Math.floor((bayWidth - .08) / .08); index++) {
          shelfBox(bay * bayWidth + .04 + index * .08, .04, .05, Math.min(.26, shelfDepth - .06), row * pitch + .03, Math.min(.23 + index % 3 * .03, pitch - .065), index % 3 === 0 ? teal : index % 3 === 1 ? sage : stone)
        }
      }
    } else if (kind === 'desk' && ['study-desk', 'child1-desk', 'child2-desk'].includes(item.id)) {
      group.add(studioDesk(item, elevation, interiorFinishes))
    } else if (kind === 'table' || kind === 'desk') {
      const topMaterial = item.color ? mat(item.color) : timber
      surface(height - .06, .06, topMaterial, true)
      for (const east of [x + .08, x + width - .14]) for (const south of [z + .08, z + depth - .14]) box(east, south, .06, .06, .02, height - .08, timber)
      if (kind === 'desk') {
        const angle = item.angle ?? 0, sideways = Math.abs(Math.sin(angle)) > .5
        const workWidth = sideways ? depth : width, workDepth = sideways ? width : depth
        const equipment = new THREE.Group(); equipment.position.set(x + width / 2, elevation, z + depth / 2); equipment.rotation.y = angle; group.add(equipment)
        const deskBox = (name: string, east: number, south: number, wide: number, deep: number, bottom: number, high: number, material: THREE.Material) => {
          const mesh = addBox(rect(east, south, wide, deep), bottom, high, material, false, false, equipment)
          mesh.name = `${item.id}-${name}`; mesh.userData.furniture = item.id
        }
        const monitorWidth = Math.min(.56, workWidth - .16), monitorZ = -workDepth / 2 + .16
        deskBox('monitor-base', -.1, monitorZ - .06, .2, .16, height, .025, dark)
        deskBox('monitor-stand', -.02, monitorZ - .02, .04, .04, height + .025, .1, dark)
        deskBox('monitor-frame', -monitorWidth / 2, monitorZ - .0225, monitorWidth, .045, height + .1, .32, dark)
        deskBox('monitor-screen', -monitorWidth / 2 + .015, monitorZ + .0225, monitorWidth - .03, .003, height + .115, .29, teal)
        deskBox('keyboard', -.18, .04, .36, .14, height, .018, dark)
      }
    } else if (kind==='bench' && item.id===seatNicheBenchId && framelessSeatNicheStudy) {
      // Standalone furniture, not a stud-wall recess: softly rounded upholstered
      // back panels, continuous seat, oak frame and three recessed pedestals.
      box(x+.035,z+.022,width-.07,depth-.044,.385,.034,timber,true).name='dining-standalone-oak-seat-frame'
      for(const dz of [.12,depth/2-.022,depth-.164]) {
        box(x+.09,z+dz,width-.18,.044,.020,.365,timber,true).name='dining-standalone-oak-leg'
        box(x+.06,z+dz-.007,width-.12,.058,.347,.044,timber,true).name='dining-standalone-oak-brace'
      }
      box(x+.028,z+.014,width-.04,depth-.028,.419,.065,sage,true).name='dining-standalone-seat-pad'
      box(x+.012,z+.012,.035,depth-.024,.47,.435,timber,true).name='dining-standalone-oak-back'
      const panel=(depth-.034)/4
      for(let i=0;i<4;i++) box(x+.044,z+.017+i*panel,.065,panel-.005,.486,.414,sage,true).name=i===0?'dining-bench-upholstered-back':'dining-standalone-back-panel-'+i
    } else if (kind === 'bench') {
      surface(.39, .06, timber, true); surface(.45, .06, sage, true)
      if (Math.abs(item.angle ?? 0) === Math.PI / 2) {
        const back = box(x, item.angle! < 0 ? z : z + depth - .07, width, .07, .45, height - .45, timber, true)
        back.name = 'dining-bench-back'
        for (const east of [x + .12, x + width - .18]) box(east, z + .06, .06, depth - .12, .02, .37, timber)
      } else {
        box(item.front === 'east' ? x : x + width - .07, z, .07, depth, .45, height - .45, timber, true)
        if (seatNicheStudy && item.id===seatNicheBenchId) box(x+.07,z+.025,.04,depth-.05,.51,height-.53,sage,true).name='dining-bench-upholstered-back'
        for (const south of [z + .12, z + depth - .18]) box(x + .06, south, width - .12, .06, .02, .37, timber)
      }
    } else if (item.id === 'toaster') {
      surface(.012, .025, dark, true)
      box(x + .008, z + .008, width - .016, depth - .016, .035, height - .055, steel, true)
      for (const south of [.065, .135]) box(x + .035, z + south, width - .085, .025, height - .024, .006, dark, true)
      box(x + width - .018, z + .04, .009, .11, .075, .008, dark)
      box(x + width - .023, z + .11, .02, .035, .11, .018, dark, true)
      cylinder(x + width - .045, z + .185, .14, .015, .014, .014, dark)
    } else if (item.id === 'sodastream') {
      surface(.005, .025, dark, true)
      box(x + .035, z + .015, width - .07, .07, .03, height - .06, kitchenWhite, true)
      box(x + .035, z + .03, width - .07, .18, height - .07, .055, kitchenWhite, true)
      cylinder(x + width / 2, z + .08, height - .015, .012, .024, .024, steel)
      cylinder(x + width / 2, z + .165, .045, .21, .032, .042, glass)
      cylinder(x + width / 2, z + .165, .05, .12, .029, .036, teal)
      cylinder(x + width / 2, z + .165, .255, .045, .019, .032, glass)
      cylinder(x + width / 2, z + .165, .3, .075, .016, .016, dark)
    } else if (item.id === 'cookit') {
      box(x + .025, z + .025, width - .05, depth - .05, .01, .11, kitchenWhite, true)
      box(x + .07, z + .045, width - .13, depth - .09, .1, .1, kitchenWhite, true)
      cylinder(x + .29, z + depth / 2, .17, .19, .145, .1, steel)
      cylinder(x + .29, z + depth / 2, .36, .025, .15, .15, dark)
      cylinder(x + .29, z + depth / 2, .385, .035, .065, .09, glass)
      cylinder(x + .29, z + depth / 2, .42, .025, .028, .028, dark)
      for (const south of [.055, .415]) box(x + .19, z + south, .16, .03, .27, .05, dark, true)
      box(x + .02, z + .14, .035, .22, .12, .07, dark, true)
      const display = box(x + .018, z + .155, .004, .15, .138, .045, teal)
      display.name = 'cookit-display'
      box(x + .02, z + .33, .035, .035, .15, .025, steel, true)
    } else if (item.id === 'kitchen-scribe') {
      surface(0, height, timber)
    } else if (item.id === 'kitchen-upper') {
      box(x, z, width, depth - .025, 0, height, timber)
      for (let panel = 0; panel < 3; panel++) {
        const panelWidth = width / 3
        const front = box(x + panel * panelWidth + .003, z + depth - .022, panelWidth - .006, .022, .006, height - .056, kitchenWhite)
        front.name = 'kitchen-upper-front'
        box(x + panel * panelWidth + .04, z + depth - .026, panelWidth - .08, .025, .005, .012, dark)
      }
      box(x, z, width, depth, height - .05, .05, kitchenWhite)
    } else if (item.niche) {
      const { bottom, height: clearHeight } = item.niche, upper = bottom + clearHeight
      box(x, z, width, depth, .04, bottom - .07, timber).name = `${item.id}-lower-body`
      surface(bottom - .03, .03, kitchenStone).name = `${item.id}-niche-worktop`
      box(x, z, width, .025, bottom, clearHeight, timber).name = `${item.id}-niche-back`
      box(x + width - .025, z, .025, depth, bottom, clearHeight, timber).name = `${item.id}-niche-side`
      box(x, z, width, depth - .031, upper, height - upper - .03, timber).name = `furniture-body-${item.id}`
      box(x + .004, z + depth - .026, width - .008, .02, upper, height - upper - .03, kitchenWhite).name = `kitchen-front-${item.id}`
      surface(height - .03, .03, kitchenWhite)
    } else if (item.id === entryTylkoId) {
      group.add(buildEntryTylko(item, elevation, materials))
    } else if (isTesoroLowboard(item)) {
      group.add(buildTesoroLowboard(item, elevation, materials, textures))
    } else if (kind === 'cabinet' && item.front && item.id !== 'bath-mirror-cabinet') {
      group.add(fittedCabinet(item, elevation, interiorFinishes))
      if (item.id === 'ofen') {
        box(x+width-.006,z+.015,.018,depth-.03,.85,.60,dark).name = 'kitchen-oven'
        box(x+width+.012,z+.07,.004,depth-.14,.93,.32,teal)
        box(x+width+.014,z+.055,.038,depth-.11,1.34,.026,steel)
      }
    } else if (kind === 'cabinet' && item.front && item.id === 'bath-mirror-cabinet') {
      const front = moduleFront({ ...item, front: item.front, use: 'cupboard' })
      box(x + .022, z, width - .022, depth, .005, height - .01, timber).name = `furniture-body-${item.id}`
      box(front.x, front.z, front.width, front.depth, .005, height - .01, mirrorMaterial).name = `cabinet-front-${item.id}`
    } else if ((item.id === 'fridge' || item.id.startsWith('kitchen-tall')) && !item.angle) {
      box(x + .035, z + .045, width - .07, depth - .09, 0, .1, dark)
      box(x, z, width, depth - .031, .1, height - .15, timber).name = `furniture-body-${item.id}`
      const frontBottom = item.frontBottom ?? .1
      const front = box(x + .004, z + depth - .026, width - .008, .02, frontBottom, height - frontBottom - .05, kitchenWhite)
      front.name = `kitchen-front-${item.id}`
      box(x, z, width, depth, height - .05, .05, kitchenWhite)
      for (const level of (item.id === 'fridge' ? [.8, 2.1] : [.85, 1.45, 2.1]).filter(level => level > frontBottom)) box(x + .004, z + depth - .006, width - .008, .002, level, .008, dark)
      if (item.id === 'fridge') {
        box(x + .05, z + depth - .025, .018, .028, 1.1, .32, dark)
        for (let slot = 0; slot < 9; slot++) box(x + .08 + slot * .05, z + depth - .05, .035, .012, .035, .022, dark)
      } else if (item.id === 'kitchen-tall') {
        const oven = box(x + .015, z + depth - .003, width - .03, .02, .85, .6, dark)
        oven.name = 'kitchen-oven'
        box(x + .065, z + depth + .018, width - .13, .001, .93, .32, teal)
        box(x + .07, z + depth + .005, width - .14, .04, 1.34, .025, steel)
        box(x + .22, z + depth + .019, .16, .002, 1.39, .025, teal)
      }
    } else if (kitchenModules(item).length) {
      const counterParts = item.id === 'kitchen' && sinkCut ? sinkWorktopParts(item, sinkCut) : undefined
      if (counterParts) for (const p of counterParts) box(p.x, p.z, p.width, p.depth, height - .03, .03, kitchenStone)
      else surface(height - .03, .03, kitchenStone, true)
      for (const module of kitchenModules(item)) {
        box(module.x + .05, module.z + .05, module.width - .1, module.depth - .1, 0, .1, dark)
        box(module.x + .021, module.z + .021, module.width - .042, module.depth - .042, .1, height - (counterParts && sinkCut && module.z < sinkCut.z + sinkCut.depth && module.z + module.depth > sinkCut.z ? .265 : .13), kitchenSage).name = `${module.id}-base`
        const bounds = moduleFront(module), alongZ = module.front === 'west' || module.front === 'east'
        const front = box(bounds.x, bounds.z, bounds.width, bounds.depth, .105, height - .145, kitchenSage)
        front.name = `kitchen-module-${module.id}`; front.userData.kitchenModule = module
        const rows = module.use === 'drawers' ? module.id === 'hob-drawers' ? 2 : 3 : 1
        for (let row = 1; row <= rows; row++) {
          const level = .105 + (height - .145) * row / rows - .023
          box(bounds.x + (module.front === 'east' ? .018 : -.001), bounds.z + (alongZ ? .04 : module.front === 'south' ? .018 : -.001), alongZ ? .003 : bounds.width - .08, alongZ ? bounds.depth - .08 : .003, level, .012, dark)
        }
        if (module.use === 'cupboard' && (module.frontLength ?? module.width) > .8) box(bounds.x + bounds.width / 2, bounds.z, .005, .022, .105, height - .145, dark)
      }
      if (item.id === 'peninsula') {
        // A discreet oak edge at the dining-facing end of the sage cabinet.
        // It stays inside the west end cabinet's envelope and clears its door.
        box(x + .022, z + depth - .027, .014, .008, .1, height - .13, calmOak).name = 'peninsula-oak-end-edge'
      }
      if (item.id === 'coffee-counter') box(x, z, .018, depth, height, .12, kitchenStone)
    } else if (item.id === 'wardrobe' && item.angle === Math.PI) {
      box(x, z + .027, width, depth - .027, .04, height - .04, timber).name = `furniture-body-${item.id}`
      for (let panel = 0; panel < 2; panel++) {
        const front = box(x + panel * width / 2 + .004, z, width / 2 - .008, .022, .04, height - .08, linen)
        front.name = 'entry-wardrobe-front'
        box(x + (panel + .5) * width / 2, z - .003, .018, .006, 1, .18, dark)
      }
    } else if (['fridge', 'kitchen-tall'].includes(item.id) && Math.abs(item.angle ?? 0) === Math.PI) {
      box(x, z, width - .025, depth, .04, height - .04, timber).name = `furniture-body-${item.id}`
      const front = box(x + width - .02, z + .004, .02, depth - .008, .06, height - .09, linen)
      front.name = `kitchen-front-${item.id}`
      box(x + width, z + .06, .008, .18, 1.1, .025, dark)
      if (item.id === 'kitchen-tall') {
        const oven = box(x + width + .003, z + .04, .018, depth - .08, .85, .55, dark)
        oven.name = 'kitchen-oven'
        box(x + width + .026, z + .09, .02, depth - .18, 1.32, .025, stone)
      } else box(x + width, z + .01, .003, depth - .02, .75, .008, dark)
    } else if (kind === 'cabinet' && Math.abs(item.angle ?? 0) === Math.PI) {
      box(x + .004, z + .004, width - .03, depth - .008, .004, height - .004, timber).name = `furniture-body-${item.id}`
      const frontX = x + width + .004
      for (let panel = 0; panel < 2; panel++) {
        box(frontX - .025, z + panel * depth / 2 + .005, .025, depth / 2 - .01, .02, height - .04, linen)
        box(frontX + .001, z + depth / 2 + (panel === 0 ? -.055 : .04), .003, .015, 1, .18, dark)
      }
    } else if (kind === 'cabinet' || kind === 'counter') {
      surface(.06, height - .09, kind === 'counter' ? sage : timber)
      surface(height - .03, .03, kind === 'counter' ? stone : timber)
      if (['fridge', 'kitchen-tall', 'pantry-cabinet'].includes(item.id)) {
        const front = box(x + .004, z + depth - .02, width - .008, .02, .06, height - .09, linen)
        front.name = `kitchen-front-${item.id}`
        box(x + .06, z + depth, .18, .008, 1.1, .025, dark)
      }
      const count = Math.max(1, Math.round(Math.max(width, depth) / .6))
      if (kitchenModules(item).length === 0) for (let index = 1; index < count; index++) if (width > depth) box(x + index * width / count, z + depth, .008, .003, .09, height - .15, dark); else box(x, z + index * depth / count, .003, .008, .09, height - .15, dark)
      for (const module of kitchenModules(item)) {
        const bounds = moduleFront(module), alongZ = module.front === 'west' || module.front === 'east'
        const front = box(bounds.x, bounds.z, bounds.width, bounds.depth, .09, height - .15, module.use === 'dishwasher' ? linen : sage)
        front.name = `kitchen-module-${module.id}`
        front.userData.kitchenModule = module
        const rows = module.use === 'drawers' ? 3 : 1
        for (let row = 1; row <= rows; row++) {
          const level = .09 + (height - .15) * row / rows - .045
          box(bounds.x + (module.front === 'east' ? .02 : -.003), bounds.z + (alongZ ? .05 : module.front === 'south' ? .02 : -.003), alongZ ? .003 : bounds.width - .1, alongZ ? bounds.depth - .1 : .003, level, .015, dark)
        }
      }
      
      if (item.id === 'kitchen-tall') {
        const oven = box(x + .015, z + depth + .002, width - .03, .018, .85, .55, dark)
        oven.name = 'kitchen-oven'
        box(x + .065, z + depth + .025, width - .13, .025, 1.32, .025, stone)
        box(x, z + depth + .005, width, .01, 2.1, .008, dark)
      }
    } else if (kind === 'hob' && includeSite && width > depth) {
      const blackGlass = mat('#1b1f1f', .20), marks = mat('#6e7875', .67)
      surface(0, Math.max(.002, height - .005), dark, true)
      surface(Math.max(.002, height - .005), .005, blackGlass, true)
      for (const fx of [.24, .76]) for (const fz of [.27, .73]) {
        const ring = new THREE.Mesh(new THREE.RingGeometry(.084, .085, 36), marks)
        ring.rotation.x = -Math.PI / 2; ring.position.set(x + width * fx, elevation + height + .0004, z + depth * fz)
        ring.userData.furniture = item.id; group.add(ring)
      }
      box(x + width * .44, z + depth * .23, width * .12, depth * .48, height - .001, .002, dark, true)
      for (let i = 0; i < 5; i++) box(x + width * (.425 + .035 * i), z + depth * .087, .013, .0017, height + .0006, .0008, marks)
    } else if (kind === 'hob') {
      surface(0, height, dark, true)
      for (const east of [width > depth ? .18 : .14, width - (width > depth ? .18 : .14)]) for (const south of [width > depth ? .14 : .18, depth - (width > depth ? .14 : .18)]) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(.095, .003, 6, 32), stone); ring.rotation.x = Math.PI / 2; ring.position.set(x + east, elevation + height + .004, z + south); group.add(ring)
      }
      if (width > depth) box(x + width / 2 - .035, z + .04, .07, depth - .08, height + .001, .006, teal)
      else box(x + .04, z + depth / 2 - .035, width - .08, .07, height + .001, .006, teal)
    } else if (kind === 'espresso' && item.angle === Math.PI / 2) {
      surface(.02, .035, dark, true)
      box(x + width * .45, z, width * .55, depth, .055, height - .055, ceramic, true)
      const front = box(x + width * .45 - .06, z + .035, .06, depth - .07, height * .7, .06, stone)
      front.name = 'espresso-front'
      beam(new THREE.Vector3(x + width * .42, elevation + height * .68, z + depth / 2), new THREE.Vector3(x, elevation + height * .68, z + depth / 2), .018, dark)
      box(x + width * .14, z + .08, .09, .09, .06, .09, ceramic, true)
      beam(new THREE.Vector3(x + width - .18, elevation + .28, z + depth - .04), new THREE.Vector3(x + width - .32, elevation + .1, z + depth - .025), .009, stone)
    } else if (kind === 'espresso') {
      const facingSouth = (south: number) => item.angle === Math.PI ? z + depth - (south - z) : south
      surface(.02, .035, dark, true)
      box(x, z, width, depth * .55, .055, height - .055, ceramic, true)
      box(x + .035, z + depth * .55, width - .07, .06, height * .7, .06, stone)
      beam(new THREE.Vector3(x + width / 2, elevation + height * .68, facingSouth(z + depth * .58)), new THREE.Vector3(x + width / 2, elevation + height * .68, facingSouth(z + depth)), .018, dark)
      box(x + .08, z + depth * .63, .09, .09, .06, .09, ceramic, true)
      beam(new THREE.Vector3(x + width - .04, elevation + .28, facingSouth(z + .18)), new THREE.Vector3(x + width - .025, elevation + .1, facingSouth(z + .32)), .009, stone)
    } else if (item.id === 'kitchen-sink' && sinkCut) {
      group.add(e3KitchenSink(item, elevation, materials))
    } else if (item.id === 'kitchen-sink') {
      surface(height - .18, .18, ceramic, true); box(x + .07, z + .07, width - .14, depth - .14, height, .008, teal, true)
      const tapX = item.angle === Math.PI / 2 ? x + width - .04 : x + .1, tapZ = Math.abs(item.angle ?? 0) === Math.PI / 2 ? z + depth / 2 : z + .08
      beam(new THREE.Vector3(tapX, elevation + height, tapZ), new THREE.Vector3(tapX, elevation + height + .24, tapZ), .012, dark)
      if (item.angle === Math.PI / 2) box(x + width - .02, z + depth / 2 - .12, .025, .24, height + .1, .1, stone)
    } else if (kind === 'wc' || kind === 'sink' || kind === 'bath' || kind === 'shower') {
      group.add(sanitaryFurniture(item, elevation, { ceramic, steel, timber, stone, dark, mirror: mirrors.create }))
    } else if (isSamsungFrame(item)) {
      group.add(buildSamsungFrame(item, elevation, materials))
    } else if (kind === 'tv' && item.angle === -Math.PI / 2) {
      box(x, z, width, depth, .88, .73, dark); box(x + .025, z - .003, width - .05, .003, .9, .68, teal)
    } else if (kind === 'tv' && item.angle === Math.PI / 2) {
      box(x, z, width, depth, .88, .73, dark); box(x + .025, z + depth, width - .05, .003, .9, .68, teal)
    } else if (item.id === 'study-tv' && item.bottom) {
      box(x,z,width,depth,0,height,dark)
    } else if (kind === 'tv' && item.angle === Math.PI) {
      box(x, z, width, depth, .88, .73, dark); box(x - .003, z + .025, .003, depth - .05, .9, .68, teal)
    } else if (kind === 'tv') {
      box(x, z, width, depth, .88, .73, dark); box(x + width, z + .025, .003, depth - .05, .9, .68, teal)
    } else if (kind === 'machine' && item.shape === 'round') {
      cylinder(x + width / 2, z + depth / 2, .02, height - .02, width / 2, width / 2, ceramic).name = `${item.id}-cylinder`
      cylinder(x + width / 2, z + depth / 2, height - .02, .02, width / 2 - .02, width / 2, steel)
    } else if (kind === 'machine') {
      surface(.02, height, ceramic, true); box(x + width - .01, z + .12, .02, depth - .24, .25, Math.min(.45, height * .3), teal, true)
    } else if (item.kind === 'plant' && accents) group.add(accents.pottedPlant(item, elevation))
    else {
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(width / 2, width / 2.6, .36, 16), stone); pot.position.set(x + width / 2, elevation + .18, z + depth / 2); group.add(pot)
      for (let leaf = 0; leaf < 7; leaf++) { const mesh = new THREE.Mesh(new THREE.SphereGeometry(.18, 8, 6), sage); const angle = leaf * 2.4; mesh.scale.set(.45, 1.6, .8); mesh.rotation.z = Math.sin(angle) * .8; mesh.position.set(x + width / 2 + Math.cos(angle) * .15, elevation + .55 + leaf * .07, z + depth / 2 + Math.sin(angle) * .15); group.add(mesh) }
    }
  }
  const addStairSolid = (solid: Solid, base: number, material: THREE.Material | THREE.Material[], collide = true) => {
    const footprint = solid.footprint ?? [[solid.x, solid.z], [solid.x + solid.width, solid.z], [solid.x + solid.width, solid.z + solid.depth], [solid.x, solid.z + solid.depth]]
    const { vertices, indices } = stairPrism(footprint, base + solid.bottom, solid.height)
    const geometry = flatGeometry(vertices, indices)
    if (solid.kind === 'stair') layStairOak(geometry, footprint, (Number(solid.id.split('-').at(-1)) || 0) + Math.round(base) * 17, Array.isArray(material))
    if (solid.kind === 'stair' && stairWhite && Array.isArray(material)) {
      // Split the actual prism into a 40 mm oak board and a painted core.
      // Keep finished tread elevations and the original collision volume.
      const thickness=Math.min(.04,solid.height)
      const phase=(Number(solid.id.split('-').at(-1))||0)+Math.round(base)*17
      const top=base+solid.bottom+solid.height
      const board=stairPrism(footprint,top-thickness,thickness)
      const boardGeometry=flatGeometry(board.vertices,board.indices)
      layStairOak(boardGeometry,footprint,phase,true)
      const tread=new THREE.Mesh(boardGeometry,material)
      tread.name=`stair-${solid.id}-oak-tread`
      tread.castShadow=true;tread.receiveShadow=true;group.add(tread)
      geometry.dispose()
      if(solid.height>thickness+.0001){
        const core=stairPrism(footprint,base+solid.bottom,solid.height-thickness)
        const coreMesh=new THREE.Mesh(flatGeometry(core.vertices,core.indices),stairWhite)
        coreMesh.name=`stair-${solid.id}-white-riser`
        coreMesh.castShadow=true;coreMesh.receiveShadow=true;group.add(coreMesh)
      }
      if(collide)triangles.push({vertices,indices})
      return tread
    }
    const mesh = new THREE.Mesh(geometry, material)
    mesh.name = solid.id === 'stair-center-wall' ? solid.id : `stair-${solid.id}`; mesh.castShadow = true; mesh.receiveShadow = true; group.add(mesh)
    if (collide) triangles.push({ vertices, indices })
    return mesh
  }
  const drempelMeshes: Record<DrempelSide, THREE.Mesh[]> = { north: [], south: [] }
  const renderedFloors = walk || showRoof ? floorIds : [floorId]
  const physicalLamps = includeSite ? createFixtureModels(renderedFloors, furnished,0,0,{ceilingVisible:walk||showRoof,plans:renderedFloors.map(id=>makeFloor(id,'east',windowEdits.east,entryRecess,windowEdits.bathPlan,windowEdits.galleryPlan))}) : undefined
  if (physicalLamps) {
    // Geometry only: no extra light or shadows passes in the ordinary view.
    physicalLamps.group.traverse(o => { if (o instanceof THREE.Mesh) o.userData.rasterFixture = true })
    group.add(physicalLamps.group)
  }
  const interiorCeiling = includeSite && (walk || showRoof) ? createInteriorCeiling(renderedFloors, materials, textures) : undefined
  const plasterCeilings = new THREE.Group()
  plasterCeilings.name = 'east-plaster-ceilings'
  if (interiorCeiling) group.add(interiorCeiling.group, interiorCeiling.atticGroup, plasterCeilings)
  const setCeilingMeshes = (ground: CeilingFinish, upper: CeilingFinish = ground, attic: CeilingFinish = 'plaster') => {
    interiorCeiling?.set(ground,upper,attic)
    physicalLamps?.setCeiling(ground,upper,attic)
    plasterCeilings.visible = ground === 'plaster' || upper === 'plaster'
    plasterCeilings.children.forEach(mesh=>{
      mesh.visible=ceilingForFloor(mesh.userData.ceilingFloor,ground,upper)==='plaster'
      mesh.visible ? mesh.layers.enable(0) : mesh.layers.disable(0)
    })
  }
  const recess = includeSite && entryRecess ? makeFloor('EG', 'east', windowEdits.east, true).entryRecess : undefined
  const canopy = !recess && (doubleStudy&&includeSite || Boolean(entryCanopies.east)) && (walk || showRoof || floorId === 'EG') ? entryCanopy(makeFloor('EG', includeSite ? 'east' : 'west')) : undefined
  const cladding = createTimberCladding(renderedFloors, cutWalls && !walk && !showRoof, includeSite ? 'east' : 'west', canopy, windowEdits.east, recess)
  group.add(cladding.group)
  const outsideWallFixtures:THREE.Object3D[]=[]
  cladding.set(initialAppearance.composition, initialAppearance.woodTone, initialAppearance.woodProfile)
  const envelope = houseEnvelope()
  const blinds: ReturnType<typeof createRaffstore>[] = []
  const sillMaterials=new Set<THREE.Material>()
  const roomLighting = createRoomLighting(includeSite ? renderedFloors : [], materials, furnished); group.add(roomLighting.group)
  const party = furnished && includeSite && renderedFloors.includes('KG') && makeFloor('KG').furniture.some(item => item.id === 'party-sofa') ? createPartyRoom(materials) : undefined
  if (party) group.add(party.group)
  const electrical=includeSite&&!architectStudy&&!doubleStudy?createElectricalFittings(materials):undefined
  if(electrical)group.add(electrical.group)
  for (const id of renderedFloors) {
    const floor = makeFloor(id, includeSite ? 'east' : 'west', windowEdits.east, Boolean(recess), windowEdits.bathPlan, windowEdits.galleryPlan), base = floor.elevation
    for (const detail of raffstores(floor,includeSite?'east':'west')) {
      const blind = createRaffstore(detail, base, facade, frameMaterial)
      blinds.push(blind); group.add(blind.group)
    }
    const cut = cutWalls && !walk && !showRoof
    electrical?.addFloor(floor,cut)
    const slabEnvelope = id === 'KG' ? basementEnvelope() : houseEnvelope(id)
    const slabs=includeSite ? floorSlabs(id) : [slabEnvelope]
    for (const slab of slabs) {
      const texture = floorMap?.clone()
      if (texture) { texture.repeat.set(slab.width / 2, slab.depth / 2); texture.needsUpdate = true; textures.push(texture) }
      const floorMaterial = id === 'KG' ? stone : surfaces?.oak.material ?? mat('#ffffff', .8, texture)
      sillMaterials.add(floorMaterial)
      const applyParquet = (mesh: THREE.Mesh) => {
        if (surfaces && id !== 'KG') laySurface(mesh.geometry, surfaces.oak, mesh.position.x, mesh.position.z, floorIds.indexOf(id))
      }
      if (id === 'EG') {
        // E3: schmaler grauer Sockel unter z=0.00 (y_model < -0.16), darüber bis z=3.00 heller Putz
        const plinthTop = -.16, totalSlab = slabThickness('EG')
        addBox(slab, base - totalSlab, totalSlab + plinthTop, [plinthMaterial, plinthMaterial, plaster, plinthMaterial, plinthMaterial, plinthMaterial], false).name = 'EG-plinth'
        const mesh = addBox(slab, base + plinthTop, -plinthTop, [Math.abs(slab.x + slab.width - slabEnvelope.x - slabEnvelope.width) < .000001 ? facade : plaster, slab.x === slabEnvelope.x ? facade : plaster, floorMaterial, plaster, Math.abs(slab.z + slab.depth - slabEnvelope.z - slabEnvelope.depth) < .000001 ? facade : plaster, slab.z === slabEnvelope.z ? facade : plaster]); mesh.name = `${id}-slab`; applyParquet(mesh); mesh.userData.mirrorOccluder = true
      } else {
        const slabFaces = (bounds: Rect, top: THREE.Material) => [Math.abs(bounds.x + bounds.width - slabEnvelope.x - slabEnvelope.width) < .000001 ? facade : plaster, bounds.x === slabEnvelope.x ? facade : plaster, top, plaster, Math.abs(bounds.z + bounds.depth - slabEnvelope.z - slabEnvelope.depth) < .000001 ? facade : plaster, bounds.z === slabEnvelope.z ? facade : plaster]
        const levels = interiorCeiling ? timberCeilingLevels(id === 'OG' ? 'EG' : id === 'DG' ? 'OG' : 'DG') : undefined
        const bottom = levels?.bay ?? base - slabThickness(id)
        const mesh = addBox(slab, bottom, base - bottom, slabFaces(slab, floorMaterial), !levels)
        if (slabs.length>1) trimSlabSides(mesh.geometry,slab,slabs)
        mesh.name = `${id}-slab`; applyParquet(mesh); mesh.userData.mirrorOccluder = true
        if (levels) {
          // The selected lining supplies the underside at its real height, without overlapping slab faces.
          mesh.geometry.groups = mesh.geometry.groups.filter(face => face.materialIndex !== 3)
          // Keep established walking bounds stable across render switches.
          colliders.push({ position: new THREE.Vector3(slab.x + slab.width / 2, base - slabThickness(id) / 2, slab.z + slab.depth / 2), size: new THREE.Vector3(slab.width, slabThickness(id), slab.depth), rotation: mesh.quaternion.clone() })
          for (const edge of ceilingPerimeter(slab)) {
            const rim = addBox(edge, levels.plaster, bottom - levels.plaster, slabFaces(edge, plaster), false)
            rim.name = `${id}-ceiling-perimeter`; rim.userData.mirrorOccluder = true
          }
          for (const interior of clipCeilingRect(slab, rect(house.west, house.north, house.east - house.west, house.south - house.north))) {
            interiorCeiling?.addBay(id === 'OG' ? 'EG' : 'OG', interior, levels.bay)
            const lining = addBox(interior, levels.plaster, levels.beamBottom - levels.plaster, plaster, false, false, plasterCeilings)
            lining.name = `${id}-plaster-infill`; lining.userData.mirrorOccluder = true
            lining.userData.ceilingFloor = id === 'OG' ? 'EG' : 'OG'
          }
        }
      }
    }
    if (interiorCeiling && (id === 'OG' || id === 'DG')) {
      const levels = timberCeilingLevels(id === 'OG' ? 'EG' : 'OG')!
      for (const edge of stairCeilingReturns(id)) {
        const reveal = addBox(edge, levels.beamBottom, levels.bay - levels.beamBottom, plaster, false)
        reveal.name = `${id}-stair-ceiling-reveal`
        reveal.userData.mirrorOccluder = true
      }
    }
    if (surfaces && id !== 'KG') {
      sillMaterials.add(surfaces.tile.material)
      const addTile = (part: Rect, room: string) => {
        // A very thin finish over the structural top, visually flush at doors.
        const mesh = part.footprint
          ? addStairSolid({ ...part, bottom: .0005, height: .0015, kind: 'floor', id: `${id}-tile-${room}` }, base, surfaces.tile.material, false)
          : addBox(part, base + .0005, .0015, surfaces.tile.material, false)
        laySurface(mesh.geometry, surfaces.tile, mesh.position.x, mesh.position.z)
        mesh.name = `${id}-tile-${room}`; mesh.userData.floorRoom = room; mesh.userData.floorLevel = id
        mesh.castShadow = false
      }
      for (const room of floor.rooms.filter(room => tiledRooms.has(room.id))) for (const part of room.tileParts ?? room.parts) addTile(part, room.id)
      for (const { tile, seam } of tileThresholds(floor)) {
        addTile(tile, 'threshold')
        if (seam) {
          const join = addBox(seam, base + .0021, .0011, transitionFinish, false)
          join.name = `${id}-flush-floor-joint`; join.castShadow = false
        }
      }
      for (const part of skirtingRuns(floor)) {
        const mesh = addBox(part, base + .002, .046, skirtingFinish, false, true)
        mesh.name = `${id}-oak-skirting`
      }
    } else for (const room of floor.rooms.filter(room => tiledRooms.has(room.id) || room.id === 'hall' && id !== 'EG')) for (const part of room.tileParts ?? room.parts) {
      if (room.id === 'hall' && id !== 'EG' && floorMap) {
        const parquet = floorMap.clone(); parquet.repeat.set(part.width / 2, part.depth / 2); parquet.needsUpdate = true; textures.push(parquet)
        const mesh = addBox(part, base + .001, .008, mat('#ffffff', .8, parquet), false); mesh.userData.floorRoom = room.id; mesh.userData.floorLevel = id
      } else if (part.footprint) {
        addStairSolid({ ...part, bottom: .001, height: .008, kind: 'floor', id: `${id}-${room.id}` }, base, ['hall', 'entry'].includes(room.id) ? mat('#e7e4d9') : mat('#ced9d5'), false)
      } else {
        const mesh = addBox(part, base + .001, .008, ['hall', 'entry'].includes(room.id) ? mat('#e7e4d9') : mat('#ced9d5'), false); mesh.userData.floorRoom = room.id; mesh.userData.floorLevel = id
      }
    }
    if (id === 'EG' && recess) {
      // Outdoor threshold occupies the same structural base, but is no
      // longer counted as the heated hall. The OG slab stays continuous.
      addBox(recess, base + .002, .018, stone, true).name = 'entry-recess-paving'
      // Thin entry mat embedded in the landing, directly in front of the door.
      addBox(entryShoeScraper, base + .020, .003, dark, false).name = 'entry-recess-scraper'
      for (let i=0; i<20; i++) addBox(rect(entryShoeScraper.x, entryShoeScraper.z + .015+i*.05, entryShoeScraper.width, .007), base + .023, .002, steel, false).name = 'entry-recess-scraper-bar'
      if (!cut) {
        addBox(recess, base + floor.height - .025, .025, recessFacade, false).name = 'entry-recess-soffit'
      }
    }
    if (id === 'EG' && includeSite && !cut) {
      // The physical outdoor fixtures now include a shielded, real source.
      const entranceLamp=createEntranceFixture(floor,materials), terraceLamp=createTerraceFixture(floor,terraceMain,materials)
      for(const fixture of [entranceLamp,terraceLamp])if(fixture){
        fixture.traverse(o=>{if(o instanceof THREE.Mesh)for(const m of Array.isArray(o.material)?o.material:[o.material])exteriorMaterials.add(m)})
        group.add(fixture)
        outsideWallFixtures.push(fixture)
        seatExteriorWallFixture(fixture,cladding.group)
      }
    }
    if (windowEdits.bathPlan && id === 'OG' && surfaces) {
      // Continuous 120 × 60 cm limestone courses on the wet walls. The
      // entrance and northern opening stay clear of all the tile faces.
      const tile = (surface: Rect, top: number, along: 'x' | 'z') => {
        const mesh = addBox(surface, base, cut ? Math.min(top,1.05) : top, surfaces.tile.material, false)
        const pos = mesh.geometry.getAttribute('position'), uv = mesh.geometry.getAttribute('uv')
        for (let i=0; i<pos.count; i++) {
          const u = along==='x' ? mesh.position.x+pos.getX(i) : mesh.position.z+pos.getZ(i)
          uv.setXY(i, u/3.6, (mesh.position.y-base+pos.getY(i))/1.2)
        }
        mesh.name = 'bath-stone-course'
      }
      const northSill = floor.walls.find(w=>w.id==='north')!.openings.find(o=>o.id==='o02-bath')!.sill
      if (northSill > .005) tile(rect(2.534,.347,windowEdits.bathPlan==='ost'?4.311:3.436,.005),Math.min(1.195,northSill-.005),'x')
      tile(rect(6.845,.347,.005,2.643),windowEdits.bathPlan==='ost'?2.6:1.195,'z')
      if (windowEdits.bathPlan==='quer') tile(rect(3.948,3.176,2.902,.005),2.6,'x')
      const screen = floor.walls.find(w=>w.id==='og_bath_glass')
      if (screen) {
        const long = screen.axis==='x'
        const edge = long ? rect(screen.x+screen.width-.012,screen.z-.002,.012,.014) : rect(screen.x-.002,screen.z,.014,.012)
        addBox(edge,base,cut?1.05:screen.height!,brushed,false).name='bath-glass-edge'
        if (!cut) addBox(screen,base+screen.height!, .012,brushed,false).name='bath-glass-cap'
      }
      const privacy = floor.walls.find(w=>w.id==='og_bath_privacy')!
      for(const delta of [.25,.55]) {
        const hook = windowEdits.bathPlan==='quer' ? rect(5.65+delta,3.129,.021,.047) : rect(privacy.x+delta,privacy.z-.047,.021,.047)
        if (!cut) addBox(hook,base+1.31,.026,brushed,false,true).name='bath-towel-hook'
      }
    }
    for (const wall of floor.walls) {
      const exteriorFace = { east: 0, west: 1, south: 4, north: 5, 'entry-recess-back': 0, 'entry-recess-north': 4, 'entry-recess-south': 5 }[wall.id]
      const interiorFace = { east: 1, west: 0, south: 5, north: 4, 'entry-recess-back': 1, 'entry-recess-north': 1, 'entry-recess-south': 4 }[wall.id]
      const wallMaterials = Array.from({ length: 6 }, (_, index) => exteriorFace !== undefined && index !== interiorFace ? (wall.id.startsWith('entry-recess-') ? recessFacade : facade) : plaster)
      const splitReveal=exteriorFace!==undefined&&interiorFace!==undefined&&wall.openings.some(o=>o.kind!=='passage')
      const finishReveal=(mesh:THREE.Mesh)=>{
        if(!splitReveal)return
        // The window sits at the unchanged middle of the whole wall, even
        // when wallSolids has subsequently cut an outside blind housing.
        const axis=wall.axis==='z'?'x':'z'
        const centre=axis==='x'?wall.x+wall.width/2:wall.z+wall.depth/2
        const insideSign=(interiorFace!%2===0?1:-1) as 1|-1
        const old=mesh.geometry
        // A DG profile wedge can already have omitted a buried cap; preserve
        // its true rendered groups by only splitting those triangles.
        // Long shell walls close the building corners with perpendicular
        // exposed end faces. Only caps on the actual exterior envelope
        // receive facade across the whole depth, never interior jambs.
        const endAxis=axis==='x'?'z':'x'
        const endMin=envelope[endAxis], endMax=endMin+(endAxis==='x'?envelope.width:envelope.depth)
        const exteriorEndPlanes=[endMin-mesh.position[endAxis],endMax-mesh.position[endAxis]]
        // The shortened EG east wall's exposed north end continues the
        // recessed entrance's south cheek at precisely the same plane.
        // Match that whole cap to the cheek's paint, not a room jamb or
        // the ordinary outside facade (which can carry wood cladding).
        const recessEndPlanes=id==='EG'&&floor.entryRecess&&wall.id==='east'
          ? [floor.entryRecess.z+floor.entryRecess.depth-mesh.position.z] : []
        mesh.geometry=splitWallRevealGeometry(old,axis,centre-mesh.position[axis],insideSign,exteriorEndPlanes,recessEndPlanes)
        mesh.material=[plaster,wall.id.startsWith('entry-recess-')?recessFacade:facade,wallReveal,...(recessEndPlanes.length?[recessFacade]:[])]
        old.dispose()
        layFacadeTexture(mesh.geometry,mesh.position)
      }
      if (includeSite && id === 'DG' && wall.id === dgStairGuardId) {
        // One closed sloping plaster guard, joined to the original full-height
        // landing return. Render, shadow and physics all use identical faces.
        const profile = dgStairGuardTop(wall, storeyRise('OG'), wall.height)
        const { vertices, indices } = dgStairGuardPrism(wall, base, profile)
        const mesh = new THREE.Mesh(flatGeometry(vertices, indices), plaster)
        mesh.name = `${id}-wall-${wall.id}`; mesh.castShadow = true; mesh.receiveShadow = true
        mesh.userData.mirrorOccluder = true; group.add(mesh)
        triangles.push({vertices, indices})
        const landing = floor.walls.find(w=>w.id===dgStairReturnId)
        if(landing&&stairOak){
          const geometry=dgStairCoping(wall,landing,profile,base)
          const coping=new THREE.Mesh(geometry,stairOak.faces)
          coping.name='DG-stair-oak-coping';coping.castShadow=true;coping.receiveShadow=true
          coping.userData.mirrorOccluder=true;group.add(coping)
          const vertices=geometry.getAttribute('position').array as Float32Array
          triangles.push({vertices,indices:Uint32Array.from({length:vertices.length/3},(_,i)=>i)})
        }
        continue
      }
      const drempel = includeSite && id === 'DG' ? drempelSide(wall.id) : undefined
      const legacyWestPartition = !includeSite && exteriorFace === undefined
      const height = cut ? 1.05 : id === 'DG' ? legacyWestPartition ? atticCeiling.height : atticRidgeHeight : floor.height
      for (const solid of wallSolids(wall, height)) {
        if (solid.footprint) addStairSolid(solid, base, plaster).userData.mirrorOccluder = true
        else if (id !== 'DG') { const mesh = addBox(solid, base + solid.bottom, solid.height, wall.id === 'og_bath_glass' ? glass : wall.id.startsWith('og_bath_') && wall.height ? limestone : wall.id === guestWcLedge.id ? [plaster, plaster, stone, plaster, stone, plaster] : wallMaterials); finishReveal(mesh); mesh.name = `${id}-wall-${wall.id}`; mesh.userData.mirrorOccluder = true }
        else {
          const profile=atticWallProfile(solid.z, solid.z + solid.depth, solid.bottom, solid.bottom + solid.height, legacyWestPartition ? westCeilingHeight : undefined)
          for (const [index,{ z0, z1, heights }] of profile.entries()) {
            const wedgeInteriorFace = { north: 3, south: 2, west: 5, east: 4 }[wall.id]
            const low = base + solid.bottom
            const mesh = wedge(rect(solid.x, z0, solid.width, z1 - z0), [low, low], [base + heights[0], base + heights[1]], Array.from({ length: 6 }, (_, index) => wedgeInteriorFace !== undefined && index !== wedgeInteriorFace ? facade : plaster), true, drempel)
            // Roof-profile cuts (in particular the ridge through the west
            // party wall) are one continuous solid, not exposed wall ends.
            // Two buried, coplanar opposite end caps can rasterize a dotted
            // dark edge where their depth samples meet the visible plaster.
            // Omit those shared render groups only; wedge() retains the
            // original complete triangles for walking/collision geometry.
            const previous=profile[index-1],next=profile[index+1]
            const sharedNorth=previous&&Math.abs(previous.z1-z0)<1e-8&&Math.abs(previous.heights[1]-heights[0])<1e-8
            const sharedSouth=next&&Math.abs(next.z0-z1)<1e-8&&Math.abs(next.heights[0]-heights[1])<1e-8
            if(sharedNorth||sharedSouth)mesh.geometry.groups=mesh.geometry.groups.filter(g=>!(sharedNorth&&g.materialIndex===2)&&!(sharedSouth&&g.materialIndex===3))
            finishReveal(mesh)
            if (drempel) drempelMeshes[drempel].push(mesh)
            mesh.name = `${id}-wall-${wall.id}`
            mesh.userData.mirrorOccluder = true
          }
        }
      }
      const insetEntryWall=id==='EG' && wall.id.startsWith('entry-recess-')
      const roomCeiling = interiorCeiling && (exteriorFace === undefined || insetEntryWall) && wall.id !== guestWcLedge.id && (wall.height === undefined || wall.height >= floor.height - .001) ? timberCeilingLevels(id) : undefined
      if (roomCeiling) {
        for (const slab of floorSlabs(roomCeiling.upper)) for (const clipped of clipCeilingRect(wall, slab)) for(const cap of insetEntryWall ? clipCeilingRect(clipped,rect(house.west,house.north,house.east-house.west,house.south-house.north)) : [clipped]) {
          if (id === 'EG' && (wall.id.startsWith('eg_mediawall_') || insetEntryWall)) {
            // Non-structural wall below existing uninterrupted joists. Only
            // fill the precise gaps between the joists up to the lining.
            const addCap = (part:Rect,bottom:number,height:number,name:string) => {
              const mesh=addBox(part,bottom,height,plaster,false,false,interiorCeiling!.group)
              mesh.name=name;mesh.userData.ceilingFloor=id;mesh.layers.disable(0);mesh.userData.mirrorOccluder=true
            }
            const prefix=insetEntryWall?'EG-'+wall.id:'EG-mediawall'
            addCap(cap,roomCeiling.plaster,roomCeiling.beamBottom-roomCeiling.plaster,prefix+'-under-joist-cap')
            for (const gap of subtract(cap,ceilingBeams('EG')))
              addCap(gap,roomCeiling.beamBottom,roomCeiling.bay-roomCeiling.beamBottom,prefix+'-between-joist-infill')
          } else {
            const mesh = addBox(cap, roomCeiling.plaster, roomCeiling.bay - roomCeiling.plaster, plaster, false, false, interiorCeiling!.group)
            mesh.name = `${id}-wall-ceiling-cap`; mesh.userData.ceilingFloor = id; mesh.layers.disable(0); mesh.userData.mirrorOccluder = true
          }
        }
      }
      for (const opening of wall.openings) {
        if (opening.kind === 'passage') continue
        const east = wall.x + (wall.axis === 'x' ? opening.start : wall.width / 2), south = wall.z + (wall.axis === 'z' ? opening.start : wall.depth / 2)
        const openHeight = cut && opening.kind !== 'window' ? Math.min(opening.height, Math.max(0, 1.05 - opening.sill)) : opening.height
        if (opening.kind === 'window') {
          if (openHeight <= 0) continue
          const glazing = opening.cornerGlazing ? { ...opening, width: (wall.axis === 'x' ? wall.width : wall.depth) - opening.start + (wall.axis === 'x' ? construction.exteriorWall / 2 : -construction.exteriorWall / 2) } : opening
          const pane = windowGlass
          const openingFrame = opening.infill === 'aluminium' ? entryDoorMaterial : frameMaterial
          const fixedBox = (start: number, bottom: number, width: number, height: number, material: THREE.Material, thickness = .08) => {
            const bounds = wall.axis === 'x' ? rect(east + start, south - thickness / 2, width, thickness) : rect(east - thickness / 2, south + start, thickness, width)
            const mesh = addBox(bounds, base + opening.sill + bottom, height, material === frameMaterial ? frameFaces(wall.axis === 'z' ? 1 : wall.id === 'north' ? 4 : 5) : material)
            mesh.userData.windowEdit = `${id}-${opening.id}`
            if (material === openingFrame) mesh.userData.windowFrame = `${id}-${opening.id}`
            return mesh
          }
          for (const start of [0, glazing.width - windowFrame]) fixedBox(start, 0, windowFrame, openHeight, openingFrame)
          for (const bottom of [0, openHeight - windowFrame]) fixedBox(windowFrame, bottom, glazing.width - 2 * windowFrame, windowFrame, openingFrame)
          if (['east', 'north', 'south'].includes(wall.id) && opening.id !== 'garden-fixed' && opening.id !== 'e06-terrace') {
            // Schmale graue Außenbank ca. 0.03 m vor Außenhaut an allen Fenstern (außer Terrassentür E06)
            const sillDepth = (wall.axis === 'x' ? wall.depth : wall.width) / 2 + .03
            const sillBounds = wall.id === 'east'
              ? rect(east, south, sillDepth, glazing.width)
              : wall.id === 'north'
                ? rect(east, south - sillDepth, glazing.width, sillDepth)
                : rect(east, south, glazing.width, sillDepth)
            addBox(sillBounds, base + opening.sill - .012, .022, frameMaterial, false).name = `${id}-${opening.id}-exterior-sill`
          } else if (opening.id === 'e06-terrace') {
            // Flache Türschwelle statt überstehender Fensterbank bei E06
            addBox(rect(east, south - .09, glazing.width, .18), base, .014, frameMaterial, false).name = `${id}-${opening.id}-threshold`
          }
          if (opening.cornerGlazing && wall.axis === 'z') addBox(rect(east - .04, south + glazing.width - .04, .08, .08), base + opening.sill, openHeight, frameFaces(1, 5)).name = `${id}-glazing-corner-coupling`
          const columns = opening.windowLayout?.columns ?? 1, lowerFixed = opening.windowLayout?.lowerFixed
          const mullionBottom = lowerFixed ? lowerFixed + windowJoint / 2 : windowFrame
          if (openHeight - windowFrame > mullionBottom) for (const [i,start] of windowMullionStarts(glazing).entries()) fixedBox(start, mullionBottom, windowJoint, openHeight - windowFrame - mullionBottom, frameMaterial).name = `${id}-${opening.id}-mullion${i ? '-'+(i+1) : ''}`
          if (lowerFixed) fixedBox(windowFrame, lowerFixed - windowJoint / 2, glazing.width - 2 * windowFrame, windowJoint, frameMaterial).name = `${id}-${opening.id}-transom-0`
          for (const panel of windowPanels(glazing)) {
            if (panel.fixed) {
              const infill = fixedBox(panel.start, panel.bottom, panel.width, panel.height, opening.infill === 'aluminium' ? entryDoorMaterial : pane, opening.infill ? .036 : .03)
              infill.name = `${id}-${opening.id}-fixed-${panel.column}`
              if(!opening.infill && terraceReflectionOpening(id,opening.id))infill.userData.terraceReflection=true
              if (opening.infill) infill.userData.openingInfill = opening.infill
              continue
            }
            const width = panel.width - 2 * windowGap, height = panel.height - 2 * windowGap
            const reverseHinge = panel.hinge === 'end', start = panel.start + windowGap + (reverseHinge ? width : 0)
            const pivot = new THREE.Group()
            pivot.userData.windowEdit = `${id}-${opening.id}`
            pivot.position.set(east + (wall.axis === 'x' ? start : 0), base + opening.sill + panel.bottom + windowGap, south + (wall.axis === 'z' ? start : 0))
            pivot.rotation.y = (wall.axis === 'x' ? 0 : -Math.PI / 2) + (reverseHinge ? Math.PI : 0)
            group.add(pivot)
            const mesh = addBox(rect(.035, -.015, width - .07, .03), .035, height - .07, pane, false, false, pivot)
            if(terraceReflectionOpening(id,opening.id))mesh.userData.terraceReflection=true
            const sashMaterials = frameFaces((wall.id === 'south') !== reverseHinge ? 5 : 4)
            for (const edge of [0, width - .035]) addBox(rect(edge, -.03, .035, .06), 0, height, sashMaterials, false, false, pivot).userData.windowFrame = `${id}-${opening.id}`
            for (const bottom of [0, height - .035]) addBox(rect(.035, -.03, width - .07, .06), bottom, .035, sashMaterials, false, false, pivot).userData.windowFrame = `${id}-${opening.id}`
            const direction = (['north', 'east'].includes(wall.id) ? -1 : 1) * (reverseHinge ? -1 : 1)
            addBox(rect(width - .03, direction < 0 ? .033 : -.045, .018, .012), Math.max(.12, height / 2 - .08), .16, dark, false, false, pivot)
            const leafId = `${id}-${opening.id}${panel.column === 2 ? '-tertiary' : panel.column ? '-secondary' : ''}`
            pivot.name = `${leafId}-sash`
            const name = ({
              'e02-wc': 'Gäste-WC / Nord (E02)',
              'e03-hall-fixed': 'Diele / Nord (E03)',
              'e04-kitchen': 'Küche / Ost (E04)',
              'e05-living-fixed': 'Wohnen / Ost (E05)',
              'e06w-living-south': 'Wohnen / Süd · Festfeld',
              'e06-terrace': 'Terrassenelement / Süd (E06)',
              'garden-fixed': 'Terrasse Festfeld / Süd (E06)',
              'o01-hwr': 'Technik-HWR / Nord (O01)',
              'o02-bath': 'Familienbad / Nord (O02)',
              'o03a-gallery-east': 'Galerie / Ost',
              'o03-study-east': 'Büro-Gast / Ost (O03)',
              'o04-sleep-south': 'Schlafen / Süd (O04)',
              'o05-study-south': 'Büro-Gast / Süd (O05)',
              'd01-child1-east': 'Kind 1 / Ostgiebel (D01)',
              'd02-child2-east': 'Kind 2 / Ostgiebel (D02)',
            } as Record<string, string>)[opening.id] ?? opening.id
            doors.push({ id: leafId, label: `${id} · Fenster ${name}${columns > 1 ? ` · Flügel ${panel.column + 1}` : ''}`, kind: 'window', pivot, closedAngle: pivot.rotation.y, direction, amount: 0, open: false, size: new THREE.Vector3(width, height, .06), center: new THREE.Vector3(width / 2, height / 2, 0), position: pivot.position.clone(), object: mesh, sliding: false })
          }
          const balconyTop = frenchBalconyTop(opening)
          if (balconyTop) {
            // Französischer Balkon: rahmenlose VSG-Scheibe außen in der Laibung, nur seitlich in schlanken U-Profilen; kollidiert, damit der offene Flügel absturzsicher bleibt.
            const { offset, glass: paneDepth, profile, profileDepth, inset, glassBottom } = frenchBalconyDetail
            const outward = outwardSign(wall.id)
            const guardBox = (start: number, width: number, depth: number, bottom: number, height: number, material: THREE.Material | THREE.Material[], collide: boolean) => {
              const across = (wall.axis === 'x' ? south : east) + outward * offset - depth / 2
              const mesh = addBox(wall.axis === 'x' ? rect(east + start, across, width, depth) : rect(across, south + start, depth, width), base + bottom, height, material, collide)
              mesh.userData.windowEdit = `${id}-${opening.id}`
              return mesh
            }
            const paneFaces = Array.from({ length: 6 }, (_, face) => (wall.axis === 'x' ? face < 4 : face > 1) ? balconyGlassEdge : balconyGlass)
            for (const [index, span] of frenchBalconySpans(glazing).entries()) {
              const pane = guardBox(span.start + inset + profile / 2, span.width - 2 * inset - profile, paneDepth, opening.sill + glassBottom, balconyTop - opening.sill - glassBottom, paneFaces, true)
              const key = `${id}-${opening.id}-french-balcony${index ? '-' + (index + 1) : ''}`
              pane.name = key
              pane.castShadow = false; pane.receiveShadow=false
              pane.userData.glazing = true
              for (const start of [span.start + inset, span.start + span.width - inset - profile]) guardBox(start, profile, profileDepth, opening.sill + .01, balconyTop + .004 - opening.sill - .01, frameMaterial, false).name = key + '-profile'
            }
          }
        } else {
          const reverseHinge = opening.hinge === 'end'
          const jamb = opening.frame ?? 0, leafWidth = opening.width - 2 * jamb, leafBottom = opening.glazed ? .015 : 0, leafThickness = opening.glazed ? .008 : .036
          const leafHeight = Math.min(openHeight, opening.height - (opening.glazed ? 0 : jamb)) - leafBottom
          if (opening.glazed) for (const start of [0, opening.width - jamb + .005]) {
            const bounds = wall.axis === 'x' ? rect(east + start, south - .0125, jamb - .005, .025) : rect(east - .0125, south + start, .025, jamb - .005)
            addBox(bounds, base, openHeight, steel).name = `${id}-${opening.id}-side-profile`
          }
          if (jamb && !opening.glazed) {
            const frameBox = (start: number, bottom: number, width: number, height: number) => {
              const exteriorDoor = opening.id.startsWith('garden-door') || opening.id === 'entrance' || opening.id === 'service'
              const thickness = exteriorDoor ? .08 : (wall.axis === 'x' ? wall.depth : wall.width) + .02
              const bounds = wall.axis === 'x' ? rect(east + start, south - thickness / 2, width, thickness) : rect(east - thickness / 2, south + start, thickness, width)
              addBox(bounds, base + bottom, height, exteriorDoor ? frameFaces(wall.axis === 'z' ? 1 : wall.id === 'north' ? 4 : 5) : doorMaterial).name = `${id}-${opening.id}-frame`
            }
            for (const start of [0, opening.width - jamb]) frameBox(start, 0, jamb, openHeight)
            if (openHeight === opening.height) frameBox(jamb, leafHeight, leafWidth, jamb)
          }
          const hingeOffset = reverseHinge ? opening.width - jamb : jamb
          const pivot = new THREE.Group(); pivot.position.set(east + (wall.axis === 'x' ? hingeOffset : 0), base, south + (wall.axis === 'z' ? hingeOffset : 0)); group.add(pivot)
          const closedAngle = (wall.axis === 'x' ? 0 : -Math.PI / 2) + (reverseHinge ? Math.PI : 0)
          const sliding = opening.id === 'terrace'
          const glazed = opening.glazed || sliding || opening.id.startsWith('garden-door')
          let mesh: THREE.Mesh
          if (!glazed && opening.id === 'entrance' && wall.id === 'entry-recess-back') {
            const solidDoorThickness = .068
            // Leaf local +Z faces outside with the south hinge; update interior finish independently.
            mesh = addBox(rect(0, -solidDoorThickness / 2, leafWidth, solidDoorThickness), leafBottom, leafHeight, [entryDoorMaterial, entryDoorMaterial, entryDoorMaterial, entryDoorMaterial, entryDoorMaterial, doorMaterial], false, false, pivot)
            mesh.name = `${id}-${opening.id}-leaf`; mesh.userData.mirrorOccluder = true
            addBox(rect(leafWidth-.14, .049, .026, .026), .35, Math.min(1.4, leafHeight-.45), steel, false, false, pivot).name = 'entry-recess-door-pull'
            for (const barY of [.45, Math.min(1.65, leafHeight-.2)]) addBox(rect(leafWidth-.14, .033, .022, .022), barY, .022, steel, false, false, pivot)
            addBox(rect(leafWidth-.16, -.051, .12, .016), 1.02, .025, steel, false, false, pivot)
            addBox(rect(east-.09, south, .18, opening.width), base, .014, frameMaterial, false)
          } else if (!glazed && opening.id === 'entrance') {
            // E3 Haustür E01: dunkler Türflügel mit schmalem hochrechteckigem Glas links der Mitte (von außen) und langem dunklem Stoßgriff rechts
            const doorThick = .068
            const glassU0 = .3, glassU1 = .57, glassY0 = .27, glassY1 = Math.min(1.83, leafHeight - .12)
            mesh = addBox(rect(0, -doorThick / 2, glassU0, doorThick), leafBottom, leafHeight, entryDoorMaterial, false, false, pivot)
            mesh.name = `${id}-${opening.id}-leaf`
            addBox(rect(glassU1, -doorThick / 2, leafWidth - glassU1, doorThick), leafBottom, leafHeight, entryDoorMaterial, false, false, pivot)
            addBox(rect(glassU0, -doorThick / 2, glassU1 - glassU0, doorThick), leafBottom, glassY0 - leafBottom, entryDoorMaterial, false, false, pivot)
            if (leafHeight > glassY1) addBox(rect(glassU0, -doorThick / 2, glassU1 - glassU0, doorThick), glassY1, leafHeight - glassY1, entryDoorMaterial, false, false, pivot)
            addBox(rect(glassU0, -.014, glassU1 - glassU0, .028), glassY0, Math.max(.05, glassY1 - glassY0), windowGlass, false, false, pivot).name = `${id}-entrance-cutout-glass`
            addBox(rect(leafWidth - .14, -.075, .026, .026), .35, Math.min(1.4, leafHeight - .45), dark, false, false, pivot).name = `${id}-entrance-pull-handle`
            for (const barY of [.45, Math.min(1.65, leafHeight - .2)]) addBox(rect(leafWidth - .14, -.05, .022, .022), barY, .022, dark, false, false, pivot)
            addBox(rect(leafWidth - .16, .035, .12, .016), 1.02, .025, steel, false, false, pivot)
            addBox(rect(east - .09, south, .18, opening.width), base, .014, frameMaterial, false)
          } else {
            mesh = addBox(rect(0, -leafThickness / 2, leafWidth, leafThickness), leafBottom, leafHeight, glazed ? (opening.glazed && !sliding && !opening.id.startsWith('garden-door') ? glass : windowGlass) : opening.id === 'service' ? frameMaterial : opening.id === 'entrance' ? entryDoorMaterial : doorMaterial, false, false, pivot)
            mesh.name = `${id}-${opening.id}-leaf`
            if(mesh.material===windowGlass&&terraceReflectionOpening(id,opening.id))mesh.userData.terraceReflection=true
            if (!glazed) mesh.userData.mirrorOccluder = true
            if (!glazed) for (const side of [-.04, .025]) addBox(rect(leafWidth - .16, side, .12, .015), Math.min(1.02, leafHeight - .25), .025, steel, false, false, pivot)
          }
          if (opening.glazed) {
            for (const bottom of [.25, 1.65]) addBox(rect(-.015, -.016, .055, .032), bottom, .08, steel, false, false, pivot).name = `${id}-${opening.id}-hinge`
            for (const side of [-.035, .015]) addBox(rect(leafWidth - .1, side, .018, .02), .95, .18, steel, false, false, pivot).name = `${id}-${opening.id}-handle`
          } else if (glazed) {
            const sashMaterials = frameFaces((wall.id === 'south') !== reverseHinge ? 5 : 4)
            for (const edge of [0, leafWidth - .035]) addBox(rect(edge, -.025, .035, .05), 0, leafHeight, sashMaterials, false, false, pivot).userData.windowFrame = `${id}-${opening.id}`
            for (const bottom of [0, leafHeight - .035]) addBox(rect(.035, -.025, leafWidth - .07, .05), bottom, .035, sashMaterials, false, false, pivot).userData.windowFrame = `${id}-${opening.id}`
            addBox(rect(sliding ? .1 : leafWidth - .1, -.08, .025, .025), Math.min(.8, leafHeight - .25), .2, dark, false, false, pivot)
            const threshold = wall.axis === 'x' ? rect(east, south - .09, opening.width * (sliding ? 2 : 1), .18) : rect(east - .09, south, .18, opening.width)
            addBox(threshold, base, .012, frameMaterial, false)
          }
          const amount = 0
          const open = amount > 0
          const direction = (['store-north', 'parents-entry-south'].includes(wall.id) ? -1 : 1) * (reverseHinge ? -1 : 1) * (opening.swing === 'reverse' ? -1 : 1)
          const position = pivot.position.clone()
          pivot.rotation.y = closedAngle + (sliding ? 0 : direction * amount * Math.PI / 2)
          if (sliding) { pivot.position.x += amount * opening.width; pivot.position.z -= Math.min(1, amount * 10) * .07; pivot.position.y += Math.min(1, amount * 10) * .012 }
          const names: Record<string, string> = { service: 'Technik · Außentür', entrance: 'Haustür (E01)', terrace: 'Terrasse', 'garden-door-west': 'Terrassentür (E06)', 'garden-door-east': 'Terrasse / Ost', shower: 'Dusche', wc: 'Gäste-WC', tech: 'Technik / HWR', bath: 'Familienbad', 'child-north': 'Kind 1 (Nord)', 'child-south': 'Kind 2 (Süd)', store: 'Abstellraum', pantry: 'Speisekammer', bedroom: 'Schlafen', office: 'Büro / Gast', 'attic-office': 'Büro / Gäste', 'attic-parents': 'Eltern', 'low-storage': 'Dachstauraum' }
          const roomName = floor.rooms.find(room => room.id === opening.id)?.name ?? ({ 'attic-parents-south': 'Eltern / Ankleide', 'stair-lower': 'Treppe nach oben', 'stair-upper': 'Treppe nach unten' }[opening.id])
          doors.push({ id: `${id}-${opening.id}`, label: `${id} · ${sliding ? 'Hebeschiebetür' : glazed ? 'Glastür' : 'Tür'} ${roomName ?? (opening.id === 'basement-stair' ? 'Kellertreppe' : names[opening.id]) ?? opening.id}`, kind: 'door', pivot, closedAngle, direction, amount, open, size: new THREE.Vector3(leafWidth, leafHeight, leafThickness), center: new THREE.Vector3(leafWidth / 2, leafHeight / 2, 0), position, object: mesh, sliding })
        }
      }
    }
    if (architectStudy && includeSite && id === 'EG' && furnished) {
      // Timber strips on the lounge face of the media wall, clear of the screen.
      for (let i=0; i<(architectV2?8:15); i++) {
        const slat = addBox(rect(architectV2?3.55:3.609,7.45+i*.042,.03,.027),.46,(cut ? 1.05 : architectV2?1.75:2.59)-.46,timber,false)
        slat.name = 'media-oak-slat'
      }
    }
    if (accents && architectV2 && id === 'EG') {
      const rug=accents.loungeRug(); rug.position.set(1.75,.0056,8.48); rug.scale.set(.88,1,1.08); group.add(rug)
    }
    if (accents && !architectStudy) {
      if (id === 'EG') { const rug=accents.loungeRug(); if (seatNicheStudy) rug.position.set(1.95,.0056,8.65); group.add(rug) }
      for (const print of accents.gallery(id)) { if(seatNicheStudy && id==='EG') print.position.z=8.30; group.add(print) }
    }
    if (architectStudy && includeSite && id === 'EG' && !cut) {
      // Stepped soffit below the upper turn. Keep the higher side clear of the service door.
      addBox(rect(.348,2.80,1,1),base+1.80,.02,plaster).name = 'storage-soffit'
      addBox(rect(.348,2.78,1,.02),base+1.82,.78,plaster).name = 'storage-fascia'
      addBox(rect(1.328,2.645,.02,1.155),base+1.82,.32,plaster).name = 'soffit-return'
      addBox(rect(1.348,2.80,.58,1),base+2.12,.02,plaster).name = 'passage-soffit'
      addBox(rect(1.908,2.80,.02,1),base+2.14,.46,plaster).name = 'passage-fascia'
    }
    if (!architectStudy && includeSite && id === 'EG' && !cut) {
      for (const solid of techStairEnclosure()) {
        const mesh = addBox(solid, base + solid.bottom, solid.height, plaster)
        mesh.name = solid.id
        mesh.userData.mirrorOccluder = true
      }
    }
    if (!architectStudy && furnished && includeSite && id === 'EG') {
      addBox(rect(.365,2.778,.70,.80), base, .07, stone).name = 'vitocell-isolated-plinth'
      group.add(heatingServiceDetails(materials))
    }
    const visibleFurniture=physicalPlanFurniture(floor,furnished)
    if (visibleFurniture.length) {
      const sink = includeSite && id === 'EG' && (architectStudy || visibleFurniture.some(f => f.id === 'bosch-cookit'))
        ? visibleFurniture.find(f => f.id === 'kitchen-sink') : undefined
      const counter = sink && visibleFurniture.find(f => f.id === 'kitchen')
      const drain = sink && sinkBowlOpening(sink)
      const cut = drain && counter && sinkWorktopParts(counter, drain) ? drain : undefined
      for (const item of visibleFurniture) addFurniture(item, base, cut)
    }
    if (includeSite && id !== 'DG') {
      const rise = storeyRise(id)
      for (const solid of stairSolids(rise, id)) addStairSolid(solid, base, stairOak?.faces ?? calmOak)
      for (const solid of stairInnerWall(rise)) addStairSolid(solid, base, plaster).userData.mirrorOccluder = true
      if (!renderedFloors.includes(floorIds[floorIds.indexOf(id) + 1])) for (const solid of stairGuards(rise)) addStairSolid(solid, base, plaster)
      for (const [index,rail] of stairHandrails(rise,id).entries()) {
        const from=new THREE.Vector3(...rail.from).add(new THREE.Vector3(0,base,0)),to=new THREE.Vector3(...rail.to).add(new THREE.Vector3(0,base,0))
        const handrail=beam(from,to,.025,stairOak?.body??calmOak)
        handrail.name='stair-handrail';handrail.receiveShadow=true
        layStairHandrailOak(handrail.geometry,.025,from.distanceTo(to),index+Math.round(base)*17)
      }
    } else if (includeSite) {
      for (const solid of stairGuards(0)) addStairSolid(solid, base, plaster)
    }
  }
  if (includeSite && !walk && !showRoof && floorIds.indexOf(floorId) > 0) {
    const lowerId = floorIds[floorIds.indexOf(floorId) - 1]
    for (const solid of stairSolids(storeyRise(lowerId), lowerId)) addStairSolid(solid, elevations[lowerId], stairOak?.faces ?? calmOak, false)
  }
  let solarRoof: THREE.Group | undefined
  if (walk || showRoof) {
    const ceilingBottom = elevations.DG + atticCeiling.height
    for (const part of atticCeilingPanels(includeSite ? 'east' : 'west')) {
      const mesh = wedge(part, [ceilingBottom, ceilingBottom], [Math.min(ceilingBottom + atticCeiling.thickness, roofInnerElevation(part.z)), Math.min(ceilingBottom + atticCeiling.thickness, roofInnerElevation(part.z + part.depth))], plaster)
      mesh.name = 'attic-ceiling'
    }
    const thickness = roofVerticalThickness
    const roofAt = roofInnerElevation
    const skylights = includeSite ? roofWindowsFor(windowEdits.bathPlan) : []
    interiorCeiling?.addAtticRafters(skylights)
    const panels = roofPanels(skylights)
    const paired=pairedRoofOpenings(skylights)
    // Outside remains two openings and the original weatherproof gap. Inside
    // cut a single shared opening through the thick roof core.
    const pairedIds=new Set(paired.flatMap(p=>[p.left.id,p.right.id]))
    const coreOpenings=[...skylights.filter(w=>!pairedIds.has(w.id)),...paired.map(p=>({...p.left,...p.bounds}))]
    const outline = roofEnvelope(), outerEast = outline.x + outline.width
    for (const part of panels) {
      const top: [number, number] = [roofOuterElevation(part.z), roofOuterElevation(part.z + part.depth)]
      const panel = wedge(part, [top[0] - roofEdgeDetail.thickness, top[1] - roofEdgeDetail.thickness], top, [roofTrimMaterial, roofMaterial, roofTrimMaterial, roofTrimMaterial, roofTrimMaterial, roofTrimMaterial])
      panel.name = 'main-roof-panel'
    }
    // Splay the head reveal to avoid the moving upper sash hitting the
    // insulated roof. Outer roof geometry and PV stay unchanged.
    const coreOutline={...envelope}
    const splay=(roofVerticalThickness-roofEdgeDetail.thickness)/Math.tan(house.pitch*Math.PI/180)
    const coreSlices=roofCoreSlices(coreOutline,coreOpenings,house.depth/2,splay)
    for (const part of coreSlices) {
      const x=part.x,r=x+part.width,n=part.innerNorth,z=part.innerSouth,tn=part.outerNorth,tz=part.outerSouth
      const vertices=new Float32Array([
        x,roofAt(n),n, r,roofAt(n),n, r,roofAt(z),z, x,roofAt(z),z,
        x,roofOuterElevation(tn)-roofEdgeDetail.thickness,tn, r,roofOuterElevation(tn)-roofEdgeDetail.thickness,tn,
        r,roofOuterElevation(tz)-roofEdgeDetail.thickness,tz, x,roofOuterElevation(tz)-roofEdgeDetail.thickness,tz,
      ])
      const indices=new Uint32Array([0,1,2,0,2,3,4,6,5,4,7,6,0,4,5,0,5,1,3,2,6,3,6,7,0,3,7,0,7,4,1,5,6,1,6,2])
      const geometry=flatGeometry(vertices,indices)
      const buried=buriedRoofCoreFaces(part,coreSlices,house.depth/2)
      for(let face=0;face<6;face++)if(!buried.includes(face))geometry.addGroup(face*6,6,face)
      // Complete prisms remain unchanged in triangles[] below. Only hidden
      // render faces are omitted, just as on adjoining attic wall profiles.
      const edgeNorth=Math.abs(tn-envelope.z)<1e-8,edgeSouth=Math.abs(tz-envelope.z-envelope.depth)<1e-8
      const edgeWest=Math.abs(x-envelope.x)<1e-8,edgeEast=Math.abs(r-envelope.x-envelope.width)<1e-8
      const core=new THREE.Mesh(geometry,[plaster,plaster,edgeNorth?facade:roofWindowInterior,edgeSouth?facade:roofWindowInterior,edgeWest?facade:roofWindowInterior,edgeEast?facade:roofWindowInterior])
      core.name='main-roof-core';core.castShadow=true;core.receiveShadow=true;group.add(core);triangles.push({vertices,indices});interiorCeiling?.addRoofLining(core)
    }
    const ridge = new THREE.Mesh(new THREE.CylinderGeometry(construction.ridgeCapAllowance, construction.ridgeCapAllowance, outline.width, 20), roofMaterial)
    ridge.rotation.z = Math.PI / 2; ridge.position.set(outline.x + outline.width / 2, ridgeElevations.roofSurface, house.depth / 2)
    ridge.name = 'main-ridge-cap'; ridge.castShadow = true; ridge.receiveShadow = true; group.add(ridge)
    const tileCourses = new THREE.Mesh(roofTileGeometry(panels, roofAt, thickness), roofCourseMaterial)
    tileCourses.name = 'roof-tile-courses'; tileCourses.castShadow = true; tileCourses.receiveShadow = true; group.add(tileCourses)
    const roofEdge = mat('#d6dbdc', .34)
    exteriorMaterials.add(roofEdge)
    roofEdge.metalness = .35
    roofEdge.side = THREE.DoubleSide
    for (const [side, start, end] of [['north', outline.z, house.depth / 2], ['south', house.depth / 2, outline.z + outline.depth]] as const) {
      const upper: [number, number] = [roofOuterElevation(start) + .014, roofOuterElevation(end) + .014]
      wedge(rect(outerEast, start, roofEdgeDetail.flashingThickness, end - start), [upper[0] - roofEdgeDetail.flashingHeight, upper[1] - roofEdgeDetail.flashingHeight], upper, roofEdge, false).name = `main-verge-flashing-${side}`
      wedge(rect(outerEast - .045, start, .045 + roofEdgeDetail.flashingThickness, end - start), upper, [upper[0] + roofEdgeDetail.flashingThickness, upper[1] + roofEdgeDetail.flashingThickness], roofEdge, false).name = `main-verge-cap-${side}`
    }
    for (const [side, edge] of [['north', outline.z], ['south', outline.z + outline.depth]] as const) {
      const south = edge + (side === 'north' ? -.06 : .06), gutterY = roofOuterElevation(edge) - .045
      const gutter = new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, outline.width, 24, 1, true, Math.PI, Math.PI), roofEdge)
      gutter.rotation.z = Math.PI / 2; gutter.position.set(outline.x + outline.width / 2, gutterY, south); group.add(gutter)
      gutter.name = `main-gutter-${side}`
      const dripStart = side === 'north' ? edge - .018 : edge - .03
      wedge(rect(outline.x, dripStart, outline.width, .048), [roofOuterElevation(dripStart) + .008, roofOuterElevation(dripStart + .048) + .008], [roofOuterElevation(dripStart) + .012, roofOuterElevation(dripStart + .048) + .012], roofEdge, false).name = `main-eaves-drip-${side}`
      for (const [index, endX] of [outline.x + .002, outerEast - .002].entries()) {
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, .004, 24, 1, false, Math.PI, Math.PI), roofEdge)
        cap.rotation.z = Math.PI / 2; cap.position.set(endX, gutterY, south); group.add(cap); cap.name = `main-gutter-end-${side}-${index}`
      }
      for (const [index, lipZ] of [south - .07, south + .07].entries()) beam(new THREE.Vector3(outline.x, gutterY, lipZ), new THREE.Vector3(outerEast, gutterY, lipZ), .003, roofEdge).name = `main-gutter-bead-${side}-${index}`
      const pipeX = house.west + .04, wallSouth = side === 'north' ? envelope.z : envelope.z + envelope.depth, bendRadius = .055, tubeRadius = .04
      const wallZ = side === 'north' ? wallSouth - .14 : wallSouth + .14
      const pipeTop = gutterY - bendRadius
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(tubeRadius, tubeRadius, pipeTop + .14, 12), roofEdge)
      pipe.position.set(pipeX + .04, (-.14 + pipeTop) / 2, wallZ); group.add(pipe)
      pipe.name = `main-downpipe-${side}-inner`
      const elbow = new THREE.Mesh(new THREE.TorusGeometry(bendRadius, tubeRadius, 8, 16, Math.PI / 2), roofEdge)
      elbow.rotation.y = side === 'north' ? -Math.PI / 2 : Math.PI / 2
      elbow.position.set(pipeX + .04, pipeTop, side === 'north' ? wallZ - bendRadius : wallZ + bendRadius)
      elbow.name = `main-downpipe-${side}-elbow`; elbow.castShadow = true; elbow.receiveShadow = true; group.add(elbow)
      const connector = beam(new THREE.Vector3(pipeX + .04, gutterY, side === 'north' ? wallZ - bendRadius : wallZ + bendRadius), new THREE.Vector3(pipeX + .04, gutterY, south), tubeRadius, roofEdge)
      connector.name = `main-downpipe-${side}-gutter-connector`
      for (let height = 1; height < pipeTop - .3; height += 2) {
        const collar = new THREE.Mesh(new THREE.TorusGeometry(.044, .006, 6, 16), roofEdge)
        collar.rotation.x = Math.PI / 2; collar.position.set(pipeX + .04, height, wallZ); group.add(collar); collar.name = `main-downpipe-${side}-collar`
        beam(new THREE.Vector3(pipeX + .04, height, wallZ), new THREE.Vector3(pipeX + .04, height, wallSouth), .008, roofEdge).name = `main-downpipe-${side}-fixing`
      }
    }
    if (includeSite) {
      solarRoof = makeSolarRoof(materials, textures, windowEdits.bathPlan)
      solarRoof.traverse(o=>{if(o instanceof THREE.Mesh)for(const m of Array.isArray(o.material)?o.material:[o.material])exteriorMaterials.add(m)})
      group.add(solarRoof)
    }
    // The pair is one generous plastered reveal, with a shallow white
    // cover under the actual metal connecting gutter only, not a lowered
    // middle rafter. The original 120 mm exterior frame spacing is retained.
    for(const pair of paired){
      const north=pair.gap.z<house.depth/2,length=pair.left.length,centre=pair.gap.z+pair.gap.depth/2
      const connector=new THREE.Group();connector.name='paired-skylight-weatherproof-connector'
      connector.position.set(pair.gap.x,roofOuterElevation(centre),centre)
      connector.rotation.x=Math.PI/2+(north?-1:1)*house.pitch*Math.PI/180
      group.add(connector)
      const gap=pair.gap.width,back=roofWindowProfile.bodyBack
      // A single continuous shallow cover meets the two frames flush;
      // no center seam/overlap and no old dropped rafter.
      addBox(rect(0,back-.010,gap,.010),-length/2,length,roofWindowInterior,false,false,connector).name='paired-skylight-shared-cover'
      const side=roofWindowProfile.flashingSide
      addBox(rect(side,-.021,gap-2*side,.010),-length/2-roofWindowProfile.flashingEnd,length+2*roofWindowProfile.flashingEnd,roofWindowExterior,false,false,connector).name='paired-skylight-middle-gutter'
    }
    for (const skylight of skylights) {
      const southSlope = skylight.z >= house.depth / 2
      const centerZ=skylight.z+skylight.depth/2
      const pitch=Math.PI/2+(southSlope?1:-1)*house.pitch*Math.PI/180
      const {fixed,pivot,pane,size,center,direction}=createRoofWindowAssembly(skylight.id,skylight.width,skylight.length,southSlope,{interior:roofWindowInterior,exterior:roofWindowExterior,seal:roofWindowSeal,glass:windowGlass})
      for(const node of [fixed,pivot]){node.position.set(skylight.x,roofOuterElevation(centerZ),centerZ);node.rotation.x=pitch;group.add(node)}
      doors.push({id:skylight.id,label:`DG · ${skylight.name} · Schwingfenster`,kind:'window',pivot,closedAngle:0,closedPitch:pitch,direction,amount:0,open:false,size,center,position:pivot.position.clone(),object:pane,sliding:false})
      const shutter=createRoofShutter(skylight.id,skylight.width,skylight.length,southSlope,roofWindowExterior)
      shutter.group.position.copy(pivot.position);shutter.group.rotation.x=pitch
      blinds.push(shutter);group.add(shutter.group)
    }
  }
  if (walk || showRoof || floorId === 'EG') {
    const deckParts = includeSite ? terraceParts : westTerraceParts
    for (const part of deckParts) addBox(part, construction.terrain, -construction.terrain - .02, dark).name = 'terrace-base'
    const deckTexture = oak.clone(); deckTexture.rotation = Math.PI / 2; deckTexture.repeat.set(.125, 1); deckTexture.needsUpdate = true; textures.push(deckTexture)
    const deckMaterial = mat('#ffffff', .85, deckTexture)
    // E3: Lange Bretterkanten parallel x (West–Ost), 18 Streifen auf dem kürzeren Ostdeck.
    for (const part of deckParts) for (let offset = 0; offset < part.depth - .006; offset += .15) {
      const mesh = addBox(rect(part.x, part.z + offset, part.width, Math.min(.144, part.depth - offset)), -.02, .04, deckMaterial)
      mesh.name = 'terrace-board'; mesh.castShadow = false
    }
    if (includeSite) {
      if(!doubleStudy){
      // Der östliche Holztritt bleibt bündig mit dem südlichen Deckrand.
      addBox(terraceStep, construction.terrain, .13, dark).name = 'terrace-step-base'
      addBox(terraceStep, construction.terrain + .13, .04, deckMaterial).name = 'terrace-step'
      }
      // Außengerät Wärmepumpe nördlich des Hauses nahe Westseite auf grauem Aufstellpodest
      addBox(outdoorHeatPump.pad, construction.terrain, .1, stone).name = 'heatpump-pad'
      for (const footZ of [outdoorHeatPump.unit.z + .12, outdoorHeatPump.unit.z + outdoorHeatPump.unit.depth - .2]) {
        addBox(rect(outdoorHeatPump.unit.x + .05, footZ, outdoorHeatPump.unit.width - .1, .08), construction.terrain + .1, .12, dark).name = 'heatpump-foot'
      }
      const hpBottom = construction.terrain + .22, unit = outdoorHeatPump.unit
      const equipment = createUtilityMesh({ ...unit, id: 'vitocal-outdoor', kind: 'machine' }, hpBottom, materials, textures)
      if (equipment) {
        equipment.name = 'heatpump-outdoor'; group.add(equipment)
        colliders.push({ position: new THREE.Vector3(unit.x + unit.width / 2, hpBottom + unit.height / 2, unit.z + unit.depth / 2), size: new THREE.Vector3(unit.width, unit.height, unit.depth), rotation: new THREE.Quaternion() })
      }

    }
    // Kurze breite 2-stufige Eingangstreppe an der Osttür vom Pflaster (-0.31) auf EG-Niveau + Pflanzkübel Südseite
    if(doubleStudy && includeSite){
      addBox(doubleEntry,construction.terrain,.31,stone).name='double-study-door-landing'
      addBox(rect(7.69,10.22,.95,.30),construction.terrain,.155,stone).name='double-study-door-step'
    } else if (architectStudy && includeSite) {
      addBox(rect(house.width,1.02,.64,1.60),construction.terrain,.155,stone).name = 'entry-step-lower'
      addBox(rect(house.width,1.02,.32,1.60),-.155,.155,stone).name = 'entry-step'
      if (!architectV2) {
        addBox(rect(.56,-.63,1.16,.63),construction.terrain,.155,stone).name = 'service-step-lower'
        addBox(rect(.56,-.32,1.16,.32),-.155,.155,stone).name = 'service-step'
      }
    } else if(!doubleStudy){
    addBox(rect(envelope.x + envelope.width, .29, .607, 1.599), construction.terrain, .155, stone).name = 'entry-step-lower'
    addBox(rect(envelope.x + envelope.width, .29, .32, 1.599), construction.terrain + .155, -.155 - construction.terrain, stone).name = 'entry-step'
    }
    if (includeSite && !doubleStudy && !architectStudy && !recess) {
      addBox(rect(envelope.x + envelope.width + .04, 1.93, .54, .44), construction.terrain + .015, .32, stone, false).name = 'entry-planter'
      const bush = new THREE.Mesh(new THREE.SphereGeometry(.23, 12, 10), sage)
      bush.scale.set(1.1, .75, .95)
      bush.position.set(envelope.x + envelope.width + .31, construction.terrain + .42, 2.15)
      bush.castShadow = true; bush.receiveShadow = true; group.add(bush)
    }
    if (canopy) {
      const entry = new THREE.Group(); entry.name = 'entry-canopy'; group.add(entry)
      addBox(canopy, canopy.bottom, canopy.height, cladding.materials[0], true, false, entry).name = 'entry-canopy-roof'
      addBox(rect(canopy.x, canopy.z, canopy.width, canopy.sideThickness), construction.terrain, -.16 - construction.terrain, plinthMaterial, true, false, entry).name = 'entry-canopy-foot'
      addBox(rect(canopy.x, canopy.z, canopy.width, canopy.sideThickness), -.16, canopy.bottom + .16, cladding.materials[0], true, false, entry).name = 'entry-canopy-side'
      entry.add(cladding.canopyGroup)
    }
    if (furnished) for (const item of includeSite ? terraceFurniture : westTerraceFurniture) addFurniture(item, .02)
  }
  if (walk || showRoof || floorId === 'KG') {
    const wells = lightWells
    const cellar = basementEnvelope()
    for (const skirt of frostSkirts()) addBox(skirt, construction.terrain - frostSkirtDepth, frostSkirtDepth, stone, false).name = 'frost-skirt'
    if (includeSite) {
    const shape = new THREE.Shape(siteBoundary.map(([x, z]) => new THREE.Vector2(x, z)))
    const groundBounds = walk || showRoof ? houseEnvelope() : cellar
    const groundHoles = [siteHouseRect(groundBounds)]
    const westHole = westHouseView === 'detailed' ? siteHouseRect(groundBounds, 'west') : westHouseView === 'shell' && (walk || showRoof) ? partnerEnvelope() : undefined
    if (westHole) groundHoles.push(westHole.x + westHole.width >= 0 ? { ...westHole, width: westHole.width - .001 } : westHole)
    const wellHoles = wells.flatMap(well => {
      const padded = well.x >= house.width ? { ...well, x: well.x + .002, width: well.width - .002 } : well.z < 0 ? { ...well, depth: well.depth - .002 } : { ...well, z: well.z + .002, depth: well.depth - .002 }
      return westHouseView === 'detailed' ? [siteHouseRect(padded), siteHouseRect(padded, 'west')] : [siteHouseRect(padded)]
    })
    for (const hole of [...groundHoles, ...wellHoles]) shape.holes.push(new THREE.Path([new THREE.Vector2(hole.x, hole.z), new THREE.Vector2(hole.x + hole.width, hole.z), new THREE.Vector2(hole.x + hole.width, hole.z + hole.depth), new THREE.Vector2(hole.x, hole.z + hole.depth)]))
    const geometry = new THREE.ShapeGeometry(shape); geometry.rotateX(Math.PI / 2); geometry.translate(0, construction.terrain, 0)
    const lawn = createSummerLawnTexture(); textures.push(lawn.map,lawn.bumpMap); applyLawnFinish(groundMaterial,lawn)
    const ground = new THREE.Mesh(geometry, groundMaterial); ground.name = 'site-ground'; ground.receiveShadow = true; siteGroup.add(ground)
    const walkBounds = new THREE.Box2().setFromPoints(shape.getPoints())
    const walkShape = new THREE.Shape([walkBounds.min.clone(), new THREE.Vector2(walkBounds.max.x, walkBounds.min.y), walkBounds.max.clone(), new THREE.Vector2(walkBounds.min.x, walkBounds.max.y)])
    walkShape.holes = shape.holes
    const walkGeometry = new THREE.ShapeGeometry(walkShape); walkGeometry.rotateX(Math.PI / 2); walkGeometry.translate(0, construction.terrain, 0)
    siteTriangles.push({ vertices: new Float32Array(walkGeometry.getAttribute('position').array), indices: new Uint32Array(walkGeometry.getIndex()!.array) })
    walkGeometry.dispose()
    for (let index = 0; index < siteBoundary.length; index++) { const [x, z] = siteBoundary[index], [nextX, nextZ] = siteBoundary[(index + 1) % siteBoundary.length]; siteGroup.add(beam(new THREE.Vector3(x, construction.terrain + .02, z), new THREE.Vector3(nextX, construction.terrain + .02, nextZ), .035, stone)) }
    }
    for (const [wellIndex, well] of wells.entries()) {
      addBox(well, -1.4, .12, stone).name = 'light-well-base'
      const horizontalEnd = well.z >= house.south ? well.z + well.depth - .08 : well.z
      const edges = well.x >= house.width ? [rect(well.x, well.z, well.width, .08), rect(well.x, well.z + well.depth - .08, well.width, .08), rect(well.x + well.width - .08, well.z, .08, well.depth)] : [rect(well.x, well.z, .08, well.depth), rect(well.x + well.width - .08, well.z, .08, well.depth), rect(well.x, horizontalEnd, well.width, .08)]
      for (const edge of edges) addBox(edge, -1.4, 1.26, stone)
      for (const [index, bar] of lightWellBars(well).entries()) addBox(bar, -.14, .015, dark, false).name = `light-well-grate-${wellIndex}-${index}`
    }
    groundMaterial.transparent = floorId === 'KG'; groundMaterial.opacity = floorId === 'KG' ? .25 : 1; groundMaterial.depthWrite = floorId !== 'KG'
  }
  const targetMaterial = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }); materials.push(targetMaterial)
  for (const opening of doors) {
    const target = new THREE.Mesh(new THREE.BoxGeometry(opening.size.x, opening.size.y, opening.size.z), targetMaterial)
    target.quaternion.setFromEuler(new THREE.Euler(opening.closedPitch ?? 0, opening.closedAngle, 0))
    target.position.copy(opening.center).applyQuaternion(target.quaternion).add(opening.position)
    target.userData.opening = opening; target.name = 'opening-target'; group.add(target)
  }
  if (includeSite) {
    const building = new THREE.Group()
    building.name = 'house-east'
    building.add(...group.children)
    building.position.set(housePlacement.x, 0, housePlacement.z)
    group.add(building, siteGroup)
    for (const collider of colliders) { collider.position.x += housePlacement.x; collider.position.z += housePlacement.z }
    for (const triangle of triangles) {
      triangle.vertices = triangle.vertices.slice()
      for (let index = 0; index < triangle.vertices.length; index += 3) { triangle.vertices[index] += housePlacement.x; triangle.vertices[index + 2] += housePlacement.z }
    }
    triangles.push(...siteTriangles)
  }
  if (includeSite && westHouseView === 'shell' && (walk || showRoof || floorId !== 'KG')) {
    const shell = new THREE.Group(), bounds = partnerEnvelope()
    shell.name = 'house-west-shell'
    if (walk || showRoof) {
      const half = bounds.depth / 2, base: [number, number] = [construction.terrain, construction.terrain]
      const finish = [mat('#ffffff'), mat('#eeefeb')];finish.forEach(m=>exteriorMaterials.add(m))
      for (const offset of [0, half]) shell.add(wedge({ ...bounds, z: bounds.z + offset, depth: half }, base, [roofOuterElevationFor(bounds.depth, offset), roofOuterElevationFor(bounds.depth, offset + half)], finish, walk))
    } else {
      // In an isolated storey the outline is enough; don't block the view into the east house.
      const shellFinish=mat('#ffffff');exteriorMaterials.add(shellFinish)
      addBox(bounds, elevations[floorId] - .08, .08, shellFinish, false, false, shell)
    }
    group.add(shell)
  }
  const west = includeSite && westHouseView === 'detailed' ? buildScene(floorId, walk, showRoof, furnished, cutWalls, false, { east: entryCanopies.west }, { east: windowEdits.west }, 'hidden') : undefined
  const indirectLighting = createIndirectLighting(renderedFloors, materials, coordinates, includeSite ? 'east' : 'west', windowEdits.east, windowEdits.bathPlan, entryRecess, windowEdits.galleryPlan, exteriorMaterials,new Set([frameInsideMaterial,wallReveal]),new Set([doorMaterial]),new Set([roofWindowInterior]),new Set([plaster,doorMaterial,wallReveal]),sillMaterials)
  if (west) {
    west.group.name = 'house-west'; west.group.scale.x = -1; west.group.position.set(-housePlacement.x, 0, partner.z + housePlacement.z); group.add(west.group)
    for (const collider of west.colliders) colliders.push({ position: new THREE.Vector3(-collider.position.x - housePlacement.x, collider.position.y, collider.position.z + partner.z + housePlacement.z), size: collider.size.clone(), rotation: new THREE.Quaternion(collider.rotation.x, -collider.rotation.y, -collider.rotation.z, collider.rotation.w) })
    for (const triangle of west.triangles) {
      const vertices = triangle.vertices.slice(), indices = triangle.indices.slice()
      for (let index = 0; index < vertices.length; index += 3) { vertices[index] = -vertices[index] - housePlacement.x; vertices[index + 2] += partner.z + housePlacement.z }
      for (let index = 0; index < indices.length; index += 3) { const next = indices[index + 1]; indices[index + 1] = indices[index + 2]; indices[index + 2] = next }
      triangles.push({ vertices, indices })
    }
    const mirroredNames: Record<string, string> = { Nordost: 'Nordwest', Nordwest: 'Nordost', Südost: 'Südwest', Südwest: 'Südost', Ostgiebel: 'Westgiebel', 'Ost /': 'West /' }
    for (const opening of west.doors) { opening.id = `west-${opening.id}`; opening.label = `West · ${opening.label.replace(/Nordost|Nordwest|Südost|Südwest|Ostgiebel|Ost \//g, name => mirroredNames[name])}`; doors.push(opening) }
  }
  group.updateMatrixWorld(true)
  const surroundings = includeSite && (walk || showRoof || floorId === 'KG') ? createSurroundings() : undefined
  if (surroundings) {
    const westParking = surroundings.garden.getObjectByName('parking-area-west')
    if (westParking) westParking.visible = westHouseView === 'detailed'
    group.add(surroundings.neighborhood, surroundings.garden)
    colliders.push(...surroundings.colliders)
  }
  let shadeKind: TerraceShade='none', shade: ReturnType<typeof createTerraceShade>=null
  const model: SceneModel = { setTerraceShade(kind) {
    // Don't obscure a cutaway floor plan. The preview is visible in the
    // complete exterior and in the walk, only on the eastern terrace.
    const next=includeSite && (walk || showRoof) ? kind : 'none'
    if(next===shadeKind)return false
    shade?.dispose();shade=null;shadeKind=next
    const building=group.getObjectByName('house-east')
    if(building && next!=='none'){
      shade=createTerraceShade(next)
      if(shade)building.add(shade.group)
    }
    group.updateMatrixWorld(true)
    return true
  }, terraceShadeColliders(){
    return (shade?.colliders??[]).map(c=>({...c, position:c.position.clone().add(new THREE.Vector3(housePlacement.x,0,housePlacement.z))}))
  }, setSolarVisible(visible) { if (solarRoof) solarRoof.visible = visible }, setMirrorReflections(enabled) { mirrors.setEnabled(enabled); west?.setMirrorReflections(enabled) }, setDrempel(setting) {
    for (const side of drempelSides) for (const mesh of drempelMeshes[side]) {
      mesh.visible = setting[side]
      // Raycasting does not check Object3D.visible.
      if (mesh.visible) mesh.layers.enable(0)
      else mesh.layers.disable(0)
    }
  }, setPlasterProfile(profile, house = 'east') {
    if (house === 'west') { west?.setPlasterProfile(profile); return }
    const map = profile === 'smooth' ? null : plasterMaps[profile]
    for (const material of [facade, recessFacade]) {
      if (material.map !== map) {
        material.map = material.bumpMap = map
        material.bumpScale = profile === 'comb-vertical' ? .003 : .0006
        material.needsUpdate = true
      }
    }
  }, setOakFloor(finish) {if(surfaces){surfaces.setOakFloor(finish);skirtingFinish.color.set(oakFloorSkirting[finish])}}, setInteriorCeiling(finish,upper,attic) { setCeilingMeshes(finish,upper,attic) }, setRaffstores(extension, tilt, overrides) {
    for (const blind of blinds) {
      const raw = blind.group.userData.raffstore as string
      const id = includeSite ? raw : `west-${raw}`
      const values = shadeValues({extension, tilt}, overrides, id, blind.group.userData.sunshadeKind)
      if (blind.group.userData.sunshadeKind === 'roof-roller' && values.extension > 0) {
        const opening = doors.find(door => door.closedPitch !== undefined && (door.id === id || (!includeSite && door.id === raw)))
        if (opening) model.setOpening(opening.id, 0)
      }
      blind.set(values.extension, values.tilt)
    }
    west?.setRaffstores(extension, tilt, overrides)
  }, activateVehicle(object) { return surroundings?.activateVehicle(object) ?? false }, activateVehicleId(id) { return surroundings?.activateVehicleId(id) ?? false }, updateVehicle(delta, reducedMotion = false) { return surroundings?.updateVehicle(delta, reducedMotion) ?? false }, setDaylight(strength,bounceGain=1) { indirectLighting.setDaylight(strength*bounceGain); setGlazingDaylight(windowGlass,strength); setGlazingDaylight(balconyGlass,strength,true); west?.setDaylight(strength,bounceGain) }, setPreviewFill(strength) { indirectLighting.setPreviewFill(strength) }, beginPhotoLamps(lamps) { return indirectLighting.beginPhotoLamps(lamps) }, group, colliders, triangles, doors, setLighting(states, activeFloor) { roomLighting.update(states, activeFloor); indirectLighting.update(states, activeFloor); party?.setEnabled(states['KG-party-effects'] ?? true, activeFloor === 'KG'); west?.setLighting(Object.fromEntries(Object.entries(states).filter(([id]) => id.startsWith('west-')).map(([id, value]) => [id.slice(5), value])), activeFloor) }, updateAnimations(seconds) { party?.update(seconds); const westActive = west?.updateAnimations(seconds); return !!party || !!westActive }, setCladding(composition, tone, profile = 'boards', house = 'east', options) { surroundings?.setWoodTone(house, tone); if (house === 'west') { west?.setCladding(composition, tone, profile, 'east', options); return } facadeFinish.setComposition('plaster', tone, profile); cladding.set(composition, tone, profile, options); outsideWallFixtures.forEach(fixture=>seatExteriorWallFixture(fixture,cladding.group)); canopyFinish.setComposition(composition, tone, 'boards') }, toggleOpening(id) {
    const door = doors.find(door => door.id === id); if (!door) return false
    return model.setOpening(id, door.amount > 0 ? 0 : 1)
  }, setOpening(id, value) {
    if (west && id.startsWith('west-')) return west.setOpening(id, value)
    const door = doors.find(door => door.id === id); if (!door || !Number.isFinite(value)) return false
    if (door.closedPitch !== undefined && value > 0 && blinds.some(blind => blind.group.name === `${id.replace(/^west-/, '')}-roller` && blind.group.userData.extension > 0)) return false
    const amount = THREE.MathUtils.clamp(value, 0, 1)
    door.amount = amount; door.open = amount > 0; door.pivot.position.copy(door.position)
    door.pivot.rotation.set(door.closedPitch === undefined ? 0 : door.closedPitch - amount * (door.direction ?? 1) * roofWindowProfile.normalOpening, door.closedAngle + (!door.sliding && door.closedPitch === undefined ? amount * (door.direction ?? 1) * Math.PI / 2 : 0), 0)
    if (door.sliding) { door.pivot.position.x += amount * door.size.x; door.pivot.position.z -= Math.min(1, amount * 10) * .07; door.pivot.position.y += Math.min(1, amount * 10) * .012 }
    door.pivot.updateMatrixWorld(true); if(door.kind==='door')indirectLighting.setOpening(id,amount); return true
  }, setFinish(key, color, house = 'east') {
    if (house === 'west') { west?.setFinish(key, color); return }
    const material = ({ facade, roof: roofMaterial, roofTrim: roofTrimMaterial, entryDoor: entryDoorMaterial, interiorDoor: doorMaterial, frame: frameMaterial, frameInside: frameInsideMaterial })[key]
    material.color.set(color)
    if (key === 'facade') recessFacade.color.set(color)
    if (key === 'roof') roofCourseMaterial.color.copy(roofMaterial.color).multiplyScalar(.72)
    if (key === 'entryDoor') {
      const studyWood = color === '#a69479' || color === '#b99c76'
      const map = color === finishes.entryDoor[0].color || studyWood ? oak : null
      entryDoorMaterial.metalness = studyWood ? 0 : .35; entryDoorMaterial.roughness = studyWood ? .72 : .45
      if (entryDoorMaterial.map !== map) { entryDoorMaterial.map = map; entryDoorMaterial.needsUpdate = true }
    }
    if (key === 'interiorDoor') {
      const map = color === finishes.interiorDoor[0].color ? oak : null
      if (doorMaterial.map !== map) { doorMaterial.map = map; doorMaterial.needsUpdate = true }
    }
    if (key === 'roofTrim') {
      const map = color === finishes.roofTrim[3].color ? oak : null
      if (roofTrimMaterial.map !== map) { roofTrimMaterial.map = map; roofTrimMaterial.needsUpdate = true }
    }
  }, setGroundOpacity(value) { groundMaterial.opacity = value; groundMaterial.transparent = value < 1; groundMaterial.depthWrite = value === 1 }, dispose() { if (surroundings) { group.remove(surroundings.neighborhood, surroundings.garden); surroundings.dispose() } if (west) { group.remove(west.group); west.dispose() } const geometries = new Set<THREE.BufferGeometry>(); group.traverse(object => { if (object instanceof THREE.Mesh) geometries.add(object.geometry); if (object instanceof THREE.SpotLight || object instanceof THREE.PointLight) object.dispose() }); for (const geometry of geometries) geometry.dispose(); for (const material of materials) material.dispose(); for (const texture of textures) texture.dispose() } }
  const dispose = model.dispose
  model.dispose = () => { shade?.dispose();shade=null;physicalLamps?.dispose(); mirrors.dispose(); for (const blind of blinds) blind.dispose(); cladding.dispose(); dispose() }
  model.setLighting({}, floorId)
  return model
}

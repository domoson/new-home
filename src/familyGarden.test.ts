import {test,expect} from 'vitest'
import type {Mesh} from 'three'
import {designFamilyGarden,gardenFootprintInside,gardenPolygonDistance,plantFootprint} from './familyGarden'
import {siteParcels,siteHouseEnvelope} from './context'
import {gardenObstacles} from './gardenAreas'
import {rectCorners} from './parking'

test('family garden occupies current surveyed parcel without obstructing the entrance, parking, terrace, utility or main lawn',()=>{
 const plan=designFamilyGarden(),lawn=rectCorners(plan.lawn!)
 console.info(JSON.stringify({lawn:plan.lawn,lawnArea:plan.lawnArea,beds:plan.beds.map(b=>b.id),plants:plan.plants.map(p=>p.kind),elements:plan.elements}))
 expect(plan.lawnArea).toBeCloseTo(45.9612657821666,5)
 expect(plan.beds.map(b=>b.kind)).toEqual(expect.arrayContaining(['south','north','herbs','berries','terrace']))
 expect(plan.elements.map(e=>e.kind)).toEqual(expect.arrayContaining(['sandbox','tree','bench','log']))
 expect(plan.plants.length).toBeGreaterThan(220)
 expect(plan.beds.filter(b=>b.kind==='border').length).toBeGreaterThanOrEqual(3)
 expect(plan.plants.filter(p=>p.kind==='groundcover').length).toBeGreaterThan(100)
 expect(plan.plants.filter(p=>p.kind==='shrub'&&p.height>.85&&p.bed!=='south-perennials').length).toBeGreaterThanOrEqual(10)
 const obstacles=[...gardenObstacles,rectCorners(siteHouseEnvelope())]
 for(const poly of [lawn,...plan.beds.map(b=>b.points),...plan.elements.map(e=>rectCorners(e.rect)),...plan.plants.map(p=>rectCorners(plantFootprint(p)))]){
   expect(gardenFootprintInside(poly,siteParcels.east,.12)).toBe(true)
   for(const o of obstacles)expect(gardenPolygonDistance(poly,o)).toBeGreaterThanOrEqual(.12-1e-6)
 }
 for(const p of [...plan.beds.map(b=>b.points),...plan.elements.map(e=>rectCorners(e.rect)),...plan.plants.map(p=>rectCorners(plantFootprint(p)))])expect(gardenPolygonDistance(lawn,p)).toBeGreaterThan(0)
 for(const p of plan.plants)expect(gardenFootprintInside(rectCorners(plantFootprint(p)),plan.beds.find(b=>b.id===p.bed)!.points)).toBe(true)
 expect(plan.plants.filter(p=>p.bed==='south-perennials').every(p=>p.height<=.52)).toBe(true)
})

test('three garden modes preserve visible hardscape and previous planting; family scene is bounded and deterministic',async()=>{
 const {vi}=await import('vitest'),T=await import('three')
 const {createSurroundings}=await import('./surroundings')
 const {applyGardenStyle}=await import('./gardenStyle')
 const context=new Proxy({}, {get:(_,key)=>key==='createLinearGradient'||key==='createRadialGradient'?()=>({addColorStop(){}}):key==='createImageData'||key==='getImageData'?(w=1,h=1)=>({data:new Uint8ClampedArray(w*h*4)}):()=>{}})
 vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>context})})
 const env=createSurroundings()
 try{
   const garden=env.garden,designed=garden.getObjectByName('family-garden')!,simple=garden.children.filter(c=>c.userData.gardenLayer==='simple'),boundary=garden.children.filter(c=>c.userData.gardenLayer==='boundary')
   expect(simple).toHaveLength(4)
   expect(designed.visible).toBe(false);expect(boundary.every(c=>c.visible)).toBe(true)
   const hardscape=garden.children.filter(c=>!c.userData.gardenLayer)
   const original=hardscape.map(c=>({id:c.uuid,visible:c.visible,position:c.position.toArray(),quaternion:c.quaternion.toArray()}))
   const simpleMeshes=simple.map(c=>({id:c.uuid,position:c.position.toArray(),material:(c as Mesh).material}))
   const colliderBefore=env.colliders.map(c=>({position:c.position.toArray(),size:c.size.toArray(),q:c.rotation.toArray()}))
   applyGardenStyle(garden,'none')
   expect(designed.visible).toBe(false);expect(simple.every(c=>!c.visible)).toBe(true);expect(boundary.every(c=>!c.visible)).toBe(true)
   expect(garden.getObjectByName('carport-east')?.visible).toBe(true)
   expect(garden.getObjectByName('splash-strip')?.visible).toBe(true)
   expect(garden.getObjectByName('e3-driveway')?.visible).toBe(true)
   applyGardenStyle(garden,'family')
   expect(designed.visible).toBe(true);expect(simple.every(c=>!c.visible)).toBe(true);expect(boundary.every(c=>c.visible)).toBe(true)
   let calls=0,triangles=0
   designed.updateWorldMatrix(true,true)
   designed.traverseVisible(object=>{if(object instanceof T.Mesh){
     const n=(object.geometry.index?.count??object.geometry.attributes.position.count)/3
     triangles+=n*(object instanceof T.InstancedMesh?object.count:1);calls+=Array.isArray(object.material)?object.material.length:1
     expect(object.geometry.attributes.position.count).toBeGreaterThan(0)
   }})
   console.info(JSON.stringify({familyGardenCalls:calls,familyGardenTriangles:triangles}))
   expect(calls).toBeLessThan(60);expect(triangles).toBeLessThan(155_000)
   for(const name of ['family-garden-north-tree','family-garden-north-bench','family-garden-children-sandbox','family-garden-currants'])expect(designed.getObjectByName(name)).toBeDefined()
   expect(designed.getObjectByName('context-tree')).toBeUndefined()
   const turf=designed.getObjectByName('family-garden-turf') as import('three').Mesh<import('three').BufferGeometry,import('three').MeshStandardMaterial>
   expect(turf.material.bumpMap).not.toBeNull();expect(turf.material.vertexColors).toBe(true)
   expect(turf.geometry.attributes.color.count).toBe(turf.geometry.attributes.position.count)
   expect((turf.material.map?.image as {width:number})?.width).toBe(512)
   applyGardenStyle(garden,'simple')
   expect(designed.visible).toBe(false);expect(simple.every(c=>c.visible)).toBe(true)
   expect(hardscape.map(c=>({id:c.uuid,visible:c.visible,position:c.position.toArray(),quaternion:c.quaternion.toArray()}))).toEqual(original)
   expect(simple.map(c=>({id:c.uuid,position:c.position.toArray(),material:(c as Mesh).material}))).toEqual(simpleMeshes)
   expect(env.colliders.map(c=>({position:c.position.toArray(),size:c.size.toArray(),q:c.rotation.toArray()}))).toEqual(colliderBefore)
 }finally{env.dispose();vi.unstubAllGlobals()}
})

test('old saved landscaping booleans migrate and named designs / shared browser preference preserve all three choices',async()=>{
 const {initialSettings}=await import('./context')
 const {gardenStyleFor,gardenStylePatch}=await import('./gardenStyle')
 const {readSceneSettings,savedSnapshot,emptyDesignLibrary,parseDesignLibrary,readGardenStylePreference,writeGardenStylePreference,gardenStylePreferenceKey}=await import('./sceneDesigns')
 expect(readSceneSettings({...initialSettings,landscaping:false}).gardenStyle).toBe('none')
 expect(readSceneSettings({...initialSettings,landscaping:true}).gardenStyle).toBe('simple')
 for(const style of ['none','simple','family'] as const){
   const state={...initialSettings,...gardenStylePatch(style)}
   const saved=parseDesignLibrary(JSON.stringify(savedSnapshot(emptyDesignLibrary(),style,state,'garden-test','2027-01-01T10:00:00Z'))).designs[0].settings
   expect(gardenStyleFor(saved)).toBe(style);expect(saved.landscaping).toBe(style!=='none')
 }
 expect(()=>readSceneSettings({...initialSettings,gardenStyle:'BAD'})).toThrow()
 const storage=new Map<string,string>()
 expect(readGardenStylePreference({getItem:key=>storage.get(key)??null},'none')).toBe('none')
 writeGardenStylePreference({setItem:(key,value)=>storage.set(key,value)},'family')
 expect(storage.get(gardenStylePreferenceKey)).toBe('family')
 expect(readGardenStylePreference({getItem:key=>storage.get(key)??null})).toBe('family')
})

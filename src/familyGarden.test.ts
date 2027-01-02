import {test,expect} from 'vitest'
import type {Mesh} from 'three'
import {designFamilyGarden,gardenFootprintInside,gardenPolygonDistance,plantFootprint} from './familyGarden'
import {siteParcels,siteHouseEnvelope,initialSettings} from './context'
import {gardenObstacles} from './gardenAreas'
import {rectCorners,e3DrivewayPolygon} from './parking'
import {construction,makeFloor} from './model'

test('family garden occupies current surveyed parcel without obstructing the entrance, parking, terrace, utility or main lawn',()=>{
 const plan=designFamilyGarden(),lawn=rectCorners(plan.lawn!)
 console.info(JSON.stringify({lawn:plan.lawn,lawnArea:plan.lawnArea,beds:plan.beds.map(b=>b.id),plants:plan.plants.map(p=>p.kind),elements:plan.elements}))
 expect(plan.lawnArea).toBeCloseTo(45.9612657821666,5)
 expect(plan.beds.map(b=>b.kind)).toEqual(expect.arrayContaining(['south','north','border','terrace']))
 expect(plan.elements.map(e=>e.kind)).toEqual(expect.arrayContaining(['sandbox','tree','bench','log']))
 expect(plan.plants.length).toBeGreaterThan(160)
 expect(plan.beds.some(b=>['east-herbs','east-berries'].includes(b.id))).toBe(false)
 expect(plan.plants.some(p=>p.kind==='berry'&&p.bed==='east-south-border')).toBe(true)
 expect(plan.plants.some(p=>p.kind==='herb'&&p.bed==='east-mid-border')).toBe(true)
 expect(plan.beds.filter(b=>b.kind==='border').length).toBeGreaterThanOrEqual(3)
 expect(plan.plants.filter(p=>p.kind==='groundcover').length).toBeGreaterThan(65)
 expect(plan.plants.filter(p=>p.kind==='shrub'&&p.height>.85&&p.bed!=='south-perennials').length).toBeGreaterThanOrEqual(10)
 const obstacles=[...gardenObstacles,rectCorners(siteHouseEnvelope())]
 for(const poly of [lawn,...plan.beds.map(b=>b.points),...plan.elements.map(e=>rectCorners(e.rect)),...plan.plants.map(p=>rectCorners(plantFootprint(p)))]){
   expect(gardenFootprintInside(poly,siteParcels.east,.12)).toBe(true)
   for(const o of obstacles)expect(gardenPolygonDistance(poly,o)).toBeGreaterThanOrEqual(.12-1e-6)
 }
 for(const p of [...plan.beds.map(b=>b.points),...plan.elements.map(e=>rectCorners(e.rect)),...plan.plants.map(p=>rectCorners(plantFootprint(p)))])expect(gardenPolygonDistance(lawn,p)).toBeGreaterThan(0)
 for(const p of plan.plants)expect(gardenFootprintInside(rectCorners(plantFootprint(p)),plan.beds.find(b=>b.id===p.bed)!.points)).toBe(true)
 expect(plan.screens).toHaveLength(3)
 expect(Math.max(...plan.screens.map(s=>s.height))).toBeGreaterThanOrEqual(1.6)
 expect(new Set(plan.screens.map(s=>s.form)).size).toBe(3)
 for(const [i,screen] of plan.screens.entries()){
   expect(screen.height).toBeGreaterThanOrEqual(1.2);expect(screen.height).toBeLessThan(1.8)
   expect(gardenFootprintInside(screen.points,siteParcels.east,.12)).toBe(true)
   expect(gardenPolygonDistance(screen.points,lawn)).toBeGreaterThan(.04)
   expect(gardenPolygonDistance(screen.points,e3DrivewayPolygon)).toBeGreaterThanOrEqual(.80)
   for(const o of obstacles)expect(gardenPolygonDistance(screen.points,o)).toBeGreaterThanOrEqual(.12-1e-6)
   for(const other of plan.screens.slice(i+1))expect(gardenPolygonDistance(screen.points,other.points)).toBeGreaterThan(.25)
 }
 expect(plan.plants.filter(p=>p.bed==='south-perennials'&&p.x>5.95).every(p=>p.height<=.58)).toBe(true)
 // Exactly three differentiated tall specimens in the existing east bed,
 // with genuine gaps and no change to the protected play rectangle.
 const garageSpecimens=plan.plants.filter(p=>p.canopy)
 expect(garageSpecimens).toHaveLength(3)
 expect(garageSpecimens.map(p=>p.bed)).toEqual(Array(3).fill('east-mid-border'))
 expect(garageSpecimens.map(p=>p.height)).toEqual([1.88,2.48,2.12])
 expect(new Set(garageSpecimens.map(p=>p.canopy)).size).toBe(3)
 expect(new Set(garageSpecimens.map(p=>p.tone)).size).toBe(3)
 for(let i=0;i<garageSpecimens.length-1;i++)
   expect(gardenPolygonDistance(rectCorners(plantFootprint(garageSpecimens[i])),rectCorners(plantFootprint(garageSpecimens[i+1])))).toBeGreaterThan(.20)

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
   const goal=designed.getObjectByName('family-garden-football-goal')!
   expect(goal).toBeDefined();expect(goal.parent).toBe(designed)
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
   expect(goal.visible).toBe(true);expect(goal.userData.productId).toBe('8916938')
   let calls=0,triangles=0
   designed.updateWorldMatrix(true,true)
   designed.traverseVisible(object=>{if(object instanceof T.Mesh){
     const n=(object.geometry.index?.count??object.geometry.attributes.position.count)/3
     triangles+=n*(object instanceof T.InstancedMesh?object.count:1);calls+=Array.isArray(object.material)?object.material.length:1
     expect(object.geometry.attributes.position.count).toBeGreaterThan(0)
   }})
   console.info(JSON.stringify({familyGardenCalls:calls,familyGardenTriangles:triangles}))
   expect(calls).toBeLessThan(70);expect(triangles).toBeLessThan(190_000)
   for(const name of ['family-garden-south-privacy-west','family-garden-south-privacy-centre','family-garden-south-privacy-east','family-garden-north-tree','family-garden-north-bench','family-garden-children-sandbox','family-garden-currants'])expect(designed.getObjectByName(name)).toBeDefined()
   expect(designed.getObjectByName('context-tree')).toBeUndefined()
   for(const screen of designFamilyGarden().screens){
     const group=designed.getObjectByName('family-garden-'+screen.id)!
     expect(group.children).toHaveLength(3)
     const bounds=new T.Box3().setFromObject(group)
     expect(bounds.max.y-construction.terrain).toBeGreaterThan(screen.height*.85)
     expect(bounds.max.y-construction.terrain).toBeLessThanOrEqual(screen.height+.001)
     expect(group.children.every(c=>(c as Mesh).castShadow&&(c as Mesh).receiveShadow)).toBe(true)
     const dx=screen.end[0]-screen.start[0],dz=screen.end[1]-screen.start[1],length=Math.hypot(dx,dz)
     const cross=new T.Vector3(-dz/length,0,dx/length)
     let occupied=0,total=0
     for(const t of [.12,.24,.36,.48,.60,.72,.84,.92])for(const fraction of [.35,.51,.65]){
       const eye=new T.Vector3(screen.start[0]+dx*t,construction.terrain+screen.height*fraction,screen.start[1]+dz*t).addScaledVector(cross,-1.2)
       if(new T.Raycaster(eye,cross,0,2.4).intersectObject(group,true).length)occupied++;total++
     }
     expect(occupied/total).toBeGreaterThan(.55) // substantial irregular leafy group, not isolated twigs.
   }
   // The kitchen sill is 1.35m above EG, or 1.66m above garden
   // terrain: the previous roughly 1m bushes could not appear in the
   // window from standing eye height. Check real mesh visibility rather
   // than mere nominal heights/bounding boxes or a top-view estimate.
   const garageSpecimens=designFamilyGarden().plants.filter(p=>p.canopy)
   const specimenMeshes=garageSpecimens.map(p=>{
     const mesh=designed.getObjectByName('family-garden-garage-specimen-'+p.id) as Mesh
     expect(mesh).toBeDefined()
     expect(mesh.castShadow&&mesh.receiveShadow).toBe(true)
     const bounds=new T.Box3().setFromObject(mesh),foot=plantFootprint(p)
     expect(bounds.min.x).toBeGreaterThanOrEqual(foot.x-1e-5)
     expect(bounds.max.x).toBeLessThanOrEqual(foot.x+foot.width+1e-5)
     expect(bounds.min.z).toBeGreaterThanOrEqual(foot.z-1e-5)
     expect(bounds.max.z).toBeLessThanOrEqual(foot.z+foot.depth+1e-5)
     expect(bounds.max.y-construction.terrain).toBeGreaterThan(p.height*.93)
     expect(bounds.max.y-construction.terrain).toBeLessThanOrEqual(p.height+.009)
     return mesh
   })
   const house=siteHouseEnvelope()
   const floor=makeFloor('EG','east',initialSettings.windows,initialSettings.entryRecess,initialSettings.bathPlan,initialSettings.galleryPlan)
   const kitchenWall=floor.walls.find(w=>w.openings.some(o=>o.id==='e04-kitchen'))!
   const kitchenWindow=kitchenWall.openings.find(o=>o.id==='e04-kitchen')!
   const startZ=house.z+kitchenWall.z+kitchenWindow.start
   // Approximate clear glazing: conservatively inset 7cm around opening.
   // Standing positions near the island (x=5.0) and sink (x=5.88) plus
   // three lateral positions in the kitchen; shoot rays to actual leaves.
   for(const eyeX of [5.0,5.88])for(const offset of [-.5,0,.5]){
     const eye=new T.Vector3(house.x+eyeX,1.65,startZ+kitchenWindow.width/2+offset)
     let seen=0,total=0
     for(let j=0;j<20;j++)for(let i=0;i<60;i++){
       const point=new T.Vector3(house.x+house.width,kitchenWindow.sill+.07+(kitchenWindow.height-.14)*(j+.5)/20,startZ+.07+(kitchenWindow.width-.14)*(i+.5)/60)
       if(new T.Raycaster(eye,point.sub(eye).normalize(),0,8).intersectObjects(specimenMeshes,true).length)seen++
       total++
     }
     expect(seen/total).toBeGreaterThan(eyeX===5.0?.075:.055)
   }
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
},30_000)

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

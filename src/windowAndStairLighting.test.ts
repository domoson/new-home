import {beforeAll,expect,test,vi} from 'vitest'
import * as THREE from 'three'
import {clearRasterGlazing,setGlazingDaylight} from './windowGlazing'
import {createIndirectLighting} from './indirectLighting'
import {buildScene} from './scene'
import {roomDaylight} from './roomDaylight'
import {elevations,makeFloor,stairSolids,storeyRise,housePlacement,roofOuterElevation,house} from './model'
import {ceilingBeams,timberCeilingLevels} from './interiorCeiling'
import {initialSettings as s} from './context'

beforeAll(()=>{
 const grad={addColorStop(){}}
 const context=new Proxy({}, {get:(_,p)=>p==='createLinearGradient'||p==='createRadialGradient'?()=>grad:p==='createImageData'?(w:number,h:number)=>({data:new Uint8ClampedArray(w*h*4)}):p==='getImageData'?()=>({data:new Uint8ClampedArray(4)}):()=>{}})
 vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>context})})
})

test('closed glass transmits at least 90% through window and safety pane in daylight; only outdoor darkness at night',()=>{
 const window=clearRasterGlazing(),guard=clearRasterGlazing(true)
 for(const pane of [window,guard]){
  expect(pane).toBeInstanceOf(THREE.MeshBasicMaterial);expect(pane.side).toBe(THREE.FrontSide);expect(pane.transparent).toBe(true);expect(pane.depthWrite).toBe(false)
 }
 setGlazingDaylight(window,1);setGlazingDaylight(guard,1,true)
 expect((1-window.opacity)*(1-guard.opacity)).toBeGreaterThan(.9)
 setGlazingDaylight(window,0);setGlazingDaylight(guard,0,true)
 expect(window.opacity).toBeLessThan(.02);expect(guard.opacity).toBeLessThan(.015)
 expect(window.color.r).toBeLessThan(.07)
})

test('borrowed daylight covers all real stair treads between floors, without lighting roof or exterior',()=>{
 const rig=createIndirectLighting(['EG','OG','DG'],[],new THREE.Matrix4(),'east',s.windows,s.bathPlan,true,s.galleryPlan)
 for(const id of ['EG','OG'] as const){
  const source=roomDaylight(id,'east',s.windows,s.bathPlan,true,s.galleryPlan).find(r=>r.id===`${id}-stairs`)!
  expect(source.glazing).toBe(0);expect(source.strength).toBeGreaterThanOrEqual(.32)
  const volumes=rig.volumes.filter(v=>v.id===`${id}-stairs`)
  for(const tread of stairSolids(storeyRise(id),id)){
    const point=new THREE.Vector3(tread.x+tread.width/2,elevations[id]+tread.bottom+tread.height,tread.z+tread.depth/2)
    expect(volumes.some(v=>rig.contains(v,point)),`${id} ${tread.id}`).toBe(true)
  }
 }
 expect(rig.volumes.some(v=>rig.contains(v,new THREE.Vector3(2,roofOuterElevation(4),4)))).toBe(false)
 rig.setDaylight(0);expect(rig.uniforms.roomDaylightLevel.value).toBe(0)
})

test('actual bathroom band, fixed, operable and roof glass render as clear panes; profile split respects inner and outer color',()=>{
 const scene=buildScene('EG',true,true,true,false,true,{east:false},{east:s.windows,bathPlan:s.bathPlan,galleryPlan:s.galleryPlan},'shell',true)
 try {
  const bath=scene.group.getObjectByName('OG-o02-bath-fixed-1') as THREE.Mesh
  expect(bath).toBeDefined();const material=bath.material as THREE.MeshBasicMaterial
  const hall=scene.group.getObjectByName('EG-e03-hall-fixed-fixed-0') as THREE.Mesh
  expect(hall.material).toBe(material)
  for(const mesh of [bath,hall,scene.doors.find(d=>d.id==='OG-o02-bath')!.object]){
   expect(mesh.material).toBe(material);expect(mesh.castShadow).toBe(false);expect(mesh.receiveShadow).toBe(false);expect(mesh.userData.glazing).toBe(true)
  }
  scene.setRaffstores(0,30);scene.group.updateMatrixWorld(true)
  // In the actual north wall, the hall/bath aperture is not blocked by a
  // solid wall, cover or blind. The ray only hits the clear pane.
  for(const pane of [bath,hall]) {
   const centre=new THREE.Box3().setFromObject(pane).getCenter(new THREE.Vector3())
   const ray=new THREE.Raycaster(centre.clone().add(new THREE.Vector3(0,0,.26)),new THREE.Vector3(0,0,-1),0,.55)
   const hits=ray.intersectObject(scene.group,true).filter(h=>{let parent:THREE.Object3D|null=h.object;while(parent){if(!parent.visible)return false;parent=parent.parent}return true})
   expect(hits.some(h=>h.object===pane)).toBe(true)
   expect(hits.every(h=>{const mesh=h.object as THREE.Mesh;return (Array.isArray(mesh.material)?mesh.material:[mesh.material]).every(m=>m.transparent)})).toBe(true)
  }
  scene.setDaylight(1);expect(material.opacity).toBeCloseTo(.055);scene.setDaylight(0);expect(material.opacity).toBeCloseTo(.018)
  let frame:THREE.Mesh|undefined;scene.group.traverse(o=>{if(!frame&&o instanceof THREE.Mesh&&o.userData.windowFrame==='OG-o02-bath')frame=o});expect(frame).toBeDefined()
  expect(frame!.geometry.groups).toHaveLength(2)
  const ms=frame!.material as THREE.MeshStandardMaterial[]
  expect(ms[4].color.getHexString()).toBe(s.frameInside.slice(1));expect(ms[5].color.getHexString()).toBe(s.frame.slice(1))
  expect(ms[4].customProgramCacheKey()).toContain('inset');expect(ms[5].customProgramCacheKey()).not.toContain('room-bounce')
 }finally{scene.dispose()}
},30000)

test('entry recess walls reach the lining between joists only, without overlap or obstruction',()=>{
 const scene=buildScene('EG',true,true,true,false,true,{east:false},{east:s.windows,bathPlan:s.bathPlan,galleryPlan:s.galleryPlan},'shell',true)
 const levels=timberCeilingLevels('EG')!,floor=makeFloor('EG','east',s.windows,true,s.bathPlan,s.galleryPlan)
 const cap:THREE.Mesh[]=[];scene.group.traverse(o=>{if(o instanceof THREE.Mesh&&/^EG-entry-recess-(back|south)-(under-joist-cap|between-joist-infill)$/.test(o.name))cap.push(o)})
 try {
  expect(cap.length).toBeGreaterThan(3)
  const group=scene.group.getObjectByName('east-exposed-timber-ceilings')!
  scene.setInteriorCeiling('beams','plaster');expect(group.visible).toBe(true)
  scene.group.updateMatrixWorld(true)
  const overlap=(a:THREE.Box3,b:THREE.Box3)=>Math.max(0,Math.min(a.max.x,b.max.x)-Math.max(a.min.x,b.min.x))*Math.max(0,Math.min(a.max.z,b.max.z)-Math.max(a.min.z,b.min.z))*Math.max(0,Math.min(a.max.y,b.max.y)-Math.max(a.min.y,b.min.y))
  const bounds=cap.map(m=>new THREE.Box3().setFromObject(m))
  for(const [i,b] of bounds.entries()){
    expect(cap[i].visible).toBe(true);expect(b.min.y).toBeGreaterThanOrEqual(levels.plaster-.0001);expect(b.max.y).toBeLessThanOrEqual(levels.bay+.0001)
    expect(b.min.z-housePlacement.z).toBeGreaterThanOrEqual(house.north-.0001)
    for(const beam of ceilingBeams('EG')){
     const volume=new THREE.Box3(new THREE.Vector3(beam.x+housePlacement.x,beam.bottom,beam.z+housePlacement.z),new THREE.Vector3(beam.x+beam.width+housePlacement.x,beam.top,beam.z+beam.depth+housePlacement.z))
     expect(overlap(b,volume)).toBeLessThan(1e-8)
    }
  }
  for(let i=0;i<bounds.length;i++)for(let j=i+1;j<bounds.length;j++)expect(overlap(bounds[i],bounds[j])).toBeLessThan(1e-8)
  for(const wall of floor.walls.filter(w=>w.id.startsWith('entry-recess-'))) {
    const expected=Math.max(0,Math.min(wall.z+wall.depth,house.south)-Math.max(wall.z,house.north))*wall.width
    const volume=cap.filter(m=>m.name.includes(wall.id)&&m.name.endsWith('under-joist-cap')).map(m=>new THREE.Box3().setFromObject(m)).reduce((sum,b)=>sum+(b.max.x-b.min.x)*(b.max.z-b.min.z),0)
    expect(volume).toBeCloseTo(expected,5)
  }
  scene.setInteriorCeiling('plaster','plaster');expect(group.visible).toBe(false)
 }finally{scene.dispose()}
},30000)

// Load the real URL-selected floorplans rather than only testing the default.
test.each(['sitznische','sitznische2'])('recess cap is present on the real %s variant and switches with the ceiling',async(variant)=>{
 vi.stubGlobal('location',{search:`?variante=${variant}`});vi.resetModules()
 const [{buildScene},{initialSettings},{seatNicheVariantId}]=await Promise.all([import('./scene'),import('./context'),import('./seatNicheStudy')])
 expect(seatNicheVariantId).toBe(variant)
 const scene=buildScene('EG',true,true,true,false,true,{east:false},{east:initialSettings.windows,bathPlan:initialSettings.bathPlan,galleryPlan:initialSettings.galleryPlan},'shell',true)
 try {
  const caps:THREE.Object3D[]=[];scene.group.traverse(o=>{if(/^EG-entry-recess-(back|south)-between-joist-infill$/.test(o.name))caps.push(o)})
  expect(caps.length).toBeGreaterThan(2)
  // Shoot along the slab mid-plane. No plaster should be visible inside
  // continuous parquet, but both returns of the stair cutout must remain.
  scene.group.updateMatrixWorld(true)
  for(const id of ['OG','DG'] as const){
    const slabs=scene.group.getObjectByName('house-east')!.children.filter(o=>o.name===id+'-slab')
    expect(slabs.length).toBeGreaterThan(1)
    const firstEdge=(x:number,z:number,dx:number,dz:number)=>{
      const p=new THREE.Vector3(x+housePlacement.x,elevations[id]-.05,z+housePlacement.z)
      const ray=new THREE.Raycaster(p,new THREE.Vector3(dx,0,dz))
      return ray.intersectObjects(slabs,false)[0]?.distance??Infinity
    }
    expect(firstEdge(4.05,3,0,1)).toBeGreaterThan(4)
    expect(firstEdge(4.05,7,0,-1)).toBeGreaterThan(4)
    expect(firstEdge(1.6,4.3,0,-1)).toBeCloseTo(4.3-3.861,4)
    expect(firstEdge(1.6,4.3,0,1)).toBeCloseTo(4.861-4.3,4)
    expect(firstEdge(1.6,4.3,1,0)).toBeCloseTo((id==='OG'?2.274:2.534)-1.6,4)
  }
  const ceiling=scene.group.getObjectByName('east-exposed-timber-ceilings')!
  scene.setInteriorCeiling('beams','plaster');expect(ceiling.visible).toBe(true);expect(caps.every(c=>c.visible)).toBe(true)
  scene.setInteriorCeiling('plaster','plaster');expect(ceiling.visible).toBe(false)
 }finally{scene.dispose();vi.stubGlobal('location',undefined)}
},60000)

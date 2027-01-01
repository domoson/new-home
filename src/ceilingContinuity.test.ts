import {beforeAll,afterAll,expect,test,vi} from 'vitest'
import * as THREE from 'three'
import {createIndirectLighting} from './indirectLighting'
import {makeFloor,housePlacement,elevations} from './model'
import {initialSettings as s} from './context'
import {timberCeilingLevels} from './interiorCeiling'
import {buildScene} from './scene'

beforeAll(()=>{
 const gradient={addColorStop(){}}
 const context=new Proxy({}, {get:(_,p)=>p==='createLinearGradient'||p==='createRadialGradient'?()=>gradient:p==='createImageData'?(w:number,h:number)=>({data:new Uint8ClampedArray(w*h*4)}):p==='getImageData'?()=>({data:new Uint8ClampedArray(4)}):()=>{}})
 vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>context})})
})
afterAll(()=>vi.unstubAllGlobals())

test('ceiling and exposed wall caps have the same continuous room-bounce mask above the entire L-shaped WC and shower screen',()=>{
 for(const bathPlan of ['quer','ost'] as const){
  const floor=makeFloor('OG','east',s.windows,true,bathPlan,s.galleryPlan),rig=createIndirectLighting(['OG'],[],new THREE.Matrix4(),'east',s.windows,bathPlan,true,s.galleryPlan)
  const room=rig.volumes.filter(v=>v.id==='OG-bath'), ceiling=timberCeilingLevels('OG')!.plaster
  for(const wall of floor.walls.filter(w=>w.id.startsWith('og_bath_')&&w.height!==undefined&&w.height<floor.height)){
   for(let i=0;i<=10;i++)for(let j=0;j<=10;j++)for(const y of [elevations.OG+wall.height!,ceiling-.001,ceiling]){const p=new THREE.Vector3(wall.x+wall.width*i/10,y,wall.z+wall.depth*j/10);expect(room.some(v=>rig.contains(v,p)),`${bathPlan} ${wall.id} ${p.toArray()}`).toBe(true)}
  }
  const src=room[0].daylight
  for(const v of room){expect(v.daylight).toEqual(src);expect(v.roomArea).toBeCloseTo(floor.rooms.find(r=>r.id==='bath')!.parts.reduce((sum,p)=>sum+p.width*p.depth,0))}
  // No spill to outdoors, exterior shell, closed neighbouring rooms or roof.
  for(const p of [new THREE.Vector3(7.21,ceiling,1),new THREE.Vector3(5,ceiling,-.04),new THREE.Vector3(4.5,ceiling,4.0)])expect(room.some(v=>rig.contains(v,p))).toBe(false)
 }
})

test('actual OG plaster ceiling is a continuous flat white surface above both half-height walls, without overlay geometry',()=>{
 const floor=makeFloor('OG','east',s.windows,true,'quer',s.galleryPlan),rig=createIndirectLighting(['OG'],[],new THREE.Matrix4(),'east',s.windows,'quer',true,s.galleryPlan)
 const scene=buildScene('OG',true,true,true,false,true,{east:false},{east:s.windows,bathPlan:'quer',galleryPlan:s.galleryPlan},'shell',true)
 try {
  scene.setInteriorCeiling('beams','plaster');scene.group.updateMatrixWorld(true)
  const ceiling=timberCeilingLevels('OG')!.plaster,room=rig.volumes.filter(v=>v.id==='OG-bath')
  const ray=new THREE.Raycaster(),direction=new THREE.Vector3(0,1,0),meshes:THREE.Mesh[]=[]
  const surfaces:THREE.Mesh[]=[]
  scene.group.traverseVisible(o=>{if(o instanceof THREE.Mesh){if(o.name==='DG-plaster-infill')surfaces.push(o);if(o.name.startsWith('DG-plaster-infill')||o.name==='OG-wall-ceiling-cap'||o.name==='DG-ceiling-perimeter'||o.name==='DG-slab')meshes.push(o)}})
  expect(surfaces.length).toBeGreaterThan(0)
  for(const w of floor.walls.filter(w=>['og_bath_privacy','og_bath_cistern','og_bath_shower_screen'].includes(w.id))){
   const cap=scene.group.getObjectByName('OG-wall-'+w.id) as THREE.Mesh
   const capBox=new THREE.Box3().setFromObject(cap)
   expect(capBox.max.y-floor.elevation).toBeCloseTo(w.height!)
   expect((cap.material as THREE.Material).transparent).toBe(false)
   for(let i=1;i<=9;i++)for(let j=1;j<=9;j++){
    const x=w.x+w.width*i/10,z=w.z+w.depth*j/10;ray.set(new THREE.Vector3(x+housePlacement.x,ceiling-.10,z+housePlacement.z),direction)
    const hit=ray.intersectObjects(meshes,false)[0];expect(hit,`${w.id} no ceiling`).toBeDefined();expect(hit.object.name).toBe('DG-plaster-infill');expect(hit.point.y).toBeCloseTo(ceiling,5)
    expect((hit.object as THREE.Mesh).material).toBe(surfaces[0].material)
    expect(room.some(v=>rig.contains(v,new THREE.Vector3(x,hit.point.y,z)))).toBe(true)
   }
  }
 }finally{scene.dispose()}
},30000)

test('other half-height wall tops have room-mask coverage in the existing five selectable designs and outdoor clipping stays intact',async()=>{
 try {for(const variant of ['', 'sitznische','sitznische2','architekt','architekt2']){
  vi.resetModules();vi.stubGlobal('location',{search:'?variante='+variant});
  const {createIndirectLighting}=await import('./indirectLighting'),{makeFloor,roofOuterElevation,roofInnerElevation}=await import('./model'),{initialSettings:s}=await import('./context');
  const rig=createIndirectLighting(['EG','OG','DG'],[],new THREE.Matrix4(),'east',s.windows,s.bathPlan,true,s.galleryPlan)
  let originalVolumeCount=0
  for(const id of ['EG','OG','DG'] as const){
    const f=makeFloor(id,'east',s.windows,true,s.bathPlan,s.galleryPlan)
    originalVolumeCount+=f.rooms.reduce((n,r)=>n+r.parts.length,1)
    for(const w of f.walls.filter(w=>w.height!==undefined&&w.height!<f.height)){
      const x=w.x+w.width/2,z=w.z+w.depth/2,y=f.elevation+w.height!
      if(id==='DG'&&y>roofInnerElevation(z))continue
      expect(rig.volumes.some(v=>v.floor===id&&rig.contains(v,new THREE.Vector3(x,y,z))),`${variant}:${id}/${w.id}`).toBe(true)
    }
  }
  expect(rig.volumes.length,variant+' / volume budget').toBeLessThanOrEqual(originalVolumeCount)
  expect(rig.volumes.some(v=>rig.contains(v,new THREE.Vector3(3,roofOuterElevation(4),4)))).toBe(false)
 }}finally{vi.unstubAllGlobals()}
},60000)

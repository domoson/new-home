import {beforeAll,expect,test,vi} from 'vitest'
import * as THREE from 'three'
import {roofWindowsFor,roofPanels,roofInnerElevation,roofOuterElevation,housePlacement,roofWindows,area} from './model'
import {solarPanelsFor,roofZ,solarKwFor} from './solarRoof'
import {skylightRafters,skylightRafterProjection} from './skylightRafter'
import {buildScene} from './scene'
import {initialSettings} from './context'
import type {Rect} from './model'
const overlaps=(a:Rect,b:Rect)=>Math.max(0,Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.z+a.depth,b.z+b.depth)-Math.max(a.z,b.z))

beforeAll(()=>{
 const grad={addColorStop(){}}
 const context=new Proxy({}, {get:(_,p)=>p==='createLinearGradient'||p==='createRadialGradient'?()=>grad:p==='createImageData'?(w:number,h:number)=>({data:new Uint8ClampedArray(w*h*4)}):p==='getImageData'?()=>({data:new Uint8ClampedArray(4)}):()=>{}})
 vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>context})})
})

test('120 mm finished rafter is fully supported by the actual roof strip between two unchanged 94×140 cm windows',()=>{
 for(const plan of ['quer','ost'] as const){
  const windows=roofWindowsFor(plan),rafters=skylightRafters(windows)
  expect(rafters).toHaveLength(1)
  const r=rafters[0]
  expect(r.left).toBe('DG-north-skylight');expect(r.right).toBe('DG-north-skylight-pair');expect(r.bounds.width).toBeCloseTo(.12)
  expect(r.bounds.x).toBeCloseTo(1.79);expect(r.bounds.z).toBeCloseTo(1.75)
  expect(r.bounds.depth).toBeCloseTo(windows[0].depth)
  expect(windows.slice(0,2).every(w=>w.width===.94&&w.length===1.40&&overlaps(r.bounds,w)<1e-8)).toBe(true)
  expect(roofPanels(windows).reduce((sum,p)=>sum+overlaps(p,r.bounds),0)).toBeCloseTo(area([r.bounds]),8)
  for(const z of [r.bounds.z,r.bounds.z+r.bounds.depth]){
   const i=z===r.bounds.z?0:1;expect(r.top[i]).toBeCloseTo(roofInnerElevation(z));expect(r.top[i]-r.bottom[i]).toBeCloseTo(skylightRafterProjection);expect(r.top[i]).toBeLessThan(roofOuterElevation(z))
  }
  expect(solarPanelsFor(plan)).toHaveLength(25);expect(solarKwFor(plan)).toBeCloseTo(11.5)
  for(const p of solarPanelsFor(plan)){
    const a=roofZ(p.side,p.t),b=roofZ(p.side,p.t+p.length),bounds={x:p.x,z:Math.min(a,b),width:p.width,depth:Math.abs(a-b)}
    expect(overlaps(bounds,r.bounds)).toBeLessThan(1e-8)
  }
 }
 expect(skylightRafters(roofWindows)).toEqual([])
})

test('real room scene renders plaster boxing 60 mm below inner roof, two actual transparent moving panes remain independent',()=>{
 const s=initialSettings,scene=buildScene('DG',true,true,true,false,true,{east:false},{east:s.windows,bathPlan:s.bathPlan,galleryPlan:s.galleryPlan},'shell',true)
 try {
  const r=skylightRafters(roofWindowsFor(s.bathPlan))[0],mesh=scene.group.getObjectByName(r.id) as THREE.Mesh
  expect(mesh).toBeDefined();scene.group.updateMatrixWorld(true)
  const bounds=new THREE.Box3().setFromObject(mesh); expect(bounds.max.x-bounds.min.x).toBeCloseTo(.12);expect(bounds.min.y).toBeCloseTo(r.bottom[0]);expect(bounds.max.y).toBeCloseTo(r.top[1])
  expect(mesh.geometry.groups).toEqual([{start:0,count:6,materialIndex:0},{start:12,count:24,materialIndex:0}])
  const m=(mesh.material as THREE.MeshStandardMaterial[])[0];expect(m.color.getHexString()).toBe('ffffff');expect(m.map).toBeNull()
  const x=r.bounds.x+r.bounds.width/2,z=r.bounds.z+r.bounds.depth/2
  const origin=new THREE.Vector3(x+housePlacement.x,roofInnerElevation(z)-.40,z+housePlacement.z)
  const hits=new THREE.Raycaster(origin,new THREE.Vector3(0,1,0),0,1).intersectObject(mesh)
  expect(hits[0].distance).toBeCloseTo(.40-skylightRafterProjection,5)
  for(const id of [r.left,r.right]){
   const d=scene.doors.find(d=>d.id===id)!
   expect(d).toBeDefined();expect(d.object.userData.glazing).toBe(true)
   scene.setOpening(id,1);const opened=new THREE.Box3().setFromObject(d.pivot)
   expect(id===r.left?opened.max.x<=bounds.min.x+.0001:opened.min.x>=bounds.max.x-.0001).toBe(true)
   scene.setOpening(id,0)
  }
  scene.setInteriorCeiling('beams','plaster');expect(mesh.visible).toBe(true)
 }finally{scene.dispose()}
},30000)

test.each(['sitznische','sitznische2'])('real %s URL also keeps the roof-window support and 25 PV modules',async variant=>{
 vi.stubGlobal('location',{search:`?variante=${variant}`});vi.resetModules()
 const [{buildScene},{initialSettings},{seatNicheVariantId}]=await Promise.all([import('./scene'),import('./context'),import('./seatNicheStudy')])
 expect(seatNicheVariantId).toBe(variant)
 const scene=buildScene('DG',true,true,true,false,true,{east:false},{east:initialSettings.windows,bathPlan:initialSettings.bathPlan,galleryPlan:initialSettings.galleryPlan},'shell',true)
 try {
  expect(scene.group.getObjectByName('DG-north-skylight-central-rafter')).toBeDefined()
  expect(scene.doors.some(d=>d.id==='DG-north-skylight-pair')).toBe(true)
  const solar=scene.group.getObjectByName('solar-module-black-frames') as THREE.InstancedMesh
  expect(solar.count).toBe(25)
 }finally{scene.dispose();vi.stubGlobal('location',undefined)}
},60000)

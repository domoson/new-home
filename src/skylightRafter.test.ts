import {beforeAll,expect,test,vi} from 'vitest'
import * as THREE from 'three'
import {roofWindowsFor,roofPanels,roofInnerElevation,roofOuterElevation,housePlacement,roofWindows,area,roofEdgeDetail} from './model'
import {solarPanelsFor,roofZ,solarKwFor} from './solarRoof'
import {pairedRoofOpenings} from './skylightRafter'
import {buildScene} from './scene'
import {initialSettings} from './context'
import type {Rect} from './model'
const overlaps=(a:Rect,b:Rect)=>Math.max(0,Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.z+a.depth,b.z+b.depth)-Math.max(a.z,b.z))

beforeAll(()=>{
 const grad={addColorStop(){}}
 const context=new Proxy({}, {get:(_,p)=>p==='createLinearGradient'||p==='createRadialGradient'?()=>grad:p==='createImageData'?(w:number,h:number)=>({data:new Uint8ClampedArray(w*h*4)}):p==='getImageData'?()=>({data:new Uint8ClampedArray(4)}):()=>{}})
 vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>context})})
})

test('two 94×140 cm windows share a single inner opening while the exterior 120 mm gap and PV remain unchanged',()=>{
 for(const plan of ['quer','ost'] as const){
  const windows=roofWindowsFor(plan),pairs=pairedRoofOpenings(windows);expect(pairs).toHaveLength(1)
  const p=pairs[0]
  expect(p.left.id).toBe('DG-north-skylight');expect(p.right.id).toBe('DG-north-skylight-pair');expect(p.gap.width).toBeCloseTo(.12)
  expect(p.gap.x).toBeCloseTo(1.79);expect(p.gap.z).toBeCloseTo(1.75);expect(p.bounds.width).toBeCloseTo(2)
  expect(windows.slice(0,2).every(w=>w.width===.94&&w.length===1.40&&overlaps(p.gap,w)<1e-8)).toBe(true)
  expect(roofPanels(windows).reduce((sum,r)=>sum+overlaps(r,p.gap),0)).toBeCloseTo(area([p.gap]),8)
  expect(solarPanelsFor(plan)).toHaveLength(25);expect(solarKwFor(plan)).toBeCloseTo(11.5)
  for(const panel of solarPanelsFor(plan)){
    const a=roofZ(panel.side,panel.t),b=roofZ(panel.side,panel.t+panel.length),bounds={x:panel.x,z:Math.min(a,b),width:panel.width,depth:Math.abs(a-b)}
    expect(overlaps(bounds,p.gap)).toBeLessThan(1e-8)
  }
 }
 expect(pairedRoofOpenings(roofWindows)).toEqual([])
})

test('real room scene: uninterrupted inner recess, shallow outer connector, separate moving transparent panes',()=>{
 const s=initialSettings,scene=buildScene('DG',true,true,true,false,true,{east:false},{east:s.windows,bathPlan:s.bathPlan,galleryPlan:s.galleryPlan},'shell',true)
 try {
  const p=pairedRoofOpenings(roofWindowsFor(s.bathPlan))[0];scene.group.updateMatrixWorld(true)
  expect(scene.group.getObjectByName('DG-north-skylight-central-rafter')).toBeUndefined()
  const core:THREE.Mesh[]=[],skin:THREE.Mesh[]=[],connector:THREE.Mesh[]=[],header:THREE.Mesh[]=[]
  scene.group.traverse(o=>{if(o instanceof THREE.Mesh){if(o.name==='main-roof-core')core.push(o);if(o.name==='main-roof-panel')skin.push(o);if(o.name==='paired-skylight-shared-cover')connector.push(o);if(o.name==='paired-skylight-shared-header')header.push(o)}})
  expect(connector).toHaveLength(1);expect(header).toHaveLength(0)
  const x=p.gap.x+p.gap.width/2,z=p.gap.z+p.gap.depth/2,origin=new THREE.Vector3(x+housePlacement.x,roofInnerElevation(z)-.40,z+housePlacement.z)
  const ray=new THREE.Raycaster(origin,new THREE.Vector3(0,1,0),0,1.5)
  expect(ray.intersectObjects(core)).toHaveLength(0)
  expect(ray.intersectObjects(skin)[0].distance).toBeCloseTo(.40+roofOuterElevation(z)-roofInnerElevation(z)-roofEdgeDetail.thickness,4)
  expect(ray.intersectObjects(header)).toHaveLength(0)
  for(const m of connector){const bounds=new THREE.Box3().setFromObject(m);expect(bounds.min.y).toBeGreaterThan(roofInnerElevation(p.bounds.z)+.2)}
  for(const w of [p.left,p.right]){
   const d=scene.doors.find(d=>d.id===w.id)!
   expect(d.object.userData.glazing).toBe(true)
   const m=d.object.material as THREE.MeshBasicMaterial;expect(m.transparent).toBe(true);expect(m.opacity).toBeLessThan(.06)
   const centre=d.object.getWorldPosition(new THREE.Vector3()),view=new THREE.Raycaster(centre.clone().add(new THREE.Vector3(0,-.55,0)),new THREE.Vector3(0,1,0),0,1.2)
   expect(view.intersectObjects(core)).toHaveLength(0);expect(view.intersectObject(d.object).length).toBeGreaterThan(0)
   scene.setOpening(w.id,1);const opened=new THREE.Box3().setFromObject(d.pivot)
   expect(w.id===p.left.id?opened.max.x<=p.gap.x+housePlacement.x+.0001:opened.min.x>=p.gap.x+p.gap.width+housePlacement.x-.0001).toBe(true)
   scene.setOpening(w.id,0)
  }
 }finally{scene.dispose()}
},30000)

test.each(['sitznische','sitznische2'])('real %s URL also keeps open shared roof-window recess and 25 PV modules',async variant=>{
 vi.stubGlobal('location',{search:`?variante=${variant}`});vi.resetModules()
 const [{buildScene},{initialSettings},{seatNicheVariantId}]=await Promise.all([import('./scene'),import('./context'),import('./seatNicheStudy')])
 expect(seatNicheVariantId).toBe(variant)
 const scene=buildScene('DG',true,true,true,false,true,{east:false},{east:initialSettings.windows,bathPlan:initialSettings.bathPlan,galleryPlan:initialSettings.galleryPlan},'shell',true)
 try {
  expect(scene.group.getObjectByName('DG-north-skylight-central-rafter')).toBeUndefined()
  expect(scene.group.getObjectByName('paired-skylight-shared-cover')).toBeDefined()
  expect(scene.doors.some(d=>d.id==='DG-north-skylight-pair')).toBe(true)
  const solar=scene.group.getObjectByName('solar-module-black-frames') as THREE.InstancedMesh
  expect(solar.count).toBe(25)
 }finally{scene.dispose();vi.stubGlobal('location',undefined)}
},60000)

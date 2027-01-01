import {beforeAll,expect,test,vi} from 'vitest'
import * as THREE from 'three'
import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import FloorPlan from './FloorPlan'
import {buildScene} from './scene'
import {createIndirectLighting} from './indirectLighting'
import {roomDaylight} from './roomDaylight'
import {roofWindows,roofWindowsFor,roofPanels,makeFloor,housePlacement,roofInnerElevation,roofOuterElevation,stairOpeningPartsFor,area,elevations} from './model'
import {solarRoofWindowsFor,solarPanelsFor,roofAreaGap,solarCount,solarKwFor} from './solarRoof'
import {openingLabels} from './openingDimensions'
import {initialSettings} from './context'
import type {Rect} from './model'
const id='DG-north-stair-skylight'
const overlap=(a:Rect,b:Rect)=>Math.max(0,Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.z+a.depth,b.z+b.depth)-Math.max(a.z,b.z))

beforeAll(()=>{
 const grad={addColorStop(){}}
 const context=new Proxy({}, {get:(_,p)=>p==='createLinearGradient'||p==='createRadialGradient'?()=>grad:p==='createImageData'?(w:number,h:number)=>({data:new Uint8ClampedArray(w*h*4)}):p==='getImageData'?()=>({data:new Uint8ClampedArray(4)}):()=>{}})
 vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>context})})
})

test('new sole 55×98 cm opening sits clear of all walls, mainly over the north stair arm; only north PV row1 column2 is lost',()=>{
 const w=roofWindowsFor('quer').find(w=>w.id===id)!
 expect(w).toBeDefined();expect(w.x).toBeCloseTo(2.04);expect(w.width).toBe(.55);expect(w.length).toBe(.98);expect(w.z).toBeCloseTo(3.968,3)
 const floor=makeFloor('DG','east',initialSettings.windows,true,'quer',initialSettings.galleryPlan)
 for(const wall of floor.walls)expect(overlap(w,wall),wall.id).toBeLessThan(1e-8)
 const overStairs=stairOpeningPartsFor('DG').reduce((n,r)=>n+overlap(w,r),0), hall=floor.rooms.find(r=>r.id==='hall')!
 const overHall=hall.parts.reduce((n,r)=>n+overlap(w,r),0)
 expect(overStairs/area([w])).toBeGreaterThan(.89);expect(overStairs+overHall).toBeCloseTo(area([w]),8)
 expect(roofPanels(roofWindowsFor('quer')).every(p=>overlap(p,w)<1e-8)).toBe(true)
 const roofLight=solarRoofWindowsFor('quer').find(w=>w.id===id)!
 expect(roofLight.t).toBeCloseTo(.64);expect(roofLight.t+roofLight.length).toBeCloseTo(1.62)
 const pv=solarPanelsFor('quer');expect(pv.some(p=>p.id==='PV-north-1-2')).toBe(false);expect(pv.some(p=>p.id==='PV-north-1-1')).toBe(true);expect(pv.some(p=>p.id==='PV-north-1-3')).toBe(true)
 expect(roofAreaGap(pv.find(p=>p.id==='PV-north-1-1')!,roofLight)).toBeCloseTo(.206)
 expect(roofAreaGap(pv.find(p=>p.id==='PV-north-1-3')!,roofLight)).toBeCloseTo(.49)
 for(const plan of ['quer','ost'] as const){expect(solarCount('north',plan)).toBe(10);expect(solarCount('south',plan)).toBe(14);expect(solarKwFor(plan)).toBeCloseTo(11.04)}
 expect(roofWindowsFor()).toBe(roofWindows);expect(roofWindows.some(w=>w.id===id)).toBe(false)
 expect(solarKwFor()).toBeCloseTo(10.58)
 const plan=renderToStaticMarkup(createElement(FloorPlan,{floor,selected:'hall',dimensions:true,showCanopy:false,furnished:true,zoom:1,onZoom:()=>{},onSelect:()=>{}}))
 expect(plan).toContain(`data-roof-window="${id}"`);expect(openingLabels(floor).find(l=>l.id===id)?.size).toBe('55 × 98 cm')
})

test('new rooflight supplies direct DG stair daylight and attenuated borrowed light below, never the exterior',()=>{
 const w=roofWindowsFor('quer').find(w=>w.id===id)!,s=initialSettings
 const centre=new THREE.Vector2(w.x+w.width/2,w.z+w.depth/2),sources=(floor:'EG'|'OG'|'DG')=>roomDaylight(floor,'east',s.windows,'quer',true,s.galleryPlan).find(r=>r.id===`${floor}-stairs`)!
 const dg=sources('DG'),og=sources('OG'),eg=sources('EG')
 expect(dg.glazing).toBeCloseTo(.55*.98);expect(dg.center.distanceTo(centre)).toBeLessThan(1e-8)
 expect(og.glazing).toBe(0);expect(eg.glazing).toBe(0)
 expect(dg.strength).toBeGreaterThan(0.55);expect(og.strength).toBeGreaterThan(.45);expect(eg.strength).toBeGreaterThan(.32)
 expect(roomDaylight('DG','east',s.windows,undefined,true).find(r=>r.id==='DG-stairs')!.glazing).toBe(0)
 const rig=createIndirectLighting(['EG','OG','DG'],[],new THREE.Matrix4(),'east',s.windows,'quer',true,s.galleryPlan)
 expect(rig.volumes.some(v=>rig.contains(v,new THREE.Vector3(centre.x,roofInnerElevation(centre.y)-.04,centre.y)))).toBe(true)
 expect(rig.volumes.some(v=>rig.contains(v,new THREE.Vector3(centre.x,roofOuterElevation(centre.y),centre.y)))).toBe(false)
 expect(rig.volumes.some(v=>rig.contains(v,new THREE.Vector3(-.02,6.8,centre.y)))).toBe(false)
 rig.setDaylight(0);expect(rig.uniforms.roomDaylightLevel.value).toBe(0)
})

test('actual 3D walk has an open roof hole, clear glass, independent opening and no collision from wall/roof/PV',()=>{
 const s=initialSettings,scene=buildScene('DG',true,true,true,false,true,{east:false},{east:s.windows,bathPlan:s.bathPlan,galleryPlan:s.galleryPlan},'shell',true)
 try {
  const w=roofWindowsFor(s.bathPlan).find(w=>w.id===id)!,d=scene.doors.find(d=>d.id===id)!
  expect(d).toBeDefined();expect(d.object.userData.glazing).toBe(true);expect((d.object.material as THREE.MeshBasicMaterial).opacity).toBeLessThan(.06)
  scene.setRaffstores(0,30);scene.group.updateMatrixWorld(true)
  const x=w.x+w.width/2,z=w.z+w.depth/2,ray=new THREE.Raycaster(new THREE.Vector3(x+housePlacement.x,elevations.DG+1.6,z+housePlacement.z),new THREE.Vector3(0,1,0),0,3)
  const targetMeshes:THREE.Mesh[]=[];scene.group.traverse(o=>{if(o instanceof THREE.Mesh&&(o.name==='main-roof-core'||o.name==='main-roof-panel'||o.name.startsWith('DG-wall-')||o.name.startsWith('solar-')||o.name===`${id}-lining`))targetMeshes.push(o)})
  expect(ray.intersectObjects(targetMeshes)).toHaveLength(0)
  expect(ray.intersectObject(d.object).length).toBeGreaterThan(0)
  expect(scene.setOpening(id,1)).toBe(true);expect(d.open).toBe(true)
  const box=new THREE.Box3().setFromObject(d.pivot);expect(box.min.x-housePlacement.x).toBeGreaterThanOrEqual(w.x);expect(box.max.x-housePlacement.x).toBeLessThanOrEqual(w.x+w.width)
  expect(scene.setOpening(id,0)).toBe(true)
  const solar=scene.group.getObjectByName('solar-module-black-frames') as THREE.InstancedMesh
  expect(solar.count).toBe(24)
 }finally{scene.dispose()}
},30000)

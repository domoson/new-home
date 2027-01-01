import {beforeAll,expect,test,vi} from 'vitest'
import * as THREE from 'three'
import {createIndirectLighting} from './indirectLighting'
import {buildScene} from './scene'
import {house,housePlacement,elevations,roofHeight,roofInnerElevation,roofOuterElevation,roofWindowsFor} from './model'
import {initialSettings} from './context'
import {photoRig,photoScene} from './photoScene'
import {solarPanelsFor} from './solarRoof'

beforeAll(()=>{
 const grad={addColorStop(){}}
 const context=new Proxy({}, {get:(_,p)=>p==='createLinearGradient'||p==='createRadialGradient'?()=>grad:p==='createImageData'?(w:number,h:number)=>({data:new Uint8ClampedArray(w*h*4)}):p==='getImageData'?()=>({data:new Uint8ClampedArray(4)}):()=>{}})
 vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>context})})
})

const ridge=(house.north+house.south)/2
const oldMax=elevations.DG+roofHeight(5)+.025
const s=initialSettings

test('regression: arbitrary 5 m bound darkened the upper half metre of attic; all actual ceiling surfaces now enter the room mask',()=>{
 const rig=createIndirectLighting(['EG','OG','DG'],[],new THREE.Matrix4(),'east',s.windows,s.bathPlan,true,s.galleryPlan)
 let oldGap=0,checked=0
 const names=new Set<string>()
 for(const v of rig.volumes.filter(v=>v.floor==='DG')){
   const x=(v.min.x+v.max.x)/2
   for(const z of [v.min.z+.04,(v.min.z+v.max.z)/2,v.max.z-.04,...[ridge-.25,ridge-.1,ridge,ridge+.1,ridge+.25].filter(z=>z>v.min.z+.01&&z<v.max.z-.01)]){
     if(z<v.min.z||z>v.max.z)continue
     const point=new THREE.Vector3(x,roofInnerElevation(z)-.001,z)
     expect(rig.contains(v,point),`${v.id} ${z}`).toBe(true)
     expect(rig.contains(v,new THREE.Vector3(x,roofOuterElevation(z),z))).toBe(false)
     expect(rig.contains(v,new THREE.Vector3(x,roofInnerElevation(z)+.05,z))).toBe(false)
     if(point.y>oldMax){oldGap++;names.add(v.id)}
     checked++
   }
 }
 expect(checked).toBeGreaterThan(10);expect(oldGap).toBeGreaterThan(0)
 expect(names.has('DG-hall')||names.has('DG-stairs')).toBe(true)
 expect(names.has('DG-child-north')||names.has('DG-child-south')).toBe(true)
 expect(roofInnerElevation(ridge)-oldMax).toBeGreaterThan(.17)
})

test('real roof underside has no gap at ridge, same intact plaster faces in WebGL and trace snapshot',()=>{
 const model=buildScene('DG',true,true,true,false,true,{east:false},{east:s.windows,bathPlan:s.bathPlan,galleryPlan:s.galleryPlan},'shell',true)
 try {
  model.group.updateMatrixWorld(true)
  const cores:THREE.Mesh[]=[];model.group.traverse(o=>{if(o instanceof THREE.Mesh&&o.name==='main-roof-core')cores.push(o)})
  expect(cores.length).toBeGreaterThan(6)
  for(const x of [.5,1.1,2.3,3.2,4.5,5.5,6.5])for(const z of [ridge-.25,ridge-.01,ridge,house.depth/2,ridge+.01,ridge+.25]){
   const origin=new THREE.Vector3(x+housePlacement.x,roofInnerElevation(z)-.35,z+housePlacement.z)
   const ray=new THREE.Raycaster(origin,new THREE.Vector3(0,1,0),0,.8),hits=ray.intersectObjects(cores)
   expect(hits.length,`core ray ${x} / ${z}`).toBeGreaterThan(0)
   expect(hits[0].distance).toBeCloseTo(.35,2)
   expect(hits[0].face?.normal.y).toBeLessThan(-.5)
   const m=(hits[0].object as THREE.Mesh).material as THREE.MeshStandardMaterial[]
   expect(m[0].color.getHexString()).toBe('ffffff');expect(m[0].customProgramCacheKey()).toContain('daylight-v9')
  }
  const plaster=(cores[0].material as THREE.MeshStandardMaterial[])[0]
  const shader={uniforms:{},vertexShader:'#include <project_vertex>',fragmentShader:'#include <lights_fragment_end>'}
  plaster.onBeforeCompile(shader as never,{} as THREE.WebGLRenderer)
  const uniforms=shader.uniforms as Record<string,{value:any}>
  const maxes=uniforms.bounceMax.value as THREE.Vector3[]
  expect(maxes.some(p=>p.y>=roofInnerElevation(ridge))).toBe(true)
  model.setDaylight(1);expect(uniforms.roomDaylightLevel.value).toBe(1)
  model.setDaylight(0);expect(uniforms.roomDaylightLevel.value).toBe(0)
  const restore=model.beginPhotoLamps([{floor:'DG',room:'hall',x:3.1,y:8,z:5,lumens:900}]);expect(uniforms.roomLampSources.value.some((v:THREE.Vector4)=>v.w>0)).toBe(true);restore()
  // The pathtracer still receives the actual opaque geometry, not an added
  // false beam or a seam filler. Trace the same central roof from below.
  const root=new THREE.Group(),fixture=photoRig('DG',false)
  for(const core of cores){const clone=new THREE.Mesh(core.geometry,core.material);clone.matrixAutoUpdate=false;clone.matrix.copy(core.matrixWorld);root.add(clone)}
  const snapshot=photoScene([root],fixture)
  try {
   const roofMeshes=snapshot.scene.children.filter(c=>c instanceof THREE.Mesh) as THREE.Mesh[]
   snapshot.scene.updateMatrixWorld(true)
   for(const z of [ridge-.01,ridge,house.depth/2,ridge+.01]){
    const ray=new THREE.Raycaster(new THREE.Vector3(3.2+housePlacement.x,roofInnerElevation(z)-.35,z+housePlacement.z),new THREE.Vector3(0,1,0),0,.8)
    expect(ray.intersectObjects(roofMeshes)[0].distance).toBeCloseTo(.35,2)
   }
  }finally{snapshot.dispose();fixture.dispose()}
  expect(roofWindowsFor(s.bathPlan)).toHaveLength(3);expect(solarPanelsFor(s.bathPlan)).toHaveLength(25)
 }finally{model.dispose()}
},30000)

test.each(['sitznische','sitznische2'])('real %s URL also keeps ceiling masks continuous and the restored roof layout intact',async variant=>{
 vi.stubGlobal('location',{search:`?variante=${variant}`});vi.resetModules()
 const [{createIndirectLighting},{initialSettings},{seatNicheVariantId},{roofWindowsFor,roofInnerElevation}]=await Promise.all([import('./indirectLighting'),import('./context'),import('./seatNicheStudy'),import('./model')])
 expect(seatNicheVariantId).toBe(variant)
 const rig=createIndirectLighting(['DG'],[],new THREE.Matrix4(),'east',initialSettings.windows,initialSettings.bathPlan,true,initialSettings.galleryPlan)
 const point=new THREE.Vector3(3.2,roofInnerElevation(ridge)-.001,ridge)
 expect(rig.volumes.some(v=>rig.contains(v,point))).toBe(true)
 expect(roofWindowsFor(initialSettings.bathPlan).some(w=>w.id==='DG-north-stair-skylight')).toBe(false)
 vi.stubGlobal('location',undefined)
},30000)

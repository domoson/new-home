import {beforeAll,expect,test,vi} from 'vitest'
import * as THREE from 'three'
import { createIndirectLighting, insideIndoorBounce } from './indirectLighting'
import { area, atticRidgeHeight, elevations, floorSlabs, makeFloor, roofInnerElevation, roofOuterElevation, roofPanels, roofWindowsFor, wallSolids } from './model'
import { initialSettings as s } from './context'
import { solarPanelsFor,roofZ } from './solarRoof'
import { applySeatNiche } from './seatNicheStudy'
import { stairCeilingReturns } from './interiorCeiling'
import { skirtingRuns,tiledRooms,tileThresholds } from './interiorSurfaces'
import { buildScene } from './scene'
import { disjointRectangles } from './geometry'
import type { Rect } from './model'

const overlap=(a:Rect,b:Rect)=>Math.max(0,Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.z+a.depth,b.z+b.depth)-Math.max(a.z,b.z))
const disjoint=(parts:Rect[])=>{for(let i=0;i<parts.length;i++)for(let j=i+1;j<parts.length;j++)expect(overlap(parts[i],parts[j])).toBeLessThan(1e-8)}

test('clip indoor daylight at the actual sloped DG ceiling, not the ridge-height room box',()=>{
 const model=createIndirectLighting(['EG','OG','DG'],[],new THREE.Matrix4(),'east',s.windows,s.bathPlan,true,s.galleryPlan)
 const oldLeaks:THREE.Vector3[]=[]
 for(const panel of solarPanelsFor(s.bathPlan)){
  const z=roofZ(panel.side,panel.t+panel.length/2),x=panel.x+panel.width/2
  for(const height of [roofOuterElevation(z),roofOuterElevation(z)+.07]){
   const point=new THREE.Vector3(x,height,z)
   const original=model.volumes.some(v=>new THREE.Box3(v.min,v.max).containsPoint(point))
   if(original)oldLeaks.push(point)
   expect(model.volumes.some(v=>model.contains(v,point))).toBe(false)
  }
 }
 expect(oldLeaks.length).toBeGreaterThan(0)
 const z=2.15,x=4.2
 const below=new THREE.Vector3(x,roofInnerElevation(z)-.02,z)
 expect(model.volumes.some(v=>model.contains(v,below))).toBe(true)
 // Even if a rectangular EG mask overlaps the outside entrance, reject
 // points on its exposed paving and soffit. Indoor samples remain.
 const recess=makeFloor('EG','east',s.windows,true,s.bathPlan).entryRecess!
 const volume={floor:'EG' as const,min:new THREE.Vector3(0,0,0),max:new THREE.Vector3(8,3,11)}
 expect(insideIndoorBounce(new THREE.Vector3(recess.x+.1,.02,recess.z+.8),volume,recess)).toBe(false)
 expect(insideIndoorBounce(new THREE.Vector3(recess.x+.1,2.59,recess.z+.8),volume,recess)).toBe(false)
 expect(insideIndoorBounce(new THREE.Vector3(5.5,1.3,1),volume,recess)).toBe(true)
})

test('glsl declarations agree with the exact clipping uniforms and exterior materials remain entirely unmodified',()=>{
 const indoor=new THREE.MeshStandardMaterial(),outside=new THREE.MeshStandardMaterial()
 const plain=outside.customProgramCacheKey()
 const rig=createIndirectLighting(['DG'],[indoor,outside],new THREE.Matrix4(),'east',s.windows,s.bathPlan,false,s.galleryPlan,new Set([outside]))
 const shader={uniforms:{},vertexShader:'#include <project_vertex>',fragmentShader:'#include <lights_fragment_end>'}
 indoor.onBeforeCompile(shader as never,{} as THREE.WebGLRenderer)
 expect(shader.fragmentShader).toContain('uniform float bounceFloor['+rig.volumes.length+']')
 expect(shader.fragmentShader).toContain('uniform vec4 bounceRoof')
 expect(shader.fragmentShader).toContain('uniform vec4 bounceRecess')
 expect(shader.fragmentShader).toContain('volumeMask * roomDaylightSources')
 expect(shader.uniforms).toHaveProperty('bounceRoof')
 expect(outside.customProgramCacheKey()).toBe(plain)
 expect(indoor.customProgramCacheKey()).toContain('daylight-v9')
 indoor.dispose();outside.dispose()
})

test.each([false,true])('structural walls, floor finishes and corner trims have no positive coplanar overlap (Sitznische=%s)',niche=>{
 for(const id of ['EG','OG','DG'] as const){
  const floor=makeFloor(id,'east',s.windows,true,s.bathPlan,s.galleryPlan)
  if(niche)applySeatNiche(floor)
  const walls=floor.walls.flatMap(w=>wallSolids(w,id==='DG'?atticRidgeHeight:floor.height))
  for(let i=0;i<walls.length;i++)for(let j=i+1;j<walls.length;j++){
    const a=walls[i],b=walls[j]
    const height=Math.min(a.bottom+a.height,b.bottom+b.height)-Math.max(a.bottom,b.bottom)
    if(height>1e-5)expect(overlap(a,b),a.id+' / '+b.id).toBeLessThan(1e-8)
  }
  disjoint(floorSlabs(id))
  disjoint([...floor.rooms.filter(r=>tiledRooms.has(r.id)).flatMap(r=>r.tileParts??r.parts),...tileThresholds(floor).map(t=>t.tile)])
  disjoint(skirtingRuns(floor))
 }
 disjoint(stairCeilingReturns('OG'));disjoint(stairCeilingReturns('DG'))
 disjoint(roofPanels(roofWindowsFor(s.bathPlan)))
 expect(area(disjointRectangles([{x:0,z:0,width:1,depth:.1},{x:.9,z:0,width:.1,depth:1}]))).toBeCloseTo(.19)
})

beforeAll(()=>{
 const gradient={addColorStop(){}}
 const context=new Proxy({}, {get:(_,p)=>p==='createLinearGradient'||p==='createRadialGradient'?()=>gradient:p==='createImageData'?(w:number,h:number)=>({data:new Uint8ClampedArray(w*h*4)}):p==='getImageData'?()=>({data:new Uint8ClampedArray(4)}):()=>{}})
 vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>context})})
})

test('actual north and south roof, modules, facade and recess keep a uniform exterior shader; rooms keep indoor daylight',()=>{
 const scene=buildScene('EG',true,true,true,false,true,{east:s.entryCanopy,west:s.west.entryCanopy},{east:s.windows,west:s.west.windows,bathPlan:s.bathPlan,galleryPlan:s.galleryPlan},'shell',true)
 try{
  for(const name of ['main-roof-panel','roof-tile-courses','solar-module-black-frames','solar-glass-north','solar-glass-south','entry-recess-soffit','EG-wall-entry-recess-back']){
    const mesh=scene.group.getObjectByName(name) as THREE.Mesh
    expect(mesh,name).toBeDefined()
    // A split opening wall uses material groups 0=interior plaster,
    // 1=outside finish, 2=roomward reveal. Verify the outside material
    // separately rather than relying on the old six-box-face indices.
    const ms=Array.isArray(mesh.material)?mesh.material:[mesh.material]
    const exterior=name==='EG-wall-entry-recess-back'?[ms[1]]:ms
    expect(exterior.every(m=>!m.customProgramCacheKey().includes('room-bounce')),name).toBe(true)
  }
  const wall=scene.group.getObjectByName('EG-wall-entry-recess-back') as THREE.Mesh
  const finishes=wall.material as THREE.Material[]
  expect(finishes).toHaveLength(3)
  expect(finishes[0].customProgramCacheKey()).toContain('room-bounce')
  expect(finishes[1].customProgramCacheKey()).not.toContain('room-bounce')
  expect(finishes[2].userData.giWallReveal).toBe(true)
  expect(finishes[2].customProgramCacheKey()).toContain('inset')
  // Roofing and opening geometry remain at their construction levels.
  const mesh=scene.group.getObjectByName('main-roof-panel') as THREE.Mesh
  expect(new THREE.Box3().setFromObject(mesh).min.y).toBeGreaterThan(elevations.DG)
 }finally{scene.dispose()}
},60000)

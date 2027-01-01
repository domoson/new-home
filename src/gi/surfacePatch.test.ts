import {expect,test,vi} from 'vitest'
import {displaySurface,copySurface,blendSurface,packSurface,compactSurfaceDirect} from './surfacePatch'
import type {SurfaceProbeResult,LampSample,Grid,Triangles,LightState} from './probes'
import {createProbeSolver,emptyTriangles} from './probes'
const lamp:LampSample={id:'a',point:[.5,1.3,.5],direction:[0,-1,0],rgb:[1,.8,.6],lumens:800,beam:300,radius:.1,factor:1}
const dummy=(field:number,slot0:number,slot1:number):SurfaceProbeResult=>({width:1,height:1,region:1,field:new Float32Array([field,field,field,0,field,0]),valid:new Uint8Array([1]),lampDirect:new Float32Array([slot0,slot1]),lampCount:2,directLuma:new Float32Array([field*.6]),rays:5,milliseconds:1})
test('surface direct slots are remapped by matching submitted IDs and field transitions interpolate linear moments',()=>{
 const s=displaySurface(dummy(1,.2,.4),[{id:'a'},{id:'b'}],['b','a'])!
 expect(s.direct[0]).toBeCloseTo(.4);expect(s.direct[1]).toBeCloseTo(.2)
 const next=displaySurface(dummy(3,1,1.5),[{id:'a'},{id:'b'}],['b','a'])!
 const weights=new Uint8Array(256).fill(255)
 const frame=blendSurface(copySurface(s),s,next,.5,weights)!
 expect(frame.field[0]).toBe(2);expect(frame.field[4]).toBe(2);expect(frame.direct[0]).toBeCloseTo(.95)
 weights[1]=0
 const masked=blendSurface(frame,s,next,0,weights)!
 expect(masked.field[0]).toBe(3)
 const buffer=new Float32Array(12);packSurface(masked,buffer)
 expect(buffer[0]).toBe(3);expect(buffer[7]).toBe(1.5);expect(buffer[8]).toBe(1)
 compactSurfaceDirect(dummy(2,.8,.4),[{id:'a'},{id:'b'}],['a','b'],frame.direct)
 expect(frame.direct[0]).toBeCloseTo(.8)
 // An optional patch failure fades only its confidence; no main GI reset.
 expect(blendSurface(copySurface(next),next,undefined,.5,new Uint8Array(256).fill(255))?.valid[0]).toBe(.5)
 expect(blendSurface(copySurface(next),next,undefined,1,weights)).toBeUndefined()
})
test('true local opaque blocker removes direct source contribution, without adding light or losing coarse transport',()=>{
 const grid:Grid={origin:[.2,.2,.2],step:.6,dims:[2,2,2],labels:new Uint8Array(8).fill(1)}
 const solver=createProbeSolver(grid,emptyTriangles())
 // Horizontal triangle rectangle over the receiver (e.g. tabletop),
 // local-only geometry absent from the coarse probe layout.
 const extra:Triangles={positions:new Float32Array([.1,.65,.1,.9,.65,.1,.9,.65,.9,.1,.65,.1,.9,.65,.9,.1,.65,.9]),albedo:new Float32Array(6).fill(.5)}
 const p={position:[.5,.25,.5] as [number,number,number],region:1}
 const state:LightState={daylight:0,sunDir:[0,-1,0],sunStrength:0,apertures:[],lamps:[lamp],shades:{},dynamic:emptyTriangles()}
 try{
  const open=solver.solve(state,{points:[p],localOccluders:emptyTriangles(),patch:{width:1,height:1,region:1}})
  const blocked=solver.solve(state,{points:[p],localOccluders:extra,patch:{width:1,height:1,region:1}})
  expect(open.energy).toEqual(blocked.energy)
  expect(open.surfacePatch?.valid[0]).toBe(1)
  expect(blocked.surfacePatch?.field[0]).toBeLessThan(open.surfacePatch!.field[0])
  expect(blocked.surfacePatch?.field[0]).toBeGreaterThan(0)
  expect(open.surfacePatch?.lampDirect[0]).toBeGreaterThan(.1)
  expect(blocked.surfacePatch?.lampDirect[0]).toBe(0)
  const off=solver.solve({...state,lamps:[{...lamp,factor:0}]},{points:[p],localOccluders:extra,patch:{width:1,height:1,region:1}})
  expect(off.surfacePatch?.field.every(v=>v===0)).toBe(true)
 }finally{solver.dispose()}
})
test.each(['','sitznische2'])('production patch bounded and absent when furniture disabled, actual %s',async variant=>{
 vi.stubGlobal('location',{search:variant?'?variante='+variant:''});vi.resetModules()
 const context=new Proxy({}, {get:(_,key)=>key==='createLinearGradient'||key==='createRadialGradient'?()=>({addColorStop(){}}):key==='createImageData'||key==='getImageData'?(w=1,h=1)=>({data:new Uint8ClampedArray(w*h*4)}):()=>{}})
 vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>context})})
 try{
  const {initialSettings:s}=await import('../context')
  const {makeFloor,floorIds}=await import('../model')
  const {buildScene}=await import('../scene')
  const {buildGiLayout}=await import('./realtime')
  const {buildSurfacePatch}=await import('./surfacePatch')
  const model=buildScene('EG',true,true,true,false,true,{}, {east:s.windows,bathPlan:s.bathPlan,galleryPlan:s.galleryPlan},'shell',s.entryRecess)
  try{
   const plans=floorIds.map(id=>makeFloor(id,'east',s.windows,s.entryRecess,s.bathPlan,s.galleryPlan))
   const layout=buildGiLayout(model,s,plans,true,true)
   const p=buildSurfacePatch(model,layout,true,true)!
   expect(p).toBeTruthy();expect(p.width*p.height).toBeLessThanOrEqual(512)
   expect(p.request.localOccluders.positions.length/9).toBeLessThanOrEqual(22000)
   expect(p.region).toBe(layout.domains[0].regions.get('EG-living'))
   expect(buildSurfacePatch(model,layout,true,false)).toBeUndefined()
  }finally{model.dispose()}
 }finally{vi.unstubAllGlobals()}
},60000)

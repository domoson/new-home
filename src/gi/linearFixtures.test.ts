// Independent linear-radiance oracle for grouped physical lights.
import { describe, expect, it, vi } from 'vitest'
import { createProbeSolver, emptyTriangles, gridIndex, GI_MAX_ENERGY } from './probes'
import type { Grid, XYZ, LightState, LampSample, Triangles } from './probes'

type LinearSample={point:XYZ;weight:number;radius:number}
const grid:Grid={origin:[-.8,.2,-.8],step:.4,dims:[5,5,5],labels:new Uint8Array(125).fill(1)}
const points=[-.56,-.28,0,.28,.56].map(x=>[x,2.4,0] as XYZ)
const lamp:LampSample={id:'EG-linear',point:[0,2.4,0],direction:[0,-1,0],rgb:[1,.8,.55],lumens:260,beam:130,radius:.1,factor:1,kind:'linear'}
const samples:LinearSample[]=points.map(point=>({point,weight:1/points.length,radius:.1}))
const grouped={...lamp,samples}
const independent=samples.map((sample,index)=>({...lamp,id:`oracle-${index}`,point:sample.point,radius:sample.radius,lumens:lamp.lumens*sample.weight}))
const state=(lamps:LampSample[],dynamic=emptyTriangles()):LightState=>({daylight:0,sunDir:[0,1,0],sunStrength:0,apertures:[],shades:{},lamps,dynamic})
const decode=(b:number)=>(b/255)**2*GI_MAX_ENERGY
// Quantization bound for one encoded byte, in linear radiance units.
const maxDecodeError=(b:number)=>GI_MAX_ENERGY*((b+.5)**2-b*b)/(255*255)
function barrier():Triangles {
 const p=[.1,.2,-.85,.1,2.3,-.85,.1,2.3,.85,.1,.2,-.85,.1,2.3,.85,.1,.2,.85]
 return {positions:new Float32Array(p),albedo:new Float32Array([.8,.8,.8,.8,.8,.8])}
}

describe('linear emitter owns one physical id and conserves flux',()=>{
 for(const obstructed of [false,true])it(`agrees with independent point-source oracle, obstacle=${obstructed}`,()=>{
  const solver=createProbeSolver(grid,emptyTriangles()),dynamic=obstructed?barrier():emptyTriangles()
  try{
   const oracle=solver.solve(state(independent,dynamic)),actual=solver.solve(state([grouped],dynamic))
   expect(oracle.lampCount).toBe(5);expect(actual.lampCount).toBe(1)
   expect(actual.lampDirect.length).toBe(grid.labels.length)
   for(let i=0;i<grid.labels.length;i++){
    const expected=independent.reduce((sum,_,j)=>sum+decode(oracle.lampDirect[j*grid.labels.length+i]),0)
    const tolerance=independent.reduce((sum,_,j)=>sum+maxDecodeError(oracle.lampDirect[j*grid.labels.length+i]),maxDecodeError(actual.lampDirect[i])+1e-5)
    expect(Math.abs(decode(actual.lampDirect[i])-expected)).toBeLessThanOrEqual(tolerance)
    for(let c=0;c<3;c++){
     expect(Math.abs(actual.energy[i*4+c]-oracle.energy[i*4+c])).toBeLessThanOrEqual(1)
     expect(Math.abs(actual.direction[i*4+c]-oracle.direction[i*4+c])).toBeLessThanOrEqual(1)
    }
   }
   expect(actual.lampDirect.some(v=>v>0)).toBe(true)
   const off=solver.solve(state([{...grouped,factor:0}],dynamic))
   expect(off.lampDirect.every(v=>v===0)).toBe(true)
   expect(off.energy.filter((_,i)=>i%4!==3).every(v=>v===0)).toBe(true)
   if(obstructed){
    // The asymmetric barrier blocks part of the linear lens, never all light
    // merely because the center ray is blocked. Reference receives flux.
    const index=gridIndex(grid,4,0,2)
    expect(actual.lampDirect[index]).toBeGreaterThan(0)
   }
   expect(solver.solve(state([grouped],dynamic)).energy).toEqual(actual.energy)
  }finally{solver.dispose()}
 })
})


it('bounds the aggregate near-field energy once regardless of quadrature count and normalizes weights',()=>{
  const solver=createProbeSolver(grid,emptyTriangles()),bright={...lamp,lumens:12000}
  try{
    const point=solver.solve(state([bright]))
    const coincident={...bright,samples:Array.from({length:5},(_,i)=>({point:bright.point,weight:i+1,radius:bright.radius}))}
    const divided=solver.solve(state([coincident]))
    expect(divided.lampCount).toBe(1)
    expect(divided.lampDirect).toEqual(point.lampDirect)
    expect(divided.energy).toEqual(point.energy)
    expect(divided.direction).toEqual(point.direction)
  }finally{solver.dispose()}
})


it.each(['','sitznische2'])('samples the actual E3.1/Sitznische physical lenses in both halves %s',async variant=>{
  vi.stubGlobal('location',{search:variant?'?variante='+variant:''});vi.resetModules()
  const context=new Proxy({}, {get:(_,key)=>key==='createLinearGradient'||key==='createRadialGradient'?()=>({addColorStop(){}}):key==='createImageData'||key==='getImageData'?(w=1,h=1)=>({data:new Uint8ClampedArray(w*h*4)}):()=>{}})
  vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>context})})
  try{
    const T=await import('three'),{initialSettings}=await import('../context'),{buildScene}=await import('../scene'),{makeFloor,floorIds}=await import('../model')
    const {buildGiLayout,fixtureState,stableLocalLampSelection}=await import('./realtime')
    const s={...initialSettings,lampMode:'on' as const,hour:23,westHouseView:'detailed' as const}
    const model=buildScene('EG',true,true,true,false,true,{}, {east:s.windows,west:s.west.windows,bathPlan:s.bathPlan,galleryPlan:s.galleryPlan},s.westHouseView,s.entryRecess)
    try{
      model.setInteriorCeiling(s.interiorCeiling,s.interiorCeilingOG);model.group.updateMatrixWorld(true)
      const floors=floorIds.map(id=>makeFloor(id,'east',s.windows,s.entryRecess,s.bathPlan,s.galleryPlan))
      const layout=buildGiLayout(model,s,floors,true,true),real=fixtureState(model,s,-.3,layout.domains).lamps
      // Present West has no modeled physical lamps, even in detailed view;
      // it must not receive invented sources. Add an actual fixture clone
      // to the mirrored group only as a regression oracle for future West
      // physical lights; the production model is unchanged.
      expect(real.some(l=>l.id.startsWith('west-'))).toBe(false)
      const west=model.group.getObjectByName('house-west')!
      for(const id of ['EG-kitchen-worktop','EG-kitchen-peninsula','EG-pendant-1','OG-vanity']){
        const source=model.group.getObjectByName(id+'-physical')!
        west.add(source.clone(true))
      }
      model.group.updateMatrixWorld(true)
      const lamps=fixtureState(model,s,-.3,layout.domains).lamps
      expect(new Set(lamps.map(l=>l.id)).size).toBe(lamps.length)
      const expected=[['EG-kitchen-worktop',1.44,1550,'z'],['EG-kitchen-peninsula',1.34,1570,'x'],['EG-pendant-1',variant?1.42:1.40,1700,'z'],['OG-vanity',1.18,825,'x']] as const
      for(const [id,length,lumens,worldAxis] of expected)for(const side of ['east','west'] as const){
        const lamp=lamps.find(l=>l.id===(side==='west'?'west-':'')+id)!
        const diffuser=(side==='west'?west:model.group).getObjectByName(id+'-diffuser')! as InstanceType<typeof T.Mesh>
        expect(lamp,side+id).toBeDefined();expect(diffuser,side+id).toBeDefined()
        expect(lamp.lumens).toBe(lumens);expect(lamp.samples).toHaveLength(5)
        // Independent expected lens length from the plan schedule + actual
        // modeled unit box/plane endpoints (not GI metadata or point weights).
        const x0=diffuser.localToWorld(new T.Vector3(-.5,0,0)),x1=diffuser.localToWorld(new T.Vector3(.5,0,0))
        const y0=diffuser.localToWorld(new T.Vector3(0,-.5,0)),y1=diffuser.localToWorld(new T.Vector3(0,.5,0))
        const ends=x0.distanceTo(x1)>y0.distanceTo(y1)?[x0,x1]:[y0,y1]
        const tangent=ends[1].clone().sub(ends[0]),lensLength=tangent.length();tangent.normalize()
        expect(lensLength).toBeCloseTo(length,5)
        expect(Math.abs(worldAxis==='x'?tangent.x:tangent.z),side+id).toBeGreaterThan(.85)
        const center=new T.Vector3(...lamp.point),midpoint=ends[0].clone().lerp(ends[1],.5)
        const normal=new T.Vector3(...lamp.direction)
        const mean=new T.Vector3()
        for(const [index,sample] of lamp.samples!.entries()){
          const p=new T.Vector3(...sample.point),off=p.clone().sub(center),along=off.dot(tangent)
          expect(along).toBeCloseTo(length*((index+.5)/5-.5),5)
          expect(off.clone().addScaledVector(tangent,-along).length()).toBeLessThan(1e-5)
          expect(sample.weight).toBeCloseTo(.2,8);expect(sample.radius).toBeLessThan(length/2)
          mean.addScaledVector(p,sample.weight)
        }
        expect(mean.distanceTo(center)).toBeLessThan(1e-5)
        expect(center.distanceTo(midpoint)).toBeCloseTo(lamp.beam>200?0:.035,5)
        expect(Math.abs(center.clone().sub(midpoint).dot(normal))).toBeCloseTo(lamp.beam>200?0:.035,5)
      }
      const selected=stableLocalLampSelection(lamps,lamps.length)
      expect(selected.length).toBeGreaterThan(0)
      expect(selected.every(candidate=>(candidate.lamp.samples?.length??0)<2)).toBe(true)
      expect(stableLocalLampSelection(lamps.filter(l=>l.samples),2)).toEqual([])
    }finally{model.dispose()}
  }finally{vi.unstubAllGlobals()}
},120000)

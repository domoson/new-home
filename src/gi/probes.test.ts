import { describe,it,expect } from 'vitest'
import { Vector3 } from 'three'
import { createProbeSolver,emptyTriangles,gridIndex,sampleProbeField,shadeTransmission } from './probes'
import type { Grid, XYZ, Triangles, ApertureSample, LightState } from './probes'

function wall(x:number):Triangles {
  return {positions:new Float32Array([x,-1,-1,x,4,-1,x,4,4,x,-1,-1,x,4,4,x,-1,4]),albedo:new Float32Array([.8,.8,.8,.8,.8,.8])}
}
function grid(){
  const g:Grid={origin:[.5,.5,.5],step:1,dims:[4,3,3],labels:new Uint8Array(4*3*3)}
  for(let z=0;z<3;z++)for(let y=0;y<3;y++)for(let x=0;x<4;x++)g.labels[gridIndex(g,x,y,z)]=x<2?1:2
  return g
}
const source:ApertureSample={id:'window',point:[0,1.3,1.3],outside:[-.3,1.3,1.3],normal:[-1,0,0],area:1.6,across:1.3,height:1.4,v:.75,shade:'roller'}
function state(partial:Partial<LightState>={}):LightState {
  return {daylight:1,sunDir:[-1,.8,0],sunStrength:0,apertures:[source],lamps:[],shades:{},dynamic:emptyTriangles(),...partial}
}
const mean=(a:XYZ)=>a.reduce((x,y)=>x+y,0)/3

describe('directional visibility-aware diffuse cache',()=>{
  it('calibrates diffuse window-only energy without changing direct artificial light or darkness',()=>{
    // One air probe, no transport neighbours, no solar bounce. Expected
    // radiance from the calibrated .8 angular sky flux, not measured lux.
    const g:Grid={origin:[1,1.3,1.3],step:1,dims:[1,1,1],labels:new Uint8Array([1])}
    const aperture={...source,area:.3,shade:'roller' as const}
    const rig=createProbeSolver(g,emptyTriangles()),decode=(x:number)=>(x/255)**2*4
    try{
      const clear=rig.solve(state({apertures:[aperture]}))
      const expected=.3*3.5*.8/(1+.18)*.28
      expect(decode(clear.energy[0])).toBeCloseTo(expected,2)
      const shaded=rig.solve(state({apertures:[aperture],shades:{window:{extension:1,tilt:75}}}))
      expect(decode(shaded.energy[0])).toBeLessThan(expected*.05)
      const lamp={id:'isolated',point:[1,2.3,1.3] as XYZ,direction:[0,-1,0] as XYZ,rgb:[1,.8,.55] as XYZ,lumens:800,beam:130,radius:.1,factor:1}
      const night=rig.solve(state({daylight:0,apertures:[aperture],lamps:[lamp]}))
      // Visible central lobe .85+.015 at a distance of 1 m.
      const expectedLamp=Math.min(3.2,800*.0038*.865/(1+.18))*.28
      expect(decode(night.lampDirect[0])).toBeCloseTo(expectedLamp,2)
      const off=rig.solve(state({daylight:0,apertures:[aperture],lamps:[{...lamp,factor:0}]}))
      expect(off.energy.slice(0,3)).toEqual(new Uint8Array(3))
    }finally{rig.dispose()}
  })
  it('does not light a neighboring room through a closed solid partition',()=>{
    const g=grid(),solver=createProbeSolver(g,wall(2))
    try{
      const result=solver.solve(state())
      expect(mean(sampleProbeField(g,result,[1,1,1],1))).toBeGreaterThan(.1)
      expect(mean(sampleProbeField(g,result,[2.8,1,1],2))).toBeLessThan(.002)
      expect(result.valid).toBe(36)
    }finally{solver.dispose()}
  })
  it('opens and closes the same physical aperture by changing only dynamic geometry',()=>{
    const g=grid(),solver=createProbeSolver(g,emptyTriangles())
    try{
      const open=solver.solve(state())
      const closed=solver.solve(state({dynamic:wall(2)}))
      const q:XYZ=[2.8,1,1]
      expect(mean(sampleProbeField(g,open,q,2))).toBeGreaterThan(.04)
      expect(mean(sampleProbeField(g,closed,q,2))).toBeLessThan(.002)
      // No interpolating the brighter label 1 across thin wall.
      expect(mean(sampleProbeField(g,closed,[1.95,1,1],2))).toBeLessThan(.002)
    }finally{solver.dispose()}
  })
  it('keeps bounded same-label stair transfer gated by daylight',()=>{
    const g=grid(),solver=createProbeSolver(g,wall(2))
    try{
      const day=solver.solve(state({apertures:[],stairPrior:{1:.32}}))
      const night=solver.solve(state({daylight:0,apertures:[],stairPrior:{1:.32}}))
      expect(mean(sampleProbeField(g,day,[1,1,1],1))).toBeGreaterThan(.30)
      expect(mean(sampleProbeField(g,day,[2.8,1,1],2))).toBeLessThan(.002)
      expect(mean(sampleProbeField(g,night,[1,1,1],1))).toBeLessThan(.002)
    }finally{solver.dispose()}
  })
  it('uses the covered portion of the blind and its tilt, not whole-room uniform attenuation',()=>{
    const normal=new Vector3(-1,0,0)
    expect(shadeTransmission({...source,v:.25},{extension:.5,tilt:75},normal)).toBe(1)
    expect(shadeTransmission(source,{extension:.5,tilt:75},normal)).toBeLessThan(.05)
    expect(shadeTransmission({...source,shade:'raffstore'},{extension:1,tilt:0},normal)).toBeGreaterThan(.80)
    expect(shadeTransmission({...source,shade:'raffstore'},{extension:1,tilt:75},normal)).toBeLessThan(.08)
    expect(shadeTransmission({...source,shade:'raffstore'},{extension:0,tilt:75},normal)).toBe(1)
    const g=grid(),solver=createProbeSolver(g,emptyTriangles())
    try{
      const open=solver.solve(state()),closed=solver.solve(state({shades:{window:{extension:1,tilt:0}}}))
      expect(mean(sampleProbeField(g,closed,[1,1,1],1))).toBeLessThan(.15*mean(sampleProbeField(g,open,[1,1,1],1)))
    }finally{solver.dispose()}
  })
  it('has zero residual artificial light at night when switched off; direct lamp contribution is independently tracked',()=>{
    const g=grid(),solver=createProbeSolver(g,wall(2))
    const lamp={id:'pendant',point:[.8,2.4,1.25] as XYZ,direction:[0,-1,0] as XYZ,rgb:[1,.8,.5] as XYZ,lumens:800,beam:130,radius:.1,factor:1}
    try{
      const on=solver.solve(state({daylight:0,lamps:[lamp]}))
      const off=solver.solve(state({daylight:0,lamps:[{...lamp,factor:0}]}))
      expect(mean(sampleProbeField(g,on,[.7,.8,1.25],1))).toBeGreaterThan(.08)
      expect(mean(sampleProbeField(g,on,[2.8,1,1],2))).toBeLessThan(.002)
      expect(off.energy.filter((_,i)=>i%4!==3).every(x=>x===0)).toBe(true)
      expect(on.lampDirect.some(x=>x>0)).toBe(true)
      expect(off.lampDirect.every(x=>x===0)).toBe(true)
      expect(on.roomMean[1*4+3]).toBe(255)
      expect(on.roomMean[2*4]).toBe(0)
    }finally{solver.dispose()}
  })
})

describe('world-space window light spill',()=>{
  const lamp={id:'living-pendant',point:[1.15,1.4,1.3] as XYZ,direction:[0,-1,0] as XYZ,rgb:[1,.8,.5] as XYZ,lumens:1000,beam:280,radius:.1,factor:1}
  // Interior to the right of an actual wall; a 1.1x1.2m opening is the only
  // hole in that wall. Exterior labels have no transport edge into the rooms.
  function wallWithOpening(){
    const positions:number[]=[],albedo:number[]=[]
    function section(y0:number,y1:number,z0:number,z1:number){
      positions.push(0,y0,z0,0,y1,z0,0,y1,z1,0,y0,z0,0,y1,z1,0,y0,z1)
      albedo.push(.8,.8,.8,.8,.8,.8)
    }
    section(-1,.65,-1,4);section(2,4,-1,4);section(.65,2,-1,.75);section(.65,2,1.85,4)
    return {positions:new Float32Array(positions),albedo:new Float32Array(albedo)}
  }
  const g:Grid={origin:[-3.5,.1,.25],step:.5,dims:[13,6,6],labels:new Uint8Array(13*6*6)}
  for(let z=0;z<6;z++)for(let y=0;y<6;y++)for(let x=0;x<13;x++){
    const i=gridIndex(g,x,y,z),p=g.origin[0]+x*g.step
    g.labels[i]=p<0?255:p>0?1:0
  }
  it('casts visible, finite warm radiance through the window; removes it when switched off or shaded',()=>{
    const solver=createProbeSolver(g,wallWithOpening())
    const near:XYZ=[-1.0,1.1,1.25],far:XYZ=[-3.0,1.1,1.25]
    const night=state({daylight:0,lamps:[lamp]})
    try{
      const on=solver.solve(night)
      const off=solver.solve({...night,lamps:[{...lamp,factor:0}]})
      const roller=solver.solve({...night,shades:{window:{extension:1,tilt:0}}})
      expect(on.spillWindows).toBe(1)
      expect(mean(sampleProbeField(g,on,near,255))).toBeGreaterThan(.015)
      expect(mean(sampleProbeField(g,on,far,255))).toBeLessThan(.35*mean(sampleProbeField(g,on,near,255)))
      expect(mean(sampleProbeField(g,roller,near,255))).toBeLessThan(.10*mean(sampleProbeField(g,on,near,255)))
      expect(off.spillEnergy).toBe(0)
      expect(mean(sampleProbeField(g,off,near,255))).toBe(0)
      expect(on.roomMean[255*4+3]).toBe(0) // no ambient whole-exterior mean
      expect(solver.solve(night).energy).toEqual(on.energy)
    }finally{solver.dispose()}
  })
  it('never creates spill through opaque walls, nor behind an exterior occluder',()=>{
    const closed=wall(0),barrier=wall(-1.6),withBarrier=wallWithOpening()
    const merged={positions:new Float32Array([...withBarrier.positions,...barrier.positions]),albedo:new Float32Array([...withBarrier.albedo,...barrier.albedo])}
    const noWindow=createProbeSolver(g,closed),open=createProbeSolver(g,merged)
    const night=state({daylight:0,lamps:[lamp]})
    try{
      expect(noWindow.solve(night).spillEnergy).toBe(0)
      const result=open.solve(night)
      expect(mean(sampleProbeField(g,result,[-.8,1.1,1.25],255))).toBeGreaterThan(.015)
      expect(mean(sampleProbeField(g,result,[-2.2,1.1,1.25],255))).toBeLessThan(.001)
      const unlitDay=open.solve(state({daylight:1,lamps:[]}))
      expect(unlitDay.spillEnergy).toBe(0)
    }finally{noWindow.dispose();open.dispose()}
  })
})

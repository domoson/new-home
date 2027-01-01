import {describe,it,expect} from 'vitest'
import {affectedRegions,blendFields,compactDirect,copyField,emptyField,suppressExterior,type SourceSnapshot,type RegionTopology} from './transitions'
import type {LampSample,ProbeResult} from './probes'
const lamp:LampSample={id:'a',point:[1,1,1],direction:[0,-1,0],rgb:[1,.8,.6],lumens:800,beam:120,radius:.1,factor:1}
const window={id:'window',point:[1,1,1] as [number,number,number],outside:[1,1,0] as [number,number,number],normal:[0,0,-1] as [number,number,number],area:3,across:2,height:1.5,v:.8,shade:'raffstore' as const}
const snap:SourceSnapshot={light:{daylight:.8,sunDir:[0,1,0],sunStrength:1,lamps:[lamp],apertures:[window],shades:{window:{extension:0,tilt:30}}},doors:{link:0},vehicles:''}
const topology:RegionTopology={regions:[1,2,3],lampRegions:new Map([['a',1]]),apertureRegions:new Map([['window',[1]]]),doorRegions:new Map([['link',[1,2]]]),connections:[]}
describe('compatible GI transition math',()=>{
  it('linear energy and energy-weighted direction, not encoded bytes; invalid region uses new field',()=>{
    const a=emptyField(2),b=emptyField(2),out=emptyField(2)
    a.energy.set([0,0,0,255,255,255,255,255]);b.energy.set([255,255,255,255,0,0,0,255])
    a.direction.set([0,128,128,1,255,128,128,2]);b.direction.set([255,128,128,1,0,128,128,2])
    a.direct.set([0,255,0,255]);b.direct.set([255,0,255,0])
    const weights=new Uint8Array(256).fill(255)
    blendFields(out,a,b,.5,weights)
    expect(out.energy[0]).toBe(180);expect(out.direction[0]).toBe(255)
    expect(out.direct[0]).toBe(180);expect(out.direction[3]).toBe(1)
    weights[1]=0;blendFields(out,a,b,0,weights)
    expect(out.energy[0]).toBe(255);expect(out.energy[4]).toBe(255)
  })
  it('remaps old direct cache by submitted fixture IDs even if new order differs',()=>{
    const result={energy:new Uint8Array(8),lampDirect:new Uint8Array([21,22,71,72]),lampCount:2} as ProbeResult
    const out=new Uint8Array(4)
    compactDirect(result,[lamp,{...lamp,id:'b'}],['b','a'],out)
    expect([...out]).toEqual([71,72,21,22])
    compactDirect(result,[lamp,{...lamp,id:'b'}],['missing','a'],out)
    expect([...out]).toEqual([0,0,21,22])
  })
  it('off or shade-close invalidates only actual connected regions, not closed adjacent rooms',()=>{
    const off={...snap,light:{...snap.light,lamps:[{...lamp,factor:0}]}}
    expect([...affectedRegions(snap,off,topology).regions]).toEqual([1])
    const close={...snap,light:{...snap.light,shades:{window:{extension:1,tilt:75}}}}
    expect([...affectedRegions(snap,close,topology).regions]).toEqual([1])
    const open={...snap,doors:{link:1}}
    expect([...affectedRegions(open,snap,topology).regions].sort()).toEqual([1,2])
    expect(affectedRegions(open,{...off,doors:{link:1}},topology).regions.has(2)).toBe(true)
    expect(affectedRegions(snap,close,topology).spillPoints).toEqual([[1,1,0]])
  })
  it('suppresses old spill only within actual changed aperture reach, not all exterior',()=>{
    const grid={origin:[0,0,0] as [number,number,number],step:1,dims:[7,1,1] as [number,number,number],labels:new Uint8Array(7).fill(255)}
    const f=emptyField(7);f.energy.fill(200);const old=copyField(f)
    suppressExterior(f,grid,[[0,0,0]])
    expect(f.energy[0]).toBe(0);expect(f.energy[6*4]).toBe(old.energy[6*4])
  })
})

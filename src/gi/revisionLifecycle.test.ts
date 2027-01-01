import {test,expect,vi} from 'vitest'
import * as T from 'three'
import {createRealtimeGi} from './realtime'
import {buildScene} from '../scene'
import {makeFloor,floorIds} from '../model'
import {initialSettings} from '../context'
import type {Grid,LightState,ProbeResult} from './probes'
class WorkerDouble{
 static workers:WorkerDouble[]=[]
 messages:any[]=[]
 terminated=false
 onmessage:(event:{data:any})=>void=()=>{}
 onerror:(event:{message:string})=>void=()=>{}
 constructor(){WorkerDouble.workers.push(this)}
 postMessage(msg:any){this.messages.push(msg)}
 terminate(){this.terminated=true}
 emit(data:any){this.onmessage({data})}
 get init(){return this.messages.find(m=>m.type==='init')!}
 get last(){return this.messages.filter(m=>m.type==='solve').at(-1)}
 result(job:{revision:number;stateRevision:number;state:LightState}){
   const grid:Grid=this.init.grid,n=grid.labels.length,energy=new Uint8Array(n*4),direction=new Uint8Array(n*4)
   for(let i=0;i<n;i++)if(grid.labels[i]){
     energy.set([90,80,70,255],i*4);direction.set([128,200,128,grid.labels[i]],i*4)
   }
   const result:ProbeResult={energy,direction,roomMean:new Uint8Array(256*4).fill(120),lampDirect:new Uint8Array(n*job.state.lamps.length),lampCount:job.state.lamps.length,valid:n,exteriorProbes:0,spillWindows:0,spillEnergy:0,milliseconds:1,rays:1}
   this.emit({type:'result',revision:job.revision,stateRevision:job.stateRevision,...result})
 }
}
test('real model retains field through door/lamp updates; coalesces solves; rejects stale workers; settles compatible revision',()=>{
 const context=new Proxy({}, {get:(_,key)=>key==='createLinearGradient'||key==='createRadialGradient'?()=>({addColorStop(){}}):key==='createImageData'||key==='getImageData'?(w=1,h=1)=>({data:new Uint8ClampedArray(w*h*4)}):()=>{}})
 vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>context})});vi.stubGlobal('Worker',WorkerDouble)
 let now=1000;const clock=vi.spyOn(performance,'now').mockImplementation(()=>now)
 const s={...initialSettings,lampMode:'on' as const,hour:23}
 const model=buildScene('EG',true,true,true,false,true,{}, {east:s.windows,bathPlan:s.bathPlan,galleryPlan:s.galleryPlan},'shell',s.entryRecess)
 const scene=new T.Scene();scene.add(model.group)
 const renderer={toneMapping:T.NoToneMapping,toneMappingExposure:1,capabilities:{maxTextureSize:4096},shadowMap:{needsUpdate:false}} as any
 const camera=new T.PerspectiveCamera(),sun=new T.DirectionalLight(),sky=new T.DirectionalLight(),ambient=new T.HemisphereLight()
 const plans=floorIds.map(id=>makeFloor(id,'east',s.windows,s.entryRecess,s.bathPlan,s.galleryPlan))
 const gi=createRealtimeGi({renderer,scene,camera,model,sun,sky,ambient,settings:s,floors:plans,mobile:true,furnished:true})
 try{
  const w=WorkerDouble.workers.at(-1)!
  w.emit({type:'ready',revision:w.init.revision});gi.beforeRender(now)
  const first=w.last!;expect(first).toBeTruthy()
  w.result(first);now+=250;gi.beforeRender(now);gi.noteDrawn()
  const initial=gi.diagnostics()
  expect(initial.settled).toBe(true);expect(initial.ready).toBe(true)
  const old=initial.displayedRevision
  // Exposure changes the output transform only, including while a worker
  // later recomputes other physical light. Verify actual model and worker
  // revisions, shadow request, lamp output and GPU textures stay untouched.
  const messageCount=w.messages.length,workerCountBefore=WorkerDouble.workers.length
  const lampBrightness=model.group.getObjectByName('EG-kitchen-worktop-diffuser') as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>
  const brightness=lampBrightness.material.emissiveIntensity,daytime=ambient.intensity
  renderer.shadowMap.needsUpdate=false
  gi.update({...s,exposureEV:1.2},'EG')
  expect(renderer.toneMappingExposure).toBeCloseTo(.98*2**1.2,12)
  expect(gi.beforeRender(now)).toBe(true);gi.noteDrawn()
  expect(gi.diagnostics()).toEqual(initial)
  expect(w.messages.length).toBe(messageCount)
  expect(WorkerDouble.workers.length).toBe(workerCountBefore)
  expect(renderer.shadowMap.needsUpdate).toBe(false)
  expect(lampBrightness.material.emissiveIntensity).toBe(brightness)
  expect(ambient.intensity).toBe(daytime)
  const door=model.doors.find(d=>d.id.startsWith('OG-')&&d.kind==='door')!
  expect(door).toBeTruthy()
  model.setOpening(door.id,.25);gi.invalidate('opening');now+=100;gi.beforeRender(now)
  expect(renderer.toneMappingExposure).toBeCloseTo(.98*2**1.2,12)
  const second=w.last!
  expect(gi.diagnostics()).toMatchObject({ready:true,retained:true,displayedRevision:old,pending:true})
  expect(gi.diagnostics().fallbackRegions).toEqual([])
  const ambientBefore=ambient.intensity
  for(const amount of [.5,1,.5,0]){model.setOpening(door.id,amount);gi.invalidate('opening')}
  expect(ambient.intensity).toBe(ambientBefore)
  expect(gi.diagnostics().fallbackRegions.length).toBeGreaterThan(0)
  expect(gi.diagnostics().fallbackRegions.length).toBeLessThan(12)
  const target=gi.diagnostics().stateRevision;expect(target).toBeGreaterThan(second.stateRevision)
  expect(w.messages.filter(m=>m.type==='solve')).toHaveLength(2)
  w.result(second);expect(gi.diagnostics().displayedRevision).toBe(old)
  now+=120;gi.beforeRender(now);const latest=w.last!
  expect(latest.stateRevision).toBe(target)
  w.result(latest);now+=90;gi.beforeRender(now)
  expect(gi.diagnostics().blend).toBeGreaterThan(0);expect(gi.diagnostics().blend).toBeLessThan(1)
  const off={...s,lampMode:'off' as const}
  gi.update(off,'EG');gi.beforeRender(now)
  expect(renderer.toneMappingExposure).toBeCloseTo(.98,12)
  expect(gi.diagnostics().ready).toBe(true);expect(gi.diagnostics().localLamps).toEqual([])
  expect(gi.diagnostics().settled).toBe(false)
  const revision=gi.diagnostics().stateRevision
  now+=100;gi.beforeRender(now)
  const offJob=w.last;expect(offJob.stateRevision).toBe(revision)
  w.result(offJob);now+=250;gi.beforeRender(now);gi.noteDrawn()
  expect(gi.diagnostics().settled).toBe(true)
  const settled=gi.diagnostics();camera.position.set(1,2,3);now+=100;gi.beforeRender(now)
  expect(gi.diagnostics().stateRevision).toBe(settled.stateRevision)
  expect(gi.diagnostics().displayedRevision).toBe(settled.displayedRevision)
  // 20 consecutive compatible real-model state changes must reuse the same
  // worker and field textures. This is a lifecycle test, not a GPU benchmark.
  const workerCount=WorkerDouble.workers.length
  const disposedTextures=vi.spyOn(T.Texture.prototype,'dispose')
  try {
    for(let i=0;i<20;i++){
      const next={...s, lampMode:(i%2===0?'on':'off') as 'on'|'off'}
      gi.update(next,'EG');now+=100;gi.beforeRender(now)
      const job=w.last!;expect(job.stateRevision).toBe(gi.diagnostics().stateRevision)
      w.result(job);now+=250;gi.beforeRender(now);gi.noteDrawn()
      expect(gi.diagnostics().settled).toBe(true)
      expect(WorkerDouble.workers.length).toBe(workerCount)
    }
    expect(disposedTextures).not.toHaveBeenCalled()
  }finally{disposedTextures.mockRestore()}
  gi.invalidate('geometry');now+=200;gi.beforeRender(now)
  const newWorker=WorkerDouble.workers.at(-1)!
  expect(newWorker).not.toBe(w)
  expect(w.terminated).toBe(true)
  expect(gi.diagnostics().ready).toBe(false)
  w.result(offJob);expect(gi.diagnostics().ready).toBe(false)
 }finally{gi.dispose();model.dispose();clock.mockRestore();vi.unstubAllGlobals()}
},120000)

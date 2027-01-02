import { expect,test,vi } from 'vitest'
import * as THREE from 'three'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { Opening } from './model'

const gradient={addColorStop(){}}
const context=new Proxy({}, {get:(_,p)=>p==='createLinearGradient'||p==='createRadialGradient'?()=>gradient:p==='getImageData'?()=>({data:new Uint8ClampedArray(4)}):p==='createImageData'?(w:number,h:number)=>({data:new Uint8ClampedArray(w*h*4)}):()=>{}})

test('French balcony spans follow actual openable fields (not the fixed lights or a fixed lower transom)',async()=>{
 const {frenchBalconyTop,frenchBalconySpans}=await import('./windowLayout')
 const fixed={fixed:true,hinge:'start'} as const, turn={fixed:false,hinge:'end'} as const
 const two:Opening={id:'test',kind:'window',start:0,width:1.82,height:2.22,sill:0,windowLayout:{columns:2,frenchBalcony:1.05,split:1.2/1.82,fields:[turn,fixed]}}
 expect(frenchBalconySpans(two)).toEqual([{start:0,width:expect.closeTo(1.2)}])
 const layout=two.windowLayout!
 expect(frenchBalconySpans({...two,windowLayout:{...layout,fields:[fixed,turn]}})).toEqual([{start:expect.closeTo(1.2),width:expect.closeTo(.62)}])
 expect(frenchBalconySpans({...two,windowLayout:{...layout,fields:[turn,turn]}})).toEqual([{start:0,width:1.82}])
 const allFixed={...two,windowLayout:{...layout,fields:[fixed,fixed]}}
 expect(frenchBalconySpans(allFixed)).toEqual([])
 expect(frenchBalconyTop(allFixed)).toBe(0)
 expect(frenchBalconySpans({...two,windowLayout:{...layout,lowerFixed:1.15}})).toEqual([])
 expect(frenchBalconySpans({...two,windowLayout:{columns:3,frenchBalcony:1.05,split3:[.3,.7],fields:[turn,fixed,turn]}})).toEqual([{start:0,width:expect.closeTo(.546)},{start:expect.closeTo(1.274),width:expect.closeTo(.546)}])
})

test.each(['','sitznische2'])('retained plan %s renders matching partial guards and fixed gallery; every stair row meets the finished U-shaped walls',async(variant)=>{
 vi.resetModules();vi.stubGlobal('location',{search:'?variante='+variant})
 vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>context})})
 try{
  const {initialSettings:s}=await import('./context')
  const {area,makeFloor,housePlacement,elevations,stairSolids,storeyRise}=await import('./model')
  const {frenchBalconySpans,windowPanels}=await import('./windowLayout')
  const {buildScene}=await import('./scene')
  const FloorPlan=(await import('./FloorPlan')).default
  const windows=structuredClone(s.windows!)
  // Saved designs made before this update may still request a balcony on
  // a fixed gallery. It must not be constructed even then.
  windows['OG-o03a-gallery-east'].windowLayout.frenchBalcony=1.05
  const make=(id:'EG'|'OG'|'DG')=>makeFloor(id,'east',windows,s.entryRecess,s.bathPlan,s.galleryPlan)
  const lookup=(floor:ReturnType<typeof make>,id:string)=>floor.walls.flatMap(w=>w.openings).find(o=>o.id===id)!
  const eg=make('EG'),og=make('OG'),dg=make('DG')
  for(const [f,id] of [[eg,'e03-hall-fixed'],[og,'o03a-gallery-east']] as const){
   const o=lookup(f,id)
   expect(windowPanels(o).every(p=>p.fixed),id).toBe(true)
   expect(frenchBalconySpans(o),id).toEqual([])
  }
  expect(frenchBalconySpans(lookup(og,'o04-sleep-south'))).toEqual([{start:0,width:expect.closeTo(1.20)}])
  expect(frenchBalconySpans(lookup(dg,'d01-child1-east'))).toEqual([{start:expect.closeTo(.464),width:expect.closeTo(.696)}])
  expect(frenchBalconySpans(lookup(dg,'d02-child2-east'))).toEqual([{start:0,width:expect.closeTo(.696)}])
  for(const floor of [eg,og,dg]){
   const markup=renderToStaticMarkup(createElement(FloorPlan,{floor,selected:'hall',dimensions:true,showCanopy:false,furnished:true,zoom:1,onZoom:()=>{},onSelect:()=>{}}))
   expect(markup).not.toContain('data-french-balcony="e03-hall-fixed"')
   expect(markup).not.toContain('data-french-balcony="o03a-gallery-east"')
   if(floor.id==='OG')expect(markup).toContain('data-french-balcony="o04-sleep-south"')
  }
  const model=buildScene('EG',true,true,true,false,true,{}, {east:windows,bathPlan:s.bathPlan,galleryPlan:s.galleryPlan},'shell',s.entryRecess)
  try {
   model.group.updateMatrixWorld(true)
   // Children have one glass light plus one actual opening leaf on the
   // mirrored side, not just a rotated facade drawing.
   const nLeaf=model.doors.find(d=>d.id==='DG-d01-child1-east-secondary')!,sLeaf=model.doors.find(d=>d.id==='DG-d02-child2-east')!
   expect(nLeaf).toBeDefined();expect(sLeaf).toBeDefined()
   expect(model.doors.some(d=>d.id==='DG-d01-child1-east'||d.id==='DG-d02-child2-east-secondary')).toBe(false)
   expect(nLeaf.size.x).toBeCloseTo(sLeaf.size.x)
   expect(sLeaf.direction).toBeDefined()
   expect(nLeaf.direction).toBe(-sLeaf.direction!)
   expect(model.group.getObjectByName('DG-d01-child1-east-fixed-0')).toBeDefined()
   expect(model.group.getObjectByName('DG-d02-child2-east-fixed-1')).toBeDefined()
   for(const leaf of [nLeaf,sLeaf]){
    expect(model.setOpening(leaf.id,1)).toBe(true)
    expect(leaf.amount).toBe(1)
    expect(model.setOpening(leaf.id,0)).toBe(true)
   }
   expect(model.group.getObjectByName('OG-o03a-gallery-east-french-balcony')).toBeUndefined()
   expect(model.group.getObjectByName('EG-e03-hall-fixed-french-balcony')).toBeUndefined()
   for(const [floor,id] of [[og,'o04-sleep-south'],[dg,'d01-child1-east'],[dg,'d02-child2-east']] as const){
    const wall=floor.walls.find(w=>w.openings.some(o=>o.id===id))!,o=lookup(floor,id),span=frenchBalconySpans(o)[0]
    const pane=model.group.getObjectByName(`${floor.id}-${id}-french-balcony`)!
    const bounds=new THREE.Box3().setFromObject(pane)
    const worldStart=wall.axis==='x'?wall.x+o.start+housePlacement.x:wall.z+o.start+housePlacement.z
    const min=(wall.axis==='x'?bounds.min.x:bounds.min.z)-worldStart,max=(wall.axis==='x'?bounds.max.x:bounds.max.z)-worldStart
    expect(min).toBeCloseTo(span.start+.015,4)
    expect(max).toBeCloseTo(span.start+span.width-.015,4)
    expect(bounds.max.y).toBeCloseTo(elevations[floor.id]+1.05)
    if(span.start>0)expect(min).toBeGreaterThan(.1)
    if(span.start+span.width<o.width-1e-6)expect(max).toBeLessThan(o.width-.1)
   }
   for(const floorId of ['EG','OG'] as const){
    const steps=stairSolids(storeyRise(floorId),floorId)
    const west=floorId==='EG'?.348:.347,north=3.861,south=6.075
    expect(Math.min(...steps.map(step=>step.x))).toBeCloseTo(west,6)
    expect(Math.min(...steps.map(step=>step.z))).toBeCloseTo(north,6)
    expect(Math.max(...steps.map(step=>step.z+step.depth))).toBeCloseTo(south,6)
    const northEnd=floorId==='EG'?2.274:2.534,southEnd=floorId==='EG'?2.534:2.274
    expect(area(steps)).toBeCloseTo((1.347-west)*(south-north)+(northEnd-1.347)*(4.861-north)+(southEnd-1.347)*(south-5.076),6)
    // The full U footprint is filled once, including the former 40-mm
    // wall clearance. It has no accidental crossing into the middle wall.
    const contains=(points:[number,number][],x:number,z:number)=>{
     let inside=false
     for(let i=0,j=points.length-1;i<points.length;j=i++){const [a,b]=points[i],[c,d]=points[j];if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)inside=!inside}
     return inside
    }
    for(let x=west+.0023;x<2.534;x+=.018)for(let z=north+.0047;z<south;z+=.018){
     const u=x<1.347||z<4.861&&x<northEnd||z>5.076&&x<southEnd
     expect(steps.filter(step=>contains(step.footprint!,x,z)).length,`${floorId} ${x.toFixed(3)},${z.toFixed(3)}`).toBe(Number(u))
    }
    const treadMeshes:THREE.Object3D[]=[]
    model.group.traverse(o=>{if(/^stair-step-/.test(o.name)){const box=new THREE.Box3().setFromObject(o);if(box.max.y>elevations[floorId]&&box.max.y<elevations[floorId]+storeyRise(floorId))treadMeshes.push(o)}})
    expect(treadMeshes).toHaveLength(15)
    const all=new THREE.Box3();treadMeshes.forEach(mesh=>all.union(new THREE.Box3().setFromObject(mesh)))
    expect(all.min.x-housePlacement.x).toBeCloseTo(west,5)
    expect(all.min.z-housePlacement.z).toBeCloseTo(north,5)
    expect(all.max.z-housePlacement.z).toBeCloseTo(south,5)
   }
   // Walk up and down the same new meshes with the production Rapier
   // capsule and keyboard controls, not a separately invented stair collider.
   const {createWalker,initializePhysics}=await import('./walk')
   const {stairWalkingLine}=await import('./winderStair')
   await initializePhysics()
   const camera=new THREE.PerspectiveCamera(65,1,.05,250)
   const walker=createWalker(model,camera,new THREE.Vector3(3.6+housePlacement.x,0,7.2+housePlacement.z))
   try{
    for(const [floorId,up] of [['EG',true],['OG',true],['OG',false],['EG',false]] as const){
     const base=elevations[floorId],rise=storeyRise(floorId)
     const line=stairWalkingLine(rise,floorId)
     const route=(up?line:[...line].reverse()).map(([x,y,z])=>new THREE.Vector3(x+housePlacement.x,base+y,z+housePlacement.z))
     walker.teleport(route[0])
     for(const target of route.slice(1)){
      let frames=0
      while(Math.hypot(walker.position().x-target.x,walker.position().z-target.z)>.05&&frames++<240){
       camera.lookAt(target.x,camera.position.y,target.z);camera.updateMatrixWorld(true)
       walker.keys.add('KeyW');walker.tick();walker.keys.clear()
      }
      expect(frames,`${floorId} ${up?'up':'down'} to ${target.x},${target.z}`).toBeLessThan(240)
     }
     for(let frame=0;frame<20;frame++)walker.tick()
     expect(Math.abs(walker.position().y-.9-(base+(up?rise:0))),`${floorId} ${up?'up':'down'}`).toBeLessThan(.12)
    }
   }finally{walker.dispose()}
  }finally{model.dispose()}
 }finally{vi.unstubAllGlobals()}
},120000)

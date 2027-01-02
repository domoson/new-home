import {beforeAll,afterAll,expect,test,vi} from 'vitest'
import * as THREE from 'three'
import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {buildScene} from './scene'
import {createTerraceShade} from './terraceShadeMesh'
import {terraceShadeIds,terraceShadeLayout,umbrella} from './terraceShade'
import {initialSettings} from './context'
import {terraceMain,terraceFurniture,terraceArea,terraceStep,terracePlantBed} from './terrace'
import {housePlacement,makeFloor} from './model'
import type {Rect} from './model'
import {familyWindows} from './familyWindows'
import {seatNicheSouthWindows} from './seatNicheStudy'
import {windowPanels} from './windowLayout'
import {emptyDesignLibrary,parseDesignLibrary,readSceneSettings,savedSnapshot,startupScene,readTerraceShadePreference,writeTerraceShadePreference,terraceShadePreferenceKey} from './sceneDesigns'
import FloorPlan from './FloorPlan'
import {assertMobilePhotoSceneBudget} from './photoScene'
import {doubleStudyBalance} from './gardenAreas'

beforeAll(()=>{
 const gradient={addColorStop(){}}
 const context=new Proxy({}, {get:(_,p)=>p==='createLinearGradient'||p==='createRadialGradient'?()=>gradient:p==='createImageData'?(w:number,h:number)=>({data:new Uint8ClampedArray(w*h*4)}):p==='getImageData'?()=>({data:new Uint8ClampedArray(4)}):()=>{}})
 vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>context})})
})
afterAll(()=>vi.unstubAllGlobals())
const overlap=(a:Rect,b:Rect)=>a.x<b.x+b.width-1e-8&&b.x<a.x+a.width-1e-8&&a.z<b.z+b.depth-1e-8&&b.z<a.z+a.depth-1e-8
const contains=(a:Rect,b:Rect)=>b.x>=a.x-1e-8&&b.z>=a.z-1e-8&&b.x+b.width<=a.x+a.width+1e-8&&b.z+b.depth<=a.z+a.depth+1e-8
const shades=terraceShadeIds.filter(k=>k!=='none')

test('all four studies keep the 13.5 m² deck, pulled-out chairs, 80 cm landing and east step route unobstructed',()=>{
 expect(terraceArea).toBeCloseTo(13.5)
 const table=terraceFurniture.find(f=>f.id==='terrace-table')!
 const occupied=[table,terraceFurniture.find(f=>f.id==='terrace-lounger')!,...terraceFurniture.filter(f=>f.kind==='chair').map(c=>({...c,x:c.x+(c.x<table.x?-.35:.35)}))]
 const landing={x:terraceMain.x,z:terraceMain.z,width:terraceMain.width,depth:.8}
 const route={x:6.2,z:terraceMain.z,width:1,depth:terraceMain.depth}
 for (const kind of shades){
  const layout=terraceShadeLayout(kind)!
  for(const [x,z] of layout.outline)expect(contains(terraceMain,{x,z,width:0,depth:0}),kind).toBe(true)
  const supportArea=kind==='umbrella'?terracePlantBed:terraceMain
  expect(layout.supports.every(s=>contains(supportArea,s)&&![landing,route,...occupied].some(o=>overlap(o,s))),kind).toBe(true)
  const obj=createTerraceShade(kind)!
  try {
   obj.group.updateMatrixWorld(true)
   const bbox=new THREE.Box3().setFromObject(obj.group)
   expect(bbox.min.x,kind).toBeGreaterThanOrEqual(supportArea.x-.001)
   expect(bbox.max.x,kind).toBeLessThanOrEqual(terraceMain.x+terraceMain.width+.001)
   expect(bbox.min.z,kind).toBeGreaterThanOrEqual(terraceMain.z-.001)
   expect(bbox.max.z,kind).toBeLessThanOrEqual(terraceMain.z+terraceMain.depth+.001)
   for(const c of obj.colliders){
    const r={x:c.position.x-c.size.x/2,z:c.position.z-c.size.z/2,width:c.size.x,depth:c.size.z}
    expect(contains(supportArea,r)&&![landing,route,...occupied,terraceStep].some(o=>overlap(o,r)),kind).toBe(true)
   }
   let meshes=0,triangles=0
   obj.group.traverse(o=>{if(o instanceof THREE.Mesh){meshes++;triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;expect(o.castShadow&&o.receiveShadow).toBe(true)}})
   expect(meshes).toBeLessThan(80);expect(triangles).toBeLessThan(4000)
   obj.group.traverse(o=>{
     if(o instanceof THREE.Mesh && /cloth|textile|front-profile|front-beam|folding-arm/.test(o.name)){
      const b=new THREE.Box3().setFromObject(o)
      expect(b.min.y,kind+' '+o.name).toBeGreaterThan(2.10)
     }
   })
   expect(()=>assertMobilePhotoSceneBudget([obj.group])).not.toThrow()
  } finally {obj.dispose()}
 }
 expect(terraceShadeLayout('none')).toBeNull()
})

test('wall-mounted shades stay above the fully inward-opening terrace doors in the standard and Sitznische families',()=>{
 for(const edits of [familyWindows('paar'),{...familyWindows('paar'),...seatNicheSouthWindows}]){
  const floor=makeFloor('EG','east',edits,true,'quer'),wall=floor.walls.find(w=>w.id==='south')!
  const door=wall.openings.find(o=>o.id==='e06-terrace')!
  const leaf=windowPanels(door).find(p=>!p.fixed)!
  expect(leaf.width).toBeGreaterThan(.95)
  // Mounts sit above 2.22 m heads; anything descending toward the garden
  // is outside leaf-sweep z unless mounting bolts penetrate the structural wall.
  for(const k of ['awning','sail','pergola'] as const){
   const obj=createTerraceShade(k)!;obj.group.updateMatrixWorld(true)
   try{obj.group.traverse(o=>{if(o instanceof THREE.Mesh){
    const b=new THREE.Box3().setFromObject(o)
    expect(b.min.z,k+' '+o.name).toBeGreaterThan(wall.z+wall.depth)
    if(b.min.z < wall.z+wall.depth+.22){
      const positions=o.geometry.getAttribute('position')
      for(let i=0;i<positions.count;i++){
       const p=new THREE.Vector3().fromBufferAttribute(positions,i).applyMatrix4(o.matrixWorld)
       if(p.z < wall.z+wall.depth+.22)expect(p.y,k+' '+o.name).toBeGreaterThanOrEqual(door.height+.08)
      }
    }
   }})}finally{obj.dispose()}
  }
 }
})

test('scene switches geometry and world-space colliders live, with no stale object or geometry, also when the furniture is hidden',()=>{
 const s=initialSettings
 const model=buildScene('EG',true,true,false,false,true,{east:false},{east:s.windows,bathPlan:s.bathPlan,galleryPlan:s.galleryPlan},'hidden',true)
 const before=model.colliders.length
 try{
  expect(model.group.getObjectByName('terrace-shade')).toBeUndefined()
  for(const k of shades){
   expect(model.setTerraceShade(k)).toBe(true)
   const group=model.group.getObjectByName('terrace-shade')!
   expect(group.userData.kind).toBe(k)
   expect(group.parent?.name).toBe('house-east')
   expect(model.setTerraceShade(k)).toBe(false)
   let disposed=false
   group.traverse(o=>{if(o instanceof THREE.Mesh)o.geometry.addEventListener('dispose',()=>{disposed=true})})
   const colliders=model.terraceShadeColliders()
   expect(colliders.length).toBe(k==='awning'?0:k==='umbrella'?2:4)
   for(const c of colliders){
    expect(c.position.x-housePlacement.x).toBeGreaterThan(k==='umbrella'?terracePlantBed.x:2.2)
    expect(c.position.z-housePlacement.z).toBeGreaterThan(10.59)
   }
   expect(model.setTerraceShade('none')).toBe(true)
   expect(group.parent).toBeNull();expect(disposed).toBe(true)
   expect(model.group.getObjectByName('terrace-shade')).toBeUndefined()
   expect(model.terraceShadeColliders()).toEqual([])
   expect(model.colliders).toHaveLength(before)
  }
 }finally{model.dispose()}
},120000)

test('each named option round-trips independently; legacy defaults and invalid preference data remain safe',()=>{
 const {terraceShade:_,...legacy}=initialSettings
 expect(readSceneSettings(legacy).terraceShade).toBe('none')
 expect(()=>readSceneSettings({...initialSettings,terraceShade:'wrong'})).toThrow()
 for(const shade of terraceShadeIds){
  const library=savedSnapshot(emptyDesignLibrary(),shade,{...initialSettings,terraceShade:shade})
  expect(startupScene(parseDesignLibrary(JSON.stringify(library))).terraceShade).toBe(shade)
  let stored=''
  writeTerraceShadePreference({setItem(key,value){expect(key).toBe(terraceShadePreferenceKey);stored=value}},shade)
  expect(readTerraceShadePreference({getItem:()=>stored})).toBe(shade)
 }
 expect(readTerraceShadePreference({getItem:()=>'{broken'},'sail')).toBe('sail')
 expect(readTerraceShadePreference({getItem:()=>{throw new Error('denied')}})).toBe('none')
})

test('2D annotation shows each option, only built supports, no deck area or GRZ calculation change',()=>{
 const s=initialSettings,floor=makeFloor('EG','east',s.windows,true,s.bathPlan)
 const plan=(shade:typeof terraceShadeIds[number])=>renderToStaticMarkup(createElement(FloorPlan,{floor,selected:'living',dimensions:true,showCanopy:false,furnished:true,zoom:1,onZoom:()=>{},onSelect:()=>{},terraceShade:shade}))
 const balance=doubleStudyBalance(true)
 for(const shade of shades){
  const markup=plan(shade)
  expect(markup).toContain('data-terrace-shade-plan="'+shade+'"')
  expect(markup.match(/data-shade-support=/g)?.length??0).toBe(terraceShadeLayout(shade)!.supports.length)
  expect(markup).toContain('GRZ-Prüfung')
  if(shade==='umbrella'){expect(markup).toContain('data-shade-foundation="true"');expect(markup).toContain('umbrella-ground-socket')}
  expect(doubleStudyBalance(true)).toEqual(balance)
 }
 expect(plan('none')).not.toContain('data-terrace-shade-plan')
})

test('shade variants present for E3.1/Sitznischen and absent from incompatible historical geometries',async()=>{
 for(const variant of ['', 'sitznische','sitznische2','architekt','architekt2']){
  vi.resetModules();vi.stubGlobal('location',{search:'?variante='+variant})
  const {supportsTerraceShade,terraceShadeLayout}=await import('./terraceShade')
  expect(supportsTerraceShade).toBe(!variant.startsWith('architekt'))
  expect(!!terraceShadeLayout('pergola')).toBe(supportsTerraceShade)
 }
 vi.unstubAllGlobals()
})


test('cantilever shade is seated in a ground socket off the deck; no above-ground ballast, and the complete dining area remains shaded',()=>{
 const o=createTerraceShade('umbrella')!,layout=terraceShadeLayout('umbrella')!
 try{
  o.group.updateMatrixWorld(true)
  const bbox=(s:string)=>new THREE.Box3().setFromObject(o.group.getObjectByName('terrace-shade-'+s)!)
  expect(layout.foundation).toEqual(umbrella.foundation)
  expect(contains(terracePlantBed,umbrella.foundation)).toBe(true)
  expect(overlap(terraceMain,umbrella.foundation)).toBe(false)
  expect(bbox('buried-foundation').max.y).toBeLessThan(umbrella.ground)
  expect(bbox('socket-flange').min.y).toBeCloseTo(umbrella.ground)
  expect(bbox('cantilever-mast').min.y).toBeCloseTo(umbrella.base.top)
  expect(bbox('cantilever-mast').max.x).toBeLessThan(terraceMain.x)
  expect(o.group.getObjectByName('terrace-shade-base-slab')).toBeUndefined()
  for(const c of o.colliders)expect(c.position.x+c.size.x/2).toBeLessThan(terraceMain.x)
  for(const item of terraceFurniture.filter(i=>i.kind==='table'||i.kind==='chair')){
   const footprint=item.kind==='chair'?{...item,x:item.x+(item.x<4?-.35:.35)}:item
   expect(contains(umbrella.bounds,footprint),item.id).toBe(true)
  }
  expect(bbox('cantilever-arm').min.y).toBeGreaterThan(2.55)
 } finally {o.dispose()}
})

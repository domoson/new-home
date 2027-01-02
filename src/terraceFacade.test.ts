import {expect,test,vi} from 'vitest'
import * as THREE from 'three'
import {initialSettings,facadeCompositions} from './context'
import {house,housePlacement,makeFloor,timberGroundFloorTop} from './model'
import {eastTerraceWoodStart,entryRecessTimberPieces,timberPieces,timberGeometry,timberPresetAreas,timberProfiles} from './timberCladding'
import {emptyDesignLibrary,parseDesignLibrary,readSceneSettings,savedSnapshot,startupScene} from './sceneDesigns'
import {buildScene} from './scene'

const composition='terrace-wrap' as const
const eps=1e-6
const s=initialSettings
function piecesFor(windowEdits=s.windows){
 const floor=makeFloor('EG','east',windowEdits,true)
 return {floor,pieces:timberPieces(['EG','OG','DG'],composition,'boards',false,'east','none',[],windowEdits,floor.entryRecess)}
}
const boundsOf=(pieces:ReturnType<typeof timberPieces>)=>new THREE.Box3().setFromPoints(pieces.flatMap(piece=>{
 const geom=timberGeometry(piece),p=geom.getAttribute('position'),pts=Array.from({length:p.count},(_,i)=>new THREE.Vector3().fromBufferAttribute(p,i));geom.dispose();return pts
}))

test('new selectable facade is optional, follows actual terrace glazing and never covers east kitchen or upper floors',()=>{
 expect(s.composition).toBe('lower')
 expect(facadeCompositions.some(c=>c.id===composition)).toBe(true)
 const {floor,pieces}=piecesFor(), wall=floor.walls.find(w=>w.id==='east')!
 const fixed=wall.openings.find(o=>o.id==='e05-living-fixed')!, kitchen=wall.openings.find(o=>o.id==='e04-kitchen')!
 const joint=eastTerraceWoodStart(floor)!,skin=pieces.filter(p=>!p.recess)
 expect(joint).toBeCloseTo(wall.z+fixed.start-.15)
 expect(joint).toBeGreaterThan(wall.z+kitchen.start+kitchen.width)
 expect(new Set(skin.map(p=>p.face))).toEqual(new Set(['east','south']))
 expect(skin.every(p=>p.polygon.every(([along,y])=>y<=timberGroundFloorTop+eps&&(p.face!=='east'||along>=joint-.009-eps)))).toBe(true)
 expect(skin.filter(p=>p.face==='east'&&p.kind==='backing').some(p=>p.polygon.some(([z])=>z>wall.z+fixed.start+fixed.width))).toBe(true)
 const board=skin.filter(p=>p.face==='east'&&(p.kind==='board'||p.kind==='batten'))
 for(const p of board){const c=p.polygon.reduce((acc,[x,y])=>[acc[0]+x/p.polygon.length,acc[1]+y/p.polygon.length],[0,0]);expect(c[0]>wall.z+fixed.start&&c[0]<wall.z+fixed.start+fixed.width&&c[1]>fixed.sill&&c[1]<fixed.sill+fixed.height).toBe(false)}
 expect(skin.some(p=>p.face==='east'&&p.kind==='flashing'&&p.polygon.some(([z])=>Math.abs(z-(joint-.009))<eps))).toBe(true)
 // Reposition actual fixed pane: the wrap follows the edited jamb (not its legacy axis).
 const edit={...s.windows!,'EG-e05-living-fixed':{...s.windows!['EG-e05-living-fixed'],start:s.windows!['EG-e05-living-fixed'].start-.21}}
 const shifted=piecesFor(edit),j2=eastTerraceWoodStart(shifted.floor)!
 expect(joint-j2).toBeCloseTo(.21)
 expect(Math.min(...shifted.pieces.filter(p=>p.face==='east'&&!p.recess).flatMap(p=>p.polygon.map(pt=>pt[0])))).toBeCloseTo(j2-.009)
})

test('recess wood is actual lining only within the back, south cheek and soffit; door, outer faces and bench remain clear',()=>{
 const {floor,pieces}=piecesFor(),r=floor.entryRecess!, doorWall=floor.walls.find(w=>w.id==='entry-recess-back')!,door=doorWall.openings.find(o=>o.id==='entrance')!
 const lining=pieces.filter(p=>p.recess)
 expect(new Set(lining.map(p=>p.face))).toEqual(new Set(['east','north','soffit']))
 for(const profile of Object.keys(timberProfiles) as (keyof typeof timberProfiles)[]){
  const local=entryRecessTimberPieces(floor,profile),b=boundsOf(local)
  expect(b.min.x).toBeGreaterThanOrEqual(r.x-eps);expect(b.max.x).toBeLessThan(r.x+r.width)
  expect(b.min.z).toBeGreaterThan(r.z);expect(b.max.z).toBeLessThan(r.z+r.depth)
  const back=local.filter(p=>p.face==='east'),bb=boundsOf(back)
  // 20 mm allowance between actual plaster face and existing pine bench.
  expect(bb.max.x).toBeLessThanOrEqual(r.x+.020+eps)
  for(const p of back){const cx=p.polygon.reduce((acc,[x,y])=>[acc[0]+x/p.polygon.length,acc[1]+y/p.polygon.length],[0,0]);expect(cx[0]>doorWall.z+door.start&&cx[0]<doorWall.z+door.start+door.width&&cx[1]>door.sill&&cx[1]<door.sill+door.height).toBe(false)}
 }
 expect(entryRecessTimberPieces(floor,'boards',true).every(p=>p.face!=='soffit'&&p.polygon.every(([,y])=>y<=1.05+eps))).toBe(true)
 expect(timberPieces(['EG'],composition,'boards',false,'east','none',[],s.windows).some(p=>p.recess)).toBe(false)
 expect(timberPieces(['OG','DG'],composition,'boards',false,'east','none',[],s.windows,r)).toEqual([])
})

test('saves and restores wrap preset and custom conversion without changing default design, window dimensions or other preferences',()=>{
 const selected={...s,composition}
 const serialized=JSON.stringify(savedSnapshot(emptyDesignLibrary(),'Terrasse',selected,'terrace-wrap','2027-01-02T12:00Z'))
 const restored=startupScene(parseDesignLibrary(serialized))
 expect(restored.composition).toBe(composition)
 expect(restored.windows).toEqual(readSceneSettings(s).windows)
 expect(restored.west).toEqual(readSceneSettings(s).west)
 const areas=timberPresetAreas(composition,s.woodProfile,s.windows)
 expect(areas.map(a=>[a.floor,a.face])).toEqual([['EG','east'],['EG','south']])
 const custom=readSceneSettings({...s,composition:'custom',timber:{...s.timber,areas,recessLining:true}})
 expect(custom.timber?.recessLining).toBe(true)
 const floor=makeFloor('EG','east',custom.windows,true)
 const customPieces=timberPieces(['EG','OG','DG'],'custom',s.woodProfile,false,'east','none',custom.timber?.areas,custom.windows,floor.entryRecess,custom.timber?.recessLining)
 expect(customPieces.some(p=>p.recess)).toBe(true)
 expect(startupScene(emptyDesignLibrary()).composition).toBe('lower')
})

test('real scene switches wrap and entrance lining on and off, retaining exterior lamp mounting and actual doors',()=>{
 const gradient={addColorStop(){}}
 const context=new Proxy({}, {get:(_,p)=>p==='createLinearGradient'||p==='createRadialGradient'?()=>gradient:p==='createImageData'?(w:number,h:number)=>({data:new Uint8ClampedArray(w*h*4)}):p==='getImageData'?()=>({data:new Uint8ClampedArray(4)}):()=>{}})
 vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>context})})
 const model=buildScene('EG',true,true,true,false,true,{east:false},{east:s.windows,bathPlan:s.bathPlan,galleryPlan:s.galleryPlan},'hidden',true)
 try{
  const group=model.group.getObjectByName('timber-cladding')!,fixture=model.group.getObjectByName('EG-outdoor-entry-physical')!
  const before=fixture.position.clone(),original=group.userData.pieces
  model.setCladding(composition,s.woodTone,s.woodProfile,'east',s.timber)
  expect(group.userData.composition).toBe(composition)
  expect(group.userData.pieces).toBeLessThan(original)
  expect(fixture.position.z).toBeLessThan(before.z)
  expect(model.group.getObjectByName('EG-entrance-leaf')).toBeTruthy()
  model.group.updateMatrixWorld(true)
  const ray = new THREE.Raycaster(new THREE.Vector3(house.width+.5,1.3,4.0+housePlacement.z),new THREE.Vector3(-1,0,0),0,.7)
  expect(ray.intersectObject(group,true)).toHaveLength(0) // kitchen facade remains bare
  ray.set(new THREE.Vector3(house.width+.5,2.4,9.0+housePlacement.z),new THREE.Vector3(-1,0,0));expect(ray.intersectObject(group,true).length).toBeGreaterThan(0)
  model.setCladding('lower',s.woodTone,s.woodProfile,'east',s.timber)
  expect(group.userData.pieces).toBe(original)
  expect(fixture.position.distanceTo(before)).toBeLessThan(eps)
 }finally{model.dispose();vi.unstubAllGlobals()}
},90000)

test('same regions and correct active terrace-window+jamb in Sitznische and E3.1',async()=>{
 for(const value of ['', 'sitznische2']){
  vi.resetModules();vi.stubGlobal('location',{search:'?variante='+value})
  const {initialSettings}=await import('./context'),{makeFloor}=await import('./model'),{timberPieces,eastTerraceWoodStart}=await import('./timberCladding')
  const floor=makeFloor('EG','east',initialSettings.windows,true),wall=floor.walls.find(w=>w.id==='east')!,fixed=wall.openings.find(o=>o.id==='e05-living-fixed')!
  const joint=eastTerraceWoodStart(floor)!,p=timberPieces(['EG','OG','DG'],composition,'boards',false,'east','none',[],initialSettings.windows,floor.entryRecess)
  expect(joint).toBeCloseTo(wall.z+fixed.start-.15)
  expect(p.some(p=>p.recess)).toBe(true)
  expect(p.filter(p=>!p.recess).every(p=>p.face==='south'||p.face==='east'&&p.polygon.every(([z])=>z>=joint-.009-eps))).toBe(true)
 }
 vi.unstubAllGlobals()
})

import { afterAll, beforeAll, expect, test, vi } from 'vitest'
import * as THREE from 'three'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import FloorPlan from './FloorPlan'
import { applyFamilyStudy, initialSettings } from './context'
import { familyWindows } from './familyWindows'
import { makeFloor, housePlacement, furnitureVolumes, wallSolids, type Rect } from './model'
import { seatNicheSouthWindows, seatNicheStudy, seatNicheVariantId, framelessSeatNicheStudy } from './seatNicheStudy'
import { emptyDesignLibrary, readSceneSettings, sceneDesignStorageKey, startupScene, savedSnapshot } from './sceneDesigns'
import { windowEditError } from './windowEdits'
import { windowPanels, frenchBalconyTop } from './windowLayout'
import { buildTylkoShelf } from './tylkoShelf'
import { buildScene } from './scene'
import { createWalker, initializePhysics } from './walk'

vi.hoisted(()=>vi.stubGlobal('location',{search:'?variante=sitznische2'}))
afterAll(()=>vi.unstubAllGlobals())
beforeAll(()=>{
  if ('document' in globalThis) return
  const gradient={addColorStop(){}}
  const context=new Proxy({}, {get:(_,p)=>p==='createLinearGradient'||p==='createRadialGradient'?()=>gradient:p==='getImageData'?()=>({data:new Uint8ClampedArray(4)}):p==='createImageData'?(w:number,h:number)=>({data:new Uint8ClampedArray(w*h*4)}):()=>{}})
  vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>context})})
})
const s=initialSettings
const eg=()=>makeFloor('EG','east',s.windows,s.entryRecess,s.bathPlan)
const at=(x:number,z:number,y=0)=>new THREE.Vector3(x+housePlacement.x,y,z+housePlacement.z)
const overlap=(a:Rect,b:Rect)=>a.x<b.x+b.width-1e-6&&b.x<a.x+a.width-1e-6&&a.z<b.z+b.depth-1e-6&&b.z<a.z+a.depth-1e-6

test('independent default, storage and historical window overrides; latest upstairs remains intact',()=>{
  expect(seatNicheStudy).toBe(true)
  expect(seatNicheVariantId).toBe('sitznische2')
  expect(framelessSeatNicheStudy).toBe(true)
  expect(sceneDesignStorageKey).toBe('grundriss.eg-holzhaus-e3-sitznische2.scene-designs.v1')
  const start=startupScene(emptyDesignLibrary())
  expect(start).toMatchObject({bathPlan:'quer',familyStudy:'paar',interiorCeiling:'beams',interiorCeilingOG:'plaster',entryRecess:true,windows:seatNicheSouthWindows})
  const imported=readSceneSettings({...s,windows:familyWindows('paar')})
  expect(imported.windows).toMatchObject({...seatNicheSouthWindows})
  const switched=applyFamilyStudy(s,'band')
  expect(switched.windows).toMatchObject(seatNicheSouthWindows)
  const custom={...s,windows:{...s.windows,'EG-e06w-living-south':{...seatNicheSouthWindows['EG-e06w-living-south'],width:2.45}}}
  expect(startupScene(savedSnapshot(emptyDesignLibrary(),'Meine Nische',custom)).windows?.['EG-e06w-living-south'].width).toBe(2.45)
  const og=makeFloor('OG','east',s.windows,true,s.bathPlan,s.galleryPlan),dg=makeFloor('DG','east',s.windows,true,s.bathPlan)
  const gallery=og.walls.find(w=>w.id==='east')!.openings.find(o=>o.id==='o03a-gallery-east')!
  const child=dg.walls.find(w=>w.id==='east')!.openings.find(o=>o.id==='d02-child2-east')!
  expect([gallery.width,gallery.sill,gallery.height,frenchBalconyTop(gallery)]).toEqual([.82,0,2.22,1.05])
  expect(windowPanels(gallery).map(p=>p.fixed)).toEqual([true])
  expect([child.width,child.sill,child.height,frenchBalconyTop(child)]).toEqual([1.16,0,2.22,1.05])
  expect(og.furniture.some(f=>f.id==='gallery-window-seat')).toBe(false)
  expect(og.walls.find(w=>w.id==='og_gallery_straight')!.x).toBeCloseTo(3.908)
  expect(og.furniture.find(f=>f.id==='gallery-hall-commode')).toMatchObject({width:.40,depth:.86})
  expect(makeFloor('EG','west').walls.some(w=>w.id==='eg_mediawall_trial')).toBe(false)
})
test('actual App entry exposes the independent variant in the mobile and sidebar selectors',async()=>{
  const storage=new Map<string,string>()
  vi.stubGlobal('window',{localStorage:{getItem:(key:string)=>storage.get(key)??null,setItem:(key:string,value:string)=>storage.set(key,value)},location:{search:'?variante=sitznische2',pathname:'/new-home/'}})
  try {
    const {default:App}=await import('./App')
    const html=renderToStaticMarkup(createElement(App))
    expect(html).toContain('value="sitznische2" selected')
    expect(html).toContain('href="?variante=sitznische2" aria-current="page"')
    expect(html).toContain('href="?variante=sitznische"')
    expect(html).toContain('href="?variante=architekt"')
    expect(html).toContain('href="?variante=architekt2"')
    expect(html).not.toContain('data-wall="eg_mediawall_niche"')
    expect(html).toContain('210 cm')
    expect(html).toContain('17,5 cm')
    expect(html).toContain('data-wall="eg_mediawall_trial"')
    expect(html).toContain('data-seat-niche-clearances="true"')
  } finally {vi.stubGlobal('window',undefined)}
})
test('actual Sitznische App OG entry renders the approved gallery niche',async()=>{
  const storage=new Map<string,string>()
  vi.stubGlobal('location',{search:'?variante=sitznische2&geschoss=OG'})
  vi.stubGlobal('window',{localStorage:{getItem:(key:string)=>storage.get(key)??null,setItem:(key:string,value:string)=>storage.set(key,value)},location:{search:'?variante=sitznische2&geschoss=OG',pathname:'/new-home/'}})
  try {
    const {default:App}=await import('./App')
    const html=renderToStaticMarkup(createElement(App))
    expect(html).toContain('data-wall="og_gallery_straight"')
    expect(html).toContain('data-furniture="gallery-hall-commode"')
  } finally {vi.stubGlobal('window',undefined);vi.stubGlobal('location',{search:'?variante=sitznische2'})}
})
test('real dimensions: 270 cm four-seat sofa, 65 cm shelf space, 90/102 cm divider passages',()=>{
  const floor=eg(),byId=(id:string)=>floor.furniture.find(f=>f.id===id)!
  const wall=floor.walls.find(w=>w.id==='eg_mediawall_trial')!,stair=floor.walls.find(w=>w.id==='eg_stair_s')!
  expect(floor.walls.some(w=>w.id==='eg_mediawall_niche')).toBe(false)
  expect(wall.width).toBeCloseTo(.175)
  expect(wall.depth).toBeCloseTo(2.22)
  expect(stair.x+stair.width).toBeCloseTo(3.096)
  expect(stair.x+stair.width-2.75).toBeCloseTo(.346)
  const shelf=byId('tylko-living'),sofa=byId('sofa'),chaise=byId('sofa-east-wing'),table=byId('dining'),chair=byId('dining-chair-e-1'),coffee=byId('coffee'),tv=byId('tv-lowboard')
  expect([shelf.width,shelf.depth,shelf.height,shelf.front]).toEqual([2.16,.4,2.13,'south'])
  expect(chaise.z+chaise.depth-sofa.z).toBeCloseTo(2.70)
  expect(sofa.sofaLayout!.seats+chaise.sofaLayout!.seats).toBe(4)
  expect(sofa.z-shelf.z-shelf.depth).toBeCloseTo(.65)
  expect(wall.x-shelf.x-shelf.width).toBeCloseTo(.90)
  expect(10.239-wall.z-wall.depth).toBeCloseTo(1.019)
  expect(10.239-chaise.z-chaise.depth).toBeCloseTo(.189)
  expect(6.85-chair.x-chair.width).toBeCloseTo(1.24)
  expect(tv.x-coffee.x-coffee.width).toBeCloseTo(.94)
  expect(tv.x-chaise.x-chaise.width).toBeCloseTo(1.16)
  const bench=byId('dining-bench')
  expect([bench.width,bench.depth,table.width,table.depth]).toEqual([.53,2.10,.8,1.9])
  expect(bench.z-wall.z).toBeCloseTo(.06)
  expect(wall.z+wall.depth-bench.z-bench.depth).toBeCloseTo(.06)
  expect(bench.x-wall.x-wall.width).toBeCloseTo(.01)
  expect(tv.x+tv.width).toBeCloseTo(wall.x)
  for(const f of floor.furniture) for(const w of [wall,stair]) for(const part of wallSolids(w,floor.height))
    if(part.bottom<f.height+(f.bottom??0)-1e-6&&part.bottom+part.height>(f.bottom??0)+1e-6) expect(overlap(f,part),f.id+' / '+w.id).toBe(false)
  const south=floor.walls.find(w=>w.id==='south')!
  const [west,east]=['e06w-living-south','e06-terrace'].map(id=>south.openings.find(o=>o.id===id)!)
  expect([west.width,east.width,west.height,east.height]).toEqual([2.5,2.5,2.22,2.22])
  expect(east.start-west.start-west.width).toBeCloseTo(.55)
  expect(windowPanels(west).every(p=>p.fixed)).toBe(true)
  expect(windowPanels(east).map(p=>[p.fixed,p.hinge])).toEqual([[false,'end'],[true,'start']])
  expect(windowEditError(floor,south,west)).toBe('')
  expect(windowEditError(floor,south,east)).toBe('')
  const mesh=buildTylkoShelf(shelf,0,[]);mesh.updateMatrixWorld(true)
  const bounds=new THREE.Box3().setFromObject(mesh)
  expect(bounds.min.x).toBeCloseTo(shelf.x,2)
  expect(bounds.min.z).toBeCloseTo(shelf.z,2)
  expect(bounds.max.x).toBeCloseTo(shelf.x+shelf.width,2)
  expect(bounds.max.z).toBeCloseTo(shelf.z+shelf.depth,2)
  const svg=renderToStaticMarkup(createElement(FloorPlan,{floor,selected:'living',onSelect:()=>{},dimensions:true,furnished:true,zoom:1,onZoom:()=>{}}))
  expect(svg).not.toContain('data-wall="eg_mediawall_niche"')
  expect(svg).toContain('data-frameless-bench-dimensions="true"')
  expect(svg).toContain('data-terrace-swing="true"')
  expect(svg).toContain('data-furniture="tylko-living"')
  expect(svg).toContain('data-furniture="dining-bench"')
})
test('furnished 3D, wood ceiling junction, true walk routes and inward terrace sweep',async()=>{
  await initializePhysics()
  const floor=eg(),model=buildScene('EG',true,true,true,false,true,{east:false},{east:s.windows,bathPlan:s.bathPlan,galleryPlan:s.galleryPlan},'shell',true)
  try {
    model.setInteriorCeiling('beams','plaster')
    model.group.updateMatrixWorld(true)
    const caps:THREE.Box3[]=[],joists:THREE.Box3[]=[]
    model.group.traverseVisible(o=>{
      if(o instanceof THREE.Mesh && o.name.startsWith('EG-mediawall-between-joist-infill'))caps.push(new THREE.Box3().setFromObject(o))
      if(o instanceof THREE.Mesh && o.name.startsWith('EG-exposed-joist-'))joists.push(new THREE.Box3().setFromObject(o))
    })
    expect(caps.length).toBeGreaterThan(1)
    expect(joists.length).toBeGreaterThan(10)
    for (const c of caps) for(const j of joists) {
      const o=c.clone().intersect(j), size=o.getSize(new THREE.Vector3())
      expect(size.x*size.y*size.z).toBeLessThan(1e-7)
    }
    expect(model.group.getObjectByName('dining-bench-upholstered-back')).toBeTruthy()
    expect(model.group.getObjectByName('dining-standalone-seat-pad')).toBeTruthy()
    expect(model.group.getObjectByName('dining-standalone-back-panel-3')).toBeTruthy()
    expect(model.group.getObjectByName('EG-wall-eg_mediawall_niche')).toBeUndefined()
    const bench=floor.furniture.find(f=>f.id==='dining-bench')!
    const wall=floor.walls.find(w=>w.id==='eg_mediawall_trial')!
    const mesh=model.group.getObjectByName('EG-wall-eg_mediawall_trial')!
    const box=new THREE.Box3().setFromObject(mesh)
    expect(box.getSize(new THREE.Vector3()).x).toBeCloseTo(wall.width)
    expect(box.getSize(new THREE.Vector3()).z).toBeCloseTo(wall.depth)
    model.group.traverse(o=>{
      if(o instanceof THREE.Mesh && o.name.startsWith('dining-standalone-')){
        const b=new THREE.Box3().setFromObject(o)
        expect(b.min.x-housePlacement.x).toBeGreaterThanOrEqual(bench.x-.001)
        expect(b.max.x-housePlacement.x).toBeLessThanOrEqual(bench.x+bench.width+.001)
        expect(b.min.z-housePlacement.z).toBeGreaterThanOrEqual(bench.z-.001)
        expect(b.max.z-housePlacement.z).toBeLessThanOrEqual(bench.z+bench.depth+.001)
      }
    })
    // Actual walk-mode geometry uses the moved modern DG desk; the old
    // eastern desk lamp must not remain in the room.
    const desk=makeFloor('DG','east',s.windows,true,s.bathPlan).furniture.find(f=>f.id==='child1-desk')!
    const lamp=model.group.getObjectByName('DG-north-desk-physical')!
    const bounds=new THREE.Box3().setFromObject(lamp)
    expect(bounds.min.y).toBeCloseTo(6.03+desk.height,5)
    expect(bounds.min.x-housePlacement.x).toBeGreaterThan(desk.x)
    expect(bounds.max.x-housePlacement.x).toBeLessThan(desk.x+desk.width)
    for(const id of ['DG-north','DG-south','DG-hall']) expect(model.group.getObjectByName(id+'-ceiling-mount')).toBeTruthy()

    const door=model.doors.find(d=>d.id==='EG-e06-terrace')!
    expect(door).toBeTruthy()
    const obstacles=[...floor.furniture.flatMap(f=>furnitureVolumes(f).map(r=>({...r,id:f.id}))),...floor.walls.filter(w=>w.id!=='south').flatMap(w=>wallSolids(w,floor.height))]
    for(let i=0;i<=45;i++){
      model.setOpening(door.id,i/45);door.pivot.updateWorldMatrix(true,false)
      for(let u=0;u<=60;u++)for(const dz of [-.5,.5]){
        const p=new THREE.Vector3(u*door.size.x/60,0,dz*door.size.z).applyMatrix4(door.pivot.matrixWorld)
        const x=p.x-housePlacement.x,z=p.z-housePlacement.z
        for(const o of obstacles) expect(x>o.x+.001&&x<o.x+o.width-.001&&z>o.z+.001&&z<o.z+o.depth-.001,door.id+' / '+o.id).toBe(false)
      }
    }
    model.setOpening(door.id,0)
    const camera=new THREE.PerspectiveCamera(),walker=createWalker(model,camera,at(3.1,6.85))
    try {
      const follow=(route:number[][])=>{
        walker.teleport(at(route[0][0],route[0][1]));for(let i=0;i<15;i++)walker.tick()
        walker.keys.add('KeyW')
        for(const [x,z] of route.slice(1)){
          const goal=at(x,z);let frames=0
          while(Math.hypot(walker.position().x-goal.x,walker.position().z-goal.z)>.08&&frames++<240){
            camera.lookAt(goal.x,camera.position.y,goal.z);camera.updateMatrixWorld(true);walker.tick()
          }
          expect(frames,'route '+x+','+z+' at '+JSON.stringify(walker.position())).toBeLessThan(240)
        }
        walker.keys.clear()
      }
      follow([[3.10,6.72],[4.30,6.72],[5.95,6.72],[6.05,8.85],[5.70,9.52]])
      follow([[2.72,9.73],[3.25,9.73],[4.10,9.73],[5.65,9.73]])
      follow([[2.40,7.025],[1.75,7.025],[1.05,7.025]])
    } finally { walker.dispose() }
  } finally { model.dispose() }
},60000)

test('Sitznische ceiling lamps all mount to the board bays, including dining table',async()=>{
  const {checkEgCeilingMounts}=await import('./fixtureBoardMountChecks')
  checkEgCeilingMounts()
})

test('Sitznische shares supported DG lamps and furniture-following fixtures',async()=>{
  const {checkDgFixtureSupport,checkFurnitureLightSupport}=await import('./fixtureSupportChecks')
  checkDgFixtureSupport('quer')
  checkFurnitureLightSupport(['EG','OG','DG'].map(id=>makeFloor(id as 'EG'|'OG'|'DG','east',s.windows,true,s.bathPlan,s.galleryPlan)))
})

test('actual roofless 3D cutaway omits floating ceiling lights but keeps attached DG desk lamps',()=>{
  const model=buildScene('DG',false,false,true,false,true,{east:false},{east:s.windows,bathPlan:s.bathPlan,galleryPlan:s.galleryPlan},'hidden',true)
  try {
    expect(model.group.getObjectByName('main-roof-core')).toBeUndefined()
    for(const id of ['DG-north','DG-south','DG-hall']) expect(model.group.getObjectByName(id+'-physical')).toBeUndefined()
    expect(model.group.getObjectByName('DG-north-desk-physical')).toBeTruthy()
    expect(model.group.getObjectByName('DG-south-desk-physical')).toBeTruthy()
  } finally {model.dispose()}
},30000)

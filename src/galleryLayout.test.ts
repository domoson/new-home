import { afterAll, beforeAll, expect, test, vi } from 'vitest'
import * as THREE from 'three'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import FloorPlan from './FloorPlan'
import { initialSettings, applyFamilyStudy } from './context'
import { galleryNiche as g } from './galleryLayout'
import { furnitureVolumes, housePlacement, makeFloor, roomArea, stairOpeningPartsFor, wallSolids, type Rect } from './model'
import { buildScene } from './scene'
import { emptyDesignLibrary, readSceneSettings, savedSnapshot, startupScene } from './sceneDesigns'
import { createWalker, initializePhysics } from './walk'
import { windowEditError } from './windowEdits'
beforeAll(()=>{
  if ('document' in globalThis) return
  const gradient={addColorStop(){}}
  const context=new Proxy({}, {get:(_,p)=>p==='createLinearGradient'||p==='createRadialGradient'?()=>gradient:p==='getImageData'?()=>({data:new Uint8ClampedArray(4)}):p==='createImageData'?(w:number,h:number)=>({data:new Uint8ClampedArray(w*h*4)}):()=>{}})
  vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>context})})
})
afterAll(()=>vi.unstubAllGlobals())
const s=initialSettings
const og=(plan=initialSettings.galleryPlan)=>makeFloor('OG','east',s.windows,s.entryRecess,s.bathPlan,plan)
const overlap=(a:Rect,b:Rect)=>a.x<b.x+b.width-1e-6&&b.x<a.x+a.width-1e-6&&a.z<b.z+b.depth-1e-6&&b.z<a.z+a.depth-1e-6
const historic=()=>makeFloor('OG','east',s.windows,s.entryRecess,s.bathPlan)
test('15 cm shift, one straight partition, unchanged shell and bathroom; exact floor areas and useful storage',()=>{
  const floor=og(), old=historic(), wall=floor.walls.find(w=>w.id==='og_gallery_straight')!, byId=(id:string)=>floor.furniture.find(f=>f.id===id)!
  expect(s.galleryPlan).toBe('flurnische')
  expect(wall.x).toBeCloseTo(old.walls.find(w=>w.id==='og_sleep_e')!.x-.15)
  expect(wall.width).toBeCloseTo(.155)
  expect(wall.z+wall.depth).toBeCloseTo(10.239)
  expect(floor.walls.some(w=>w.id==='og_sleep_e'||w.id==='og_hall_e_south')).toBe(false)
  const office=floor.walls.find(w=>w.id==='og_store_study')!, entry=office.openings[0]
  expect(office.x).toBeCloseTo(wall.x+wall.width)
  expect(office.x+entry.start).toBeCloseTo(g.doorStart)
  expect(entry).toMatchObject({id:'office',width:.884,hinge:undefined,swing:'reverse'})
  expect(floor.walls.filter(w=>['east','west','south','north','og_bath_entry','og_bath_store'].includes(w.id))).toEqual(old.walls.filter(w=>['east','west','south','north','og_bath_entry','og_bath_store'].includes(w.id)))
  const wardrobe=byId('sleep-wardrobe'),bed=byId('parents-bed'),commode=byId('gallery-hall-commode'),sideboard=byId('gallery-sideboard-s')
  expect([commode.width,commode.depth]).toEqual([.40,.86])
  expect(commode.x-g.stairEdge).toBeCloseTo(1.234)
  expect(wardrobe.x-bed.x-bed.width).toBeCloseTo(.958)
  expect(wardrobe.width).toBe(.60)
  expect(wardrobe.depth).toBeCloseTo(3.729)
  expect(sideboard.width).toBe(1.8)
  const room=(id:string,f= floor)=>roomArea(f.rooms.find(r=>r.id===id)!,'OG').floor
  expect(room('bedroom')).toBeCloseTo(room('bedroom',old)-.15*3.949)
  expect(room('office')).toBeGreaterThan(room('office',old))
  expect(room('hall')).toBeGreaterThan(room('hall',old))
  expect(room('bath')).toEqual(room('bath',old))
  for(const item of floor.furniture) for(const w of floor.walls) if((w.height??floor.height)>(item.bottom??0)+1e-6) expect(overlap(w,item),item.id+' / '+w.id).toBe(false)
  for(const rm of floor.rooms) for(const p of rm.parts) {
    for(const w of floor.walls) expect(overlap(p,w),rm.id+' / '+w.id).toBe(false)
    for(const o of floor.rooms.filter(r=>r.id!==rm.id).flatMap(r=>r.parts)) expect(overlap(p,o),rm.id).toBe(false)
    for(const o of stairOpeningPartsFor('OG')) expect(overlap(p,o),rm.id+' / stair').toBe(false)
  }
  for(const w of floor.walls.filter(w=>['east','west','north','south'].includes(w.id))) for(const o of w.openings) expect(windowEditError(floor,w,o),o.id).toBe('')
  const html=renderToStaticMarkup(createElement(FloorPlan,{floor,selected:'hall',onSelect:()=>{},dimensions:true,furnished:true,zoom:1,onZoom:()=>{}}))
  expect(html).toContain('data-wall="og_gallery_straight"')
  expect(html).toContain('data-furniture="gallery-hall-commode"')
})
test('new default round trips; old named snapshots keep old layout and historical windows',()=>{
  expect(startupScene(emptyDesignLibrary()).galleryPlan).toBe('flurnische')
  const {galleryPlan,...old}=s
  const saved=startupScene(savedSnapshot(emptyDesignLibrary(),'Meine bisherige Galerie',old,'historic'))
  expect(saved.galleryPlan).toBeUndefined()
  expect(makeFloor('OG','east',saved.windows,saved.entryRecess,saved.bathPlan,saved.galleryPlan).walls.find(w=>w.id==='og_sleep_e')).toBeTruthy()
  expect(readSceneSettings(s).galleryPlan).toBe('flurnische')
  expect(applyFamilyStudy(s,'daenisch').galleryPlan).toBeUndefined()
  expect(applyFamilyStudy(s,'band').galleryPlan).toBe('flurnische')
})
test('actual 3D door and window leaves sweep freely and avatar walks gallery, bath, bedroom',async()=>{
  await initializePhysics()
  const floor=og(),scene=buildScene('OG',true,false,true,false,true,{}, {east:s.windows,bathPlan:s.bathPlan,galleryPlan:s.galleryPlan})
  try {
    expect(scene.group.getObjectByName('OG-wall-og_gallery_straight')).toBeTruthy()
    expect(scene.group.getObjectByName('OG-wall-og_sleep_e')).toBeFalsy()
    expect(scene.doors.some(d=>d.id==='OG-office')).toBe(true)
    const obstacles=[...floor.furniture.flatMap(item=>furnitureVolumes(item).map(r=>({...r,id:item.id}))),...floor.walls.flatMap(w=>wallSolids(w,floor.height))]
    const hits=new Set<string>()
    for(const leaf of scene.doors) {
      const wall=floor.walls.find(w=>w.openings.some(o=>['OG-'+o.id,'OG-'+o.id+'-secondary','OG-'+o.id+'-tertiary'].includes(leaf.id)))
      if(!wall)continue
      const bottom=leaf.position.y-floor.elevation
      const nearby=obstacles.filter(o=>o.id!==wall.id&&o.bottom+o.height>bottom+.001&&o.bottom<bottom+leaf.size.y-.001)
      for(let step=0;step<=45;step++){
        scene.setOpening(leaf.id,step/45);leaf.pivot.updateWorldMatrix(true,false)
        for(let u=0;u<=60;u++)for(const side of [-.5,.5]){
          const p=new THREE.Vector3(u*leaf.size.x/60,0,side*leaf.size.z).applyMatrix4(leaf.pivot.matrixWorld)
          const x=p.x-housePlacement.x,z=p.z-housePlacement.z
          for(const o of nearby) if(x>o.x+.001&&x<o.x+o.width-.001&&z>o.z+.001&&z<o.z+o.depth-.001)hits.add(leaf.id+' / '+o.id)
        }
      }
    }
    expect([...hits]).toEqual([])
    for(const id of ['OG-office','OG-bedroom','OG-bath'])scene.setOpening(id,1)
    const at=(x:number,z:number)=>new THREE.Vector3(x+housePlacement.x,floor.elevation,z+housePlacement.z)
    const walker=createWalker(scene,new THREE.PerspectiveCamera(65,1,.05,250),at(3.03,4.2))
    try {
      for(const [x,z]of [[3.03,4.2],[4.55,4.2],[4.55,4.92],[4.55,5.75],[5.3,6.7],[3.0,5.55],[2.78,6.18],[2.7,7.52],[3.08,2.95],[3.08,2.46],[3.22,1.66]]) {
        const pos=at(x,z);walker.teleport(pos);for(let i=0;i<15;i++)walker.tick()
        expect(walker.position().y-floor.elevation).toBeCloseTo(.875,1)
        expect(walker.position().x).toBeCloseTo(pos.x,1)
        expect(walker.position().z).toBeCloseTo(pos.z,1)
      }
    } finally {walker.dispose()}
  } finally {scene.dispose()}
},90000)

import { beforeAll, expect, test } from 'vitest'
import { createWalker, initializePhysics } from './walk'
import { Box3, Mesh, PerspectiveCamera, Vector3 } from 'three'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import FloorPlan from './FloorPlan'
import { crossShower as q } from './crossShower'
import { applyFamilyStudy, initialSettings } from './context'
import { familyBath, crossBathPrivacyHeight } from './familyPlan'
import { furnitureVolumes, housePlacement, makeFloor, roomArea, wallSolids, type Rect } from './model'
import { buildScene } from './scene'
import { emptyDesignLibrary, readSceneSettings, savedSnapshot, startupScene } from './sceneDesigns'
import { windowDraft, windowEditError } from './windowEdits'
import { frenchBalconyTop, windowMullionStarts, windowPanels } from './windowLayout'

beforeAll(() => {
  if ('document' in globalThis) return
  const gradient = { addColorStop() {} }
  const context = new Proxy({}, {
    get: (_target, prop) => prop === 'createLinearGradient' || prop === 'createRadialGradient'
      ? () => gradient
      : prop === 'createImageData'
        ? (width: number, height: number) => ({ data: new Uint8ClampedArray(width * height * 4) })
        : prop === 'getImageData'
          ? () => ({ data: new Uint8ClampedArray(4) })
          : () => {},
  })
  Object.assign(globalThis, { document: { createElement: () => ({ width: 0, height: 0, getContext: () => context }) } })
})

test('fresh start, mixed studies and unversioned snapshots are distinct', () => {
  expect(initialSettings).toMatchObject({familyStudy:'paar',bathPlan:'quer'})
  expect(applyFamilyStudy(initialSettings,'paar')).toMatchObject({familyStudy:'paar',bathPlan:'quer'})
  expect(applyFamilyStudy(initialSettings,'band')).toMatchObject({familyStudy:'band',bathPlan:'quer'})
  expect(startupScene(emptyDesignLibrary())).toMatchObject({familyStudy:'paar',bathPlan:'quer'})
  const saved = {...initialSettings,bathPlan:'ost' as const}
  expect(startupScene(savedSnapshot(emptyDesignLibrary(),'Meine Ostdusche',saved))).toMatchObject({familyStudy:'paar',bathPlan:'ost'})
  expect(readSceneSettings(JSON.parse(JSON.stringify(saved)))).toMatchObject(saved)
  const {familyStudy, bathPlan, ...old} = applyFamilyStudy(initialSettings,'daenisch')
  expect(familyStudy).toBe('daenisch')
  expect(bathPlan).toBeUndefined()
  expect(readSceneSettings(old).bathPlan).toBeUndefined()
})

function overlap(a: Rect,b: Rect) {
  return Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x) > 1e-6 &&
         Math.min(a.z+a.depth,b.z+b.depth)-Math.max(a.z,b.z) > 1e-6
}

for (const [study,bathPlan] of [['paar','quer'],['paar','ost'],['paar-alt','quer'],['band','quer']] as const) {
  const name = study+' / '+bathPlan
  const s = {...applyFamilyStudy(initialSettings,study),bathPlan}
  const floors = (['EG','OG','DG'] as const).map(id => makeFloor(id,'east',s.windows,true,s.bathPlan))

  test(name+' · actual openings, gable axes and room boundaries', () => {
    for (const {id} of floors) {
      const editable = makeFloor(id,'east',s.windows,false,s.bathPlan)
      for (const wall of editable.walls) for (const o of wall.openings) if (o.kind==='window') {
        expect(windowEditError(editable,wall,o),o.id).toBe('')
        expect(o.sill+o.height,o.id).toBeCloseTo(2.22,5)
        for (const p of windowPanels(o)) if (!p.fixed) {
          const narrowOffice = study === 'paar' && ['o03-study-east','o05-study-south'].includes(o.id)
          // The 54 cm north bathroom field is ventilation-only, not an escape window.
          const narrowBath = study === 'paar' && o.id === 'o02-bath'
          expect(p.width,o.id).toBeGreaterThan(narrowBath ? .42 : narrowOffice ? .50 : o.width <= .62 ? .47 : .57)
        }
      }
    }
    const [,og,dg] = floors
    const axes = (floor: typeof og) => floor.walls.find(w=>w.id==='east')!.openings.map(o=>o.start+o.width/2)
    // The revised gallery follows only the fixed north field, while the
    // revised south child keeps the existing 4 cm ridgeward shift.
    axes(dg).forEach((a,i)=>{if(study!=='paar') expect(a).toBeCloseTo(axes(og)[i],5)})
    const kids = dg.rooms.filter(r=>r.id.startsWith('child-')).map(r=>roomArea(r,'DG').living)
    expect(Math.abs(kids[0]-kids[1])).toBeLessThan(.02)
    for (const f of floors) for (const item of f.furniture) {
      if (!/^(child|study|guest-sofa|gallery|sleep|bath-)/.test(item.id)) continue
      for (const wall of f.walls) {
        expect(overlap(wall,item),item.id+' / '+wall.id).toBe(false)
      }
    }
    const bath = familyBath(s.bathPlan!)
    const items = [...bath.walls,...bath.furniture]
    for(const [i,a] of items.entries()) for(const b of items.slice(i+1)) {
      // The bench intentionally occupies the end of the wet-room floor.
      if ([a.id,b.id].includes('bath-shower-seat') && [a.id,b.id].includes('bath-shower')) continue
      expect(overlap(a,b),a.id+' / '+b.id).toBe(false)
    }
    const byId = (id:string) => items.find(i=>i.id===id)!
    const wc = byId('bath-wc'), tub=byId('bath-tub')
    if (bathPlan==='ost') {
      const glass=byId('og_bath_glass')
      expect(glass.z-tub.z-tub.depth).toBeGreaterThan(.79)
      expect(glass.x-wc.x-wc.width).toBeGreaterThan(1)
      expect(bath.furniture.some(i=>i.id==='bath-shower-seat')).toBe(false)
    } else {
      const screen=byId('og_bath_shower_screen'), privacy=byId('og_bath_privacy')
      const cistern=byId('og_bath_cistern')
      expect(privacy).toMatchObject({height:crossBathPrivacyHeight})
      expect(cistern).toMatchObject({height:crossBathPrivacyHeight})
      expect(privacy.z).toBeCloseTo(cistern.z+cistern.depth)
      const north=og.walls.find(w=>w.id==='north')!,window=north.openings.find(o=>o.id==='o02-bath')!
      expect(crossBathPrivacyHeight-window.sill).toBeCloseTo(.10)
      expect(privacy.x-north.x-window.start-window.width).toBeCloseTo(.015)
      expect(screen.z-tub.z-tub.depth).toBeCloseTo(.869,5)
      const dx=privacy.x-screen.x-screen.width, dz=screen.z-privacy.z-privacy.depth
      expect(Math.hypot(dx,dz)).toBeGreaterThan(.86)
      expect(6.85-screen.x-screen.width).toBeCloseTo(1.402)
      expect(wc.x-screen.x-screen.width).toBeGreaterThan(.80)
    }
    expect(roomArea(og.rooms.find(r=>r.id==='bath')!,'OG').floor).toBeGreaterThan(10.2)
    expect(roomArea(og.rooms.find(r=>r.id==='tech')!,'OG').floor).toBeCloseTo(7.0005,2)
    expect(og.walls.find(w=>w.id==='og_bath_store')).toEqual(makeFloor('OG').walls.find(w=>w.id==='og_bath_store'))
  })

  test(name+' · sweep the actual hinged leaves against furniture and walls', async () => {
    await initializePhysics()
    const scene=buildScene('EG',true,true,true,false,true,{east:false},{east:s.windows,bathPlan:s.bathPlan},'shell',true)
    try {
      const walker=createWalker(scene,new PerspectiveCamera(65,1,.05,250),new Vector3(3.6,0,7.2+housePlacement.z))
      try {
        for(const f of floors) for(const room of f.rooms) {
          const [x,z]=room.spawn
          walker.teleport(new Vector3(x+housePlacement.x,f.elevation,z+housePlacement.z))
          for(let step=0;step<15;step++) walker.tick()
          expect(Math.abs(walker.position().y-f.elevation-.875),f.id+' / '+room.id).toBeLessThan(.12)
        }
      } finally { walker.dispose() }
      const hits=new Set<string>()
      const checked=new Set<string>()
      for(const f of floors) {
        const furniture = f.furniture.flatMap(item=>furnitureVolumes(item).map(r=>({...r,id:item.id})))
        const obstacles=[...furniture,...f.walls.flatMap(w=>wallSolids(w,f.height))]
        for(const leaf of scene.doors) {
          const wall=f.walls.find(w=>w.openings.some(o=>[f.id+'-'+o.id,f.id+'-'+o.id+'-secondary'].includes(leaf.id)))
          if(!wall) continue
          checked.add(leaf.id)
          const bottom=leaf.position.y-f.elevation
          if(leaf.id.startsWith('EG-e04-kitchen')) expect(bottom).toBeGreaterThan(1.239)
          const nearby=obstacles.filter(o=>o.id!==wall.id && o.bottom+o.height>bottom+.001 && o.bottom<bottom+leaf.size.y-.001)
          for(let step=0;step<=45;step++) {
            scene.setOpening(leaf.id,step/45)
            leaf.pivot.updateWorldMatrix(true,false)
            for(let u=0;u<=60;u++) for(const side of [-.5,.5]) {
              const point=new Vector3(u*leaf.size.x/60,0,side*leaf.size.z).applyMatrix4(leaf.pivot.matrixWorld)
              const x=point.x-housePlacement.x, z=point.z-housePlacement.z
              for(const o of nearby) if(x>o.x+.001 && x<o.x+o.width-.001 && z>o.z+.001 && z<o.z+o.depth-.001) hits.add(leaf.id+' / '+o.id)
            }
          }
        }
      }
      expect(checked.size).toBe(study==='paar'?19:20) // The asymmetric bedroom replaces two opening leaves with one.
      expect([...hits]).toEqual([])
    } finally { scene.dispose() }
  },60000)
}

test('family roof fits 25 portrait modules around the south light and north-west work bay', async () => {
  const {roofWindows,roofWindowsFor,roofPanels,roofHeight,roofEnvelope,area}=await import('./model')
  const {solarPanelsFor,solarRoofWindowsFor,roofAreaGap,solarKwFor,roofSlopeLength}=await import('./solarRoof')
  const {roomDaylight}=await import('./roomDaylight')
  const {openingLabels}=await import('./openingDimensions')
  const s=applyFamilyStudy(initialSettings,'paar')
  const f=makeFloor('DG','east',s.windows,true,s.bathPlan)
  const windows=roofWindowsFor(s.bathPlan)
  const [a,b,south]=windows
  expect(windows).toHaveLength(3)
  expect(south).toMatchObject({id:roofWindows[1].id,width:.94,length:1.4})
  expect(south.x).toBeCloseTo(2.044,3)
  expect(south.z).toBeCloseTo(7.425,3)
  expect(b.x-a.x-a.width).toBeCloseTo(.12)
  expect((a.x+b.x+b.width)/2).toBeLessThan(2)
  expect(a.z).toEqual(b.z)
  expect(a.width).toEqual(.94)
  expect(a.length).toEqual(1.4)
  expect(area(roofPanels(windows))+area(windows)).toBeCloseTo(area([roofEnvelope()]))
  for(const panel of roofPanels(windows)) for(const w of windows) expect(overlap(panel,w)).toBe(false)
  const pv=solarPanelsFor(s.bathPlan)
  expect(pv.filter(p=>p.side==='north')).toHaveLength(11)
  const panels=pv.filter(p=>p.side==='south')
  expect(panels).toHaveLength(14)
  expect(panels.every(p=>p.portrait && p.width<p.length)).toBe(true)
  expect([...new Set(panels.map(p=>p.t))].map(t=>panels.filter(p=>p.t===t).length)).toEqual([5,4,5])
  for(const p of panels) {
    expect(p.x).toBeGreaterThanOrEqual(.70-1e-8)
    expect(p.x+p.width).toBeLessThan(roofEnvelope().width-.66)
    expect(p.t).toBeGreaterThan(.50)
    for(const q of panels) if(p!==q) expect(roofAreaGap(p,q)).toBeGreaterThanOrEqual(.02-1e-8)
  }
  expect(solarKwFor(s.bathPlan)).toBeCloseTo(11.5)
  for(const p of pv) {
    for(const w of solarRoofWindowsFor(s.bathPlan).filter(w=>w.side===p.side)) expect(roofAreaGap(p,w)).toBeGreaterThan(.20)
    expect(p.t+p.length).toBeLessThan(roofSlopeLength(p.side)-.2)
  }
  const desk=f.furniture.find(x=>x.id==='child1-desk')!,chair=f.furniture.find(x=>x.id==='child1-chair')!
  expect(desk.x).toBeLessThan(a.x)
  expect(desk.x+desk.width).toBeGreaterThan(b.x+b.width)
  expect(chair.z).toBeGreaterThan(desk.z+desk.depth)
  expect(roofHeight(chair.z+chair.depth)).toBeGreaterThan(2)
  expect(roomDaylight('DG','east',s.windows,s.bathPlan).find(r=>r.id==='DG-child-north')!.glazing)
    .toBeCloseTo(2*.94*1.4+1.16*2.22)
  expect(openingLabels(f).filter(o=>o.id.includes('skylight'))).toHaveLength(3)
  const scene=buildScene('DG',true,true,true,false,true,{east:false},{east:s.windows,bathPlan:s.bathPlan},'shell',true)
  try {
    for(const w of windows) {
      expect(scene.doors.some(d=>d.id===w.id)).toBe(true)
      expect(scene.group.getObjectByName(w.id+'-roller')).toBeDefined()
    }
    expect((scene.group.getObjectByName('solar-module-black-frames') as import('three').InstancedMesh).count).toBe(25)
    expect((scene.group.getObjectByName('solar-glass-south') as import('three').InstancedMesh).count).toBe(14)
  } finally {scene.dispose()}
})

test('B cross-shower tiled seat and screen are the same in room area, actual plan, collision and 3D fittings',async()=>{
  const s=applyFamilyStudy(initialSettings,'paar'), f=makeFloor('OG','east',s.windows,true,'quer')
  const original=makeFloor('OG','east',s.windows,true,'ost')
  const screen=f.walls.find(w=>w.id==='og_bath_shower_screen')!, seat=f.furniture.find(i=>i.id==='bath-shower-seat')!, shower=f.furniture.find(i=>i.id==='bath-shower')!
  expect(screen).toMatchObject({width:1.50,depth:.115,height:2.12})
  expect(f.height-screen.height!).toBeCloseTo(.48)
  expect(seat).toMatchObject({x:q.x,z:q.z,width:.42,depth:1.08,height:.47})
  expect(shower).toMatchObject({x:q.x,z:q.z,width:1.70,depth:1.08,showerLayout:'cross-seat'})
  expect(shower.width-seat.width).toBeCloseTo(1.28)
  expect(overlap(shower,seat)).toBe(true)
  expect(overlap(screen,shower)).toBe(false)
  const bath=f.rooms.find(r=>r.id==='bath')!
  const seatCenter={x:seat.x+seat.width/2,z:seat.z+seat.depth/2}
  expect(bath.parts.some(p=>seatCenter.x>=p.x&&seatCenter.x<=p.x+p.width&&seatCenter.z>=p.z&&seatCenter.z<=p.z+p.depth)).toBe(true)
  expect(q.drain.x-q.drain.width/2).toBeGreaterThan(q.seat.depth)
  expect(q.rain.x-q.rain.radius).toBeGreaterThan(q.seat.depth)
  expect(q.mixer.x-.11).toBeGreaterThan(q.hand.x+.04)
  const markup=renderToStaticMarkup(createElement(FloorPlan,{floor:f,selected:'bath',onSelect:()=>{},dimensions:true,furnished:true,zoom:1,onZoom:()=>{}}))
  for(const name of ['data-wall="og_bath_shower_screen"','data-furniture="bath-shower-seat"','data-shower-rain-head="true"','data-shower-drain="true"','data-shower-mixer="true"','data-shower-handset="true"','data-shower-grab="true"']) expect(markup).toContain(name)
  expect(original.walls.some(w=>w.id==='og_bath_glass')).toBe(true)
  expect(original.furniture.some(i=>i.id==='bath-shower-seat')).toBe(false)
  const scene=buildScene('OG',false,false,true,false,true,{east:false},{east:s.windows,bathPlan:'quer'},'shell',true)
  try {
    scene.group.updateMatrixWorld(true)
    const offset=new Vector3(housePlacement.x,f.elevation,housePlacement.z)
    const point=(name:string)=>scene.group.getObjectByName(name)!.getWorldPosition(new Vector3()).sub(offset)
    const box=(name:string)=>new Box3().setFromObject(scene.group.getObjectByName(name)!)
    const screenObject=scene.group.getObjectByName('OG-wall-og_bath_shower_screen') as Mesh
    expect(screenObject).toBeDefined()
    expect((screenObject.material as import('three').Material).transparent).toBe(false)
    const dims=box('OG-wall-og_bath_shower_screen').getSize(new Vector3())
    expect(dims.x).toBeCloseTo(1.50)
    expect(dims.y).toBeCloseTo(2.12)
    expect(dims.z).toBeCloseTo(.115)
    expect(scene.group.getObjectByName('bath-glass-edge')).toBeUndefined()
    // Actual rendered L-shaped wall and cistern: no ledge/step and no
    // overlap with the window or its moving leaf. Both tops use limestone.
    const privacy=box('OG-wall-og_bath_privacy'),cistern=box('OG-wall-og_bath_cistern')
    expect(privacy.max.y-f.elevation).toBeCloseTo(1.30)
    expect(cistern.max.y).toBeCloseTo(privacy.max.y)
    expect(privacy.min.z).toBeCloseTo(cistern.max.z)
    const privacyMesh=scene.group.getObjectByName('OG-wall-og_bath_privacy') as Mesh,cisternMesh=scene.group.getObjectByName('OG-wall-og_bath_cistern') as Mesh
    expect(privacyMesh.material).toBe(cisternMesh.material)
    const sashes=scene.doors.filter(d=>d.id.startsWith('OG-o02-bath'))
    expect(sashes.length).toBeGreaterThan(0)
    for(const sash of sashes){
      for(let i=0;i<=45;i++){scene.setOpening(sash.id,i/45);sash.pivot.updateWorldMatrix(true,false);for(let u=0;u<=60;u++)for(const dy of [0,.015,.03,.06])for(const dz of [-.5,.5]){const p=new Vector3(u*sash.size.x/60,dy,dz*sash.size.z).applyMatrix4(sash.pivot.matrixWorld);expect(privacy.containsPoint(p)).toBe(false);expect(cistern.containsPoint(p)).toBe(false)}}
      scene.setOpening(sash.id,0)
    }
    const seatBox=box('bath-shower-seat-tiled-seat')
    expect(seatBox.max.y-f.elevation).toBeCloseTo(.47)
    expect(seatBox.min.x-housePlacement.x).toBeCloseTo(q.x)
    const rain=point('bath-shower-rain-head')
    expect(rain.x).toBeCloseTo(q.x+q.rain.x)
    expect(rain.z).toBeCloseTo(q.z+q.depth-q.rain.projection)
    expect(rain.y).toBeCloseTo(q.rain.height)
    const armBox=box('bath-shower-rain-arm')
    expect(armBox.max.z-housePlacement.z).toBeGreaterThan(q.z+q.depth-.01)
    const mixer=point('bath-shower-concealed-control')
    expect(mixer.x).toBeCloseTo(q.x+q.mixer.x)
    expect(mixer.y).toBeCloseTo(q.mixer.height)
    expect(mixer.z).toBeGreaterThan(q.z+q.depth-.04)
    const holder=point('bath-shower-hand-holder')
    expect(holder.y).toBeCloseTo(q.hand.holder)
    expect(holder.x).toBeCloseTo(q.x+q.hand.x)
    expect(scene.group.getObjectByName('bath-shower-grab-rail')).toBeDefined()
    expect(box('bath-shower-linear-drain').min.x).toBeGreaterThan(seatBox.max.x)
    const seatCollider=scene.colliders.find(c=>Math.abs(c.position.x-(q.x+q.seat.depth/2+housePlacement.x))<1e-5&&Math.abs(c.position.y-(f.elevation+q.seat.height/2))<1e-5)
    expect(seatCollider?.size.x).toBeCloseTo(.42)
    expect(seatCollider?.size.z).toBeCloseTo(1.08)
    // An east approach and the clear standing space remain available.
    await initializePhysics()
    const walker=createWalker(scene,new PerspectiveCamera(65,1,.05,250),new Vector3(q.x+q.width+.4+housePlacement.x,f.elevation,q.z+q.depth/2+housePlacement.z))
    try {
      for(const x of [q.x+q.width+.45,q.x+q.width,q.x+.98]) {
        const pos=new Vector3(x+housePlacement.x,f.elevation,q.z+q.depth/2+housePlacement.z)
        walker.teleport(pos)
        for(let i=0;i<15;i++)walker.tick()
        expect(walker.position().y-f.elevation).toBeCloseTo(.875,1)
        expect(walker.position().x).toBeCloseTo(pos.x,1)
      }
    } finally {walker.dispose()}
  } finally {scene.dispose()}
},60000)

test('revised A is an asymmetrical two-field study with unchanged terrace and floor-height child windows', async () => {
  const s = readSceneSettings(initialSettings)
  const eg = makeFloor('EG','east',s.windows,true,s.bathPlan)
  const og = makeFloor('OG','east',s.windows,true,s.bathPlan)
  const dg = makeFloor('DG','east',s.windows,true,s.bathPlan)
  const opening=(f:typeof og,id:string)=>f.walls.flatMap(w=>w.openings).find(o=>o.id===id)!
  const south=eg.walls.find(w=>w.id==='south')!
  const terrace=opening(eg,'e06-terrace'), fixed=opening(eg,'e06w-living-south')
  expect(south.x + terrace.start).toBeCloseTo(2.335,6)
  expect(terrace.start + terrace.width).toBeCloseTo(fixed.start,6)
  expect(terrace.width + fixed.width).toBeCloseTo(4.30,6)
  const door=windowPanels(terrace).find(p=>!p.fixed)!
  expect(door.hinge).toBe('end')
  expect(door.width).toBeGreaterThan(.95)
  expect(windowPanels(fixed).every(p=>p.fixed)).toBe(true)
  expect(windowMullionStarts(terrace)[0]+.04).toBeCloseTo(1.08)
  const board=eg.furniture.find(f=>f.id==='tv-lowboard')!,tv=eg.furniture.find(f=>f.id==='tv')!, shelf=eg.furniture.find(f=>f.id==='tylko-living')
  expect(board.x).toBeCloseTo(.449,6)
  expect(board.x+board.width+.10).toBeCloseTo(south.x+terrace.start,6)
  expect(tv.x+tv.width/2).toBeCloseTo(board.x+board.width/2,6)
  expect(shelf).toBeUndefined()
  const bedroom=opening(og,'o04-sleep-south'), ogSouth=og.walls.find(w=>w.id==='south')!
  expect(ogSouth.x+bedroom.start+bedroom.width/2).toBeCloseTo(south.x+terrace.start,6)
  expect(og.furniture.find(f=>f.id==='sleep-wardrobe')!.x-(ogSouth.x+bedroom.start+bedroom.width)).toBeGreaterThan(.20)
  expect([bedroom.width,bedroom.sill,bedroom.height]).toEqual([1.82,0,2.22])
  expect(windowMullionStarts(bedroom).map(c=>c+.04)).toEqual([expect.closeTo(1.20)])
  expect(windowPanels(bedroom).map(p=>p.fixed)).toEqual([false,true])
  expect(windowPanels(bedroom)[0].width).toBeCloseTo(1.09)
  expect(frenchBalconyTop(bedroom)).toBe(1.05)
  for(const id of ['o03-study-east','o05-study-south']) {
    const o=opening(og,id), p=windowPanels(o), cuts=windowMullionStarts(o)
    expect(o.width).toBeCloseTo(1.82)
    expect([o.sill,o.height]).toEqual([.90,1.32])
    expect(cuts.map(c=>c+.04)).toEqual([expect.closeTo(.62)])
    expect(p.map(p=>p.fixed)).toEqual([false,true])
    expect(p[0].hinge).toBe(id==='o03-study-east'?'end':'start')
    expect(p.map(p=>p.width)).toEqual([expect.closeTo(.51),expect.closeTo(1.09)])
    expect(windowDraft(o).windowLayout.split).toBeCloseTo(.62/1.82)
  }
  for(const [id,width] of [['d01-child1-east',1.16],['d02-child2-east',1.16]] as const) {
    const o=opening(dg,id)
    expect(o.sill).toBe(0)
    expect(o.height).toBeCloseTo(2.22)
    expect(o.width).toBeCloseTo(width)
    expect(frenchBalconyTop(o)).toBe(1.05)
  }
  const north=opening(dg,'d01-child1-east'), gallery=opening(og,'o03a-gallery-east'), child=opening(dg,'d02-child2-east'), office=opening(og,'o03-study-east')
  expect([gallery.start,gallery.width,gallery.sill,gallery.height]).toEqual([north.start,.494,north.sill,north.height])
  expect(gallery.width).toBeCloseTo(windowMullionStarts(north)[0]+.04)
  expect(windowPanels(north).map(p=>p.fixed)).toEqual([true,false])
  expect(frenchBalconyTop(gallery)).toBe(0)
  expect(windowPanels(gallery).map(p=>p.fixed)).toEqual([true])
  expect(og.furniture.some(f=>f.id==='gallery-window-seat')).toBe(false)
  expect(og.furniture.filter(f=>f.id.startsWith('gallery-')).map(f=>f.id)).toEqual(['gallery-cabinet-n','gallery-sideboard-s'])
  expect((child.start+child.width/2)-(office.start+office.width/2)).toBeCloseTo(-.04,6)
  const roof=await import('./model')
  expect(roof.roofHeight(child.start+child.width)-child.height-.24).toBeGreaterThan(.06)
  expect(child.start-(dg.walls.find(w=>w.id==='dg_child_separator')!.z+dg.walls.find(w=>w.id==='dg_child_separator')!.depth)).toBeGreaterThan(.09)
  expect(windowPanels(child).map(p=>p.fixed)).toEqual([false,true])
  expect(windowPanels(child)[0].width).toBeGreaterThan(.57)
  const hall=opening(eg,'e03-hall-fixed'),bath=opening(og,'o02-bath')
  const egNorth=eg.walls.find(w=>w.id==='north')!,ogNorth=og.walls.find(w=>w.id==='north')!
  expect([hall.width,hall.height,hall.sill]).toEqual([1.62,.52,1.70])
  expect([bath.width,bath.height,bath.sill]).toEqual([1.62,1.02,1.20])
  expect(egNorth.x+hall.start).toBeCloseTo(ogNorth.x+bath.start,6)
  expect(windowMullionStarts(hall)).toEqual(windowMullionStarts(bath))
  expect(windowPanels(hall).map(p=>p.fixed)).toEqual([true,true])
  expect(windowPanels(bath).map(p=>p.fixed)).toEqual([false,true])
  expect(eg.entryRecess).toBeDefined()
  const old=applyFamilyStudy(s,'paar-alt')
  expect(makeFloor('OG','east',old.windows,true,old.bathPlan).furniture.some(f=>f.id==='gallery-window-seat')).toBe(true)
  const oldEg=makeFloor('EG','east',old.windows,true,old.bathPlan)
  expect(opening(oldEg,'e06-terrace').width+opening(oldEg,'e06w-living-south').width).toBeCloseTo(3.62)
  expect(oldEg.furniture.find(f=>f.id==='tv-lowboard')!.x).toBeCloseTo(.762)
  expect(readSceneSettings(old).familyStudy).toBe('paar-alt')
  expect(readSceneSettings(s).windows!['OG-o05-study-south'].windowLayout.split).toBeCloseTo(.62/1.82)
  const markup=renderToStaticMarkup(createElement(FloorPlan,{floor:og,selected:'office',dimensions:true,showCanopy:false,furnished:true,zoom:1,onZoom:()=>{},onSelect:()=>{}}))
  expect(markup.match(/data-window-mullion="o03-study-east"/g)).toHaveLength(1)
  expect(markup.match(/data-window-mullion="o05-study-south"/g)).toHaveLength(1)
  const scene=buildScene('EG',true,true,true,false,true,{east:false},{east:s.windows,bathPlan:s.bathPlan},'shell',true)
  try {
    expect(scene.doors.find(d=>d.id==='EG-e06-terrace')!.size.x).toBeGreaterThan(.95)
    expect(scene.doors.some(d=>d.id==='OG-o03a-gallery-east')).toBe(false)
    expect(scene.group.getObjectByName('OG-o03a-gallery-east-fixed-0')).toBeDefined()
    expect(scene.group.getObjectByName('OG-o03a-gallery-east-french-balcony')).toBeUndefined()
    // The north bathroom ribbon uses the same clear glazing as the hall,
    // including its operable narrow panel. No window dimensions change.
    const clear=(scene.group.getObjectByName('EG-e03-hall-fixed-fixed-0') as Mesh).material
    expect((scene.group.getObjectByName('EG-e03-hall-fixed-fixed-1') as Mesh).material).toBe(clear)
    expect(scene.doors.some(d=>d.id.startsWith('EG-e03-hall-fixed'))).toBe(false)
    for(const key of ['EG-e03-hall-fixed','OG-o02-bath']){
      expect(scene.group.getObjectByName(key+'-mullion')).toBeDefined()
      expect(scene.group.getObjectByName(key+'-mullion-2')).toBeUndefined()
    }
    for(const id of ['OG-o02-bath-fixed-1']){
      const pane=scene.group.getObjectByName(id) as Mesh
      expect(pane.material).toBe(clear);expect(pane.userData.glazing).toBe(true)
    }
    const bathLeaf=scene.doors.find(d=>d.id==='OG-o02-bath')!
    expect(bathLeaf.object.material).toBe(clear);expect(bathLeaf.object.userData.glazing).toBe(true)

    for(const id of ['o03-study-east','o05-study-south','o04-sleep-south']) {
      expect(scene.group.getObjectByName('OG-'+id+'-mullion')).toBeDefined()
      expect(scene.group.getObjectByName('OG-'+id+'-mullion-2')).toBeUndefined()
      expect(scene.doors.some(d=>d.id==='OG-'+id)).toBe(true)
      expect(scene.doors.some(d=>d.id==='OG-'+id+'-secondary')).toBe(false)
      expect(scene.group.getObjectByName('OG-'+id+'-fixed-1')).toBeDefined()
    }
  } finally {scene.dispose()}
},60000)

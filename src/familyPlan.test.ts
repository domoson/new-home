import { beforeAll, expect, test } from 'vitest'
import { createWalker, initializePhysics } from './walk'
import { PerspectiveCamera, Vector3 } from 'three'
import { applyFamilyStudy, initialSettings } from './context'
import { familyBath } from './familyPlan'
import { furnitureVolumes, housePlacement, makeFloor, roomArea, wallSolids, type Rect } from './model'
import { buildScene } from './scene'
import { emptyDesignLibrary, readSceneSettings, savedSnapshot, startupScene } from './sceneDesigns'
import { windowEditError } from './windowEdits'
import { windowPanels } from './windowLayout'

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

for (const [study,bathPlan] of [['paar','quer'],['paar','ost'],['band','quer']] as const) {
  const name = study+' / '+bathPlan
  const s = {...applyFamilyStudy(initialSettings,study),bathPlan}
  const floors = (['EG','OG','DG'] as const).map(id => makeFloor(id,'east',s.windows,true,s.bathPlan))

  test(name+' · actual openings, gable axes and room boundaries', () => {
    for (const {id} of floors) {
      const editable = makeFloor(id,'east',s.windows,false,s.bathPlan)
      for (const wall of editable.walls) for (const o of wall.openings) if (o.kind==='window') {
        expect(windowEditError(editable,wall,o),o.id).toBe('')
        expect(o.sill+o.height,o.id).toBeCloseTo(2.22,5)
        for (const p of windowPanels(o)) if (!p.fixed) expect(p.width,o.id).toBeGreaterThan(o.width <= .62 ? .47 : .57)
      }
    }
    const [,og,dg] = floors
    const axes = (floor: typeof og) => floor.walls.find(w=>w.id==='east')!.openings.map(o=>o.start+o.width/2)
    axes(dg).forEach((a,i)=>expect(a).toBeCloseTo(axes(og)[i],5))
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
    for(const [i,a] of items.entries()) for(const b of items.slice(i+1)) expect(overlap(a,b),a.id+' / '+b.id).toBe(false)
    const byId = (id:string) => items.find(i=>i.id===id)!
    const glass = byId('og_bath_glass'), wc = byId('bath-wc'), tub=byId('bath-tub')
    const entry = bathPlan==='ost' ? glass.z-tub.z-tub.depth : glass.z-byId('og_bath_privacy').z-byId('og_bath_privacy').depth
    expect(entry).toBeGreaterThan(.79)
    expect(bathPlan==='ost' ? glass.x-wc.x-wc.width : glass.z-wc.z-wc.depth).toBeGreaterThan(1)
    expect(roomArea(og.rooms.find(r=>r.id==='bath')!,'OG').floor).toBeGreaterThan(10.5)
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
      expect(checked.size).toBe(20) // Nine doors plus eleven operable facade leaves.
      expect([...hits]).toEqual([])
    } finally { scene.dispose() }
  },60000)
}

test('north-west twin roof lights preserve south light, 23 PV modules and an ergonomic work bay', async () => {
  const {roofWindows,roofWindowsFor,roofPanels,roofHeight,roofEnvelope,area}=await import('./model')
  const {solarPanelsFor,solarRoofWindowsFor,roofAreaGap,solarKwFor,roofSlopeLength}=await import('./solarRoof')
  const {roomDaylight}=await import('./roomDaylight')
  const {openingLabels}=await import('./openingDimensions')
  const s=applyFamilyStudy(initialSettings,'paar')
  const f=makeFloor('DG','east',s.windows,true,s.bathPlan)
  const windows=roofWindowsFor(s.bathPlan)
  const [a,b,south]=windows
  expect(windows).toHaveLength(3)
  expect(south).toEqual(roofWindows[1])
  expect(b.x-a.x-a.width).toBeCloseTo(.12)
  expect((a.x+b.x+b.width)/2).toBeLessThan(2)
  expect(a.z).toEqual(b.z)
  expect(a.width).toEqual(.94)
  expect(a.length).toEqual(1.4)
  expect(area(roofPanels(windows))+area(windows)).toBeCloseTo(area([roofEnvelope()]))
  for(const panel of roofPanels(windows)) for(const w of windows) expect(overlap(panel,w)).toBe(false)
  const pv=solarPanelsFor(s.bathPlan)
  expect(pv.filter(p=>p.side==='north')).toHaveLength(11)
  expect(pv.filter(p=>p.side==='south')).toHaveLength(12)
  expect(solarKwFor(s.bathPlan)).toBeCloseTo(10.58)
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
    .toBeCloseTo(2*.94*1.4+1.12*1.72)
  expect(openingLabels(f).filter(o=>o.id.includes('skylight'))).toHaveLength(3)
  const scene=buildScene('DG',true,true,true,false,true,{east:false},{east:s.windows,bathPlan:s.bathPlan},'shell',true)
  try {
    for(const w of windows) {
      expect(scene.doors.some(d=>d.id===w.id)).toBe(true)
      expect(scene.group.getObjectByName(w.id+'-roller')).toBeDefined()
    }
    expect((scene.group.getObjectByName('solar-module-black-frames') as import('three').InstancedMesh).count).toBe(23)
  } finally {scene.dispose()}
})

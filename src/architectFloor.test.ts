import { afterAll, expect, test, vi } from 'vitest'
import * as THREE from 'three'
import { area, atticLivingArea, elevations, floorIds, floorSlabs, house, housePlacement, makeFloor,
  roofHeight, roofWindows, stairOpeningPartsFor, storeyRise, wallSolids } from './model'
import type { Rect } from './model'
import { stairWalkingLine, winderSteps } from './winderStair'
import { buildScene } from './scene'
import { createWalker, initializePhysics } from './walk'
import { windowEditError } from './windowEdits'
import { roofAreaGap, solarPanels, solarRoofWindows } from './solarRoof'

vi.hoisted(() => vi.stubGlobal('location', { search: '?variante=architekt' }))
afterAll(() => vi.unstubAllGlobals())

const overlap = (a: Rect, b: Rect) => a.x < b.x+b.width-1e-6 && b.x < a.x+a.width-1e-6 &&
  a.z < b.z+b.depth-1e-6 && b.z < a.z+a.depth-1e-6

test('two independent attic rooms, open north recess and matching height-weighted areas', () => {
  const attic = makeFloor('DG')
  expect(attic.rooms.map(r => r.id)).toEqual(['child-north','child-south','hall'])
  const [north,south] = attic.rooms
  expect(north.parts[0].width).toBeCloseTo(house.east-house.west)
  expect(Math.abs(atticLivingArea(north)-atticLivingArea(south))).toBeLessThan(.02)
  expect(roofWindows).toHaveLength(4)
  for (const room of [north,south]) {
    expect(roofWindows.filter(w => room.parts.some(part => overlap(w,part)))).toHaveLength(2)
    expect(attic.walls.flatMap(w => w.openings).filter(o => o.id === room.id)).toHaveLength(1)
  }
  for (const p of solarPanels) for (const w of solarRoofWindows) {
    if (w.side === p.side) expect(roofAreaGap(p,w)).toBeGreaterThanOrEqual(.15)
  }
})

test('openings fit, furniture clears the partitions and headroom follows the pitched roof', () => {
  for (const id of floorIds) {
    const floor = makeFloor(id)
    for (const wall of floor.walls) {
      for (const opening of wall.openings) {
        expect(opening.start).toBeGreaterThanOrEqual(0)
        expect(opening.start+opening.width).toBeLessThanOrEqual((wall.axis === 'x' ? wall.width : wall.depth)+1e-6)
        if (opening.kind === 'window') expect(windowEditError(floor,wall,opening),opening.id).toBe('')
      }
      for (const part of wallSolids(wall,floor.height)) for (const item of floor.furniture) {
        if (part.bottom < item.height && part.bottom+part.height > (item.bottom ?? 0)) {
          expect(overlap(item,part), id+' '+item.id+' '+wall.id).toBe(false)
        }
      }
    }
    if (id === 'DG') for (const item of floor.furniture) {
      expect(item.height+(item.bottom ?? 0)).toBeLessThan(Math.min(roofHeight(item.z),roofHeight(item.z+item.depth)))
    }
  }
})

test('stacked double quarter turns and storey cutouts', () => {
  for (const id of ['OG','DG'] as const) {
    const slabs = floorSlabs(id), cuts = stairOpeningPartsFor(id)
    expect(area(slabs)+area(cuts)).toBeCloseTo(house.width*house.depth,6)
    for (const slab of slabs) expect(cuts.some(cut => overlap(slab,cut))).toBe(false)
  }
  const steps = winderSteps(storeyRise('EG'),'EG')
  expect(steps).toHaveLength(17)
  expect(steps.map(s => s.footprint)).toEqual(winderSteps(storeyRise('OG'),'OG').map(s => s.footprint))
})

test('walk up and down both furnished flights and check each room spawn', async () => {
  if (!('document' in globalThis)) {
    const context = new Proxy({}, {get: (_,prop) => {
      if (prop === 'createLinearGradient' || prop === 'createRadialGradient') return () => ({addColorStop() {}})
      if (prop === 'createImageData' || prop === 'getImageData') return (w=1,h=1) => ({data:new Uint8ClampedArray(w*h*4)})
      return () => {}
    }})
    vi.stubGlobal('document', {createElement: () => ({getContext: () => context})})
  }
  await initializePhysics()
  const model = buildScene('EG',true,true,true)
  model.group.updateMatrixWorld(true)
  const camera = new THREE.PerspectiveCamera()
  const point = (x:number,y:number,z:number) => new THREE.Vector3(x+housePlacement.x,y,z+housePlacement.z)
  const walker = createWalker(model,camera,point(2.64,0,7.02))
  try {
    for (const id of floorIds) for (const r of makeFloor(id).rooms) {
      walker.teleport(point(r.spawn[0],elevations[id],r.spawn[1]))
      for(let i=0;i<15;i++) walker.tick()
      expect(Math.abs(walker.position().y-elevations[id]-.89),r.id).toBeLessThan(.10)
    }
    for (const id of ['EG','OG'] as const) for (const up of [true,false]) {
      const path = stairWalkingLine(storeyRise(id),id).map(([x,y,z]) => point(x,elevations[id]+y,z))
      if (!up) path.reverse()
      walker.teleport(path[0])
      walker.keys.add('KeyW')
      for (const target of path.slice(1)) {
        let frames=0
        while (Math.hypot(walker.position().x-target.x,walker.position().z-target.z) > .05 && frames++ < 120) {
          camera.lookAt(target.x,camera.position.y,target.z)
          camera.updateMatrixWorld(true)
          walker.tick()
        }
        expect(frames, id+' '+(up?'up':'down')+' at '+target.toArray()+' from '+JSON.stringify(walker.position())).toBeLessThan(120)
      }
      walker.keys.clear()
      for(let i=0;i<20;i++) walker.tick()
      expect(Math.abs(walker.position().y-.89-path.at(-1)!.y)).toBeLessThan(.10)
    }
  } finally { walker.dispose(); model.dispose() }
}, 20000)

test('north facade uses matching upright windows with vertically aligned centers', () => {
  const lower=makeFloor('EG').walls.find(w=>w.id==='north')!.openings
  const upper=makeFloor('OG').walls.find(w=>w.id==='north')!.openings
  expect(lower).toHaveLength(3)
  expect(upper).toHaveLength(3)
  for(const window of [...lower,...upper].filter(o=>o.kind==='window')){
    expect([window.width,window.height,window.sill]).toEqual([.62,1.11,1.10])
  }
  for(let i=0;i<3;i++) expect(lower[i].start+lower[i].width/2).toBeCloseTo(upper[i].start+upper[i].width/2,8)
})

test('architect attic ceiling mounts follow the sloping roof and real desks',async()=>{
  const {checkDgFixtureSupport}=await import('./fixtureSupportChecks')
  checkDgFixtureSupport()
})

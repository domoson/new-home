import * as THREE from 'three'
import { beforeAll, describe, expect, it } from 'vitest'
import { housePlacement, makeFloor, roomArea, wallSolids } from './model'
import { entryRecessStudy, entryStorageBench, entryShoeScraper } from './entryRecess'
import { initialSettings } from './context'
import { applyFacadeStudy } from './facadeStudies'
import { readSceneSettings } from './sceneDesigns'
import { timberPieces } from './timberCladding'
import { doubleStudyBalance } from './gardenAreas'
import { buildScene } from './scene'
import { createWalker, initializePhysics } from './walk'

describe('optional NE recessed entrance', () => {
  beforeAll(() => {
    if ('document' in globalThis) return
    const gradient = { addColorStop() {} }
    const context = new Proxy({}, {
      get: (_target, prop) => prop === 'createLinearGradient' || prop === 'createRadialGradient'
        ? () => gradient : prop === 'createImageData'
        ? (width: number, height: number) => ({ data: new Uint8ClampedArray(width * height * 4) })
        : prop === 'getImageData' ? () => ({ data: new Uint8ClampedArray(4) }) : () => {},
    })
    Object.assign(globalThis, { document: { createElement: () => ({ width: 0, height: 0, getContext: () => context }) } })
  })

  it('uses the compact high northern hall window with and without the entry recess', () => {
    for (const recess of [false,true]) {
      const eg=makeFloor('EG','east',{},recess)
      const north=eg.walls.find(w=>w.id==='north')!
      const hall=north.openings.find(o=>o.id==='e03-hall-fixed')!
      const wc=north.openings.find(o=>o.id==='e02-wc')!
      expect([hall.width,hall.height,hall.sill]).toEqual([1.22,.52,1.69])
      expect(hall.sill+hall.height).toBeCloseTo(wc.sill+wc.height)
      const upper=makeFloor('OG').walls.find(w=>w.id==='north')!
      const bath=upper.openings.find(o=>o.id==='o02-bath')!
      expect(north.x+hall.start+hall.width/2).toBeCloseTo(upper.x+bath.start+bath.width/2,6)
      expect(hall.windowLayout?.fixed).toBe(true)
      expect(north.x+hall.start+hall.width).toBeLessThan(north.x+north.width)
    }
    const west=makeFloor('EG','west').walls.find(w=>w.id==='north')!.openings.find(o=>o.id==='e03-hall-fixed')!
    expect([west.width,west.height,west.sill]).toEqual([1.82,.52,1.69])
  })

  it('moves the east entrance in by 65 cm without moving other openings or upper floors', () => {
    const base = makeFloor('EG')
    const inset = makeFloor('EG', 'east', {}, true)
    expect(inset.entryRecess?.width).toBeCloseTo(.65)
    expect(inset.entryRecess?.depth).toBeCloseTo(2.20)
    const oldWall = base.walls.find(w => w.id === 'east')!
    const back = inset.walls.find(w => w.id === 'entry-recess-back')!
    const door = back.openings.find(o => o.id === 'entrance')!
    expect(oldWall.x - back.x).toBeCloseTo(entryRecessStudy.depth)
    expect(back.z + door.start).toBeCloseTo(oldWall.z + oldWall.openings.find(o=>o.id==='entrance')!.start)
    const main = inset.walls.find(w => w.id === 'east')!
    for (const opening of oldWall.openings.filter(o=>o.id!=='entrance')) {
      const current = main.openings.find(o=>o.id===opening.id)!
      expect(main.z+current.start).toBeCloseTo(oldWall.z+opening.start)
      expect(current.width).toBe(opening.width)
    }
    const originalRoom = base.rooms.find(r=>r.id==='entry')!
    const insetRoom = inset.rooms.find(r=>r.id==='entry')!
    expect(roomArea(originalRoom,'EG').floor-roomArea(insetRoom,'EG').floor).toBeCloseTo(1.313,3)
    const middle = inset.entryRecess!.z + inset.entryRecess!.depth/2
    const frontX = inset.entryRecess!.x + inset.entryRecess!.width/2
    const blocked = inset.walls.flatMap(w=>wallSolids(w,inset.height)).some(w=>frontX>w.x && frontX<w.x+w.width && middle>w.z && middle<w.z+w.depth && w.bottom<1 && w.bottom+w.height>1)
    expect(blocked).toBe(false)
    expect(makeFloor('OG','east',{},true)).toEqual(makeFloor('OG'))
    expect(makeFloor('DG','east',{},true)).toEqual(makeFloor('DG'))
    expect(makeFloor('EG','west',{},true)).toEqual(makeFloor('EG','west'))
    expect(makeFloor('EG').entryRecess).toBeUndefined()
    const outdoor = inset.entryRecess!
    expect(inset.furniture.filter(f=>f.x < outdoor.x+outdoor.width && f.x+f.width > outdoor.x && f.z < outdoor.z+outdoor.depth && f.z+f.depth > outdoor.z)).toEqual([entryStorageBench])
    expect(entryStorageBench.z + entryStorageBench.depth).toBeLessThan(outdoor.z+outdoor.depth)
    expect(entryStorageBench.z).toBeGreaterThan(door.start+door.width)
    expect(entryShoeScraper.z+entryShoeScraper.depth).toBeLessThan(door.start+door.width)
    expect(door.hinge).toBe('end')
    expect(door.swing).toBe('reverse')
    expect(inset.walls.some(w=>w.id==='entry-recess-north')).toBe(false)
    const north = inset.walls.find(w=>w.id==='north')!
    expect(north.x+north.width).toBeCloseTo(back.x)
    expect(north.openings).toEqual(base.walls.find(w=>w.id==='north')!.openings)
    expect(inset.furniture.find(f=>f.id==='entry-mirror')!.x).toBeCloseTo(base.furniture.find(f=>f.id==='entry-mirror')!.x-.65)
    const wardrobe = inset.furniture.find(f=>f.id==='entry-wardrobe')!
    const bench = inset.furniture.find(f=>f.id==='entry-shoe-bench')!
    // Door's whole 90° sector is confined to the north of the south jamb.
    expect(wardrobe.z).toBeGreaterThan(door.start+door.width)
    expect(bench.z).toBeGreaterThan(door.start+door.width)
    expect(roomArea(insetRoom,'EG').floor).toBeCloseTo(7.886537,3)

  })
  it('renders the seat and walks through the actual inward-swinging front door', async () => {
    const floor = makeFloor('EG','east',{},true)
    const walls = floor.walls.flatMap(w => wallSolids(w, floor.height))
    for (const f of floor.furniture) for (const w of walls) {
      const dx = Math.min(f.x+f.width,w.x+w.width)-Math.max(f.x,w.x)
      const dz = Math.min(f.z+f.depth,w.z+w.depth)-Math.max(f.z,w.z)
      const dy = Math.min((f.bottom??0)+f.height,w.bottom+w.height)-Math.max(f.bottom??0,w.bottom)
      expect(dx > .005 && dz > .005 && dy > .005, f.id+' '+w.id).toBe(false)
    }
    await initializePhysics()
    const model = buildScene('EG',true,true,true,false,true,{east:true},{},'shell',true)
    const camera = new THREE.PerspectiveCamera(65,16/9,.05,250)
    const walker = createWalker(model,camera,new THREE.Vector3(7.05+housePlacement.x,.02,1.05+housePlacement.z))
    try {
      expect(model.group.getObjectByName('entry-recess-bench-lift-lid')).toBeTruthy()
      expect(model.group.getObjectByName('entry-recess-scraper')).toBeTruthy()
      expect(model.group.getObjectByName('entry-canopy')).toBeUndefined()
      expect(model.group.getObjectByName('EG-entrance-cutout-glass')).toBeUndefined()
      const door = model.doors.find(d=>d.id==='EG-entrance')!
      expect(door).toBeTruthy()
      expect(walker.setOpening(door.id,1)).toBe(true)
      const pivot = door.pivot.getWorldPosition(new THREE.Vector3())
      const tip = door.pivot.localToWorld(new THREE.Vector3(door.size.x,0,0))
      expect(tip.x).toBeLessThan(pivot.x-.95)
      expect(tip.z).toBeCloseTo(pivot.z)
      camera.lookAt(4.5+housePlacement.x,camera.position.y,1.05+housePlacement.z)
      camera.updateMatrixWorld(true)
      walker.keys.add('KeyW')
      for (let frame=0;frame<55;frame++) walker.tick()
      walker.keys.clear()
      expect(walker.position().x).toBeLessThan(5.9+housePlacement.x)
      expect(walker.position().y).toBeCloseTo(.875,1)
    } finally { walker.dispose(); model.dispose() }
  },30000)
  it('removes the separate canopy from the site balance without deducting the unchanged upper footprint', () => {
    expect(doubleStudyBalance().main-doubleStudyBalance(true).main).toBeGreaterThan(1.9)
    expect(doubleStudyBalance(true).full).toBeLessThanOrEqual(doubleStudyBalance().full)
  })
  it('persists both study presets and keeps facade selection separate from entrance geometry', () => {
    for (const id of ['rk-next','r6']) {
      const result = applyFacadeStudy({...initialSettings,entryRecess:true},id)
      expect(readSceneSettings(result).entryRecess).toBe(true)
      expect(readSceneSettings(result).plasterProfile).toBe(result.plasterProfile)
      expect(result.entryCanopy).toBe(initialSettings.entryCanopy)
      expect(result.west).toBe(initialSettings.west)
      const floor = makeFloor('EG','east',{},true)
      const pieces = timberPieces(['EG','OG','DG'], result.composition, result.woodProfile, false, 'east', result.timber?.windows, result.timber?.areas, undefined, floor.entryRecess)
      expect(pieces.length).toBeGreaterThan(0)
      for (const piece of pieces) {
        const insideNiche = piece.face === 'north' && piece.polygon.some(([along, height]) => along > 6.56 && height > .01 && height < 2.599)
          || piece.face === 'east' && piece.polygon.some(([along, height]) => along > .01 && along < 2.19 && height > .01 && height < 2.599)
        expect(insideNiche).toBe(false)
      }
    }
  })
})

import { describe, expect, it } from 'vitest'
import { makeFloor, roomArea, wallSolids } from './model'
import { entryRecessStudy } from './entryRecess'
import { initialSettings } from './context'
import { applyFacadeStudy } from './facadeStudies'
import { readSceneSettings } from './sceneDesigns'
import { timberPieces } from './timberCladding'
import { doubleStudyBalance } from './gardenAreas'

describe('optional NE recessed entrance', () => {
  it('moves the east entrance in by 70 cm without moving other openings or upper floors', () => {
    const base = makeFloor('EG')
    const inset = makeFloor('EG', 'east', {}, true)
    expect(inset.entryRecess?.width).toBeCloseTo(.70)
    expect(inset.entryRecess?.depth).toBeCloseTo(1.433)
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
    expect(roomArea(originalRoom,'EG').floor-roomArea(insetRoom,'EG').floor).toBeCloseTo(1.2481,3)
    const middle = inset.entryRecess!.z + inset.entryRecess!.depth/2
    const frontX = inset.entryRecess!.x + inset.entryRecess!.width/2
    const blocked = inset.walls.flatMap(w=>wallSolids(w,inset.height)).some(w=>frontX>w.x && frontX<w.x+w.width && middle>w.z && middle<w.z+w.depth && w.bottom<1 && w.bottom+w.height>1)
    expect(blocked).toBe(false)
    expect(makeFloor('OG','east',{},true)).toEqual(makeFloor('OG'))
    expect(makeFloor('DG','east',{},true)).toEqual(makeFloor('DG'))
    expect(makeFloor('EG','west',{},true)).toEqual(makeFloor('EG','west'))
    expect(makeFloor('EG').entryRecess).toBeUndefined()
    const outdoor = inset.entryRecess!
    expect(inset.furniture.some(f=>f.x < outdoor.x+outdoor.width && f.x+f.width > outdoor.x && f.z < outdoor.z+outdoor.depth && f.z+f.depth > outdoor.z)).toBe(false)
  })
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
    }
  })
})

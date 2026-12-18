import { describe, expect, it } from 'vitest'
import { atticCeilingPanels, atticLivingArea, atticRidgeHeight, atticWallProfile, ceilingHeight, dgSectionLevels, drempelSides, defaultDrempel, e3DatumOffset, roofOuterElevation, showDrempelWall, elevations, house, makeFloor, ridgeElevations, roofHeight, wallSolids, westCeilingHeight } from './model'

describe('offenes Dachgeschoss', () => {
  const ridge = house.depth / 2

  it('uses the sloped roof as the ceiling and retains only the legacy western panels', () => {
    expect(atticCeilingPanels()).toEqual([])
    expect(atticCeilingPanels('west')).toHaveLength(3)
    expect(ceilingHeight(ridge)).toBeCloseTo(3.75, 2)
    expect(ceilingHeight(ridge) + elevations.DG).toBe(ridgeElevations.inside)
    expect(ceilingHeight(ridge - .5)).toBeCloseTo(ceilingHeight(ridge + .5))
    expect(westCeilingHeight(ridge)).toBe(2.6)
  })

  it('joins the partition and the door header to the roof without filling the door opening', () => {
    const { walls } = makeFloor('DG')
    const separator = walls.find(wall => wall.id === 'dg_child_separator')!
    const pieces = atticWallProfile(separator.z, separator.z + separator.depth, 0, atticRidgeHeight)
    expect(pieces).toHaveLength(2)
    expect(pieces[0].z1).toBe(ridge)
    expect(pieces[0].heights[1]).toBe(atticRidgeHeight)
    expect(pieces[1].heights[0]).toBe(atticRidgeHeight)
    const doorWall = walls.find(wall => wall.id === 'dg_hall_to_n')!
    const header = wallSolids(doorWall, atticRidgeHeight).find(piece => piece.bottom > 0)!
    expect(header.bottom).toBe(doorWall.openings[0].height)
    const profile = atticWallProfile(header.z, header.z + header.depth, header.bottom, header.bottom + header.height)
    expect(profile[0].heights[0]).toBeCloseTo(roofHeight(header.z))
  })

  it('clips wall starts and cutaway heights exactly and keeps stair guards low', () => {
    const clipped = atticWallProfile(1, 4, 2, atticRidgeHeight)
    expect(ceilingHeight(clipped[0].z0)).toBeCloseTo(2)
    expect(clipped[0].heights).toEqual([2, ceilingHeight(4)])
    const capped = atticWallProfile(1, 4, 0, 1.05)
    expect(capped).toHaveLength(2)
    expect(capped[1].heights).toEqual([1.05, 1.05])
    for (const id of ['dg_stair_mid', 'dg_stair_return']) {
      const wall = makeFloor('DG').walls.find(wall => wall.id === id)!
      expect(wallSolids(wall, atticRidgeHeight)[0].height).toBe(1)
    }
  })

  it('does not change floor area at the 1 m and 2 m height bands', () => {
    const children = makeFloor('DG').rooms.filter(room => room.id.startsWith('child-'))
    for (const child of children) expect(atticLivingArea(child)).toBeGreaterThan(14)
    expect(children).toHaveLength(2)
  })
})

it('separates the rafter datum, the finished floor and the set-back drempel walls', () => {
  expect(elevations.DG + e3DatumOffset).toBeCloseTo(6.19)
  expect(elevations.DG + e3DatumOffset - dgSectionLevels.floorBuildUp).toBeCloseTo(6)
  expect(dgSectionLevels.rafterKneeFromFinishedFloor).toBeCloseTo(.31)
  expect(roofHeight(house.north)).toBeCloseTo(.285)
  expect(roofHeight(house.south)).toBeCloseTo(.285)
  expect(roofOuterElevation(0) + e3DatumOffset).toBeCloseTo(6.78, 2)
  expect(ridgeElevations.outside + e3DatumOffset).toBeCloseTo(10.49, 2)
  const { walls } = makeFloor('DG')
  for (const side of drempelSides) {
    const wall = walls.find(wall => wall.id === `knee-${side}`)!
    expect(roofHeight(side === 'north' ? wall.z + wall.depth : wall.z)).toBeCloseTo(1.17, 2)
    const hidden = { ...defaultDrempel, [side]: false }
    expect(walls.filter(wall => !showDrempelWall(wall.id, hidden)).map(wall => wall.id)).toEqual([`knee-${side}`])
    expect(walls.filter(wall => showDrempelWall(wall.id, defaultDrempel))).toEqual(walls)
  }
})

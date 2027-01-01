import { describe, expect, it } from 'vitest'
import { construction, house, makeFloor, roofHeight, wallSolids } from './model'
import { raffstores } from './raffstore'
import * as THREE from 'three'
import { createRaffstore } from './raffstoreScene'

describe('Raffstoredetails', () => {
  it('stacks lamellas inside the housing and lowers the rail to the sill', () => {
    // E3.1 south terrace door unit is an EG raffstore; OG has rollers.
    const floor = makeFloor('EG'), material = new THREE.MeshStandardMaterial()
    const blind = raffstores(floor).find(blind => blind.id === 'EG-e06-terrace')!
    expect(blind).toMatchObject({ kind: 'raffstore', wallId: 'south', sill: 0, height: 2.22 })
    expect(blind.width).toBeCloseTo(3.03, 6)
    const rendered = createRaffstore(blind, floor.elevation, material, material)
    const blades = rendered.group.getObjectByName(`${blind.id}-raffstore-lamellas`)!
    // Actual E3.1 rough-opening jambs at x=3.67m and 6.70m. Verify both
    // guides physically span the clear opening height, not just flags.
    const startGuide = new THREE.Box3().setFromObject(rendered.group.getObjectByName(`${blind.id}-raffstore-guide-start`)!)
    const endGuide = new THREE.Box3().setFromObject(rendered.group.getObjectByName(`${blind.id}-raffstore-guide-end`)!)
    expect(startGuide.min.x).toBeCloseTo(3.67, 6)
    expect(endGuide.max.x).toBeCloseTo(6.7, 6)
    for (const guide of [startGuide, endGuide]) {
      expect(guide.min.y).toBeCloseTo(0, 6)
      expect(guide.max.y).toBeGreaterThanOrEqual(2.22)
    }
    const raised = new THREE.Box3().setFromObject(blades)
    expect(raised.min.y).toBeGreaterThan(floor.elevation + blind.box.bottom)
    expect(raised.max.y).toBeLessThan(floor.elevation + blind.box.bottom + blind.box.height)
    rendered.set(1, 75)
    const lowered = new THREE.Box3().setFromObject(blades)
    expect(lowered.min.y).toBeGreaterThanOrEqual(floor.elevation + blind.sill)
    expect(lowered.max.y).toBeLessThanOrEqual(floor.elevation + blind.sill + blind.height)
    const rail = new THREE.Box3().setFromObject(rendered.group.getObjectByName(`${blind.id}-raffstore-bottom-rail`)!)
    expect(rail.min.y).toBeCloseTo(floor.elevation + blind.sill)
    expect(lowered.min.z).toBeGreaterThan(house.south + construction.exteriorWall / 2)
    rendered.dispose(); rendered.group.traverse(object => { if (object instanceof THREE.Mesh) object.geometry.dispose() }); material.dispose()
  })
  it('fits recessed boxes above the glazing without changing clear opening heights', () => {
    for (const id of ['EG', 'OG', 'DG'] as const) {
      const floor = makeFloor(id)
      for (const blind of raffstores(floor)) {
        expect(blind.box.bottom).toBeCloseTo(blind.sill + blind.height)
        expect(blind.box.bottom + blind.box.height).toBeLessThanOrEqual(floor.height)
        if (id === 'DG') for (const south of [blind.box.z, blind.box.z + blind.box.depth]) expect(blind.box.bottom + blind.box.height).toBeLessThan(roofHeight(south))
        for (const wall of floor.walls) for (const solid of wallSolids(wall, floor.height)) {
          const overlap = Math.min(solid.x + solid.width, blind.box.x + blind.box.width) - Math.max(solid.x, blind.box.x) > .00001 && Math.min(solid.z + solid.depth, blind.box.z + blind.box.depth) - Math.max(solid.z, blind.box.z) > .00001 && Math.min(solid.bottom + solid.height, blind.box.bottom + blind.box.height) - Math.max(solid.bottom, blind.box.bottom) > .00001
          expect(overlap, `${id}/${wall.id}/${blind.id}`).toBe(false)
        }
      }
    }
  })
  it('uses separate guides at the solid corner and assigns shutters by orientation', () => {
    // E3.1 window schedule: only ground-floor south and east windows on
    // our half are raffstores; north and upper floors retain rollers.
    const expected = {
      EG: ['e02-wc:roller', 'e03-hall-fixed:roller', 'e04-kitchen:raffstore', 'e05-living-fixed:raffstore', 'e06w-living-south:raffstore', 'e06-terrace:raffstore'],
      OG: ['o01-hwr:roller', 'o02-bath:roller', 'o03a-gallery-east:roller', 'o03-study-east:roller', 'o04-sleep-south:roller', 'o05-study-south:roller'],
      DG: ['d01-child1-east:roller', 'd02-child2-east:roller'],
    } as const
    for (const id of ['EG', 'OG', 'DG'] as const) {
      const blinds = raffstores(makeFloor(id))
      expect(blinds.map(blind => `${blind.id.slice(3)}:${blind.kind}`).sort()).toEqual([...expected[id]].sort())
    }
    expect(raffstores(makeFloor('KG'))).toEqual([])
    const blinds = raffstores(makeFloor('EG'))
    const south = blinds.find(blind => blind.id === 'EG-e06-terrace')!
    const east = blinds.find(blind => blind.id === 'EG-e05-living-fixed')!
    // These are the rough openings from E3.1, not the former glazed corner:
    // 3.03m terrace unit and 1.82m east fixed light with a solid corner pier.
    expect(south.width).toBeCloseTo(3.03, 6)
    expect(east.width).toBeCloseTo(1.82, 6)
    expect(south.x + south.width).toBeLessThan(east.x)
    expect(east.z + east.width).toBeLessThan(south.z)
    for (const opening of [south, east]) {
      expect(opening.corner).toBe(false)
      expect(opening.sharedEndGuide).toBe(false)
    }
    const partner = raffstores(makeFloor('EG', 'west'), 'west')
    for (const id of ['EG-e04-kitchen', 'EG-e05-living-fixed']) {
      expect(partner.find(blind => blind.id === id)?.kind).toBe('roller')
    }
    expect(partner.filter(blind => blind.kind === 'raffstore').map(blind => blind.id).sort())
      .toEqual(['EG-e06-terrace', 'EG-e06w-living-south'].sort())
  })
  it('keeps roller slats closed and ignores tilt while clamping extension', () => {
    const floor = makeFloor('OG'), material = new THREE.MeshStandardMaterial()
    const blind = raffstores(floor).find(blind => blind.id === 'OG-o03-study-east')!
    expect(blind).toMatchObject({ kind: 'roller', wallId: 'east', sill: 0, height: 2.22 })
    const rendered = createRaffstore(blind, floor.elevation, material, material)
    const slats = rendered.group.getObjectByName(`${blind.id}-roller-slats`) as THREE.InstancedMesh
    expect(slats.visible).toBe(false)
    rendered.set(2, 0)
    const matrices = slats.instanceMatrix.array.slice()
    rendered.set(1, 75)
    expect(slats.instanceMatrix.array).toEqual(matrices)
    expect(rendered.group.userData.extension).toBe(1)
    expect(rendered.group.userData.tilt).toBe(0)
    const bounds = new THREE.Box3().setFromObject(slats)
    expect(bounds.min.y).toBeCloseTo(floor.elevation + blind.sill, 2)
    expect(bounds.max.y).toBeCloseTo(floor.elevation + blind.sill + blind.height, 2)
    rendered.set(Number.NaN, 30)
    expect(slats.visible).toBe(false)
    rendered.dispose(); rendered.group.traverse(object => { if (object instanceof THREE.Mesh) object.geometry.dispose() }); material.dispose()
  })
})
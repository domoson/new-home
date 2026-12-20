import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { makeFloor, roomArea } from './model'
import { guestWcClearances, guestWcDoorFront, guestWcFit, guestWcLedge } from './guestWcPlanning'
import { sanitaryFurniture } from './sanitaryFurniture'

describe('compact guest WC', () => {
  const floor = makeFloor('EG')
  it('uses the existing B+ layout and distinguishes recommended from model dimensions', () => {
    const room = floor.rooms.find(room => room.id === 'wc')!
    expect(roomArea(room, 'EG').floor).toBeCloseTo(1.988, 3)
    const result = guestWcClearances(floor)!
    expect(result.wc).toMatchObject({ width: .80, depth: .60 })
    expect(result.wc.availableDepth).toBeCloseTo(.870, 3)
    expect(result.basin).toMatchObject({ width: .70, depth: .45 })
    expect(result.doorOpensOut).toBe(true)
    expect(result.basinDoorDepthGap).toBeUndefined()
    expect(result.basin.availableDepth).toBeCloseTo(1.080, 3)
    expect(result.besides.west).toBeCloseTo(.287, 3)
    expect(result.besides.between).toBeCloseTo(.202, 3)
    expect(result.besides.east).toBeCloseTo(.202, 3)
    expect(guestWcClearances(makeFloor('OG'))).toBeUndefined()
  })

  it('allows the ledge, front zones, opening window and hall door swing to coexist', () => {
    const ledge = floor.walls.find(wall => wall.id === guestWcLedge.id)!
    const north = floor.walls.find(wall => wall.id === 'north')!
    const sash = north.openings.find(opening => opening.id === 'e02-wc')!
    const sink = guestWcFit.basin, cabinet = guestWcFit.mirror
    expect(ledge.height).toBeLessThan(sash.sill)
    expect(ledge.z + ledge.depth).toBeCloseTo(sink.z)
    expect(cabinet.x).toBeGreaterThan(north.x + sash.start + sash.width)
    expect(cabinet.z + cabinet.depth).toBeLessThan(sink.z)
    const door = guestWcDoorFront(floor)!
    const robot = floor.furniture.find(item => item.id === 'entry-cleaning-niche')!
    const chest = floor.furniture.find(item => item.id === 'entry-chest')!
    expect(chest.x - door.east).toBeGreaterThan(.05)
    expect(door.north - (robot.z + robot.depth)).toBeGreaterThan(.15)
    const result = guestWcClearances(floor)!
    for (const zone of [result.wc, result.basin]) {
      expect(zone.x).toBeGreaterThan(result.bounds.x)
      expect(zone.x + zone.width).toBeLessThan(result.bounds.x + result.bounds.width)
      expect(Math.min(guestWcFit.radiator.z, guestWcFit.linen.z) - zone.z - zone.depth).toBeGreaterThan(.089)
    }
  })

  it('adds a standalone closed lid, paper roll and brush only to the guest WC', () => {
    const sample = floor.furniture.find(item => item.id === 'guest-wc')!
    const material = new THREE.MeshStandardMaterial()
    const finish = { ceramic: material, steel: material, dark: material, timber: material, stone: material, mirror: (geometry: THREE.BufferGeometry) => new THREE.Mesh(geometry, material) }
    const model = sanitaryFurniture(sample, 0, finish)
    const lid = model.getObjectByName('guest-wc-closed-lid')!
    const lidBox = new THREE.Box3().setFromObject(lid)
    const seat = model.getObjectByName('guest-wc-seat')!
    expect(lidBox.min.y).toBeGreaterThan(new THREE.Box3().setFromObject(seat).max.y)
    expect(lidBox.max.z).toBeLessThan(sample.z + sample.depth)
    expect(model.getObjectByName('guest-wc-paper-roll')).toBeDefined()
    const brush = model.getObjectByName('guest-wc-brush-pot')!
    expect(sample.x - new THREE.Box3().setFromObject(brush).max.x).toBeGreaterThanOrEqual(.20)
    const basin = sanitaryFurniture(guestWcFit.basin, 0, finish)
    const vanity = new THREE.Box3().setFromObject(basin.getObjectByName('guest-sink-vanity-door')!)
    expect(vanity.min.y).toBeGreaterThan(.34)
    expect(vanity.max.z).toBeLessThan(guestWcFit.basin.z + guestWcFit.basin.depth)
    expect(basin.getObjectByName('guest-sink-mixer-spout')).toBeDefined()
    const mirror = sanitaryFurniture(guestWcFit.mirror, guestWcFit.mirror.bottom, finish)
    expect(mirror.getObjectByName('guest-mirror-cabinet-glass')).toBeDefined()
    for (const fixture of [guestWcFit.radiator, guestWcFit.linen]) {
      const object = sanitaryFurniture(fixture, fixture.bottom, finish)
      const bounds = new THREE.Box3().setFromObject(object)
      expect(bounds.min.z).toBeGreaterThanOrEqual(fixture.z - .001)
      expect(bounds.max.z).toBeLessThanOrEqual(fixture.z+fixture.depth+.001)
    }
    const otherWc = sanitaryFurniture({ ...sample, id: 'other-wc' }, 0, finish)
    expect(otherWc.getObjectByName('other-wc-closed-lid')).toBeUndefined()
  })
})

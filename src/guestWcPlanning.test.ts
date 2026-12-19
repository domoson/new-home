import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { makeFloor, roomArea } from './model'
import { guestWcClearances } from './guestWcPlanning'
import { sanitaryFurniture } from './sanitaryFurniture'

describe('compact guest WC', () => {
  const floor = makeFloor('EG')
  it('uses the existing B+ layout and distinguishes recommended from model dimensions', () => {
    const room = floor.rooms.find(room => room.id === 'wc')!
    expect(roomArea(room, 'EG').floor).toBeCloseTo(2.25, 2)
    const result = guestWcClearances(floor)!
    expect(result.wc).toMatchObject({ width: .80, depth: .60 })
    expect(result.wc.availableDepth).toBeCloseTo(.967, 3)
    expect(result.basin).toMatchObject({ width: .70, depth: .45 })
    expect(result.doorSweepNorth).toBeCloseTo(1.13, 3)
    expect(result.basinDoorDepthGap).toBeCloseTo(.03, 3)
    expect(result.basin.availableDepth).toBeCloseTo(1.247, 3)
    expect(result.besides.west).toBeCloseTo(.292, 3)
    expect(result.besides.between).toBeCloseTo(.25, 3)
    expect(result.besides.east).toBeCloseTo(.149, 3)
    expect(guestWcClearances(makeFloor('OG'))).toBeUndefined()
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
    const otherWc = sanitaryFurniture({ ...sample, id: 'other-wc' }, 0, finish)
    expect(otherWc.getObjectByName('other-wc-closed-lid')).toBeUndefined()
  })
})

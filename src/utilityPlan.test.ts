import { expect, test } from 'vitest'
import { makeFloor, stairSolids, storeyRise } from './model'
import type { Rect } from './model'
import { outdoorHeatPump } from './terrace'
import { equipmentDetails, utilityEquipment } from './utilityPlan'
import { furnitureMeasure } from './measure'

const overlap = (a: Rect, b: Rect) => Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x) > .000001
  && Math.min(a.z + a.depth, b.z + b.depth) - Math.max(a.z, b.z) > .000001

test('E3.1: actual named casings, correct orientation and source status', () => {
  const close = (id: string, w: number, d: number, h: number) => {
    const device = equipmentDetails(id)!
    expect([device.width, device.depth, device.height]).toEqual([w,d,h])
    expect(device.source).toMatch(/^https:\/\//)
    return device
  }
  expect(close('vitocal-indoor', .360,.450,.920).status).toBe('quoted')
  expect(close('vitocell-tank', .668,.714,1.430).status).toBe('quoted')
  expect(close('kwl-unit', .599,.837,.777).status).toBe('optional')
  expect(close('washer', .643,.596,.850).status).toBe('example')
  expect(close('dryer', .643,.596,.850).status).toBe('example')
  expect(outdoorHeatPump.unit).toMatchObject({width:.6,depth:1.144,height:.841})
  const a = equipmentDetails('washer')!, b = equipmentDetails('dryer')!
  expect(a.x + a.width).toBeCloseTo(b.x + b.width)
  expect(b.z - a.z - a.depth).toBeCloseTo(.035)
  expect(furnitureMeasure(a).details).toContain('kein Gerät im Angebot')
})

test('placement stays inside technical rooms and leaves doors and stairs free', () => {
  for (const id of ['EG','OG'] as const) {
    const floor = makeFloor(id)
    const tech = floor.rooms.find(room => room.id === 'tech')!.parts[0]
    const door = floor.walls.find(wall => wall.openings.some(opening => opening.id === 'tech'))!
    const opening = door.openings.find(entry => entry.id === 'tech')!
    const innerFace = door.x
    const conservativeDoorSquare = { x:innerFace-opening.width, width:opening.width, z:door.z+opening.start, depth:opening.width }
    const items = utilityEquipment(id)
    for (const actual of items) {
      expect(floor.furniture.some(device => device.id === actual.id)).toBe(true)
      expect(actual.x).toBeGreaterThanOrEqual(tech.x)
      expect(actual.z).toBeGreaterThanOrEqual(tech.z)
      expect(actual.x + actual.width).toBeLessThan(tech.x + tech.width)
      expect(actual.z + actual.depth).toBeLessThan(tech.z + tech.depth)
      expect((actual.bottom ?? 0) + actual.height).toBeLessThan(floor.height)
      expect(overlap(actual, conservativeDoorSquare), actual.id).toBe(false)
      for (const other of items.filter(x => x.id !== actual.id)) expect(overlap(actual, other), actual.id).toBe(false)
      if (id === 'EG') for (const step of stairSolids(storeyRise(id), id).filter(s => overlap(s, actual))) {
        expect((actual.bottom ?? 0) + actual.height, actual.id).toBeLessThan(step.bottom)
      }
    }
  }
  expect(utilityEquipment('DG')).toEqual([])
})

test('washer fronts and wall-mounted ventilation do not block each other', () => {
  const washer = equipmentDetails('washer')!, dryer = equipmentDetails('dryer')!, kwl = equipmentDetails('kwl-unit')!
  const floor = makeFloor('OG')
  const board = floor.furniture.find(item => item.id === 'ironing-board-folded')!
  // Space left after allowing 1.10 m deep open appliance envelope from its back.
  expect(washer.x + washer.width - 1.10 - board.x - board.width).toBeGreaterThan(.70)
  expect(dryer.x + dryer.width - 1.10 - board.x - board.width).toBeGreaterThan(.70)
  expect(kwl.bottom).toBeGreaterThan(.9)
  expect(floor.furniture.some(item => item.id === 'hwr-sink')).toBe(false)
  expect(makeFloor('EG').furniture.some(item => item.id === 'battery-inverter')).toBe(false)
})

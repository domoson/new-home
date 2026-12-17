import { expect, it } from 'vitest'
import { polygonArea, siteHouseEnvelope, siteParcels } from './context'
import { gardenAreas, gardenAreaTotal, gardenObstacles, remainingGardenArea } from './gardenAreas'
import type { GardenPoint } from './gardenAreas'

const rect = (x: number, z: number, w: number, d: number): GardenPoint[] => [[x,z],[x+w,z],[x+w,z+d],[x,z+d]]

it('verrechnet überlagerte, schräge und über die Grenze laufende Beläge nicht doppelt', () => {
  const plot = rect(0, 0, 10, 10)
  const paving = rect(-2, 0, 8, 3), stall = rect(3, -1, 4, 3)
  expect(remainingGardenArea(plot, [paving, stall, paving])).toBeCloseTo(80, 8)
  const sloping: GardenPoint[] = [[0,0],[10,0],[0,10]]
  expect(remainingGardenArea(plot, [sloping, rect(0, 4, 10, 2)])).toBeCloseTo(40, 8)
  expect(remainingGardenArea(plot, [rect(0, 0, 10, 10), rect(10, 0, 1, 10)])).toBe(0)
  expect(remainingGardenArea(plot, [rect(10, 0, 1, 10)])).toBe(100)
  expect(remainingGardenArea(plot, [])).toBe(100)
})

it('teilt die Ostparzelle außerhalb des Hauses lückenlos auf und rechnet Beläge zu den richtigen Bereichen', () => {
  const bounds = siteHouseEnvelope()
  expect(gardenAreas.map(a => a.id)).toEqual(['south', 'east', 'north'])
  expect(gardenAreaTotal.gross + bounds.width * bounds.depth).toBeCloseTo(polygonArea(siteParcels.east), 8)
  const [south, east, north] = gardenAreas
  expect(south.points.every(([, z]) => z >= bounds.z + bounds.depth - 1e-8)).toBe(true)
  expect(east.points.every(([x, z]) => x >= bounds.x + bounds.width - 1e-8 && z >= bounds.z - 1e-8 && z <= bounds.z + bounds.depth + 1e-8)).toBe(true)
  expect(north.points.every(([, z]) => z <= bounds.z + 1e-8)).toBe(true)
  for (const zone of gardenAreas) {
    expect(zone.net).toBeGreaterThan(0)
    expect(zone.net).toBeLessThan(zone.gross)
    expect(remainingGardenArea(zone.points, [...gardenObstacles, ...gardenObstacles])).toBeCloseTo(zone.net, 8)
  }
  expect(south.gross - south.net).toBeGreaterThan(18 + 12.5 + 15)
})

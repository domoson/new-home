import { expect, test } from 'vitest'
import { boundaryDistance } from './context'
import { neighbor8, neighbor8GaragePoint } from './neighbor8'
import { neighborItems } from './sitePlanModel'

test('Nr. 8: geschlossener Baukörper und vermutete Dachkante sind getrennte Flächen', () => {
  const { garage, garageFront, garageCanopy } = neighbor8
  const body = neighborItems.find(item => item.id === 'neighbor-annex-8')!
  const roof = neighborItems.find(item => item.id === 'neighbor-annex-8-canopy')!
  expect(garageCanopy.z).toBe(garageFront)
  expect(body.estimatedRoof).toBeUndefined()
  expect(roof.estimatedRoof).toBe(true)
  expect(body.depth).toBeCloseTo(7.5, 5)
  expect(roof.depth).toBeCloseTo(2.7, 5)
  expect(body.points[2]).toEqual(roof.points[1])
  expect(body.points[3]).toEqual(roof.points[0])
  for (const z of [garage.z, garageFront, garageCanopy.z + garageCanopy.depth]) {
    expect(boundaryDistance(neighbor8GaragePoint(garage.x, z), 1)).toBeCloseTo(0, 7)
    expect(boundaryDistance(neighbor8GaragePoint(garage.x + garage.width, z), 1)).toBeLessThan(0)
  }
})

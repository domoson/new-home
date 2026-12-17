import { expect, it } from 'vitest'
import { currentSetbackParameters, houseSetbacks, sitePlanSetbacks } from './setbacks'
import { construction, house, houseEnvelope, housePlacement, ridgeElevations, roofOuterElevation, roofOuterElevationFor } from './model'
import { boundaryDistance, boundaryZ, northSetbackOffset, partner, partnerEnvelope, polygonArea, siteBoundary, siteHouseEnvelope, siteParcels } from './context'
import { modelRoofSetbackInput, roofSetbackProfile } from './roofSetback'
import { siteItems } from './sitePlanModel'
import { outdoorHeatPump } from './terrace'
import { e3DrivewayPolygon } from './parking'

it('berechnet Traufe mit Dachdrittel und Giebel mit voller lokaler Wandhoehe', () => {
  const result = houseSetbacks('east')
  const envelope = houseEnvelope(), eaves = roofOuterElevation(envelope.z)
  expect(result.eaves).toBeCloseTo(eaves)
  expect(result.ridge).toBeCloseTo(ridgeElevations.outside)
  expect(result.faces[0].maximum).toBeCloseTo(Math.max(3, .4 * (eaves - construction.terrain + (ridgeElevations.outside - eaves) / 3)))
  const gable = result.faces.find(face => face.id === 'gable')!
  expect(gable.minimum).toBe(3)
  expect(gable.maximum).toBeCloseTo(.4 * (ridgeElevations.outside - construction.terrain))
  expect(gable.outer).toHaveLength(5)
  expect(gable.outer[2][0]).toBeCloseTo(envelope.width + gable.maximum)
  expect(gable.outer[2][1]).toBeCloseTo(house.depth / 2 + housePlacement.z)
  expect(result.sharedWall[0][1]).toBeCloseTo(siteHouseEnvelope().z + partner.z)
  expect(result.sharedWall[1][1]).toBeCloseTo(siteHouseEnvelope().z + envelope.depth)
  expect(result.faces.find(face => face.id === 'return-north')!.wall.at(-1)![1]).toBeCloseTo(siteHouseEnvelope().z + partner.z)
})

it('rechnet das Westhaus mit eigenen Massen und beruecksichtigt dessen freies suedliches Wandstueck', () => {
  const east = houseSetbacks('east'), west = houseSetbacks('west'), north = siteHouseEnvelope().z
  expect([partner.width, partner.depth]).toEqual([6.7, 11.5])
  expect(west.faces.map(face => face.id)).toEqual(['north', 'south', 'gable', 'return-south'])
  const [northFace, southFace, gable] = west.faces
  expect(northFace.wall.map(point => point[1])).toEqual([north + partner.z, north + partner.z])
  expect(northFace.wall.map(point => Math.abs(point[0]))).toEqual([0, partner.width])
  expect(southFace.wall.map(point => point[1])).toEqual([north + partner.z + partner.depth, north + partner.z + partner.depth])
  expect(gable.wall.every(point => point[0] === -partner.width)).toBe(true)
  expect(gable.wall[0][1]).toBeCloseTo(north + partner.z)
  expect(gable.wall.at(-1)![1]).toBeCloseTo(north + partner.z + partner.depth)
  const profile = roofSetbackProfile(modelRoofSetbackInput(partner.depth))
  expect(west.traufDepth).toBeCloseTo(profile.traufDepth)
  expect(west.traufDepth).toBeGreaterThan(east.traufDepth)
  expect(west.ridge).toBeCloseTo(roofOuterElevationFor(partner.depth, partner.depth / 2) + construction.ridgeCapAllowance)
  expect(west.ridge).toBeGreaterThan(east.ridge)
  const returning = west.faces.find(face => face.id === 'return-south')!.wall
  expect(returning[0][1]).toBeCloseTo(north + houseEnvelope().depth)
  expect(returning.at(-1)![1]).toBeCloseTo(north + partner.z + partner.depth)
  expect(returning.every(point => Math.abs(point[0]) < 1e-8)).toBe(true)
  expect(west.sharedWall.map(point => point[1])).toEqual([expect.closeTo(north + partner.z), expect.closeTo(north + houseEnvelope().depth)])
})

it('leitet den Versatz des Westhauses aus der Nordtraufe und der schraegen Nordgrenze ab', () => {
  const nearest = (partnerOffset: number) => Math.min(...houseSetbacks('west', { ...currentSetbackParameters(), partnerOffset }).faces[0].outer.map(point => boundaryDistance(point, 0)))
  expect(nearest(partner.z)).toBeGreaterThanOrEqual(-1e-9)
  expect(nearest(partner.z)).toBeLessThan(.01)
  expect(nearest(partner.z - .01)).toBeLessThan(-1e-9)
  expect(partner.z * 100).toBeCloseTo(Math.round(partner.z * 100))
  expect(northSetbackOffset(partner.width, 3.5)).toBeGreaterThan(northSetbackOffset(partner.width, 3))
  const parcel = (point: [number, number]) => point[0] <= 1e-9 && [0, 1, 2, 3].every(side => boundaryDistance(point, side) >= -1e-9)
  for (const face of houseSetbacks('west').faces.slice(0, 3)) expect(face.points.every(parcel)).toBe(true)
})

it('reagiert auf Masse, Geschosshoehe, Dachneigung, Gelaende und Versatz', () => {
  const parameters = currentSetbackParameters(), original = houseSetbacks('east', parameters)
  const higher = houseSetbacks('east', { ...parameters, attic: parameters.attic + 1 })
  expect(higher.faces[0].maximum - original.faces[0].maximum).toBeCloseTo(.4)
  expect(higher.faces[2].maximum - original.faces[2].maximum).toBeCloseTo(.4)
  const lowerGround = houseSetbacks('east', { ...parameters, terrain: parameters.terrain - 1 })
  expect(lowerGround.faces[2].maximum).toBeCloseTo(higher.faces[2].maximum)
  const larger = houseSetbacks('east', { ...parameters, width: 9, depth: 12 })
  expect(larger.faces[2].wall).toContainEqual([9, 6 + parameters.north!])
  expect(larger.faces[2].maximum).toBeGreaterThan(original.faces[2].maximum)
  expect(houseSetbacks('east', { ...parameters, partnerOffset: 0 }).faces).toHaveLength(3)
  expect(houseSetbacks('east', { ...parameters, partnerOffset: 12 }).faces).toHaveLength(4)
  expect(houseSetbacks('east', { ...parameters, attic: 0, pitch: 0 }).faces.every(face => face.maximum === 3)).toBe(true)
  const steep = houseSetbacks('east', { ...parameters, pitch: 71 })
  expect(steep.faces[0].maximum).toBeCloseTo(.4 * (steep.ridge - steep.terrain))
})
it('zeichnet für Ost genau die drei Flächen aus dem EG-Beiblatt und die E3.1-Hauslage', () => {
  const east = sitePlanSetbacks('east'), envelope = siteHouseEnvelope()
  expect(envelope).toEqual({ x: 0, z: .29, width: 7.2, depth: 10.59 })
  expect(envelope.z - boundaryZ(0, 0)).toBeCloseTo(3.35, 2)
  expect(east.faces.map(face => face.id)).toEqual(['north', 'south', 'gable'])
  expect(east.faces.slice(0, 2).map(face => face.maximum)).toEqual([3.27, 3.27])
  expect(east.faces[2].outer.map(([x, z]) => [x - envelope.width, z - envelope.z]))
    .toEqual([[expect.closeTo(3), expect.closeTo(0)], [expect.closeTo(4.27), expect.closeTo(5.295)], [expect.closeTo(3), expect.closeTo(10.59)]])
  expect(Math.min(...east.faces[0].outer.map(point => boundaryDistance(point, 0)))).toBeCloseTo(.08, 2)
  expect(sitePlanSetbacks('west')).toEqual(houseSetbacks('west'))
})

it('lässt Grundstück und Westhaus ortsfest und verschiebt die hausnahen Anschlüsse mit', () => {
  expect(polygonArea(siteParcels.east)).toBeCloseTo(303.632, 2)
  expect(polygonArea(siteParcels.west)).toBeCloseTo(303.632, 2)
  expect(partnerEnvelope().z).toBeCloseTo(1.18, 2)
  const bounds = siteHouseEnvelope(), items = Object.fromEntries(siteItems.map(item => [item.id, item]))
  expect(items['terrace-east'].points[0][1]).toBeCloseTo(bounds.z + bounds.depth)
  expect(items['heatpump-east'].points[0][1]).toBeCloseTo(bounds.z + outdoorHeatPump.pad.z)
  expect(e3DrivewayPolygon[1]).toEqual(siteBoundary[2])
  expect(e3DrivewayPolygon).toContainEqual([bounds.width, expect.closeTo(bounds.z + .29)])
})

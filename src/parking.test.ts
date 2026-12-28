vi.hoisted(()=>vi.stubGlobal('location',{search:'?carport=einzeln'}))
import { expect, test, vi } from 'vitest'
import { boundaryDistance } from './context'
import { eastBikeRacks, eastBinContents, eastCarportTimber, parkingEntrance, rectCorners, siteParking } from './parking'

test('Je Haushälfte zwei Mindeststellplätze, Carport mit 3 m Südabstand und freier Fahrradpassage', () => {
  expect(siteParking).toHaveLength(2)
  for (const { side, carport, roof, bikeBay, bikeAccess, covered, open, passage, bins, binAccess, point, openPoint, streetZ } of siteParking) {
    expect(carport.width).toBe(3)
    expect(carport.depth).toBe(6)
    for (const [x, z] of rectCorners(carport)) expect(boundaryDistance(point(x, z), 2)).toBeGreaterThanOrEqual(3 - 1e-9)
    expect(Math.min(...rectCorners(carport).map(([x, z]) => boundaryDistance(point(x, z), 2)))).toBeCloseTo(3, 9)
    if(side==='west') expect(Math.min(streetZ(open.x), streetZ(open.x+open.width)) - open.z - open.depth).toBeCloseTo(.45,9)
    const bounds = [roof, covered, bins, binAccess, ...(bikeBay && bikeAccess ? [bikeBay, bikeAccess] : [])]
    const invariant = (world:[number,number]) => {
      for (const edge of [0,1,2,3]) expect(boundaryDistance(world,edge)).toBeGreaterThanOrEqual(-1e-8)
      expect(side==='east'?world[0]:-world[0]).toBeGreaterThan(0)
    }
    for (const rectangle of bounds) for (const [x,z] of rectCorners(rectangle)) invariant(point(x,z))
    for (const [x,z] of rectCorners(open)) invariant(openPoint(x,z))
    expect(covered.width).toBeGreaterThanOrEqual(2.5)
    expect(covered.depth).toBeGreaterThanOrEqual(5)
    expect(parkingEntrance(point(covered.x+covered.width/2,streetZ(covered.x+covered.width/2))[0])).toBe(true)
    if(side==='west') expect(open).toMatchObject({width:2.5,depth:5})
    else expect(open).toMatchObject({width:5.3,depth:2.5})
    const gardenEdge = side === 'east' ? carport.x : carport.x + carport.width
    expect(Math.abs(gardenEdge - (side === 'east' ? covered.x : covered.x + covered.width))).toBeCloseTo(.375)
    expect(Math.abs(gardenEdge - siteParking.find(placement => placement.side === side)!.gardenEdge)).toBe(0)
    expect(passage.width).toBe(.9)
    expect(carport.x >= passage.x + passage.width - 1e-9 || carport.x + carport.width <= passage.x + 1e-9).toBe(true)
    if (side === 'west') {
      expect(binAccess.depth).toBe(.9)
      expect(bins.width).toBeGreaterThanOrEqual(3 * .65 + .2)
      expect(bins.depth).toBeGreaterThanOrEqual(.8)
    }
    const edge = side === 'west' ? 3 : 1, outerX = side === 'west' ? 0 : carport.width
    expect(boundaryDistance(point(outerX, 0), edge)).toBeCloseTo(.18)
    expect(boundaryDistance(point(outerX, 6), edge)).toBeCloseTo(.18)
  }
  expect(parkingEntrance(0)).toBe(false)
})

test('wooden east carport leaves insertion, door zone and both parking outlines intact', () => {
  const east = siteParking.find(p => p.side === 'east')!
  const { carport, covered } = east
  const {post, headroom, roofTop, roofEdge, screens, screen} = eastCarportTimber
  const garden = screens.find(line => line.id === 'garden')!
  const rear = screens.find(line => line.id === 'back')!
  expect(headroom).toBeGreaterThan(2.2)
  expect(carport.width - 2 * (.085 + post)).toBeGreaterThan(covered.width)
  expect(carport.depth - garden.z - garden.span).toBeGreaterThan(3.3)
  expect(garden.x + screen.depth + .028).toBeLessThan(covered.x)
  expect(rear.z + screen.depth + .028).toBeLessThan(covered.z)
  expect(screen.width / screen.pitch).toBeLessThan(.5)
  expect(roofTop - roofEdge).toBeGreaterThan(headroom)
})

test('Variant A keeps the independent car spaces and the northern bike exit clear', () => {
  const { roof, bikeBay, bikeAccess, carport, bins, binAccess, point } = siteParking[0]
  expect(roof).toEqual({ x: 0, z: -1.95, width: 3, depth: 7.95 })
  expect(bikeBay!.depth).toBe(1.95)
  expect(bikeAccess!.depth).toBeCloseTo(1.25)
  expect(roof.z + roof.depth).toBeCloseTo(carport.z + carport.depth)
  expect(bins.z + bins.depth).toBeCloseTo(bikeAccess!.z)
  expect(binAccess.x + binAccess.width).toBeCloseTo(bins.x)
  expect(boundaryDistance(point(bins.x + bins.width, bins.z), 1)).toBeCloseTo(.04)
  expect(eastBikeRacks).toHaveLength(4)
  for(const bike of eastBikeRacks) {
    expect(bike.z - bike.radius).toBeGreaterThanOrEqual(bikeBay!.z)
    expect(bike.z + bike.wheelbase + bike.radius).toBeLessThan(0)
    expect(bike.x - .31).toBeGreaterThan(.205)
    expect(bike.x + .31).toBeLessThan(2.795)
  }
  expect(eastBinContents.map(bin => bin.vol)).toEqual([80, 120, 240])
  for(const bin of eastBinContents) {
    expect(bin.x + bin.d).toBeLessThan(bins.x + bins.width)
    expect(bin.z + bin.w).toBeLessThan(bins.z + bins.depth)
  }
})

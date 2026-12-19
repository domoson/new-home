import { expect, it } from 'vitest'
import * as T from 'three'
import { coffeeDetails, buildCoffeeFurniture } from './coffeeStation'
import { makeFloor, stairSolids, storeyRise, wallSolids } from './model'
import { planObjects } from './measure'

const floor = makeFloor('EG')
const find = (id: string) => floor.furniture.find(f => f.id === id)!
const station = find('metod-coffee-station')

it('places the full METOD width on the outside of the tech wall, clear of the door and stair', () => {
  const doorWall = floor.walls.find(w => w.id === 'eg_tech_e')!
  const door = doorWall.openings.find(o => o.id === 'tech')!
  const stairWall = floor.walls.find(w => w.id === 'eg_understair_s')!
  const peninsula = find('peninsula')
  const nicheWall = floor.walls.find(w => w.id === 'eg_coffee_niche_back')!
  const niche = doorWall.openings.find(o => o.id === 'coffee-recess')!
  expect(door).toMatchObject({ kind: 'door', width: expect.closeTo(.885, 6), start: expect.closeTo(.609, 6) })
  expect(niche.height).toBeCloseTo(2.30)
  expect(nicheWall.x+nicheWall.width).toBeCloseTo(doorWall.x+doorWall.width-.20)
  const overlap = (a: {x:number,z:number,width:number,depth:number}, b: {x:number,z:number,width:number,depth:number}) =>
    Math.min(a.x+a.width, b.x+b.width)-Math.max(a.x,b.x)>1e-6
    && Math.min(a.z+a.depth, b.z+b.depth)-Math.max(a.z,b.z)>1e-6
  for (const w of floor.walls.filter(w => w.id.startsWith('eg_coffee_niche_'))) {
    for (const solid of wallSolids(w, floor.height)) {
      for (const step of stairSolids(storeyRise('EG'), 'EG').filter(step => overlap(step, solid))) {
        expect(solid.bottom+solid.height).toBeLessThan(step.bottom)
      }
    }
  }
  expect(station.depth).toBeCloseTo(1.04)
  expect(station.x).toBeCloseTo(doorWall.x + doorWall.width - .20 + .005)
  expect(station.z - (doorWall.z + door.start + door.width)).toBeCloseTo(.094)
  expect(stairWall.z - station.z - station.depth).toBeCloseTo(.121)
  expect(Math.hypot(peninsula.x - (station.x + station.width), peninsula.z - (station.z + station.depth))).toBeCloseTo(1.477, 2)
  expect(find('espresso')).toBeUndefined()
  expect(makeFloor('OG').furniture.some(f => coffeeDetails(f.id))).toBe(false)
})

it('models both appliances on the worktop and exposes labels in measurements', () => {
  const meshes = floor.furniture.filter(f => coffeeDetails(f.id)).map(f => {
    const mesh = buildCoffeeFurniture(f, f.bottom ?? 0, [])
    expect(planObjects(floor, true).some(i => i.label === coffeeDetails(f.id)!.label)).toBe(true)
    return new T.Box3().setFromObject(mesh, true)
  })
  const [worktop, pocket, ...appliances] = meshes
  expect(worktop.getSize(new T.Vector3()).toArray()).toEqual([expect.closeTo(.635, 6),expect.closeTo(.91, 6),expect.closeTo(1.04, 6)])
  expect(pocket.getSize(new T.Vector3()).toArray()).toEqual([expect.closeTo(.15, 5),expect.closeTo(.50, 5),expect.closeTo(.60, 5)])
  expect(pocket.min.y - worktop.max.y).toBeCloseTo(.65, 5)
  expect(pocket.max.x).toBeLessThan(worktop.max.x)
  expect((pocket.min.z + pocket.max.z) / 2).toBeCloseTo((worktop.min.z + worktop.max.z) / 2, 5)
  expect(appliances.every(a => a.max.y + .28 < pocket.min.y)).toBe(true)
  expect(buildCoffeeFurniture(find('string-pocket-coffee'), 1.56, []).children.filter(m => m.name.startsWith('String Pocket Boden'))).toHaveLength(3)
  for (const device of appliances) {
    expect(device.min.y).toBeCloseTo(worktop.max.y, 6)
    expect(device.max.x).toBeLessThan(worktop.max.x)
    expect(device.min.z).toBeGreaterThan(worktop.min.z)
    expect(device.max.z).toBeLessThan(worktop.max.z)
  }
  const p64 = buildCoffeeFurniture(find('lagom-p64'), .91, [])
  expect(p64.name).toBe('Option-O-LAGOM-P64-Black')
  expect(p64.getObjectByName('P64 geneigtes Mahlwerk')!.rotation.x).toBeGreaterThan(.20)
  expect(p64.getObjectByName('P64 offener Einfülltrichter')).toBeDefined()
  expect(appliances[1].getSize(new T.Vector3()).toArray()).toEqual([expect.closeTo(.21, 6),expect.closeTo(.35, 5),expect.closeTo(.13, 6)])
})

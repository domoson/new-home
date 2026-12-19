import { expect, it } from 'vitest'
import * as T from 'three'
import { makeFloor } from './model'
import { equipmentDetails } from './utilityPlan'
import { createUtilityMesh } from './utilityMeshes'

it('includes the two separate PV reference devices inside the reduced technical room', () => {
  const floor = makeFloor('EG')
  const tech = floor.walls.find(w => w.id === 'eg_tech_e')!
  const station = floor.furniture.find(f => f.id === 'metod-coffee-station')!
  expect(tech.x).toBeCloseTo(2.399)
  expect(station.x).toBeCloseTo(2.359)
  for(const id of ['pv-reserva','pv-symo']){
    const item = floor.furniture.find(f=>f.id===id)!
    expect(equipmentDetails(id)!.status).toBe('pvExample')
    expect(item.x+item.width).toBeLessThan(tech.x - .20)
    expect(item.z+item.depth).toBeLessThan(4.861)
    const root = createUtilityMesh(item, 0, [], [])!
    expect(new T.Box3().setFromObject(root, true).getSize(new T.Vector3()).toArray()).toEqual([expect.closeTo(item.width, 6),expect.closeTo(item.height, 6),expect.closeTo(item.depth, 6)])
  }
})

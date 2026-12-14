import { describe,expect,it } from 'vitest'
import * as THREE from 'three'
import { existingBuildings, existingPlants } from './existingSiteData'
import { addExistingBuildings, oldOutlines } from './existingBuildings'
import { assessPlants, crownGap, workZones } from './siteComparison'
import { siteBoundary } from './context'
describe('Bestandsvergleich',()=>{
  it('keeps roof and wall polygons and both outlines of the two LOD2 solids',()=>{
    const group = new THREE.Group()
    addExistingBuildings(group)
    expect(oldOutlines).toHaveLength(2)
    for (const building of existingBuildings) {
      const mesh = group.getObjectByName('bestand-'+building.id)!
      expect(mesh.userData.sourceId).toBe(building.sourceId)
      expect(mesh.children.filter(obj => obj.name === 'lod2-roof')).toHaveLength(building.surfaces.filter(p => p.type === 'roof').length)
      for (const obj of mesh.children as THREE.Mesh[]) {
        expect(obj.geometry.index!.count).toBeGreaterThan(0)
        expect(Array.from(obj.geometry.attributes.position.array).every(Number.isFinite)).toBe(true)
      }
    }
    expect(new THREE.Box3().setFromObject(group.getObjectByName('bestand-house')!).max.y).toBeCloseTo(8.69,3)
    expect(new THREE.Box3().setFromObject(group.getObjectByName('bestand-garage')!).max.y).toBeCloseTo(3.242,3)
  })
  it('checks nested shapes, edge crossings, tangency, rotation and a real gap',()=>{
    const plant = {...existingPlants[0],x:0,z:0,rx:2,rz:1,angle:90}
    expect(crownGap(plant,siteBoundary)).toBe(0)
    expect(crownGap(plant,[[.3,0],[.4,0],[.4,.1]])).toBe(0)
    expect(crownGap(plant,[[-4,1.9],[4,1.9],[4,3],[-4,3]])).toBe(0)
    expect(crownGap(plant,[[1,-3],[2,-3],[2,3],[1,3]])).toBe(0)
    expect(crownGap(plant,[[2,-3],[3,-3],[3,3],[2,3]])).toBeCloseTo(1,4)
  })
  it('accounts for the selected west house, not an imaginary second footprint',()=>{
    expect(workZones('hidden').filter(z => z.building)).toHaveLength(1)
    expect(workZones('shell').filter(z => z.building)).toHaveLength(2)
    expect(workZones('detailed').length).toBeGreaterThan(workZones('shell').length)
    expect(workZones('detailed').filter(z => z.label.startsWith('Wärmepumpe'))).toHaveLength(1)
  })
  it('keeps bounded heights, stable identifiers and monotonically increasing review areas',()=>{
    expect(new Set(existingPlants.map(p => p.id)).size).toBe(existingPlants.length)
    const narrow = assessPlants('shell',0), wide = assessPlants('shell',4)
    for (const [i,{plant,risk}] of narrow.entries()) {
      expect(plant.range[0]).toBeLessThanOrEqual(plant.height)
      expect(plant.range[1]).toBeGreaterThanOrEqual(plant.height)
      expect(plant.rx*plant.rz).toBeGreaterThan(0)
      if (risk === 'overlap') expect(wide[i].risk).toBe('overlap')
    }
    expect(wide.some(p=>p.risk==='near')).toBe(true)
  })
})
it('limits the optional west driveway to an explicit shell scenario',()=>{
  const shell = workZones('shell')
  expect(shell.some(z => z.label === 'Carport West')).toBe(false)
  expect(workZones('shell',true).some(z => z.label === 'Carport West')).toBe(true)
  expect(workZones('hidden',true)).toEqual(workZones('hidden'))
  expect(workZones('detailed',true)).toEqual(workZones('detailed'))
})

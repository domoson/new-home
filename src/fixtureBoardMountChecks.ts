import { expect } from 'vitest'
import * as THREE from 'three'
import { createFixtureModels } from './fixtureModels'
import { timberCeilingLevels, ceilingBeams } from './interiorCeiling'
import { makeFloor, wallSolids } from './model'
import { initialSettings } from './context'

export function checkEgCeilingMounts() {
  const visual = createFixtureModels(['EG'],true)
  try {
    const { bay,beamBottom,plaster } = timberCeilingLevels('EG')!
    const joists = ceilingBeams('EG').map(beam=>new THREE.Box3(
      new THREE.Vector3(beam.x,beam.bottom,beam.z),
      new THREE.Vector3(beam.x+beam.width,beam.top,beam.z+beam.depth),
    ))
    const eg = makeFloor('EG','east',initialSettings.windows,initialSettings.entryRecess,initialSettings.bathPlan)
    const wallBoxes = eg.walls.flatMap(wall=>wallSolids(wall,eg.height)).map(w=>new THREE.Box3(
      new THREE.Vector3(w.x,w.bottom,w.z),new THREE.Vector3(w.x+w.width,w.bottom+w.height,w.z+w.depth),
    ))
    const models = visual.models.filter(model=>['flush','linear','linear-pendant','pendant'].includes(model.spec.type))
    expect(models).toHaveLength(9)
    const pendants = models.filter(m=>m.spec.type !== 'flush')
    const shadeY = new Map(pendants.map(m=>[m.spec.id,m.fixture.getObjectByName(m.spec.id+'-diffuser')!.getWorldPosition(new THREE.Vector3()).y]))
    for(const finish of ['beams','beams-whitewashed','beams-white'] as const) {
      visual.setCeiling(finish,'plaster')
      for(const { spec, fixture } of models) {
        const bounds = new THREE.Box3().setFromObject(fixture)
        expect(bounds.max.y,spec.id).toBeCloseTo(bay,5)
        const mounts = fixture.children.filter(child=>child.name===spec.id+'-ceiling-mount')
        expect(mounts.length,spec.id).toBe(spec.type.startsWith('linear')?2:1)
        for(const mount of mounts) expect(new THREE.Box3().setFromObject(mount).max.y,spec.id).toBeCloseTo(bay,5)
        fixture.traverse(child=>{
          if(!(child instanceof THREE.Mesh)) return
          const box=new THREE.Box3().setFromObject(child)
          if (box.max.y > beamBottom+1e-6) {
            for(const beam of joists) expect(beam.intersectsBox(box),spec.id+' / joist collision').toBe(false)
          }
          for(const wall of wallBoxes) expect(wall.intersectsBox(box),spec.id+' / wall collision').toBe(false)
        })
      }
      for(const m of pendants) expect(m.fixture.getObjectByName(m.spec.id+'-diffuser')!.getWorldPosition(new THREE.Vector3()).y,m.spec.id).toBeCloseTo(shadeY.get(m.spec.id)!,6)
    }
    const west=models.find(m=>m.spec.id==='EG-hall-west')!,east=models.find(m=>m.spec.id==='EG-hall-east')!
    expect(west.spec.position[2]).toBe(east.spec.position[2])
    visual.setCeiling('plaster','plaster')
    for(const m of models) expect(new THREE.Box3().setFromObject(m.fixture).max.y,m.spec.id).toBeCloseTo(plaster,5)
  } finally { visual.dispose() }
}

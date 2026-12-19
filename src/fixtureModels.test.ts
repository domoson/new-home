import { expect, test } from 'vitest'
import * as THREE from 'three'
import { createFixtureModels, fixtureModelGroupName } from './fixtureModels'
import { photoRig, photoScene } from './photoScene'
import { housePlacement } from './model'

test('normal 3D contains the same physical fixtures as photo mode, without renderer lights', () => {
  const visual = createFixtureModels(['EG'], true)
  const photo = photoRig('EG', true)
  expect(visual.group.name).toBe(fixtureModelGroupName)
  expect(visual.models.map(x => x.spec.id)).toEqual(photo.lamps.map(x => x.spec.id))
  for (const { spec, fixture, position } of visual.models) {
    expect(fixture.visible).toBe(true)
    const lamp = photo.lamps.find(x => x.spec.id === spec.id)!
    expect(lamp.position.clone().sub(position).distanceTo(new THREE.Vector3(housePlacement.x, 0, housePlacement.z))).toBeLessThan(1e-8)
  }
  expect(visual.group.getObjectByName('EG-pendant-1-diffuser')).toBeInstanceOf(THREE.Mesh)
  expect(visual.group.getObjectByName('EG-sofa-lamp-diffuser')).toBeInstanceOf(THREE.Mesh)
  visual.group.traverse(o => {
    expect(o).not.toBeInstanceOf(THREE.Light)
    if (o instanceof THREE.Mesh) o.userData.rasterFixture = true
  })
  const snapshot = photoScene([visual.group], photo)
  // Raster-only copies must not be added to the traced mesh set.
  expect(snapshot.scene.children.filter(c => c instanceof THREE.Mesh)).toHaveLength(0)
  expect(snapshot.scene.getObjectByName('EG-pendant-1-diffuser')).toBeInstanceOf(THREE.Mesh)
  snapshot.dispose(); photo.dispose(); visual.dispose()
})

test('normal 3D follows ceiling finishes and does not float furniture lamps in an unfurnished view', () => {
  const visual = createFixtureModels(['EG', 'DG'], true)
  const ceiling = visual.models.find(x => x.beamRise > 0)!, dg = visual.models.find(x => x.spec.id === 'DG-north')!
  visual.setCeiling('beams-whitewashed')
  expect(ceiling.fixture.position.y).toBe(ceiling.beamRise)
  expect(dg.fixture.position.y).toBe(0)
  visual.setCeiling('plaster')
  expect(ceiling.fixture.position.y).toBe(0)
  visual.dispose()
  const unfurnished = createFixtureModels(['DG'], false)
  expect(unfurnished.models.every(x => x.spec.floor === 'DG' && x.spec.baseY == null)).toBe(true)
  expect(unfurnished.models.find(x => x.spec.id === 'DG-north')?.spec.type).toBe('flush')
  unfurnished.dispose()
})

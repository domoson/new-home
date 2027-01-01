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

test('all storeys use surface, pendant or furniture lighting instead of recessed spots', () => {
  const visual = createFixtureModels(null, true)
  const { models } = visual
  expect(models.map(({ spec }) => spec.floor)).toEqual(expect.arrayContaining(['EG', 'OG', 'DG']))
  expect(models.every(({ spec }) => ['linear', 'linear-pendant', 'uplight', 'flush', 'sconce', 'pendant', 'strip', 'floor', 'bedside', 'task'].includes(spec.type))).toBe(true)
  expect(models.filter(({ spec }) => spec.room === 'bath').map(x => x.spec.id)).toEqual(['OG-bath-opal', 'OG-bath-shower', 'OG-vanity'])
  const bar = models.find(({ spec }) => spec.id === 'EG-kitchen-peninsula')!
  const barBounds = new THREE.Box3().setFromObject(bar.fixture)
  expect(barBounds.min.y).toBeCloseTo(1.98)
  expect(barBounds.max.y).toBeCloseTo(2.6)
  expect(barBounds.getSize(new THREE.Vector3()).x).toBeGreaterThan(1.3)
  const up = models.find(({ spec }) => spec.type === 'uplight')!
  expect(new THREE.Vector3(0,0,1).applyQuaternion(up.rotation).y).toBeGreaterThan(.9)
  const kid = models.find(({ spec }) => spec.id === 'DG-north')!
  const hall = models.find(({ spec }) => spec.id === 'DG-hall')!
  expect(hall.spec.position[1] - hall.spec.width / 2).toBeGreaterThan(8.7)
  expect(kid.spec.position[1] - kid.spec.width / 2).toBeGreaterThan(8.1)
  visual.dispose()
})

test('ceiling fixtures and cable mounts independently follow EG and OG',()=>{
  const models=createFixtureModels(['EG','OG','DG'],true)
  try {
    expect(models.setCeiling('beams','plaster')).toBe(true)
    const eg=models.models.filter(m=>m.spec.floor==='EG'&&m.beamRise>0)
    const og=models.models.filter(m=>m.spec.floor==='OG'&&m.beamRise>0)
    expect(eg.length).toBeGreaterThan(0)
    expect(og.length).toBeGreaterThan(0)
    expect(eg.every(m=>m.fixture.position.y===m.beamRise)).toBe(true)
    expect(og.every(m=>m.fixture.position.y===0)).toBe(true)
    const egBounds=eg.map(m=>new THREE.Box3().setFromObject(m.fixture).max.y)
    expect(models.setCeiling('beams','beams-whitewashed')).toBe(true)
    expect(eg.map(m=>new THREE.Box3().setFromObject(m.fixture).max.y)).toEqual(egBounds)
    expect(og.every(m=>m.fixture.position.y===m.beamRise)).toBe(true)
    expect(models.setCeiling('plaster','beams-whitewashed')).toBe(true)
    expect(eg.every(m=>m.fixture.position.y===0)).toBe(true)
    expect(og.every(m=>m.fixture.position.y===m.beamRise)).toBe(true)
    expect(models.models.filter(m=>m.spec.floor==='DG').every(m=>m.fixture.position.y===0)).toBe(true)
  } finally {models.dispose()}
})

test('all E3.1 ground ceiling lamps attach to board bays, never intersecting joists',async()=>{
  const {checkEgCeilingMounts}=await import('./fixtureBoardMountChecks')
  checkEgCeilingMounts()
})

test('DG slope and furniture lamps are anchored in the legacy and current family layouts',async()=>{
  const {checkDgFixtureSupport,checkFurnitureLightSupport}=await import('./fixtureSupportChecks')
  const {makeFloor}=await import('./model')
  checkDgFixtureSupport()
  for(const plan of ['quer','ost'] as const) {
    checkDgFixtureSupport(plan)
    for (const gallery of [undefined,'flurnische'] as const) checkFurnitureLightSupport(['EG','OG','DG'].map(id=>makeFloor(id as 'EG'|'OG'|'DG','east',{},true,plan,gallery)))
  }
})

// An indoor cable must never respond to direct sun through the roof/shades.
// This includes the visible opal receiver (its true emissive term is separate).
test('all physical indoor fixture parts receive scene shadows without self-occluding analytical lamps',()=>{
  const visual=createFixtureModels(null,true)
  try{
    let parts=0
    visual.group.traverse(o=>{if(o instanceof THREE.Mesh){parts++;expect(o.receiveShadow, o.name).toBe(true);expect(o.castShadow,o.name).toBe(false)}})
    expect(parts).toBeGreaterThan(30)
  }finally{visual.dispose()}
})

import { expect, test } from 'vitest'
import * as THREE from 'three'
import { photoRig, photoScene, halfFloatPixels } from './photoScene'

test('E3: 33 Leuchten ohne Einbauspots, nur die eigene Etage im Innenraum, kontrollierter Wechsel Tag/Nacht', () => {
  const rig = photoRig(null, true)
  const camera = new THREE.PerspectiveCamera()
  camera.position.set(4.5, 1.65, 5)
  expect(new Set(rig.lamps.map(({ light }) => light.name)).size).toBe(33)
  const visible = () => rig.lamps.filter(({ light }) => light.visible)
  rig.update(.6, 'auto', camera, 'EG')
  expect(visible()).toHaveLength(0)
  rig.update(-.3, 'auto', camera, 'EG')
  expect(visible().filter(({ light }) => light.name.startsWith('EG-kitchen'))).toHaveLength(2)
  expect(visible().every(({ light }) => light.intensity > 0 && Number.isFinite(light.intensity))).toBe(true)
  expect(visible().some(({ spec }) => spec.floor === 'DG')).toBe(false)
  expect(rig.preview.children.filter(child => child instanceof THREE.PointLight && child.intensity > 0)).toHaveLength(4)
  rig.update(-.3, 'off', camera, null)
  expect(visible()).toHaveLength(0)
  rig.update(.6, 'on', camera, null)
  expect(visible()).toHaveLength(33)
  rig.dispose()
})

test('Isoliertes EG: keine schwebenden Leselampen ohne Möbel, keine Auswahlhilfen, korrekte Materialien', () => {
  const rig = photoRig('EG', false)
  expect(rig.lamps.every(({ spec }) => spec.floor === 'EG' && spec.baseY == null)).toBe(true)
  const group = new THREE.Group()
  const slab = new THREE.Mesh(new THREE.BoxGeometry(), Array.from({ length: 6 }, () => new THREE.MeshStandardMaterial()))
  const target = new THREE.Mesh(new THREE.BoxGeometry())
  target.name = 'opening-target'
  group.add(slab, target)
  const snapshot = photoScene([group], rig)
  const meshes = snapshot.scene.children.filter((c): c is THREE.Mesh => c instanceof THREE.Mesh)
  expect(meshes.map(mesh => mesh.material)).toEqual(slab.material)
  expect(slab.geometry.groups).toHaveLength(6)
  expect(slab.geometry.index!.count).toBe(36)
  const sun = new THREE.DirectionalLight()
  sun.position.y = -10
  sun.intensity = 0
  expect(snapshot.light(sun)).toBe(0)
  expect(snapshot.scene.environment).toBeInstanceOf(THREE.DataTexture)
  expect(snapshot.scene.children.some(c => c instanceof THREE.HemisphereLight)).toBe(false)
  snapshot.dispose(); rig.dispose()
})

test('Leuchten folgen Hausplatzierung, offener Dachschräge und sichtbaren Balken', () => {
  const rig = photoRig(null, true)
  const dg = rig.lamps.find(lamp => lamp.spec.id === 'DG-north')!
  expect(dg.spec.type).toBe('pendant')
  expect(dg.spec.ceilingY! - dg.nominalY).toBeCloseTo(.49)
  expect(dg.light.position.z - dg.spec.position[2]).toBeGreaterThan(.1)
  const underBeam = rig.lamps.find(lamp => Math.abs(lamp.beamRise - .04) < 1e-8)!
  const betweenBeams = rig.lamps.find(lamp => Math.abs(lamp.beamRise - .29) < 1e-8)!
  expect(underBeam).toBeDefined()
  expect(betweenBeams).toBeDefined()
  expect(rig.setCeiling('beams')).toBe(true)
  expect(underBeam.light.position.y).toBeCloseTo(underBeam.nominalY + .04)
  expect(betweenBeams.light.position.y).toBeCloseTo(betweenBeams.nominalY + .29)
  expect(dg.light.position.y).toBe(dg.nominalY)
  for (const finish of ['beams-whitewashed', 'beams-white'] as const) {
    expect(rig.setCeiling(finish)).toBe(true)
    expect(underBeam.fixture.position.y).toBeCloseTo(.04, 5)
    expect(betweenBeams.fixture.position.y).toBeCloseTo(.29, 5)
  }
  expect(rig.setCeiling('plaster')).toBe(true)
  expect(underBeam.light.position.y).toBe(underBeam.nominalY)
  rig.dispose()
})

test('photo lights respect separate ground and upper ceiling settings',()=>{
  const rig=photoRig(null,true)
  try {
    const eg=rig.lamps.find(l=>l.spec.floor==='EG'&&l.beamRise>0)!
    const og=rig.lamps.find(l=>l.spec.floor==='OG'&&l.beamRise>0)!
    const dg=rig.lamps.find(l=>l.spec.floor==='DG')!
    expect(rig.setCeiling('beams','plaster')).toBe(true)
    expect(eg.light.position.y).toBeCloseTo(eg.nominalY+eg.beamRise)
    expect(og.light.position.y).toBe(og.nominalY)
    expect(dg.light.position.y).toBe(dg.nominalY)
    expect(rig.setCeiling('plaster','beams-whitewashed')).toBe(true)
    expect(eg.light.position.y).toBe(eg.nominalY)
    expect(og.light.position.y).toBeCloseTo(og.nominalY+og.beamRise)
    expect(dg.light.position.y).toBe(dg.nominalY)
    expect(rig.setCeiling('plaster','beams-whitewashed')).toBe(false)
  } finally {rig.dispose()}
})


test('HDR sky on devices without float32 linear filtering preserves linear HDR in correctly encoded half float', () => {
  const rig=photoRig('EG',true), sun=new THREE.DirectionalLight()
  sun.position.y=25; sun.intensity=2
  const desktop=photoScene([],rig), mobile=photoScene([],rig,true)
  try {
    desktop.light(sun); mobile.light(sun)
    const a=desktop.scene.environment as THREE.DataTexture, b=mobile.scene.environment as THREE.DataTexture
    expect(a.type).toBe(THREE.FloatType); expect(a.image.data).toBeInstanceOf(Float32Array)
    expect(b.type).toBe(THREE.HalfFloatType); expect(b.image.data).toBeInstanceOf(Uint16Array)
    expect(b.minFilter).toBe(THREE.LinearFilter); expect(b.magFilter).toBe(THREE.LinearFilter)
    expect(mobile.scene.background).toBe(b)
    expect(b.image.width).toBe(a.image.width); expect(b.image.height).toBe(a.image.height)
    const full=a.image.data as Float32Array, half=b.image.data as Uint16Array
    for(let i=0;i<full.length;i+=173) expect(Math.abs(THREE.DataUtils.fromHalfFloat(half[i])-full[i])).toBeLessThan(.001)
    const hdr=halfFloatPixels(new Float32Array([0,.01,1,2.4,6]))
    expect(THREE.DataUtils.fromHalfFloat(hdr[3])).toBeCloseTo(2.4,2)
    expect(THREE.DataUtils.fromHalfFloat(hdr[4])).toBe(6)
    sun.position.y=-20; mobile.light(sun)
    expect((mobile.scene.environment as THREE.DataTexture).image.data).toBeInstanceOf(Uint16Array)
    expect(mobile.scene.environment).not.toBe(b)
  } finally {desktop.dispose();mobile.dispose();rig.dispose()}
})

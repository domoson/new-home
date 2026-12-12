import { expect, test } from 'vitest'
import * as THREE from 'three'
import { photoRig, photoScene } from './photoScene'

test('E3: 43 Leuchten, nur die eigene Etage im Innenraum, kontrollierter Wechsel Tag/Nacht', () => {
  const rig = photoRig(null, true)
  const camera = new THREE.PerspectiveCamera()
  camera.position.set(4.5, 1.65, 5)
  expect(new Set(rig.lamps.map(({ light }) => light.name)).size).toBe(43)
  const visible = () => rig.lamps.filter(({ light }) => light.visible)
  rig.update(.6, 'auto', camera, 'EG')
  expect(visible()).toHaveLength(0)
  rig.update(-.3, 'auto', camera, 'EG')
  expect(visible().filter(({ light }) => light.name.startsWith('EG-kitchen'))).toHaveLength(5)
  expect(visible().every(({ light }) => light.intensity > 0 && Number.isFinite(light.intensity))).toBe(true)
  expect(visible().some(({ spec }) => spec.floor === 'DG')).toBe(false)
  expect(rig.preview.children.filter(child => child instanceof THREE.PointLight && child.intensity > 0)).toHaveLength(4)
  rig.update(-.3, 'off', camera, null)
  expect(visible()).toHaveLength(0)
  rig.update(.6, 'on', camera, null)
  expect(visible()).toHaveLength(43)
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

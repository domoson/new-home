import * as THREE from 'three'
import { expect, test } from 'vitest'
import { createUtilityMesh } from './utilityMeshes'
const data = [
  ['washer', .643, .596, .85, 0],
  ['dryer', .643, .596, .85, .85],
  ['vitocal-indoor', .36, .45, .92, .78],
  ['vitocell-tank', .714, .668, 1.43, 0],
  ['kwl-unit', .599, .837, .777, 1.33],
  ['vitocal-outdoor', .60, 1.144, .841, 0],
] as const
const mats: THREE.Material[] = []
for (const [id, width, depth, height, bottom] of data) test(id, () => {
  const mesh = createUtilityMesh({ id, kind: 'machine', x: .35, z: 2, width, depth, height, bottom }, 3.03, mats, [])!
  const bounds = new THREE.Box3().setFromObject(mesh, true)
  expect(mesh.children.length).toBeGreaterThan(10)
  expect(bounds.min.x).toBeGreaterThanOrEqual(.35 - .0001)
  expect(bounds.max.x).toBeLessThanOrEqual(.35 + width + .0001)
  expect(bounds.min.z).toBeGreaterThanOrEqual(2 - .0001)
  expect(bounds.max.z).toBeLessThanOrEqual(2 + depth + .0001)
  if (id === 'kwl-unit') {
    expect(mesh.children.filter(x => x.name.endsWith('dn160-collar'))).toHaveLength(4)
    expect(bounds.max.y).toBeLessThanOrEqual(3.03 + 2.54)
  } else {
    expect(bounds.max.y).toBeLessThanOrEqual(3.03 + bottom + height + .0001)
  }
  expect(bounds.min.y).toBeGreaterThanOrEqual(3.03 + bottom - (id === 'vitocal-indoor' ? .0901 : .0001))
  const fronts = mesh.children.filter(o => o.name.includes('badge') || o.name.endsWith('glass-porthole'))
  expect(fronts.length).toBeGreaterThan(0)
  for (const front of fronts) {
    const x = front.getWorldPosition(new THREE.Vector3()).x
    if (id === 'washer' || id === 'dryer') expect(x).toBeLessThan(.35 + width / 2)
    else expect(x).toBeGreaterThan(.35 + width / 2)
  }
})

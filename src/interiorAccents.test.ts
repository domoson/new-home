import { expect, it } from 'vitest'
import * as THREE from 'three'
import { interiorAccents } from './interiorAccents'
import { floorIds, makeFloor, roofInnerElevation } from './model'

it('keeps styling details inside the planned pot envelopes and off the doors', () => {
  const materials: THREE.Material[] = [], weave = new THREE.Texture()
  const accents = interiorAccents(weave, materials)
  for (const id of floorIds) for (const item of makeFloor(id).furniture.filter(piece => piece.kind === 'plant')) {
    const group = accents.pottedPlant(item, 0), bounds = new THREE.Box3().setFromObject(group)
    expect(bounds.min.x).toBeGreaterThan(item.x)
    expect(bounds.max.x).toBeLessThan(item.x + item.width)
    expect(bounds.min.z).toBeGreaterThan(item.z)
    expect(bounds.max.z).toBeLessThan(item.z + item.depth)
    expect(bounds.max.y).toBeLessThan(item.height)
    expect(group.children.reduce((sum, child) => sum + (child.userData.leafCount ?? 0), 0)).toBe(24)
    expect(group.children).toHaveLength(7)
    group.children.forEach(child => (child as THREE.Mesh).geometry.dispose())
  }
  const rug = accents.loungeRug(), bounds = new THREE.Box3().setFromObject(rug)
  expect(bounds.max.y).toBeLessThan(.015)
  expect(bounds.min.z).toBeGreaterThan(6.7)
  expect(bounds.max.z).toBeLessThan(9.4)
  rug.children.forEach(child => (child as THREE.Mesh).geometry.dispose())
  for (const id of floorIds) for (const art of accents.gallery(id)) {
    const b = new THREE.Box3().setFromObject(art)
    if (id === 'DG') expect(b.max.y).toBeLessThan(Math.min(roofInnerElevation(b.min.z), roofInnerElevation(b.max.z)))
    art.children.forEach(child => (child as THREE.Mesh).geometry.dispose())
  }
  materials.forEach(m => m.dispose()); weave.dispose()
})

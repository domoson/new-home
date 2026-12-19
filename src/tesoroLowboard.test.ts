import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { makeFloor } from './model'
import { planObjects } from './measure'
import { isSamsungFrame } from './samsungFrame'
import { buildTesoroLowboard, isTesoroLowboard, tesoroLabel, tesoroLegHeight } from './tesoroLowboard'

describe('Grüne Erde Tesoro under the living-room TV', () => {
  const floor = makeFloor('EG')
  const item = floor.furniture.find(isTesoroLowboard)!
  it('has the published envelope and is centered on the screen before the terrace opening', () => {
    expect(item).toMatchObject({width: 1.786, depth: .45, height: .59, front: 'north'})
    const tv = floor.furniture.find(isSamsungFrame)!
    expect(item.x + item.width / 2).toBeCloseTo(tv.x + tv.width / 2, 6)
    expect(2.58 - item.x - item.width).toBeCloseTo(.032, 6)
    expect(tv.bottom! - item.height).toBeCloseTo(.29, 6)
    expect(item.z).toBeGreaterThan(7.6 + 2.16)
    expect(planObjects(floor, true).some(i => i.label === tesoroLabel)).toBe(true)
  })
  it('models two rows of three drawers, four legs and exact dimensions', () => {
    const materials: THREE.Material[] = [], textures: THREE.Texture[] = []
    const mesh = buildTesoroLowboard(item, 0, materials, textures)
    const bounds = new THREE.Box3().setFromObject(mesh, true)
    expect(bounds.getSize(new THREE.Vector3()).toArray()).toEqual([expect.closeTo(1.786, 6), expect.closeTo(.59, 6), expect.closeTo(.45, 6)])
    const drawers = mesh.children.filter(o => o.name.startsWith('Tesoro Schubladenfront'))
    expect(drawers).toHaveLength(6)
    expect(new Set(drawers.map(o => o.position.y)).size).toBe(2)
    expect(mesh.children.filter(o => o.name === 'Tesoro ausgestellter Eichenfuß')).toHaveLength(4)
    expect(new THREE.Box3().setFromObject(mesh.getObjectByName('Tesoro Bodenplatte')!, true).min.y).toBeCloseTo(tesoroLegHeight)
    mesh.traverse(o => { if (o instanceof THREE.Mesh) o.geometry.dispose() })
    materials.forEach(m => m.dispose()); textures.forEach(t => t.dispose())
  })
})

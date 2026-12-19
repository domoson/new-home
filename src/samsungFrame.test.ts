import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { makeFloor } from './model'
import { planObjects } from './measure'
import { buildSamsungFrame, isSamsungFrame, samsungFrameLabel } from './samsungFrame'

describe('The Frame in the EG living room', () => {
  it('uses the 55-inch white bezel envelope and the existing TV location', () => {
    const floor = makeFloor('EG')
    const tv = floor.furniture.find(isSamsungFrame)!
    expect(tv).toMatchObject({ width: 1.2411, height: .7142, depth: .0249, bottom: .88, front: 'north' })
    expect(tv.x + tv.width).toBeLessThan(2.58)
    expect(tv.z + tv.depth).toBeCloseTo(10.235, 5)
    const board = floor.furniture.find(item => item.id === 'tv-lowboard')!
    expect(tv.x + tv.width / 2).toBeCloseTo(board.x + board.width / 2)
    expect(planObjects(floor, true).some(item => item.label === samsungFrameLabel)).toBe(true)
    expect(makeFloor('OG').furniture.some(isSamsungFrame)).toBe(false)
  })
  it('models outer dimensions and keeps the black display just behind the white frame', () => {
    const tv = makeFloor('EG').furniture.find(isSamsungFrame)!
    const materials: THREE.Material[] = []
    const mesh = buildSamsungFrame(tv, tv.bottom!, materials)
    const box = new THREE.Box3().setFromObject(mesh, true)
    expect(box.getSize(new THREE.Vector3()).toArray()).toEqual([expect.closeTo(1.2411, 6), expect.closeTo(.7142, 6), expect.closeTo(.0249, 6)])
    expect(box.min.y).toBeCloseTo(.88, 6)
    expect(mesh.children.filter(x => x.name.startsWith('The Frame Gehrungsleiste'))).toHaveLength(4)
    const panel = mesh.getObjectByName('The Frame Bildschirm')!
    expect(new THREE.Box3().setFromObject(panel, true).min.z).toBeGreaterThan(box.min.z)
    mesh.traverse(o => { if (o instanceof THREE.Mesh) o.geometry.dispose() })
    materials.forEach(m => m.dispose())
  })
})

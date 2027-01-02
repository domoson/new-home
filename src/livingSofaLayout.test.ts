import { expect, it } from 'vitest'
import * as THREE from 'three'
import { furnitureVolumes, makeFloor } from './model'
import { livingFurniture } from './livingFurniture'
import { sofaSeating } from './livingSofaLayout'
import { tylkoShelf } from './tylkoShelf'

const ground = makeFloor('EG')
const get = (id: string) => ground.furniture.find(item => item.id === id)!
const sofa = get('sofa'), chaise = get('sofa-east-wing'), table = get('coffee')

it('lays out the four-person family sofa D without the living-room Tylko or closing the route', () => {
  expect(chaise.x).toBeCloseTo(sofa.x + sofa.width)
  expect(chaise.z).toBe(sofa.z)
  expect(chaise.x + chaise.width - sofa.x).toBeCloseTo(3.04)
  expect(chaise.depth).toBeCloseTo(1.65)
  expect(get(tylkoShelf.id)).toBeUndefined()
  expect(get('dining-chair-w-0').x - chaise.x - chaise.width).toBeCloseTo(.98)
  expect(ground.furniture.some(item => item.id === 'sofa-chaise')).toBe(false)
  expect(sofaSeating(sofa, sofa.width)).toMatchObject({ seats: 3, left: .1, right: 0, pitch: expect.closeTo(.72, 6) })
  expect(sofaSeating(chaise, chaise.width)).toMatchObject({ seats: 1, left: 0, right: 0, pitch: .78 })
  expect(chaise.x - table.x - table.width).toBeGreaterThan(.44)
  const bounds = furnitureVolumes(chaise)
  expect(bounds).toMatchObject([{ x: 2.72, z: 6.38, width: .78, depth: 1.65 }])
  expect(makeFloor('EG', 'west').furniture.some(item => item.id === chaise.id)).toBe(false)
})

it('models four cushions with their own north-facing backs and fits each mesh in its planned envelope', () => {
  const mat = new THREE.MeshStandardMaterial()
  for (const item of [sofa, chaise, table]) {
    const mesh = livingFurniture(item, 0, { oak: mat, legs: mat, frame: mat, linen: mat, moss: mat, ochre: mat, metal: mat, throw: mat })
    const bounds = new THREE.Box3().setFromObject(mesh, true)
    expect(bounds.min.x).toBeGreaterThanOrEqual(item.x - .005)
    expect(bounds.min.z).toBeGreaterThanOrEqual(item.z - .005)
    expect(bounds.max.x).toBeLessThanOrEqual(item.x + item.width + .005)
    expect(bounds.max.z).toBeLessThanOrEqual(item.z + item.depth + .005)
    if (item.kind === 'sofa') {
      expect(mesh.children.filter(o => o.name.startsWith('sofa-seat-'))).toHaveLength(item.sofaLayout!.seats)
      expect(mesh.children.filter(o => o.name.startsWith('sofa-back-cushion-'))).toHaveLength(item.sofaLayout!.seats)
      expect(new THREE.Box3().setFromObject(mesh.getObjectByName(`sofa-back-${item.id}`)!).max.z).toBeLessThan(item.z + .18)
    } else {
      expect(bounds.getSize(new THREE.Vector3()).toArray()).toEqual([expect.closeTo(.73, 4), expect.closeTo(.318, 4), expect.closeTo(.60, 4)])
    }
  }
})

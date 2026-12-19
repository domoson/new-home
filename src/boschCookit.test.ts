import { expect, it } from 'vitest'
import * as T from 'three'
import { makeFloor } from './model'
import { planObjects } from './measure'
import { buildBoschCookit, cookitLabel, isBoschCookit } from './boschCookit'

it('replaces only the old kitchen device and faces the kitchen without overlapping the hob', () => {
  const floor = makeFloor('EG')
  const cookit = floor.furniture.find(isBoschCookit)!
  const peninsula = floor.furniture.find(f => f.id === 'peninsula')!
  const hob = floor.furniture.find(f => f.id === 'induction')!
  expect(cookit.x).toBeGreaterThan(hob.x + hob.width)
  expect(cookit.x + cookit.width).toBeLessThan(peninsula.x + peninsula.width)
  expect(cookit.z).toBeGreaterThan(peninsula.z)
  expect(cookit.z + cookit.depth).toBeLessThan(peninsula.z + peninsula.depth)
  expect(floor.furniture.filter(f => f.kind === 'espresso').map(f => f.id)).toEqual(['rocket-appartamento'])
  expect(floor.furniture.some(f => f.id === 'cookit')).toBe(false)
  expect(planObjects(floor, true).some(i => i.label === cookitLabel)).toBe(true)
  const model = buildBoschCookit(cookit, cookit.bottom!, [])
  const world = new T.Box3().setFromObject(model,true)
  expect(world.getSize(new T.Vector3()).toArray()).toEqual([expect.closeTo(.457, 6),expect.closeTo(.311, 6),expect.closeTo(.341, 6)])
  expect(world.min.y).toBeCloseTo(peninsula.height, 6)
  expect(model.getObjectByName('TFT-Touchscreen')!.getWorldPosition(new T.Vector3()).x).toBeLessThan(cookit.x + cookit.width / 2)
})

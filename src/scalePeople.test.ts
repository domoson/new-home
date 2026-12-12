/// <reference types="node" />
import { expect, test } from 'vitest'
import { readFileSync } from 'node:fs'
import { createScalePeople, familySizes, peoplePlacements } from './scalePeople'
import { floorIds, makeFloor } from './model'

test('family sizes and per-floor furniture anchors', () => {
  for (const id of floorIds) {
    expect(peoplePlacements(id, true).map(person => person.height)).toEqual(familySizes)
    expect(peoplePlacements(id, false).every(person => person.pose === 'standing')).toBe(true)
    const people = createScalePeople([id], true)
    for (const member of people.group.children) {
      expect(member.position.y).toBeCloseTo(makeFloor(id).elevation + (member.userData.person.seat ?? 0), 5)
    }
    people.dispose()
  }
  expect(peoplePlacements('EG', true).filter(p => p.pose === 'sitting').length).toBe(2)
})

test('family appears only on the active floor and can be disabled', () => {
  const people = createScalePeople(floorIds, true)
  expect(people.group.visible).toBe(false)
  expect(people.update(1)).toBe(false)
  people.set(true, true)
  expect(people.group.visible).toBe(true)
  expect(people.group.children.filter(person => person.visible)).toHaveLength(4)
  expect(people.setFloor('OG')).toBe(true)
  expect(people.group.children.filter(person => person.visible).every(p => p.name.startsWith('OG-'))).toBe(true)
  expect(people.setFloor('OG')).toBe(false)
  people.set(false, false)
  expect(people.group.visible).toBe(false)
  people.dispose()
})

test('shipped, self-contained GLB encodes real standing heights and seat variants', () => {
  const data = readFileSync(new URL('../public/family/family.glb', import.meta.url))
  expect(data.subarray(0, 4).toString()).toBe('glTF')
  const gltf = JSON.parse(data.subarray(20, 20 + data.readUInt32LE(12)).toString())
  expect(gltf.buffers.every((buffer: { uri?: string }) => !buffer.uri)).toBe(true)
  expect(gltf.images.every((image: { uri?: string }) => !image.uri)).toBe(true)
  for (const [i, role] of ['adult1', 'adult2', 'child6', 'child4'].entries()) {
    const group = gltf.nodes.find((node: { name: string }) => node.name === role + '_standing')
    expect(group).toBeDefined()
    const accessors = group.children.flatMap((idx: number) => gltf.meshes[gltf.nodes[idx].mesh].primitives
      .map((primitive: { attributes: { POSITION: number } }) => gltf.accessors[primitive.attributes.POSITION]))
    expect(Math.max(...accessors.map((accessor: { max: number[] }) => accessor.max[1]))).toBeCloseTo(familySizes[i], 4)
    expect(Math.min(...accessors.map((accessor: { min: number[] }) => accessor.min[1]))).toBeCloseTo(0, 4)
    if (i > 0) expect(gltf.nodes.some((node: { name: string }) => node.name === role + '_sitting')).toBe(true)
  }
})

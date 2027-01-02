/// <reference types="node" />
import { expect, test } from 'vitest'
import { readFileSync } from 'node:fs'
import { createScalePeople, familySizes, peoplePlacements } from './scalePeople'
import { floorIds, makeFloor } from './model'
import { styleFamily } from './familyStyling'
import { Box3, Group, Mesh, Vector3 } from 'three'
import { crossShower as q } from './crossShower'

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


test('B shower scale replaces the adult2 placement with one anonymous upright 169 cm figure, inside the clear wet-room floor', () => {
  const people = createScalePeople(floorIds, true, undefined, 'quer')
  const member = people.group.getObjectByName('OG-person-1')!
  const figure = member.getObjectByName('anonymous-shower-scale-169cm')!
  const floor = makeFloor('OG', 'east', {}, false, 'quer')
  people.group.updateMatrixWorld(true)
  const bounds = new Box3().setFromObject(figure)
  const size = bounds.getSize(new Vector3())
  expect(size.y).toBeCloseTo(1.69, 5)
  expect(bounds.min.y).toBeCloseTo(floor.elevation+.004,5)
  expect(bounds.min.x).toBeGreaterThan(q.x+q.seat.depth)
  expect(bounds.max.x).toBeLessThan(q.x+q.width)
  expect(bounds.min.z).toBeGreaterThan(q.z)
  expect(bounds.max.z).toBeLessThan(q.z+q.depth-.08)
  expect(bounds.max.y).toBeLessThan(floor.elevation+q.rain.height)
  expect(figure.getObjectByName('opaque-sport-swim-top')).toBeDefined()
  expect(figure.getObjectByName('opaque-high-waist-swim-shorts')).toBeDefined()
  expect(people.group.children.filter(m=>m.name.startsWith('OG-'))).toHaveLength(4)
  expect(peoplePlacements('OG', true, 'ost')[1].showerScale).toBeUndefined()
  expect(peoplePlacements('OG', true)[1].showerScale).toBeUndefined()
  people.set(true, false); people.setFloor('OG')
  expect(member.visible).toBe(true)
  expect(people.group.visible).toBe(true)
  people.set(false,false)
  expect(people.group.visible).toBe(false)
  people.dispose()
})

test('hair details follow each pose and preserve the original scale heights',()=>{
  const assets=new Group()
  const roles=['adult1','adult2','child6','child4']
  const seated=[0,.942,.665,.617]
  for(const [i,role] of roles.entries()){
    for(const pose of i===0?['standing']:['standing','sitting']){
      const root=new Group()
      root.name=role+'_'+pose
      assets.add(root)
    }
  }
  styleFamily(assets)
  for(const root of assets.children){
    const [role,pose]=root.name.split('_'),i=roles.indexOf(role)
    const hair=root.getObjectByName(role+'-locks') as Mesh
    expect(hair.isMesh).toBe(true)
    const bounds=new Box3().setFromObject(hair)
    const height=pose==='standing'?familySizes[i]:seated[i]
    expect(bounds.max.y).toBeLessThanOrEqual(height)
    expect(bounds.max.y).toBeGreaterThan(height-.06)
    expect(bounds.min.y).toBeGreaterThan(height-.42)
    hair.geometry.dispose()
  }
})

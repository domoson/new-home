import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { buildEgHolzhausE3Floor } from './egHolzhausE3'
import { studioDesk, createInteriorFinishes, tailoredBed } from './interiorFurniture'
import { livingFurniture, upholsteryWeave } from './livingFurniture'
import { worktopTexture } from './interiorSurfaces'
import { interiorAccents } from './interiorAccents'
import { e3KitchenSink, sinkBowlOpening, sinkWorktopParts } from './kitchenFixtures'

const oak = new THREE.MeshStandardMaterial(), weave = upholsteryWeave(), materials: THREE.Material[] = []
const finish = createInteriorFinishes(oak, weave, materials)
const view = (model: THREE.Object3D) => { model.updateWorldMatrix(true, true); return new THREE.Box3().setFromObject(model, true) }
describe('interior finish pass, without changing planning geometry', () => {
  it('keeps new desks within their original footprints and fits each room’s use', () => {
    for (const id of ['study-desk', 'child1-desk', 'child2-desk']) {
      const room = id === 'study-desk' ? 'OG' : 'DG'
      const item = buildEgHolzhausE3Floor(room).furniture.find(f => f.id === id)!
      const desk = studioDesk(item, 0, finish)
      const bounds = view(desk)
      expect(bounds.min.x).toBeCloseTo(item.x)
      expect(bounds.min.z).toBeCloseTo(item.z)
      expect(bounds.max.x).toBeCloseTo(item.x + item.width)
      expect(bounds.max.z).toBeCloseTo(item.z + item.depth)
      expect(bounds.min.y).toBeGreaterThanOrEqual(-.001)
      expect(Boolean(desk.getObjectByName(`desk-monitor-${id}`))).toBe(room === 'OG')
      expect(Boolean(desk.getObjectByName(`desk-notebook-spine-${id}`))).toBe(room === 'DG')
    }
  })
  it('keeps soft bedding and the throw inside existing bounds', () => {
    const sofa = buildEgHolzhausE3Floor('EG').furniture.find(f => f.id === 'sofa-east-wing')!
    const f = { oak, legs: oak, frame: oak, linen: oak, moss: oak, ochre: oak, metal: oak, throw: oak }
    const mesh = livingFurniture(sofa, 0, f)
    const textile = view(mesh.getObjectByName('Sofa · lose Wolldecke')!)
    expect(textile.max.x).toBeLessThan(sofa.x + sofa.width)
    expect(textile.min.z).toBeGreaterThan(sofa.z)
    expect(textile.max.z).toBeLessThan(sofa.z + sofa.depth)
    for (const level of ['OG', 'DG'] as const) {
      for (const item of buildEgHolzhausE3Floor(level).furniture.filter(f => f.kind === 'bed')) {
        const bed = tailoredBed(item, 0, finish)
        const drop = view(bed.getObjectByName(`bed-duvet-${item.id}`)!)
        expect(drop.min.x).toBeGreaterThan(item.x)
        expect(drop.max.x).toBeLessThan(item.x + item.width)
        expect(drop.min.z).toBeGreaterThan(item.z - .002)
        expect(drop.max.z).toBeLessThan(item.z + item.depth + .002)
      }
    }
  })
  it('keeps tabletop details on their intended furniture without extra colliders', () => {
    const style = interiorAccents(weave, materials)
    for (const item of buildEgHolzhausE3Floor('EG').furniture.filter(f => f.id === 'coffee' || f.id === 'dining')) {
      const accents = style.tabletop(item, 0)
      const b = view(accents)
      expect(b.min.y).toBeGreaterThanOrEqual(item.height - .0001)
      expect(b.min.x).toBeGreaterThan(item.x)
      expect(b.max.x).toBeLessThan(item.x + item.width)
      expect(b.min.z).toBeGreaterThan(item.z)
      expect(b.max.z).toBeLessThan(item.z + item.depth)
      expect(accents.children.every(o => o.userData.furniture === item.id)).toBe(true)
      expect(accents.children.length).toBeLessThanOrEqual(3)
    }
  })
  it('uses a compact deterministic color texture and produces consistent material channels', () => {
    const tex = worktopTexture()
    expect(tex.image.data?.byteLength).toBe(128 * 128 * 4)
    expect(tex.colorSpace).toBe(THREE.SRGBColorSpace)
    expect(tex.generateMipmaps).toBe(true)
    expect(tex.image.data).toEqual(worktopTexture().image.data)
  })
})

it('cuts only the recess below the E3.1 sink and renders the bowl below the worktop', () => {
  const { furniture } = buildEgHolzhausE3Floor('EG')
  const sink = furniture.find(f => f.id === 'kitchen-sink')!, counter = furniture.find(f => f.id === 'kitchen')!
  const hole = sinkBowlOpening(sink), parts = sinkWorktopParts(counter, hole)!
  expect(parts).toHaveLength(4)
  expect(parts.reduce((area, p) => area + p.width * p.depth, 0) + hole.width * hole.depth).toBeCloseTo(counter.width * counter.depth)
  const model = e3KitchenSink(sink, 0, materials)
  model.updateWorldMatrix(true, true)
  const hit = new THREE.Raycaster(new THREE.Vector3(hole.x + hole.width * .42, 2, hole.z + hole.depth * .54), new THREE.Vector3(0, -1, 0)).intersectObject(model, true)[0]
  expect(hit.point.y).toBeLessThan(sink.height - .10)
  expect(hit.point.y).toBeGreaterThan(sink.height - .16)
  expect(view(model).max.y).toBeGreaterThan(sink.height + .27)
})

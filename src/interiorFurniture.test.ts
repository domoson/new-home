import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { createInteriorFinishes, fittedCabinet, studioChair, tailoredBed } from './interiorFurniture'
import { makeFloor } from './model'

const oak = new THREE.MeshStandardMaterial(), weave = new THREE.Texture()
const registry: THREE.Material[] = []
const finishes = createInteriorFinishes(oak, weave, registry)

describe('furniture upgrade', () => {
  it('keeps new meshes within the floor plan / collider extents at every actual orientation', () => {
    for (const floorId of ['EG', 'OG', 'DG'] as const) {
      const floor = makeFloor(floorId)
      for (const item of floor.furniture) {
        const elevation = floor.elevation + (item.bottom ?? 0)
        const model = item.kind === 'bed' ? tailoredBed(item, elevation, finishes)
          : item.kind === 'cabinet' && item.front && item.id !== 'bath-mirror-cabinet' ? fittedCabinet(item, elevation, finishes)
            : item.kind === 'chair' && ['study-chair', 'child1-chair', 'child2-chair'].includes(item.id) ? studioChair(item, elevation, finishes) : null
        if (!model) continue
        const bounds = new THREE.Box3().setFromObject(model, true), epsilon = .00001
        expect(bounds.min.x, item.id).toBeGreaterThanOrEqual(item.x - epsilon)
        expect(bounds.min.z, item.id).toBeGreaterThanOrEqual(item.z - epsilon)
        expect(bounds.min.y, item.id).toBeGreaterThanOrEqual(elevation - epsilon)
        expect(bounds.max.x, item.id).toBeLessThanOrEqual(item.x + item.width + epsilon)
        expect(bounds.max.z, item.id).toBeLessThanOrEqual(item.z + item.depth + epsilon)
        expect(bounds.max.y, item.id).toBeLessThanOrEqual(elevation + item.height + epsilon)
        model.traverse(part => {
          if (!(part instanceof THREE.Mesh)) return
          expect(part.userData.furniture).toBe(item.id)
          expect(part.material === oak || registry.includes(part.material)).toBe(true)
          part.geometry.dispose()
        })
      }
    }
  })

  it('keeps the headboards on the plan side and uses different duvets in the child rooms', () => {
    const items = ['OG', 'DG'].flatMap(id => makeFloor(id as 'OG' | 'DG').furniture).filter(item => item.kind === 'bed')
    const finishSet = new Set()
    for (const item of items) {
      const model = tailoredBed(item, 0, finishes)
      const head = model.getObjectByName(`bed-head-${item.id}`)!
      const side = item.id === 'parents-bed' ? 'west' : 'east'
      expect(head.userData.bedHead).toBe(side)
      const point = head.getWorldPosition(new THREE.Vector3())
      expect(point.x).toBeCloseTo(side === 'east' ? item.x + item.width - .033 : item.x + .033)
      const duvet = model.getObjectByName(`bed-duvet-${item.id}`) as THREE.Mesh
      finishSet.add(duvet.material)
      model.traverse(part => { if (part instanceof THREE.Mesh) part.geometry.dispose() })
    }
    expect(finishSet.size).toBe(3)
  })
})

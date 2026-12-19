import { Box3, Ray, Vector3 } from 'three'
import { describe, expect, it } from 'vitest'
import { makeFloor, storeyRise, wallSolids } from './model'
import { techStairEnclosure } from './techStairEnclosure'
import { utilityEquipment } from './utilityPlan'
import { stairWalkingLine } from './winderStair'

const box = ({ x, z, width, depth, bottom = 0, height }: {
  x: number; z: number; width: number; depth: number; bottom?: number; height: number
}) => new Box3(new Vector3(x, bottom, z), new Vector3(x + width, bottom + height, z + depth))

describe('EG stair enclosure', () => {
  const parts = techStairEnclosure().map(box)

  it('blocks the reported sightline from the winder towards the technical room', () => {
    const floor = makeFloor('EG')
    const middle = floor.walls.filter(wall => wall.id.startsWith('eg_understair_'))
      .flatMap(wall => wallSolids(wall, floor.height)).map(box)
    for (const [x, y, z] of [[.85, 2.52, 5.61], [1.21, 2.59, 5.55], [.78, 2.85, 5.25]]) {
      const eye = new Vector3(x, y, z)
      for (const p of [[.52, 1.95, 3.53], [.58, 1.15, 3.1], [1.70, 1.65, 4.7]]) {
        const target = new Vector3(...p), ray = new Ray(eye, target.clone().sub(eye).normalize())
        expect([...parts, ...middle].some(part => {
          const hit = ray.intersectBox(part, new Vector3())
          return !!hit && hit.distanceTo(eye) < target.distanceTo(eye)
        }), `view from ${eye.toArray()} to ${p}`).toBe(true)
      }
    }
  })

  it('leaves the modeled equipment, the coffee niche and the real winder route unobstructed', () => {
    const floor = makeFloor('EG')
    for (const item of [...utilityEquipment('EG'), ...floor.furniture.filter(item => item.id === 'metod-coffee-station')]) {
      expect(parts.some(part => part.intersectsBox(box(item))), item.id).toBe(false)
    }
    for (const [x, y, z] of stairWalkingLine(storeyRise('EG'), 'EG')) {
      const person = box({ x: x - .20, z: z - .20, width: .40, depth: .40, bottom: y + .02, height: 1.9 })
      expect(parts.some(part => part.intersectsBox(person)), `walking point ${x},${y},${z}`).toBe(false)
    }
  })
})

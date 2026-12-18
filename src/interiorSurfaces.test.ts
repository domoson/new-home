import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { interiorSurfaces, laySurface, limestonePixels, oakFinishPixels, oakPlankWidth, skirtingRuns, tileThresholds } from './interiorSurfaces'
import { floorIds, makeFloor } from './model'

describe('Innenoberflächen', () => {
  it('creates stable, naturally varied oak with relief and distinct stone grout', () => {
    const oak = oakFinishPixels(512, 640), oakAgain = oakFinishPixels(512, 640), stone = limestonePixels(384, 256)
    expect(Buffer.from(oak.color).equals(Buffer.from(oakAgain.color))).toBe(true)
    expect(Buffer.from(oak.color).equals(Buffer.from(oak.normal))).toBe(false)
    for (const surface of [oak, stone]) {
      const reds = new Set(surface.color.filter((_, position) => position % 4 === 0))
      const roughness = new Set(surface.roughness.filter((_, position) => position % 4 === 0))
      expect(reds.size).toBeGreaterThan(20)
      expect(roughness.size).toBeGreaterThan(8)
      expect(surface.normal.some((x, i) => i % 4 === 0 && Math.abs(x - 127) > 1)).toBe(true)
    }
  }, 20_000)

  it('uses the same physical parquet phase on adjoining slabs', () => {
    const materials: THREE.Material[] = [], textures: THREE.Texture[] = []
    const surfaces = interiorSurfaces(materials, textures)
    const left = new THREE.BoxGeometry(2, .4, 2), right = new THREE.BoxGeometry(2, .4, 2)
    laySurface(left, surfaces.oak, 1, 1, 1)
    laySurface(right, surfaces.oak, 3, 1, 1)
    const uAt = (geometry: THREE.BufferGeometry, localX: number) => {
      const p = geometry.attributes.position
      for (let i = 0; i < p.count; i++) if (p.getX(i) === localX && p.getY(i) > 0) return geometry.attributes.uv.getX(i)
    }
    expect(uAt(left, 1)).toBeCloseTo(uAt(right, -1)!, 7)
    expect((uAt(left, 1)! - uAt(left, -1)!) * (16 * oakPlankWidth)).toBeCloseTo(2)
    expect(surfaces.oak.material.map?.colorSpace).toBe(THREE.SRGBColorSpace)
    expect(surfaces.oak.material.normalMap?.colorSpace).toBe(THREE.NoColorSpace)
    left.dispose(); right.dispose(); materials.forEach(m => m.dispose()); textures.forEach(t => t.dispose())
  }, 20_000)

  it('keeps skirting out of door openings and provides flush tile transitions', () => {
    for (const id of floorIds) {
      const floor = makeFloor(id), trim = skirtingRuns(floor)
      expect(trim.length).toBeGreaterThan(4)
      for (const wall of floor.walls) for (const door of wall.openings.filter(o => o.kind === 'door' && o.sill === 0)) {
        const x = wall.x + (wall.axis === 'x' ? door.start + door.width / 2 : 0), z = wall.z + (wall.axis === 'z' ? door.start + door.width / 2 : 0)
        expect(trim.some(run => wall.axis === 'x' ? x > run.x && x < run.x + run.width && Math.abs(run.z - z) < wall.depth + .02 && run.depth < .02 : z > run.z && z < run.z + run.depth && Math.abs(run.x - x) < wall.width + .02 && run.width < .02), door.id).toBe(false)
      }
    }
    expect(tileThresholds(makeFloor('OG')).some(part => part.seam)).toBe(true)
    expect(tileThresholds(makeFloor('DG'))).toEqual([])
  })
})

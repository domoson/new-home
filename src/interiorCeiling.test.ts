import { describe, expect, it, vi } from 'vitest'
import { BackSide, Box3, Mesh, MeshStandardMaterial, Raycaster, Vector3 } from 'three'
import { initialSettings } from './context'
import { ceilingBeams, ceilingForFloor, createInteriorCeiling, exposedBeam, exposedMountRise, stairCeilingReturns, timberCeilingLevels } from './interiorCeiling'
import { area, elevations, floorSlabs, house, houseEnvelope, slabThickness, stairOpeningPartsFor } from './model'
import { emptyDesignLibrary, parseDesignLibrary, readSceneSettings, savedSnapshot, startupScene } from './sceneDesigns'

describe('exposed timber ceiling', () => {
  it('covers the stairwell reveals on the slab side only, including both DG returns', () => {
    const covers = (parts: ReturnType<typeof stairOpeningPartsFor>, x: number, z: number) =>
      parts.some(part => x > part.x && x < part.x + part.width && z > part.z && z < part.z + part.depth)
    for (const [upper, north, south] of [['OG', 2.274, 2.274], ['DG', 2.534, 2.499]] as const) {
      const returns = stairCeilingReturns(upper), slabs = floorSlabs(upper), opening = stairOpeningPartsFor(upper)
      const envelope = houseEnvelope(upper)
      expect(area(slabs) + area(opening)).toBeCloseTo(envelope.width * envelope.depth, 6)
      for (const [edge, z] of [[north, 4.35], [south, 5.55]]) {
        expect(covers(returns, edge + .005, z)).toBe(true)
        expect(covers(returns, edge - .005, z)).toBe(false)
      }
      expect(covers(returns, 1.342, 4.97)).toBe(false)
      expect(covers(returns, 1.352, 4.97)).toBe(true)
      expect(covers(returns, 3.8, 3.866)).toBe(false)
      for (const part of returns) {
        expect(covers(slabs, part.x + part.width / 2, part.z + part.depth / 2)).toBe(true)
        expect(covers(opening, part.x + part.width / 2, part.z + part.depth / 2)).toBe(false)
      }
    }
  })

  it('reveals EG / OG joists above the old ceiling without bridging stair openings', () => {
    expect(ceilingBeams('DG')).toEqual([])
    expect(ceilingBeams('KG')).toEqual([])
    for (const [floor, upper] of [['EG', 'OG'], ['OG', 'DG']] as const) {
      const beams = ceilingBeams(floor)
      expect(beams.length).toBeGreaterThan(10)
      expect(beams.some(beam => beam.width < 5)).toBe(true)
      expect(beams.some(beam => beam.width > 6)).toBe(true)
      for (const beam of beams) {
        expect(beam.x).toBeGreaterThanOrEqual(house.west)
        expect(beam.x + beam.width).toBeLessThanOrEqual(house.east + 1e-8)
        expect(beam.z).toBeGreaterThan(house.north)
        expect(beam.z + beam.depth).toBeLessThan(house.south)
        const plaster = elevations[upper] - slabThickness(upper)
        expect(beam.bottom).toBeCloseTo(plaster + .04)
        expect(beam.top).toBeCloseTo(plaster + .29)
        expect(beam.top).toBeLessThan(elevations[upper])
        expect(beam.top - beam.bottom).toBeCloseTo(exposedBeam.height)
        expect(floorSlabs(upper).some(slab => beam.x >= slab.x - 1e-8 && beam.x + beam.width <= slab.x + slab.width + 1e-8
          && beam.z >= slab.z - 1e-8 && beam.z + beam.depth <= slab.z + slab.depth + 1e-8)).toBe(true)
      }
    }
  })

  it('switches the real meshes and ensures beam sections have the intended height', () => {
    const noop = () => {}
    vi.stubGlobal('document', { createElement: () => ({ getContext: () => ({
      beginPath: noop, moveTo: noop, lineTo: noop, stroke: noop, fill: noop, fillRect: noop, ellipse: noop, drawImage: noop,
    }) }) })
    try {
      const materials: Parameters<typeof createInteriorCeiling>[1] = [], textures: Parameters<typeof createInteriorCeiling>[2] = []
      const ceiling = createInteriorCeiling(['EG', 'OG', 'DG'], materials, textures)
      expect(ceiling.group.visible).toBe(false)
      ceiling.set('beams')
      expect(ceiling.group.visible).toBe(true)
      expect(ceiling.group.children).toHaveLength(ceilingBeams('EG').length + ceilingBeams('OG').length)
      for (const mesh of ceiling.group.children) {
        expect(mesh.layers.isEnabled(0)).toBe(true)
        const bounds = new Box3().setFromObject(mesh)
        expect(bounds.min.y).toBeCloseTo(timberCeilingLevels(mesh.name.startsWith('EG') ? 'EG' : 'OG')!.beamBottom, 5)
        const dimensions = bounds.getSize(new Vector3())
        expect(dimensions.y).toBeCloseTo(exposedBeam.height, 5)
        expect(dimensions.z).toBeLessThanOrEqual(exposedBeam.width + 1e-6)
      }
      const level = timberCeilingLevels('EG')!
      ceiling.addBay('EG', { x: 3, z: 2, width: 2.2, depth: 1.4 }, level.bay)
      const bay = ceiling.group.getObjectByName('EG-exposed-bay-lining') as Mesh
      const joist = ceiling.group.children[0] as Mesh
      expect(new Box3().setFromObject(bay).min.y).toBeCloseTo(level.bay, 6)
      // Structural slab's underside group is removed because this plane is
      // its actual lining. It must cast a direct sun shadow from above.
      expect(bay.castShadow).toBe(true)
      const materialsInUse = []
      for (const finish of ['beams', 'beams-whitewashed', 'beams-white'] as const) {
        ceiling.set(finish)
        const beamMaterial = joist.material as MeshStandardMaterial, bayMaterial = bay.material as MeshStandardMaterial
        expect(beamMaterial.map === null).toBe(finish === 'beams-white')
        expect(bayMaterial.map).not.toBeNull() // White still shows board joints.
        expect(bay.layers.isEnabled(0)).toBe(true)
        const oldSide=bayMaterial.side
        // Three's directional shadow pass defaults to the opposite face
        // for FrontSide materials. This down-facing plane must be visible
        // to an elevated sun ray even though the camera sees its underside.
        bayMaterial.side=bayMaterial.shadowSide??BackSide
        bay.updateMatrixWorld(true)
        for(const slope of [.25, .6, 1.5]){
          const target=new Vector3(4,level.bay,2.7),direction=new Vector3(1,slope,1).normalize()
          const ray=new Raycaster(target.clone().addScaledVector(direction,8),direction.clone().negate())
          expect(ray.intersectObject(bay,false)[0]?.point.distanceTo(target)).toBeLessThan(1e-5)
        }
        bayMaterial.side=oldSide
        materialsInUse.push(beamMaterial, bayMaterial)
      }
      expect(new Set(materialsInUse).size).toBe(6)
      ceiling.set('plaster')
      expect(ceiling.group.visible).toBe(false)
      expect(ceiling.group.children.every(mesh => !mesh.layers.isEnabled(0))).toBe(true)
    } finally { vi.unstubAllGlobals() }
  })

  it('uses the raised beam or bay for ceiling mounts and leaves the stair void alone', () => {
    const beams = ceilingBeams('EG'), beam = beams[0]
    expect(exposedMountRise('EG', beams, 4, beam.z + beam.depth / 2, .01, .01)).toBeCloseTo(.04)
    expect(exposedMountRise('EG', beams, 4, beam.z + beam.depth + .15, .01, .01)).toBeCloseTo(.29)
    expect(exposedMountRise('EG', beams, 1, 4.5, .01, .01)).toBe(0)
    expect(exposedMountRise('DG', [], 4, 4, .01, .01)).toBe(0)
  })

  it('persists in designs and falls back to plaster when missing in older files', () => {
    const { interiorCeiling, interiorCeilingOG, ...legacy } = initialSettings
    expect(interiorCeiling).toBe('beams')
    expect(interiorCeilingOG).toBe('plaster')
    expect(ceilingForFloor('EG',interiorCeiling,interiorCeilingOG)).toBe('beams')
    expect(ceilingForFloor('OG',interiorCeiling,interiorCeilingOG)).toBe('plaster')
    expect(ceilingForFloor('DG',interiorCeiling,interiorCeilingOG)).toBe('plaster')
    expect(readSceneSettings(legacy).interiorCeiling).toBe('plaster')
    expect(readSceneSettings(legacy).interiorCeilingOG).toBeUndefined()
    const library = savedSnapshot(emptyDesignLibrary(), 'Sichtholz', { ...legacy, interiorCeiling: 'beams' }, 'a', '2026-12-18T12:00:00Z')
    const saved = startupScene(parseDesignLibrary(JSON.stringify(library)))
    expect(saved.interiorCeiling).toBe('beams')
    expect(saved.interiorCeilingOG).toBeUndefined()
    expect(ceilingForFloor('OG',saved.interiorCeiling,saved.interiorCeilingOG)).toBe('beams')
    expect(startupScene(savedSnapshot(library,'Nur EG',initialSettings)).interiorCeilingOG).toBe('plaster')
    for (const interiorCeiling of ['beams-whitewashed', 'beams-white'] as const) {
      const current = savedSnapshot(library, 'Holzvariante', { ...initialSettings, interiorCeiling }, interiorCeiling, '2026-12-18T12:00:00Z')
      expect(startupScene(parseDesignLibrary(JSON.stringify(current))).interiorCeiling).toBe(interiorCeiling)
    }
    expect(() => readSceneSettings({ ...legacy, interiorCeiling: 'invalid' })).toThrow()
    expect(() => readSceneSettings({ ...legacy, interiorCeilingOG: 'invalid' })).toThrow()
  })
})

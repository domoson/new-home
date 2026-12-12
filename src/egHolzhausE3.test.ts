import * as THREE from 'three'
import { beforeAll, describe, expect, it } from 'vitest'
import {
  atticCeiling,
  ceilingHeight,
  construction,
  e3DatumOffset,
  elevations,
  entryCanopy,
  floorIds,
  houseEnvelope,
  housePlacement,
  makeFloor,
  ridgeElevations,
  roofHeight,
  roofOuterElevation,
  roofWindows,
  roomArea,
  storeyRise,
  wallSolids,
} from './model'
import { e3PlanAreas } from './egHolzhausE3'
import { partnerEnvelope } from './context'
import { outdoorHeatPump, terraceArea, terraceMain, terraceStep } from './terrace'
import { editableWindow, windowDraft, windowEditError } from './windowEdits'
import { stairWalkingLine, winderSteps } from './winderStair'
import { buildScene } from './scene'
import { livingFurniture } from './livingFurniture'
import { createWalker, initializePhysics } from './walk'

describe('EG Holzhaus Entwurf E3 (11.12.2026)', () => {
  beforeAll(() => {
    if ('document' in globalThis) return
    const gradient = { addColorStop() {} }
    const context = new Proxy({}, {
      get: (_target, prop) => prop === 'createLinearGradient' || prop === 'createRadialGradient'
        ? () => gradient
        : prop === 'createImageData'
          ? (width: number, height: number) => ({ data: new Uint8ClampedArray(width * height * 4) })
          : prop === 'getImageData'
            ? () => ({ data: new Uint8ClampedArray(4) })
            : () => {},
    })
    Object.assign(globalThis, { document: { createElement: () => ({ width: 0, height: 0, getContext: () => context }) } })
  })

  it('keeps the neighbour low in a storey view and replaces rather than overlays the shell', () => {
    for (const view of ['shell', 'hidden', 'detailed'] as const) {
      const model = buildScene('OG', false, false, false, false, true, {}, {}, view)
      try {
        const shell = model.group.getObjectByName('house-west-shell')
        expect(!!shell).toBe(view === 'shell')
        if (shell) expect(new THREE.Box3().setFromObject(shell).max.y).toBeCloseTo(elevations.OG)
        expect(!!model.group.getObjectByName('house-west')?.getObjectByName('OG-slab')).toBe(view === 'detailed')
      } finally { model.dispose() }
    }
  })
  it('reconstructs exact 7.20x10.59 envelope, slab-on-grade heights, 35° roof and 15 m² terrace', () => {
    expect(floorIds).toEqual(['EG', 'OG', 'DG'])
    expect(houseEnvelope('EG')).toEqual({ x: 0, z: 0, width: 7.2, depth: 10.59 })
    expect(houseEnvelope('OG')).toEqual({ x: 0, z: 0, width: 7.2, depth: 10.59 })
    expect(houseEnvelope('DG')).toEqual({ x: 0, z: 0, width: 7.2, depth: 10.59 })

    // E3 Höhenkoten relativ zu OK RFB EG = 0.00 m
    expect(elevations.EG + e3DatumOffset).toBeCloseTo(.16, 3)
    expect(elevations.OG + e3DatumOffset).toBeCloseTo(3.19, 3)
    expect(elevations.DG + e3DatumOffset).toBeCloseTo(6.19, 3)
    expect(construction.terrain + e3DatumOffset).toBeCloseTo(-.15, 3)
    expect(storeyRise('EG')).toBeCloseTo(3.03, 5)
    expect(storeyRise('OG')).toBeCloseTo(3, 5)

    expect(roofOuterElevation(0) + e3DatumOffset).toBeCloseTo(6.78, 2)
    expect(ridgeElevations.outside + e3DatumOffset).toBeCloseTo(10.49, 2)
    expect(ridgeElevations.outside - construction.terrain).toBeCloseTo(10.64, 2)
    expect(atticCeiling.height).toBe(2.6)

    expect(terraceMain).toEqual({ x: 2.2, z: 10.59, width: 5, depth: 3 })
    expect(terraceArea).toBeCloseTo(15, 4)
    expect(terraceStep).toEqual({ x: 7.2, z: 12.385, width: .34, depth: 1.205 })
    expect(outdoorHeatPump.unit.z).toBeLessThan(0)

    const canopy = entryCanopy(makeFloor('EG'))
    expect(canopy.x).toBeCloseTo(7.2, 3)
    expect(canopy.width).toBeCloseTo(1, 3)
    expect(canopy.bottom + canopy.height + e3DatumOffset).toBeCloseTo(3, 2)
  })

  it('matches E3 room areas, Zubehörfläche vs. WoFlV Wohnfläche, and asymmetric stair flights', () => {
    let totalFloor = 0
    let totalLiving = 0
    let totalAccessory = 0
    for (const id of ['EG', 'OG', 'DG'] as const) {
      const floor = makeFloor(id)
      const stamps = e3PlanAreas[id]
      expect(floor.rooms.map(room => room.id).sort()).toEqual(Object.keys(stamps).sort())
      for (const room of floor.rooms) {
        const actual = roomArea(room, id)
        totalFloor += actual.floor
        totalLiving += actual.living
        if (room.id === 'tech') totalAccessory += actual.floor
        expect(Math.abs(actual.floor - stamps[room.id][0]), `${id}-${room.id} floor`).toBeLessThan(.6)
      }
    }
    expect(totalAccessory).toBeCloseTo(12.34, 1)
    expect(totalLiving).toBeCloseTo(135.2, 0)
    expect(totalFloor).toBeCloseTo(155.3, 0)

    // Asymmetrischer Treppenlauf EG->OG vs. OG->DG
    const egSteps = winderSteps(3.03, 'EG')
    const ogSteps = winderSteps(3, 'OG')
    expect(egSteps).toHaveLength(15)
    expect(ogSteps).toHaveLength(15)
    expect(egSteps[0].outer[0][0]).toBeCloseTo(2.534, 3)
    expect(egSteps[14].outer[1][0]).toBeCloseTo(2.274, 3)
    expect(ogSteps[0].outer[0][0]).toBeCloseTo(2.274, 3)
    expect(ogSteps[14].outer[1][0]).toBeCloseTo(2.534, 3)
  })

  it('places 13 exterior openings, 0 west openings, 2 skylights and keeps all editable windows valid', () => {
    for (const id of floorIds) {
      const westWall = makeFloor(id).walls.find(wall => wall.id === 'west')!
      expect(westWall.openings).toEqual([])
    }
    const countSide = (side: 'north' | 'east' | 'south') =>
      floorIds.reduce((sum, id) => sum + makeFloor(id).walls.find(wall => wall.id === side)!.openings.length, 0)
    // N: 4 (E02, E03, O01, O02), O: 6 (E01, E04, E05, O03, D01, D02), S: 4 (neues Südfenster + E06 + O04 + O05)
    expect(countSide('north')).toBe(4)
    expect(countSide('east')).toBe(6)
    expect(countSide('south')).toBe(4)
    const egSouth = makeFloor('EG').walls.find(wall => wall.id === 'south')!
    const newSouthWin = egSouth.openings.find(opening => opening.id === 'e06w-living-south')!
    const terraceWin = egSouth.openings.find(opening => opening.id === 'e06-terrace')!
    expect(editableWindow(makeFloor('EG'), egSouth, newSouthWin)).toBe(true)
    expect(editableWindow(makeFloor('EG'), egSouth, terraceWin)).toBe(true)
    expect([newSouthWin.sill, newSouthWin.height]).toEqual([0, 2.22])
    expect([terraceWin.width, terraceWin.sill, terraceWin.height]).toEqual([2.82, 0, 2.22])
    expect(roofWindows.map(win => [win.width, win.length])).toEqual([
      [.94, 1.4],
      [.94, 1.4],
    ])

    for (const side of ['east', 'west'] as const) {
      for (const id of floorIds) {
        const floor = makeFloor(id, side)
        for (const wall of floor.walls) {
          for (const opening of wall.openings.filter(entry => editableWindow(floor, wall, entry))) {
            expect(windowEditError(floor, wall, { ...opening, ...windowDraft(opening) }), `${side}-${id}-${opening.id}`).toBe('')
          }
        }
      }
    }
  })

  it('keeps the rounded and rotated living furniture within its measured footprint', () => {
    const material = new THREE.MeshStandardMaterial()
    const finishes = { oak: material, legs: material, frame: material, linen: material, moss: material, ochre: material, metal: material }
    for (const id of floorIds) for (const item of makeFloor(id).furniture.filter(item =>
      item.kind === 'sofa' || item.kind === 'chair' || ['coffee', 'dining'].includes(item.id))) {
      const mesh = livingFurniture(item, 0, finishes)
      const bounds = new THREE.Box3().setFromObject(mesh, true)
      expect(bounds.min.x, item.id).toBeCloseTo(item.x, 2)
      expect(bounds.min.z, item.id).toBeCloseTo(item.z, 2)
      expect(bounds.max.x, item.id).toBeCloseTo(item.x + item.width, 2)
      expect(bounds.max.z, item.id).toBeCloseTo(item.z + item.depth, 2)
      expect(bounds.min.y, item.id).toBeCloseTo(0, 2)
      expect(bounds.max.y, item.id).toBeCloseTo(item.height, 2)
      if (item.id.startsWith('dining-chair')) {
        const back = new THREE.Box3().setFromObject(mesh.getObjectByName(`chair-back-${item.id}`)!, true)
        const offset = back.getCenter(new THREE.Vector3()).x - (item.x + item.width / 2)
        expect(offset * Math.sign(item.angle!), item.id).toBeGreaterThan(item.width / 4)
      }
      const geometries = new Set<THREE.BufferGeometry>()
      mesh.traverse(object => { if (object instanceof THREE.Mesh) geometries.add(object.geometry) })
      geometries.forEach(geometry => geometry.dispose())
    }
    material.dispose()
  })

  it('leaves room to open both attic wardrobes and stand upright in front of them', () => {
    const floor = makeFloor('DG')
    for (const child of ['child1', 'child2']) {
      const storage = floor.furniture.filter(item => item.id.startsWith(child) && item.kind === 'cabinet' && !item.id.endsWith('nightstand'))
      expect(storage).toHaveLength(1)
      const [cabinet] = storage
      expect(cabinet.front).toBe('east')
      const frontX = cabinet.x + cabinet.width
      const space = new THREE.Box2(new THREE.Vector2(frontX, cabinet.z), new THREE.Vector2(frontX + .90, cabinet.z + cabinet.depth))
      const clearHeight = Math.min(ceilingHeight(space.min.y), ceilingHeight(space.max.y))
      expect(clearHeight).toBeGreaterThan(2)
      expect(clearHeight - cabinet.height).toBeGreaterThan(.30)
      for (const other of [...floor.walls, ...floor.furniture.filter(other => other !== cabinet)]) {
        expect(space.intersectsBox(new THREE.Box2(new THREE.Vector2(other.x, other.z), new THREE.Vector2(other.x + other.width, other.z + other.depth))), `${child}/${other.id}`).toBe(false)
      }
    }
  })

  it('keeps the approach, seat and both door swings clear in the furnished entrance hall', () => {
    const floor = makeFloor('EG'), hall = floor.furniture.filter(item => item.id.startsWith('entry-'))
    const bench = hall.find(item => item.kind === 'bench')!, tall = hall.filter(item => item.id.startsWith('entry-wardrobe'))
    const mirror = hall.find(item => item.kind === 'mirror')!
    const overhead = hall.find(item => item.id === 'entry-overhead')!, chest = hall.find(item => item.id === 'entry-chest')!
    const east = floor.walls.find(wall => wall.id === 'east')!, north = floor.walls.find(wall => wall.id === 'north')!
    expect(tall).toHaveLength(2)
    expect(tall.reduce((width, item) => width + item.width, 0)).toBeCloseTo(1.45)
    for (const cabinet of tall) {
      expect(cabinet.depth).toBeCloseTo(.60)
      expect(cabinet.height).toBeCloseTo(floor.height)
      expect(cabinet.z - (north.z + north.depth)).toBeGreaterThan(1.4)
    }
    expect(east.x - (bench.x + bench.width)).toBeCloseTo(.90)
    expect(mirror.x + mirror.width).toBeCloseTo(east.x)
    const entrance = east.openings.find(opening => opening.id === 'entrance')!
    expect(mirror.z).toBeGreaterThan(east.z + entrance.start + entrance.width)
    expect(bench.z - (north.z + north.depth)).toBeGreaterThan(1.5)
    expect(bench.x).toBeCloseTo(Math.max(...tall.map(item => item.x + item.width)))
    expect(bench.width).toBeCloseTo(.84)
    const seat = bench.bottom! + bench.height
    expect(seat).toBeCloseTo(.46)
    expect(overhead.bottom! - seat).toBeGreaterThan(1.45)
    expect(overhead.bottom! + overhead.height).toBeCloseTo(floor.height)
    expect(chest.depth).toBeLessThan(.30)

    const model = buildScene('EG', false, false, true)
    try {
      const furniture = hall.map(item => new THREE.Box3(
        new THREE.Vector3(item.x, item.bottom ?? 0, item.z),
        new THREE.Vector3(item.x + item.width, (item.bottom ?? 0) + item.height, item.z + item.depth),
      ))
      for (const id of ['EG-entrance', 'EG-wc']) {
        const door = model.doors.find(door => door.id === id)!
        for (let step = 0; step <= 20; step++) {
          model.setOpening(id, step / 20)
          const sweep = new THREE.Box3().setFromObject(door.pivot, true)
          expect(furniture.some(box => box.intersectsBox(sweep)), `${id} at ${step / 20}`).toBe(false)
        }
      }
    } finally { model.dispose() }
  })

  it('restores the 211 cm interior rough openings and 208 cm leaves on all three storeys', () => {
    const model = buildScene('EG', false, true, false)
    try {
      let count = 0
      for (const id of floorIds) {
        const floor = makeFloor(id)
        for (const wall of floor.walls.filter(wall => !['north', 'south', 'west', 'east'].includes(wall.id))) {
          for (const opening of wall.openings.filter(opening => opening.kind === 'door')) {
            count++
            const center = wall[wall.axis] + opening.start + opening.width / 2
            const lintel = wallSolids(wall, floor.height).find(part => part[wall.axis] < center &&
              center < part[wall.axis] + (wall.axis === 'x' ? part.width : part.depth))
            expect(lintel?.bottom, `${id}-${opening.id}`).toBeCloseTo(2.11)
            const door = model.doors.find(door => door.id === `${id}-${opening.id}`)!
            expect(door.size.y).toBeCloseTo(2.08)
            expect(new THREE.Box3().setFromObject(door.object).max.y - floor.elevation).toBeCloseTo(2.08)
          }
        }
      }
      expect(count).toBe(9)
      expect(model.doors.find(door => door.id === 'EG-entrance')!.size.y).toBeCloseTo(2.14)
    } finally { model.dispose() }
  })

  it('keeps furniture clear of walls/roof slopes and climbs both asymmetric stair flights in Rapier 3D physics', async () => {
    for (const id of floorIds) {
      const floor = makeFloor(id)
      const solids = floor.walls.flatMap(wall => wallSolids(wall, floor.height))
      for (const item of floor.furniture) {
        const bottom = item.bottom ?? 0
        for (const solid of solids) {
          const overlapX = Math.min(item.x + item.width, solid.x + solid.width) - Math.max(item.x, solid.x)
          const overlapZ = Math.min(item.z + item.depth, solid.z + solid.depth) - Math.max(item.z, solid.z)
          const overlapY = Math.min(bottom + item.height, solid.bottom + solid.height) - Math.max(bottom, solid.bottom)
          if (overlapX > .005 && overlapZ > .005 && overlapY > .005) {
            throw new Error(`Furniture ${id}-${item.id} overlaps wall ${solid.id}`)
          }
        }
        if (id === 'DG') {
          const minRoof = Math.min(roofHeight(item.z), roofHeight(item.z + item.depth))
          expect(bottom + item.height, `DG-${item.id} under roof slope`).toBeLessThan(minRoof + .02)
        }
      }
    }

    await initializePhysics()

    const model = buildScene('EG', true, true, true, false, true, { east: true })
    model.group.updateMatrixWorld(true)
    expect(model.group.getObjectByName('house-east')).toBeTruthy()
    const shell = model.group.getObjectByName('house-west-shell')!
    const shellBox = new THREE.Box3().setFromObject(shell), footprint = partnerEnvelope()
    expect(shellBox.min.x).toBeCloseTo(footprint.x)
    expect(shellBox.max.x).toBeCloseTo(footprint.x + footprint.width)
    expect(shellBox.min.z).toBeCloseTo(footprint.z)
    expect(shellBox.max.z).toBeCloseTo(footprint.z + footprint.depth)
    expect(shellBox.min.y).toBeCloseTo(construction.terrain)
    expect(shellBox.max.y).toBeCloseTo(ridgeElevations.roofSurface)
    expect(model.doors.some(door => door.id.startsWith('west-'))).toBe(false)
    expect(model.group.getObjectByName('house-west')).toBeUndefined()

    const camera = new THREE.PerspectiveCamera(65, 16 / 9, .05, 250)
    const walker = createWalker(model, camera, new THREE.Vector3(3.6 + housePlacement.x, 0, 7.2 + housePlacement.z))
    try {
      const wallX = footprint.x, wallZ = footprint.z + footprint.depth / 2
      walker.teleport(new THREE.Vector3(wallX - 1, construction.terrain, wallZ))
      camera.lookAt(wallX, camera.position.y, wallZ)
      walker.keys.add('KeyW')
      for (let frame = 0; frame < 60; frame++) walker.tick()
      walker.keys.clear()
      expect(walker.position().x).toBeCloseTo(wallX - .25, 1)
      expect(walker.position().y).toBeCloseTo(construction.terrain + .875, 1)
      for (const floorId of ['EG', 'OG'] as const) {
        const floor = makeFloor(floorId)
        for (const item of floor.furniture.filter(item => ['bath', 'sink', 'wc'].includes(item.kind) && item.id !== 'kitchen-sink')) {
          const bowl = model.group.getObjectByName(`${item.id}-bowl`)!
          const ray = new THREE.Raycaster(new THREE.Vector3(item.x + item.width / 2, floor.elevation + item.height + .01, item.z + item.depth / 2), new THREE.Vector3(0, -1, 0))
          const hit = ray.intersectObject(bowl.parent!, true)[0]
          expect(hit, item.id).toBeDefined()
          expect(floor.elevation + item.height - hit.point.y, item.id).toBeGreaterThan(item.kind === 'bath' ? .4 : .12)
          expect(new THREE.Box3().setFromObject(bowl).max.y, item.id).toBeCloseTo(floor.elevation + item.height - (item.kind === 'wc' ? .039 : 0), 3)
        }
      }
      for (const door of model.doors) expect(model.setOpening(door.id, 1)).toBe(true)
      for (const door of model.doors) expect(model.setOpening(door.id, 0)).toBe(true)

      for (const id of floorIds) {
        const floor = makeFloor(id)
        for (const room of floor.rooms) {
          walker.teleport(new THREE.Vector3(room.spawn[0] + housePlacement.x, floor.elevation, room.spawn[1] + housePlacement.z))
          for (let step = 0; step < 15; step++) walker.tick()
          expect(Math.abs(walker.position().y - (floor.elevation + .875)), `spawn ${id}-${room.id}`).toBeLessThan(.12)
        }
      }

      const followStair = (fromFloor: 'EG' | 'OG', upward: boolean) => {
        const rise = storeyRise(fromFloor), base = elevations[fromFloor]
        const waypoints = (upward ? stairWalkingLine(rise, fromFloor) : [...stairWalkingLine(rise, fromFloor)].reverse())
          .map(([east, height, south]) => new THREE.Vector3(east + housePlacement.x, base + height, south + housePlacement.z))
        walker.teleport(waypoints[0])
        for (const target of waypoints.slice(1)) {
          let frames = 0
          while (Math.hypot(walker.position().x - target.x, walker.position().z - target.z) > .05 && frames++ < 240) {
            camera.lookAt(target.x, camera.position.y, target.z)
            camera.updateMatrixWorld(true)
            walker.keys.add('KeyW')
            walker.tick()
            walker.keys.clear()
          }
          expect(frames, `${fromFloor} ${upward ? 'up' : 'down'} at (${target.x.toFixed(2)}, ${target.z.toFixed(2)})`).toBeLessThan(240)
        }
        for (let frame = 0; frame < 20; frame++) walker.tick()
        const expectedElevation = upward ? base + rise : base
        expect(Math.abs(walker.position().y - .9 - expectedElevation), `${fromFloor} ${upward ? 'up' : 'down'}`).toBeLessThan(.12)
      }

      followStair('EG', true)
      followStair('OG', true)
      followStair('OG', false)
      followStair('EG', false)
    } finally {
      walker.dispose()
      model.dispose()
    }
  })
})

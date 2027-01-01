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
  floorSlabs,
  houseEnvelope,
  housePlacement,
  makeFloor,
  ridgeElevations,
  roofHeight,
  roofOuterElevation,
  roofOuterElevationFor,
  roofWindows,
  roomArea,
  storeyRise,
  wallSolids,
} from './model'
import { e3PlanAreas } from './egHolzhausE3'
import { partnerEnvelope } from './context'
import { outdoorHeatPump, terraceArea, terraceFurniture, terraceMain, terraceStep } from './terrace'
import { editableWindow, windowDraft, windowEditError } from './windowEdits'
import { stairWalkingLine, winderSteps } from './winderStair'
import { buildScene } from './scene'
import { livingFurniture } from './livingFurniture'
import { createWalker, initializePhysics } from './walk'
import { frenchBalconyTop, windowGap, windowJoint, windowMullionStart, windowPanels } from './windowLayout'
import { openingDimensions, openingLabels } from './openingDimensions'
import { raffstores } from './raffstore'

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
  it('reconstructs exact 7.20x10.59 envelope, slab-on-grade heights, 35° roof and compact 13.5 m² terrace', () => {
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

    expect(terraceMain).toEqual({ x: 2.2, z: 10.59, width: 5, depth: 2.7 })
    expect(terraceArea).toBeCloseTo(13.5, 4)
    expect(terraceStep).toEqual({ x: 7.2, z: 12.085, width: .34, depth: 1.205 })
    expect(outdoorHeatPump.unit.z).toBeLessThan(0)

    const canopy = entryCanopy(makeFloor('EG'))
    expect(canopy.x).toBeCloseTo(7.2, 3)
    expect(canopy.width).toBeCloseTo(1, 3)
    expect(canopy.bottom + canopy.height + e3DatumOffset).toBeCloseTo(3, 2)
  })

  it('retains E3 room areas outside the intentional B+ and coffee recess changes, and asymmetric stairs', () => {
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
        // B+ repartitions WC/Diele; its exact model areas are tested separately.
        if (id !== 'EG' || !['wc', 'entry'].includes(room.id))
          expect(Math.abs(actual.floor - stamps[room.id][0]), `${id}-${room.id} floor`).toBeLessThan(.6)
      }
    }
    expect(totalAccessory).toBeCloseTo(12.09, 2)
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

  it('places 15 exterior openings, 0 west openings, 2 skylights and keeps all editable windows valid', () => {
    for (const id of floorIds) {
      const westWall = makeFloor(id).walls.find(wall => wall.id === 'west')!
      expect(westWall.openings).toEqual([])
    }
    const countSide = (side: 'north' | 'east' | 'south') =>
      floorIds.reduce((sum, id) => sum + makeFloor(id).walls.find(wall => wall.id === side)!.openings.length, 0)
    // N: 4 (E02, E03, O01, O02), O: 7 (E01, E04, E05, Galerie, O03, D01, D02), S: 4 (neues Südfenster + E06 + O04 + O05)
    expect(countSide('north')).toBe(4)
    expect(countSide('east')).toBe(7)
    expect(countSide('south')).toBe(4)
    const egSouth = makeFloor('EG').walls.find(wall => wall.id === 'south')!
    const newSouthWin = egSouth.openings.find(opening => opening.id === 'e06w-living-south')!
    const terraceWin = egSouth.openings.find(opening => opening.id === 'e06-terrace')!
    expect(editableWindow(makeFloor('EG'), egSouth, newSouthWin)).toBe(true)
    expect(editableWindow(makeFloor('EG'), egSouth, terraceWin)).toBe(true)
    expect([newSouthWin.sill, newSouthWin.height]).toEqual([0, 2.22])
    expect([terraceWin.width, terraceWin.sill, terraceWin.height]).toEqual([3.03, 0, 2.22])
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

  it('opens the full former storage partition to a daylit, furnished hall gallery without changing the stair or slab', async () => {
    const floor = makeFloor('OG')
    const hall = floor.rooms.find(room => room.id === 'hall')!
    expect(hall.name).toBe('Flur / Galerie')
    expect(floor.rooms.some(room => room.id === 'store')).toBe(false)
    expect(roomArea(hall, 'OG').floor).toBeCloseTo(9.23, 1)
    expect(floor.walls.flatMap(w => w.openings).some(opening => opening.id === 'store')).toBe(false)
    const overlaps = (a: { x:number; z:number; width:number; depth:number }, b: { x:number; z:number; width:number; depth:number }) =>
      Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x,b.x) > .00001 &&
      Math.min(a.z + a.depth, b.z + b.depth) - Math.max(a.z,b.z) > .00001
    const oldWall = { x: 3.633, z: 3.336, width: .155, depth: 1.5 }
    expect(floor.walls.flatMap(wall => wallSolids(wall, floor.height)).some(solid => overlaps(solid, oldWall))).toBe(false)
    const gallery = { x: 3.633, z: 3.336, width: 3.217, depth: 1.5 }
    expect(hall.parts).toContainEqual({ ...gallery, width: expect.closeTo(3.217, 8), depth: expect.closeTo(1.5, 8) })
    for (const x of [3.7, 4.4, 5.2, 6.5]) for (const z of [3.4,4.1,4.8]) {
      expect(floorSlabs('OG').some(slab => overlaps(slab, { x,z,width:.001,depth:.001 }))).toBe(true)
    }
    const east = floor.walls.find(wall => wall.id === 'east')!
    const opening = east.openings.find(opening => opening.id === 'o03a-gallery-east')!
    expect(opening).toMatchObject({ start:3.519, width:1.219, sill:.50, height:1.72 })
    expect(windowEditError(floor, east, opening)).toBe('')
    expect(makeFloor('OG','west').walls.flatMap(w => w.openings).some(w => w.id === opening.id)).toBe(false)
    const [north,south,seat] = ['gallery-cabinet-n','gallery-sideboard-s','gallery-window-seat'].map(id => floor.furniture.find(f => f.id === id)!)
    expect(north.width).toBeCloseTo(2.4)
    expect(south.z - north.z - north.depth).toBeCloseTo(.9)
    expect(seat.height).toBeLessThan(opening.sill)
    // A continuous fixed safety-glazing specification is needed above the seat.
    expect(windowPanels(opening)).toHaveLength(1)
    expect(windowPanels(opening)[0].fixed).toBe(true)

    await initializePhysics()
    const model = buildScene('OG', true, true, true)
    const camera = new THREE.PerspectiveCamera()
    const z = 4.19 + housePlacement.z
    const walker = createWalker(model, camera, new THREE.Vector3(3.1 + housePlacement.x, floor.elevation, z))
    try {
      expect(model.doors.some(door => door.id.startsWith('OG-store'))).toBe(false)
      expect(model.group.getObjectByName('OG-o03a-gallery-east-fixed-0')).toBeTruthy()
      expect(model.doors.some(door => door.id.startsWith('OG-o03a-gallery-east'))).toBe(false)
      walker.keys.add('KeyW')
      for (let frame = 0; frame < 110; frame++) {
        camera.lookAt(8 + housePlacement.x, camera.position.y, z)
        camera.updateMatrixWorld(true)
        walker.tick()
      }
      walker.keys.clear()
      expect(walker.position().x).toBeGreaterThan(5.5 + housePlacement.x)
      expect(walker.position().x).toBeLessThan(6.42 + housePlacement.x)
      expect(walker.position().y).toBeCloseTo(floor.elevation + .9, 1)
    } finally { walker.dispose(); model.dispose() }
  })

  it('models the 4.12 m E3.1 terrace front continuously, with fixed panes and a single operable leaf', async () => {
    const floor = makeFloor('EG')
    const wall = floor.walls.find(wall => wall.id === 'south')!
    const [westFixed, doorElement] = wall.openings
    const dimensions = openingDimensions(wall)
    expect(dimensions.map(segment => segment.kind)).toEqual(['pier', 'opening', 'opening', 'pier'])
    expect(wall.x + westFixed.start).toBeCloseTo(2.58, 6)
    expect(westFixed.start + westFixed.width).toBeCloseTo(doorElement.start, 6)
    expect(wall.x + doorElement.start).toBeCloseTo(3.67, 6)
    expect(wall.x + doorElement.start + windowMullionStart(doorElement) + windowJoint / 2).toBeCloseTo(4.77, 6)
    expect(wall.x + doorElement.start + doorElement.width).toBeCloseTo(6.70, 6)
    expect(windowPanels(westFixed).map(panel => panel.fixed)).toEqual([true])
    expect(windowPanels(doorElement).map(panel => [panel.fixed, panel.hinge])).toEqual([[false, 'start'], [true, 'end']])
    expect(wallSolids(wall, floor.height).some(solid => solid.bottom < 2.22 && solid.x < 6.70 - 1e-6 && solid.x + solid.width > 2.58 + 1e-6)).toBe(false)
    expect(raffstores(floor).filter(blind => blind.wallId === 'south').map(blind => blind.width)).toEqual([expect.closeTo(1.09, 6), expect.closeTo(3.03, 6)])
    const west = makeFloor('EG', 'west').walls.find(wall => wall.id === 'south')!
    expect(west.openings.map(opening => opening.width)).toEqual([1.1, 2.82])

    await initializePhysics()
    const model = buildScene('EG', true, true, false)
    model.group.updateMatrixWorld(true)
    const doorId = 'EG-e06-terrace'
    const leaf = model.doors.find(door => door.id === doorId)!
    const camera = new THREE.PerspectiveCamera()
    const x = 4.22 + housePlacement.x, wallZ = wall.z + wall.depth / 2 + housePlacement.z
    const origin = new THREE.Vector3(x, floor.elevation, wallZ - 1.5)
    const walker = createWalker(model, camera, origin)
    const walkSouth = () => {
      walker.keys.add('KeyW')
      camera.lookAt(camera.position.x, camera.position.y, wallZ + 10)
      camera.updateMatrixWorld(true)
      for (let frame = 0; frame < 60; frame++) walker.tick()
      walker.keys.clear()
      return walker.position().z
    }
    try {
      expect(leaf.sliding).toBe(false)
      expect(model.doors.some(door => door.id === 'EG-e06w-living-south' || door.id === `${doorId}-secondary`)).toBe(false)
      expect(walkSouth()).toBeLessThan(wallZ - .2)
      walker.teleport(origin)
      expect(walker.setOpening(doorId, 1)).toBe(true)
      expect(walkSouth()).toBeGreaterThan(wallZ + .6)
      const fixedX = 3.10 + housePlacement.x
      walker.teleport(new THREE.Vector3(fixedX, floor.elevation, wallZ - 1.5))
      expect(walkSouth()).toBeLessThan(wallZ - .2)
    } finally {
      walker.dispose()
      model.dispose()
    }
  })

  it('opens the full-height OG/DG window doors behind a glass French balcony that stops the walker', async () => {
    const frenchWindows = { OG: ['o03-study-east', 'o04-sleep-south', 'o05-study-south'], DG: ['d01-child1-east', 'd02-child2-east'] } as const
    for (const [floorId, ids] of Object.entries(frenchWindows) as [keyof typeof frenchWindows, readonly string[]][]) {
      const floor = makeFloor(floorId)
      for (const id of ids) {
        const opening = floor.walls.flatMap(wall => wall.openings).find(entry => entry.id === id)!
        const panels = windowPanels(opening)
        expect(opening.windowLayout?.lowerFixed, id).toBeUndefined()
        expect(panels, id).toHaveLength(1)
        expect(panels[0].fixed, id).toBe(false)
        expect(panels[0].height, id).toBeCloseTo(opening.height - 2 * .07)
        expect(frenchBalconyTop(opening), id).toBeGreaterThanOrEqual(.9)
        expect(openingLabels(floor).find(label => label.id === id), id).toMatchObject({ title: 'Fenstertür', execution: ['1 Öffnungsflügel', 'Franz. Balkon Glas (OK 100 cm)', 'BRH 0 cm'] })
        // Der bodentiefe Flügel schwenkt 90° nach innen: Viertelkreis um das Band muss frei von Möbeln sein.
        const wall = floor.walls.find(entry => entry.openings.includes(opening))!
        const sash = panels[0].width - 2 * windowGap, hingeAlong = opening.start + panels[0].start + windowGap + (panels[0].hinge === 'end' ? sash : 0)
        const closed = panels[0].hinge === 'end' ? -1 : 1, inward = wall.id === 'south' ? -1 : 1
        const pivot = wall.axis === 'z' ? [wall.x + wall.width / 2, wall.z + hingeAlong] : [wall.x + hingeAlong, wall.z + wall.depth / 2]
        for (let radius = .05; radius <= sash; radius += .02) for (let angle = 0; angle <= 90; angle += 2) {
          const along = closed * radius * Math.cos(angle * Math.PI / 180), across = radius * Math.sin(angle * Math.PI / 180)
          const [x, z] = wall.axis === 'z' ? [pivot[0] - across, pivot[1] + along] : [pivot[0] + along, pivot[1] + inward * across]
          const blocking = floor.furniture.find(item => (item.bottom ?? 0) < opening.height && x > item.x && x < item.x + item.width && z > item.z && z < item.z + item.depth)
          expect(blocking?.id, `${id} sash sweep at ${x.toFixed(2)}, ${z.toFixed(2)}`).toBeUndefined()
        }
      }
    }

    await initializePhysics()
    const model = buildScene('OG', true, true, false)
    model.group.updateMatrixWorld(true)
    const og = makeFloor('OG'), east = og.walls.find(wall => wall.id === 'east')!, study = east.openings.find(opening => opening.id === 'o03-study-east')!
    const axisX = east.x + east.width / 2 + housePlacement.x, centerZ = east.z + study.start + study.width / 2 + housePlacement.z
    for (const [floorId, ids] of Object.entries(frenchWindows)) for (const id of ids) {
      const pane = model.group.getObjectByName(`${floorId}-${id}-french-balcony`)!
      expect(pane, id).toBeTruthy()
      expect(pane.userData.windowEdit).toBe(`${floorId}-${id}`)
      expect(new THREE.Box3().setFromObject(pane).max.y, id).toBeCloseTo(elevations[floorId as 'OG' | 'DG'] + 1)
    }
    const paneBox = new THREE.Box3().setFromObject(model.group.getObjectByName('OG-o03-study-east-french-balcony')!)
    expect(paneBox.min.x).toBeGreaterThan(axisX + .06)
    expect(paneBox.max.x).toBeLessThan(axisX + construction.exteriorWall / 2 - .05)
    expect(paneBox.max.z - paneBox.min.z).toBeGreaterThan(study.width - .03)

    const camera = new THREE.PerspectiveCamera(65, 16 / 9, .05, 250)
    const walker = createWalker(model, camera, new THREE.Vector3(axisX - 2.4, og.elevation, centerZ))
    try {
      expect(walker.setOpening('OG-o03-study-east', 1)).toBe(true)
      walker.teleport(new THREE.Vector3(axisX - 1.2, og.elevation, centerZ))
      walker.keys.add('KeyW')
      for (let frame = 0; frame < 120; frame++) {
        camera.lookAt(axisX + 5, camera.position.y, centerZ)
        camera.updateMatrixWorld(true)
        walker.tick()
      }
      walker.keys.clear()
      expect(walker.position().x).toBeGreaterThan(axisX - .3)
      expect(walker.position().x).toBeLessThan(paneBox.min.x - .2)
      expect(walker.position().y).toBeLessThan(og.elevation + 1.05)
    } finally {
      walker.dispose()
      model.dispose()
    }
  })

  it('lowers roller shutters, EG-east and south raffstores and both skylight rollers with the scene slider', () => {
    const expected = {
      EG: ['e04-kitchen:raffstore', 'e05-living-fixed:raffstore', 'e02-wc:roller', 'e03-hall-fixed:roller', 'e06w-living-south:raffstore', 'e06-terrace:raffstore'],
      OG: ['o03a-gallery-east:roller', 'o03-study-east:roller', 'o01-hwr:roller', 'o02-bath:roller', 'o04-sleep-south:roller', 'o05-study-south:roller'],
      DG: ['d01-child1-east:roller', 'd02-child2-east:roller'],
    } as const
    const all: { floorId: 'EG' | 'OG' | 'DG'; blind: ReturnType<typeof raffstores>[number] }[] = []
    for (const [floorId, ids] of Object.entries(expected) as [keyof typeof expected, readonly string[]][]) {
      const floor = makeFloor(floorId), blinds = raffstores(floor)
      expect(blinds.map(blind => `${blind.id.slice(3)}:${blind.kind}`), floorId).toEqual(ids)
      for (const blind of blinds) {
        all.push({ floorId, blind })
        expect(blind.box.bottom, blind.id).toBeCloseTo(blind.sill + blind.height)
        expect(blind.box.bottom + blind.box.height, blind.id).toBeLessThanOrEqual(floor.height)
        const clash = floor.walls.flatMap(wall => wallSolids(wall, floor.height)).find(solid =>
          Math.min(solid.x + solid.width, blind.box.x + blind.box.width) - Math.max(solid.x, blind.box.x) > 1e-5
          && Math.min(solid.z + solid.depth, blind.box.z + blind.box.depth) - Math.max(solid.z, blind.box.z) > 1e-5
          && Math.min(solid.bottom + solid.height, blind.box.bottom + blind.box.height) - Math.max(solid.bottom, blind.box.bottom) > 1e-5)
        expect(clash, `${blind.id} box recess`).toBeUndefined()
      }
    }

    const model = buildScene('OG', false, true, false)
    try {
      const railBottom = (id: string) => new THREE.Box3().setFromObject(model.group.getObjectByName(`${id}-raffstore-bottom-rail`)!).min.y
      for (const extension of [0, .5, 1]) {
        model.setRaffstores(extension, 45)
        for (const { floorId, blind } of all) {
          const group = model.group.getObjectByName(`${blind.id}-raffstore`)!
          expect(group.userData.extension, blind.id).toBe(extension)
          const top = elevations[floorId] + blind.sill + blind.height
          expect(railBottom(blind.id), `${blind.id} at ${extension}`).toBeCloseTo(top - extension * blind.height + (blind.kind === 'raffstore' ? .006 * (1 - extension) : 0), 2)
        }
        for (const skylight of roofWindows) expect(model.group.getObjectByName(`${skylight.id}-roller`)!.userData.extension, skylight.id).toBe(extension)
      }
      // Halb geschlossen: aufgewickelte Lamellen dürfen nicht als flache Striche vor dem Glas bleiben.
      model.setRaffstores(.5, 0)
      const slats = model.group.getObjectByName('OG-o04-sleep-south-roller-slats') as THREE.InstancedMesh, matrix = new THREE.Matrix4()
      const o04 = all.find(entry => entry.blind.id === 'OG-o04-sleep-south')!.blind, pitch = o04.height / slats.count
      for (let index = 0; index < slats.count; index++) if (index * pitch > o04.height / 2 + 1e-6) {
        slats.getMatrixAt(index, matrix)
        expect(matrix.elements[0], `rolled-up slat ${index}`).toBe(0)
      }
      model.setRaffstores(1, 45)
      expect(model.toggleOpening('DG-north-skylight')).toBe(false)
      model.setRaffstores(0, 0)
      expect(model.toggleOpening('DG-north-skylight')).toBe(true)
      model.setRaffstores(.3, 0)
      expect(model.doors.find(door => door.id === 'DG-north-skylight')!.amount).toBe(0)
    } finally { model.dispose() }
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

  it('seats the chairs evenly around the 180 x 90 cm dining table and the 160 x 80 cm terrace table', () => {
    const { furniture } = makeFloor('EG')
    const dining = furniture.find(item => item.id === 'dining')!
    expect(dining.width).toBeCloseTo(.9)
    expect(dining.depth).toBeCloseTo(1.8)
    for (const side of ['w', 'e']) {
      const row = furniture.filter(item => item.id.startsWith(`dining-chair-${side}-`))
      expect(row).toHaveLength(3)
      expect(row.reduce((sum, chair) => sum + chair.z + chair.depth / 2, 0) / row.length).toBeCloseTo(dining.z + dining.depth / 2)
      for (const chair of row) {
        const gap = side === 'w' ? dining.x - (chair.x + chair.width) : chair.x - (dining.x + dining.width)
        expect(gap, chair.id).toBeGreaterThan(.08)
        expect(gap, chair.id).toBeLessThan(.2)
        expect(chair.z, chair.id).toBeGreaterThanOrEqual(dining.z)
        expect(chair.z + chair.depth, chair.id).toBeLessThanOrEqual(dining.z + dining.depth)
      }
    }

    const table = terraceFurniture.find(item => item.id === 'terrace-table')!, chairs = terraceFurniture.filter(item => item.kind === 'chair')
    expect(table.width).toBeCloseTo(.8)
    expect(table.depth).toBeCloseTo(1.6)
    expect(chairs).toHaveLength(4)
    expect(chairs.reduce((sum, chair) => sum + chair.z + chair.depth / 2, 0) / chairs.length).toBeCloseTo(table.z + table.depth / 2)
    for (const chair of chairs) {
      const gap = chair.x < table.x ? table.x - (chair.x + chair.width) : chair.x - (table.x + table.width)
      expect(gap, chair.id).toBeGreaterThan(.08)
      expect(gap, chair.id).toBeLessThan(.2)
      expect(chair.z, chair.id).toBeGreaterThanOrEqual(table.z)
      expect(chair.z + chair.depth, chair.id).toBeLessThanOrEqual(table.z + table.depth)
    }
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
    expect(chest).toMatchObject({ width: .86, height: 1.23, depth: .40 })

    const model = buildScene('EG', false, false, true)
    try {
      const furniture = hall.map(item => new THREE.Box3(
        new THREE.Vector3(item.x + housePlacement.x, item.bottom ?? 0, item.z + housePlacement.z),
        new THREE.Vector3(item.x + housePlacement.x + item.width, (item.bottom ?? 0) + item.height, item.z + housePlacement.z + item.depth),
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
      expect(count).toBe(8)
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
    expect(shellBox.max.y).toBeCloseTo(roofOuterElevationFor(footprint.depth, footprint.depth / 2))
    expect(shellBox.max.y).toBeGreaterThan(ridgeElevations.roofSurface)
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
          const ray = new THREE.Raycaster(new THREE.Vector3(item.x + housePlacement.x + item.width / 2, floor.elevation + item.height + .01, item.z + housePlacement.z + item.depth / 2), new THREE.Vector3(0, -1, 0))
          const hit = ray.intersectObject(bowl.parent!, true)[0]
          expect(hit, item.id).toBeDefined()
          // The compact guest basin has a 104 mm shell including its bottom.
          expect(floor.elevation + item.height - hit.point.y, item.id).toBeGreaterThan(item.kind === 'bath' ? .4 : item.id === 'guest-sink' ? .095 : .12)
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

it('harmonizes the east-half window axes without changing the west-half design', () => {
  const wall=(id:'EG'|'OG'|'DG',face:string, side:'east'|'west'='east')=>makeFloor(id,side).walls.find(w=>w.id===face)!.openings
  const lower=wall('EG','north')[1], upper=wall('OG','north')[1]
  expect([lower.width,lower.sill,lower.height]).toEqual([1.22,1.69,.52])
  expect(lower.start+lower.width/2).toBeCloseTo(upper.start+upper.width/2)
  expect(lower.sill+lower.height).toBeCloseTo(upper.sill+upper.height)
  expect(wall('EG','north','west')[1].height).toBe(.52)
  const south=wall('OG','south')
  expect(south.map(o=>[o.width,o.height,o.sill])).toEqual([[1.22,2.22,0],[1.22,2.22,0]])
  expect(wall('OG','south','west')[1].width).toBe(1.82)
  const og=wall('OG','east'),dg=wall('DG','east')
  for(let i=0;i<2;i++) expect([og[i].start,og[i].width]).toEqual([dg[i].start,dg[i].width])
  expect(windowPanels(og[0])).toHaveLength(1)
  expect(windowPanels(og[0])[0].fixed).toBe(true)
})

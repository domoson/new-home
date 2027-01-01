import { expect, it } from 'vitest'
import { area, atticCeilingPanels, house, houseEnvelope, makeFloor, roofEdgeDetail, roofEnvelope, roofHeight, roofPanels, roofWindows, roofWindowsFor } from './model'
import { roofTileGeometry, roofTileSpacing, roofTileStrips } from './roofTiles'

it('cuts all three family roof windows within the open attic of the two bedrooms', () => {
  const windows = roofWindowsFor('quer')
  const rooms = makeFloor('DG', 'east', {}, true, 'quer').rooms
  expect(windows).toHaveLength(3)
  expect(atticCeilingPanels('east')).toEqual([])
  for (const window of windows) {
    const north = window.z < house.depth / 2
    const room = rooms.find(r => r.id === (north ? 'child-north' : 'child-south'))!
    expect(window.width).toBe(.94)
    expect(window.length).toBe(1.4)
    expect(window.depth).toBeCloseTo(window.length * Math.cos(house.pitch * Math.PI / 180))
    expect(room.parts.some(part => window.x >= part.x && window.x + window.width <= part.x + part.width
      && window.z >= part.z && window.z + window.depth <= part.z + part.depth)).toBe(true)
    const heights = [roofHeight(window.z), roofHeight(window.z + window.depth)]
    expect(Math.max(...heights)).toBeGreaterThan(2)
    expect(Math.min(...heights)).toBeGreaterThan(north ? 1.2 : 1.4)
  }
  expect(area(roofPanels(windows)) + area(windows)).toBeCloseTo(area([roofEnvelope()]))
  expect(area(roofPanels()) + area(roofWindows)).toBeCloseTo(area([roofEnvelope()]))
  expect(roofPanels([])).toHaveLength(2)
  expect(area(roofPanels([]))).toBeCloseTo(area([roofEnvelope()]))
})

it('keeps a compact roof overhang outside the timber facade without changing the party-wall edge', () => {
  const walls = houseEnvelope(), roof = roofEnvelope()
  expect(roof.x).toBe(walls.x)
  expect(roof.x + roof.width - walls.x - walls.width).toBeCloseTo(.10)
  expect(walls.z - roof.z).toBeCloseTo(.11)
  expect(roof.z + roof.depth - walls.z - walls.depth).toBeCloseTo(.11)
  expect(roofEdgeDetail.thickness).toBeLessThan(.06)
  // Board-and-batten front, excluding the separately capped storey flashing.
  const facadeFront = .04 + .022 + .02
  expect(roofEdgeDetail.vergeOverhang - facadeFront).toBeCloseTo(.018, 6)
})

it.each([{windows: roofWindows}, {windows: roofWindowsFor('quer')}])('clips tile courses around all skylights %#', ({windows}) => {
  const panels = roofPanels(windows), strips = roofTileStrips(panels)
  expect(roofTileSpacing / Math.cos(35 * Math.PI / 180)).toBeCloseTo(.32)
  expect(strips.some(strip => strip.z < 5)).toBe(true)
  expect(strips.some(strip => strip.z > 5)).toBe(true)
  for (const strip of strips) {
    expect(panels.some(panel => strip.x >= panel.x && strip.x + strip.width <= panel.x + panel.width + 1e-8 && strip.z >= panel.z && strip.z + strip.depth <= panel.z + panel.depth + 1e-8)).toBe(true)
    for (const window of windows) {
      const overlap = Math.max(0, Math.min(strip.x + strip.width, window.x + window.width) - Math.max(strip.x, window.x)) * Math.max(0, Math.min(strip.z + strip.depth, window.z + window.depth) - Math.max(strip.z, window.z))
      expect(overlap).toBeLessThan(1e-8)
    }
  }
  const geometry = roofTileGeometry(panels, south => 9 - Math.abs(south - 5) * Math.tan(35 * Math.PI / 180), .3)
  expect(geometry.getAttribute('position').count).toBe(strips.length * 36)
  expect([...geometry.getAttribute('normal').array].every(Number.isFinite)).toBe(true)
  geometry.dispose()
})
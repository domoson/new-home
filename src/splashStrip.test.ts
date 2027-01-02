import { expect, test } from 'vitest'
import { house, lightWells } from './model'
import { partner, partnerEnvelope, siteHouseEnvelope } from './context'
import { siteEntrySteps, siteLightWells, splashStripParts, splashStripWidth } from './splashStrip'

test('keeps north and south cellar light wells clear of gravel on both house halves', () => {
  expect(siteLightWells).toHaveLength(lightWells.length * 2)
  for (const well of siteLightWells) for (const part of splashStripParts) {
    const overlapEast = Math.min(part.x + part.width, well.x + well.width) - Math.max(part.x, well.x)
    const overlapSouth = Math.min(part.z + part.depth, well.z + well.depth) - Math.max(part.z, well.z)
    expect(Math.min(overlapEast, overlapSouth)).toBeLessThan(1e-8)
  }
})

test('Traufstreifen bleibt vor Fassaden, Lichtschächten und Eingangspodesten', () => {
  expect(splashStripWidth).toBe(.35)
  expect(splashStripParts.length).toBeGreaterThan(0)
  const obstacles = [siteHouseEnvelope(), partnerEnvelope(), ...siteLightWells, ...siteEntrySteps]
  for (const [index, part] of splashStripParts.entries()) {
    expect(part.width).toBeGreaterThan(0)
    expect(part.depth).toBeGreaterThan(0)
    for (const obstacle of [...obstacles, ...splashStripParts.slice(index + 1)]) {
      const overlapEast = Math.min(part.x + part.width, obstacle.x + obstacle.width) - Math.max(part.x, obstacle.x)
      const overlapSouth = Math.min(part.z + part.depth, obstacle.z + obstacle.depth) - Math.max(part.z, obstacle.z)
      expect(Math.min(overlapEast, overlapSouth)).toBeLessThan(1e-8)
    }
  }
})

test('35 cm Kies schließt seitlich an unveränderte Schächte an und folgt den Hausversätzen', () => {
  const covered = (east: number, south: number) => splashStripParts.some(part => east > part.x && east < part.x + part.width && south > part.z && south < part.z + part.depth)
  for (const well of siteLightWells) {
    if (well.width > well.depth) {
      expect(well.depth).toBe(.5)
      expect(covered(well.x - .01, well.z + well.depth / 2)).toBe(true)
      expect(covered(well.x + well.width + .01, well.z + well.depth / 2)).toBe(true)
    } else {
      expect(well.width).toBe(.5)
      expect(covered(well.x + well.width / 2, well.z - .01)).toBe(true)
      expect(covered(well.x + well.width / 2, well.z + well.depth + .01)).toBe(true)
    }
  }
  expect(covered(-.25, .1)).toBe(true)
  expect(covered(.25, partnerEnvelope().z + partner.depth - .1)).toBe(true)
  expect(covered(0, house.depth / 2)).toBe(false)
  expect(covered(house.width + .34, 5)).toBe(true)
  expect(covered(-partner.width - .34, 5)).toBe(true)
  expect(covered(house.width + .36, 5)).toBe(false)
  expect(covered(-partner.width - .36, 5)).toBe(false)
})
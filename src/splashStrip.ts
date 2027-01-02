import {doubleStudy, doubleEntry} from './doubleStudy'
import { houseEnvelope, lightWells, makeFloor, rect } from './model'
import { partnerEnvelope, siteHouseEnvelope, siteHouseRect } from './context'
import { terraceMain } from './terrace'
import type { SiteRect } from './parking'

export const entranceStepDepth = .35
export const splashStripWidth = .35
export const splashStripLevel = -.29
export const siteLightWells = [...lightWells.map(well => siteHouseRect(well)), ...lightWells.map(well => siteHouseRect(well, 'west'))]
export const siteEntrySteps = (['east'] as const).map(side => {
  if(doubleStudy) return siteHouseRect(doubleEntry,side)
  const wall = makeFloor('EG', side).walls.find(wall => wall.id === 'east')!
  const openings = wall.openings.filter(opening => ['entrance', 'entrance-fixed'].includes(opening.id))
  const start = wall.z + Math.min(...openings.map(opening => opening.start)) - .21
  const end = wall.z + Math.max(...openings.map(opening => opening.start + opening.width)) + .269
  const envelope = houseEnvelope()
  return siteHouseRect(rect(envelope.x + envelope.width, start, entranceStepDepth, end - start), side)
})

const buildings = [siteHouseEnvelope(), partnerEnvelope()]
const envelopes = buildings.map(bounds => ({ x: bounds.x - splashStripWidth, z: bounds.z - splashStripWidth, width: bounds.width + 2 * splashStripWidth, depth: bounds.depth + 2 * splashStripWidth }))
const exclusions = [...buildings, ...siteLightWells, ...siteEntrySteps, siteHouseRect(terraceMain, 'east')]
const bounds = [...envelopes, ...exclusions]
const eastings = [...new Set(bounds.flatMap(part => [part.x, part.x + part.width]))].sort((first, second) => first - second)
const southings = [...new Set(bounds.flatMap(part => [part.z, part.z + part.depth]))].sort((first, second) => first - second)
const contains = (part: SiteRect, east: number, south: number) => east > part.x && east < part.x + part.width && south > part.z && south < part.z + part.depth

export const splashStripParts: SiteRect[] = []
for (let row = 1; row < southings.length; row++) {
  const north = southings[row - 1], south = southings[row], strips: SiteRect[] = []
  for (let column = 1; column < eastings.length; column++) {
    const west = eastings[column - 1], east = eastings[column], centerEast = (west + east) / 2, centerSouth = (north + south) / 2
    if (doubleStudy && centerEast > (buildings[0].x-.001)) continue
    if (east - west < 1e-8 || south - north < 1e-8 || !envelopes.some(part => contains(part, centerEast, centerSouth)) || exclusions.some(part => contains(part, centerEast, centerSouth))) continue
    const previous = strips.at(-1)
    if (previous && Math.abs(previous.x + previous.width - west) < 1e-8) previous.width = east - previous.x
    else strips.push({ x: west, z: north, width: east - west, depth: south - north })
  }
  for (const strip of strips) {
    const previous = splashStripParts.find(part => Math.abs(part.x - strip.x) < 1e-8 && Math.abs(part.width - strip.width) < 1e-8 && Math.abs(part.z + part.depth - strip.z) < 1e-8)
    if (previous) previous.depth += strip.depth
    else splashStripParts.push(strip)
  }
}
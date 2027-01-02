import {doubleCarport} from './doubleStudy'
import { entryCanopy, makeFloor } from './model'
import { polygonArea, siteHouseEnvelope, siteHouseRect, siteParcels } from './context'
import { doubleHousePath, doubleHousePlates, e3DrivewayPolygon, rectCorners, siteParking } from './parking'
import { siteEntrySteps, siteLightWells, splashStripParts } from './splashStrip'
import { outdoorHeatPump, terraceParts, terraceStep } from './terrace'

export type GardenPoint = [number, number]
type Polygon = GardenPoint[]
type Edge = [GardenPoint, GardenPoint]
type Interval = [number, number]
const epsilon = 1e-8

// The parcel is convex. Clip it at the faces of the house, without using the
// street or the roof overhang as a boundary. The bands meet, but never overlap.
function clip(points: Polygon, axis: 0 | 1, limit: number, keepAbove: boolean): Polygon {
  const sign = keepAbove ? 1 : -1
  return points.flatMap((start, index): Polygon => {
    const end = points[(index + 1) % points.length]
    const startInside = (start[axis] - limit) * sign >= 0
    const endInside = (end[axis] - limit) * sign >= 0
    const result: Polygon = startInside ? [start] : []
    if (startInside !== endInside) {
      const t = (limit - start[axis]) / (end[axis] - start[axis])
      if (t > epsilon && t < 1 - epsilon) {
        const point: GardenPoint = [start[0] + (end[0] - start[0]) * t, start[1] + (end[1] - start[1]) * t]
        point[axis] = limit
        result.push(point)
      }
    }
    return result
  })
}

const edges = (points: Polygon): Edge[] => points.map((point, index) => [point, points[(index + 1) % points.length]])
const cross = (a: GardenPoint, b: GardenPoint) => a[0] * b[1] - a[1] * b[0]
const minus = (a: GardenPoint, b: GardenPoint): GardenPoint => [a[0] - b[0], a[1] - b[1]]
function crossingX([a, b]: Edge, [c, d]: Edge) {
  const r = minus(b, a), s = minus(d, c), q = minus(c, a), denominator = cross(r, s)
  if (Math.abs(denominator) < epsilon) return undefined // parallel or collinear: endpoints suffice
  const t = cross(q, s) / denominator, u = cross(q, r) / denominator
  return t > 0 && t < 1 && u > 0 && u < 1 ? a[0] + r[0] * t : undefined
}

function sections(x: number, boundary: Edge[]): Interval[] {
  const crossings: number[] = []
  for (const [a, b] of boundary) {
    if ((a[0] > x) !== (b[0] > x)) crossings.push(a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]))
  }
  crossings.sort((a, b) => a - b)
  const intervals: Interval[] = []
  for (let i = 1; i < crossings.length; i += 2) intervals.push([crossings[i - 1], crossings[i]])
  return intervals
}

function uncovered([start, end]: Interval, occupied: Interval[]) {
  let cursor = start, length = 0
  for (const [low, high] of occupied) {
    if (high <= cursor) continue
    if (low >= end) break
    length += Math.max(0, low - cursor)
    cursor = Math.min(end, high)
  }
  return length + end - cursor
}

/**
 * Area of a simple polygon minus the union of simple obstacle polygons.
 * Between x-coordinates of vertices and crossings, the combined interval
 * length is linear. Midpoint integration per strip is exact for line segments.
 * Merging the intervals prevents double deduction for e.g. carport + paving.
 */
export function remainingGardenArea(zone: Polygon, obstacles: Polygon[]) {
  if (zone.length < 3) return 0
  if (!obstacles.length) return polygonArea(zone)
  const zoneEdges = edges(zone), obstacleEdges = obstacles.map(edges), segments = [...zoneEdges, ...obstacleEdges.flat()]
  const lo = Math.min(...zone.map(([x]) => x)), hi = Math.max(...zone.map(([x]) => x))
  const cuts = [lo, hi]
  for (const [i, edge] of segments.entries()) {
    const [x] = edge[0]
    if (x > lo && x < hi) cuts.push(x)
    for (let j = i + 1; j < segments.length; j++) {
      const x = crossingX(edge, segments[j])
      if (x !== undefined && x > lo && x < hi) cuts.push(x)
    }
  }
  cuts.sort((a, b) => a - b)
  let result = 0, left = cuts[0]
  for (const right of cuts.slice(1)) {
    if (right - left <= epsilon) continue
    const x = (left + right) / 2
    const occupied = obstacleEdges.flatMap(boundary => sections(x, boundary)).sort((a, b) => a[0] - b[0])
    result += (right - left) * sections(x, zoneEdges).reduce((sum, interval) => sum + uncovered(interval, occupied), 0)
    left = right
  }
  return result
}

const eastParking = siteParking.find(p => p.side === 'east')!
export const gardenObstacles: Polygon[] = [
  e3DrivewayPolygon,
  ...(doubleCarport ? [doubleHousePath] : []),
  ...[eastParking.roof, ...(eastParking.bikeAccess ? [eastParking.bikeAccess] : [])]
    .map(rect => rectCorners(rect).map(([x, z]) => eastParking.point(x, z))),
  ...[eastParking.binAccessOutline,rectCorners(eastParking.bins)].map(poly=>poly.map(([x,z])=>eastParking.binPoint(x,z))),
  ...[eastParking.open, ...(eastParking.openApron ? [eastParking.openApron] : [])].map(rect=>rectCorners(rect).map(([x,z])=>eastParking.openPoint(x,z))),
  ...[...terraceParts, terraceStep, outdoorHeatPump.pad].filter(rect=>rect.width>0&&rect.depth>0).map(rect => rectCorners(siteHouseRect(rect))),
  ...[...siteEntrySteps, ...siteLightWells, ...splashStripParts].map(rectCorners),
]

const east = siteParcels.east, house = siteHouseEnvelope()
const northFace = house.z, southFace = house.z + house.depth
const zones = [
  { id: 'south', name: 'Süd', points: clip(east, 1, southFace, true) },
  { id: 'east', name: 'Ost', points: clip(clip(clip(east, 1, northFace, true), 1, southFace, false), 0, house.x + house.width, true) },
  { id: 'north', name: 'Nord', points: clip(east, 1, northFace, false) },
]
export const gardenAreas = zones.map(zone => ({
  ...zone,
  gross: polygonArea(zone.points),
  net: remainingGardenArea(zone.points, gardenObstacles),
}))
export const gardenAreaTotal = gardenAreas.reduce((area, zone) => ({
  gross: area.gross + zone.gross, net: area.net + zone.net,
}), { gross: 0, net: 0 })
export const squareMetres = (value: number) => `${value.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} m²`

export function doubleStudyBalance(entryRecess = false){
  const lot=siteParcels.east, total=polygonArea(lot)
  const primary=[siteHouseEnvelope(),...terraceParts.map(r=>siteHouseRect(r)),...(entryRecess ? [] : [siteHouseRect(entryCanopy(makeFloor('EG')))])].map(rectCorners)
  const main=total-remainingGardenArea(lot,primary)
  const full=total-remainingGardenArea(lot,[...primary,...gardenObstacles])
  const platesOnly=total-remainingGardenArea(lot,[...primary,...gardenObstacles.filter(p=>p!==doubleHousePath),...(doubleCarport?doubleHousePlates:[])])
  return {main,full,ratio:full/305,margin:137.25-full,platesOnly,plateRatio:platesOnly/305}
}

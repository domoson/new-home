/**
 * Buckenhof, Flurstück 74. Reconstructed centre lines of the ALKIS
 * Parzellarkarte_2026 (EPSG:25832), checked against the ADBV Erlangen
 * Flurkarte 1:250 of 09.12.2026. Not official surveyed corner coordinates.
 * West has a slight inward bend at the point where the neighbouring parcel joins.
 */
type Point = [number, number]
export const siteSurveyBoundary: Point[] = [
  [648365.7750, 5495115.1836], // NW
  [648385.6134, 5495121.2628], // NE
  [648392.5872, 5495096.7372], // SE
  [648365.5145, 5495089.4881], // SW
  [648365.8094, 5495112.4879], // west vertex between SW and NW
]
export const deedParcelArea = 611 // Recorded area, distinct from area of digitised polygon.
const subtract = (a: Point, b: Point): Point => [a[0] - b[0], a[1] - b[1]]
const along = (a: Point, b: Point, t: number): Point => [a[0] + b[0] * t, a[1] + b[1] * t]
const cross = (a: Point, b: Point) => a[0] * b[1] - a[1] * b[0]
const midpoint = (a: Point, b: Point): Point => along(a, subtract(b, a), .5)

export function polygonArea(points: readonly Point[]) {
  if (points.length < 3) return 0
  // Shift origin before computing products, including for full UTM coordinates.
  const origin = points[0]
  return Math.abs(points.reduce((sum, p, i) => sum + cross(subtract(p, origin), subtract(points[(i + 1) % points.length], origin)), 0)) / 2
}

const origin = siteSurveyBoundary[0]
const boundary = siteSurveyBoundary.map(point => subtract(point, origin))
const [nw, ne, se, sw] = boundary
const northMid = midpoint(nw, ne), southMid = midpoint(sw, se)
const delta = subtract(southMid, northMid), length = Math.hypot(...delta)
const toStreet: Point = [delta[0] / length, delta[1] / length]
const toEast: Point = [-toStreet[1], toStreet[0]]

const intersection = (edgeA: Point, edgeB: Point, line: Point): Point => {
  const edge = subtract(edgeB, edgeA)
  return along(edgeA, edge, cross(subtract(line, edgeA), toStreet) / cross(edge, toStreet))
}
// Slide a line parallel to the connection of the north/south midpoints until
// the two polygons have equal area. The west bend participates in the area.
const cut = (offset: number): [Point, Point] => {
  const line = along(northMid, toEast, offset)
  return [intersection(nw, ne, line), intersection(sw, se, line)]
}
const areaTarget = polygonArea(boundary) / 2
let lo = -5, hi = 5 // Both endpoints stay on their respective sides in this interval.
for (let i = 0; i < 50; i++) {
  const offset = (lo + hi) / 2
  const [north, south] = cut(offset)
  if (polygonArea([north, ne, se, south]) > areaTarget) lo = offset
  else hi = offset
}
const [north, south] = cut((lo + hi) / 2)
// Keep the existing house-local site convention: x = 0 is the party-wall
// axis, z increases toward the road, and the frame uses real metres.
const northStation = -3.06
const localPoint = (point: Point): Point => {
  const [e, n] = subtract(point, north)
  return [e * toEast[0] + n * toEast[1], northStation + e * toStreet[0] + n * toStreet[1]]
}
export const surveyToSite = (easting: number, northing: number): Point => localPoint(subtract([easting, northing], origin))

export const siteBoundary = boundary.map(localPoint)
export const siteDivision: [Point, Point] = [[0, northStation], [0, northStation + Math.hypot(...subtract(south, north))]]
export const siteParcels = { east: [siteDivision[0], siteBoundary[1], siteBoundary[2], siteDivision[1]], west: [siteBoundary[0], siteDivision[0], siteDivision[1], siteBoundary[3], siteBoundary[4]] }
export const siteArea = polygonArea(siteBoundary)
export const siteHalfArea = polygonArea(siteParcels.east)
export const siteLengths = siteBoundary.map((p, i) => Math.hypot(...subtract(siteBoundary[(i + 1) % siteBoundary.length], p)))

/** Project data authored in the pre-Kataster local frame through its old UTM registration. */
export function legacyToSurveySite(x: number, z: number): Point {
  const a = .0493401807, b = -.00748712479, c = .00811706378, d = .0490732197
  const det = a * d - b * c, xx = x + 22.7325210, zz = z + 23.6822103
  return surveyToSite(648350 + (d * xx - b * zz) / det / 20, 5495135 - (a * zz - c * xx) / det / 20)
}
// The short west segment runs from vertex 4 to vertex 0. Existing references
// to side 3 mean the long western side except north of the bend.
export const westBoundarySide = (z: number) => z < siteBoundary[4][1] ? 4 : 3

import type { FloorId, Rect } from './model'
import type { StairPoint } from './winderStair'

const requestedStudy = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('variante') : null
export const architectV2 = requestedStudy === 'architekt2'
export const architectStudy = requestedStudy === 'architekt' || architectV2

// Two separate quarter turns. x increases east, z increases south.
// Both flights share riser axes and turn around the same 2.04 m long spine.
export const longCore = {
  x: .348, z: 2.8, width: 1.58, depth: 4.04, end: 6.84, tread: .28,
  risers: 18, runWidth: 1, walkingOuterOffset: .5, turnSize: 1, arrivalDepth: 1,
}
type Row = { outer: StairPoint; inner: StairPoint; extraOuter?: StairPoint; extraInner?: StairPoint }
const low: Row[] = [
  { outer: [1.928,6.84], inner: [1.928,5.84] },
  { outer: [1.648,6.84], inner: [1.648,5.84] },
  { outer: [1.228,6.84], inner: [1.525,5.84] },
  { outer: [.67,6.84], inner: [1.397,5.84], extraOuter: [.348,6.84], extraInner: [1.348,5.84] },
  { outer: [.348,6.48], inner: [1.348,5.765] },
  { outer: [.348,5.96], inner: [1.348,5.65] },
  { outer: [.348,5.52], inner: [1.348,5.52] },
  { outer: [.348,5.24], inner: [1.348,5.24] },
  { outer: [.348,4.96], inner: [1.348,4.96] },
]
const reflect = ([x,z]: StairPoint): StairPoint => [x, +(9.64-z).toFixed(4)]
export const longRows: Row[] = [...low, ...low.map((row,i) => ({
  outer: reflect(row.outer), inner: reflect(row.inner),
  extraOuter: low[i-1]?.extraOuter && reflect(low[i-1].extraOuter!),
  extraInner: low[i-1]?.extraInner && reflect(low[i-1].extraInner!),
})).reverse()]

export function longWalk(rise: number): [number, number, number][] {
  const centre = longRows.map(({inner,outer},i): [number,number,number] => [
    (inner[0]+outer[0])/2, (i+1)*rise/longCore.risers, (inner[1]+outer[1])/2,
  ])
  return [[2.28,0,6.34], ...centre, [2.28,rise,3.3]]
}

// In the attic the floor covers only the first three low treads on the east.
// Keep the full turn clear against the party wall. EG headroom is a projection.
export function longOpening(id: FloorId): Rect[] {
  return [
    { x: .348, z: 2.8, width: 1, depth: 4.04 },
    { x: 1.348, z: 2.8, width: .58, depth: 1 },
    { x: 1.348, z: 5.84, width: id === 'DG' ? .155 : .58, depth: 1 },
  ]
}

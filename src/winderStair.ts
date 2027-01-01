import { architectStudy, longCore, longRows, longWalk } from './architectStair'
import * as THREE from 'three'

export type StairPoint = [number, number]
export const winderCore = architectStudy ? longCore : { x: .347, z: 3.861, width: 2.187, depth: 2.214, end: 6.075, tread: .26, risers: 16, runWidth: 1, walkingOuterOffset: .5, turnSize: 1, arrivalDepth: 1 }
export type WinderStep = { id: string; footprint: StairPoint[]; inner: [StairPoint, StairPoint]; outer: [StairPoint, StairPoint]; height: number }

type E3RiserRow = {
  outer: StairPoint
  inner: StairPoint
  extraOuter?: StairPoint
  extraInner?: StairPoint
}

const egToOgRows: E3RiserRow[] = [
  { outer: [2.534, 6.035], inner: [2.534, 5.116] },
  { outer: [2.274, 6.035], inner: [2.274, 5.116] },
  { outer: [2.014, 6.035], inner: [2.014, 5.116] },
  { outer: [1.754, 6.035], inner: [1.754, 5.116] },
  { outer: [1.347, 6.035], inner: [1.641, 5.116] },
  { outer: [.926, 6.035], inner: [1.528, 5.116], extraOuter: [.387, 6.035] },
  { outer: [.387, 5.952], inner: [1.406, 5.116], extraInner: [1.307, 5.116] },
  { outer: [.387, 5.375], inner: [1.307, 5.09] },
  { outer: [.387, 4.968], inner: [1.307, 4.968] },
  { outer: [.387, 4.561], inner: [1.307, 4.846], extraInner: [1.307, 4.821] },
  { outer: [.387, 3.984], inner: [1.406, 4.821], extraOuter: [.387, 3.901] },
  { outer: [.926, 3.901], inner: [1.528, 4.821] },
  { outer: [1.347, 3.901], inner: [1.641, 4.821] },
  { outer: [1.754, 3.901], inner: [1.754, 4.821] },
  { outer: [2.014, 3.901], inner: [2.014, 4.821] },
  { outer: [2.274, 3.901], inner: [2.274, 4.821] },
]

const ogToDgRows: E3RiserRow[] = [
  { outer: [2.274, 6.035], inner: [2.274, 5.115] },
  { outer: [2.014, 6.035], inner: [2.014, 5.115] },
  { outer: [1.754, 6.035], inner: [1.754, 5.115] },
  { outer: [1.347, 6.035], inner: [1.641, 5.115] },
  { outer: [.926, 6.035], inner: [1.528, 5.115], extraOuter: [.387, 6.035] },
  { outer: [.387, 5.952], inner: [1.406, 5.115], extraInner: [1.307, 5.115] },
  { outer: [.387, 5.375], inner: [1.307, 5.09] },
  { outer: [.387, 4.968], inner: [1.307, 4.968] },
  { outer: [.387, 4.561], inner: [1.307, 4.846], extraInner: [1.307, 4.821] },
  { outer: [.387, 3.984], inner: [1.406, 4.821], extraOuter: [.387, 3.901] },
  { outer: [.926, 3.901], inner: [1.528, 4.821] },
  { outer: [1.347, 3.901], inner: [1.641, 4.821] },
  { outer: [1.754, 3.901], inner: [1.754, 4.821] },
  { outer: [2.014, 3.901], inner: [2.014, 4.821] },
  { outer: [2.274, 3.901], inner: [2.274, 4.821] },
  { outer: [2.534, 3.901], inner: [2.534, 4.821] },
]

export function stairPrism(footprint: StairPoint[], bottom: number, height: number) {
  const signedArea = footprint.reduce((sum, point, index) => { const next = footprint[(index + 1) % footprint.length]; return sum + point[0] * next[1] - next[0] * point[1] }, 0)
  const points = signedArea > 0 ? footprint : [...footprint].reverse(), count = points.length
  const vertices = new Float32Array([bottom, bottom + height].flatMap(elevation => points.flatMap(([east, south]) => [east, elevation, south])))
  const faces: number[] = []
  const triangles = THREE.ShapeUtils.triangulateShape(points.map(([east, south]) => new THREE.Vector2(east, south)), [])
  for (const [a, b, c] of triangles) faces.push(a, b, c, count + a, count + c, count + b)
  for (let index = 0; index < count; index++) { const next = (index + 1) % count; faces.push(index, count + index, count + next, index, count + next, next) }
  return { vertices, indices: new Uint32Array(faces) }
}

export function winderSteps(rise: number, floorId?: string): WinderStep[] {
  const isUpper = floorId === 'OG' || (floorId === undefined && Math.abs(rise - 3) < .015)
  // The old rows used a 40-mm construction allowance on BOTH sides of
  // a clear 1.00-m run. In a finished house this exposed a dark slot along
  // the plaster walls and the stairwell. Keep the step heights and all
  // riser-row x / z positions, but expand their boundary endpoints to the
  // finished wall faces. This physical footprint is used by the 2D plan,
  // oak prism, section and Rapier triangles alike.
  const sourceRows = architectStudy ? longRows : isUpper ? ogToDgRows : egToOgRows
  const westFace = isUpper ? winderCore.x : winderCore.x + .001
  const southInner = isUpper ? 5.115 : 5.116
  const northInner = 4.821
  const outerFace = ([x,z]:StairPoint):StairPoint => [
    x === .387 ? westFace : x,
    z === 3.901 ? winderCore.z : z === 6.035 ? winderCore.end : z,
  ]
  const innerFace = ([x,z]:StairPoint):StairPoint => [
    x === 1.307 ? 1.347 : x,
    // Preserve monotone order down the middle wall's end face. Merely
    // snapping its corner rows would invert the 5.09 / 4.846 risers.
    x === 1.307 ? 4.861 + (z - northInner) / (southInner - northInner) * (5.076 - 4.861)
      : Math.abs(z - southInner) < 1e-8 ? 5.076
      : Math.abs(z - northInner) < 1e-8 ? 4.861 : z,
  ]
  const rows = architectStudy ? sourceRows : sourceRows.map(row=>({
    outer:outerFace(row.outer), inner:innerFace(row.inner),
    ...(row.extraOuter ? {extraOuter:outerFace(row.extraOuter)} : {}),
    ...(row.extraInner ? {extraInner:innerFace(row.extraInner)} : {}),
  }))
  const result: WinderStep[] = []
  for (let index = 0; index < rows.length - 1; index++) {
    const current = rows[index], next = rows[index + 1]
    const footprint: StairPoint[] = [
      current.outer,
      ...(current.extraOuter ? [current.extraOuter] : []),
      next.outer,
      next.inner,
      ...(current.extraInner ? [current.extraInner] : []),
      current.inner,
    ]
    result.push({
      id: `step-${index + 1}`,
      footprint,
      inner: [current.inner, next.inner],
      outer: [current.outer, next.outer],
      height: (index + 1) * rise / winderCore.risers,
    })
  }
  return result
}

export function stairWalkingLine(rise: number, floorId?: string): [number, number, number][] {
  const isUpper = floorId === 'OG' || (floorId === undefined && Math.abs(rise - 3) < .015)
  if (architectStudy) return longWalk(rise)
  const startX = isUpper ? 2.274 : 2.534
  const endX = isUpper ? 2.534 : 2.274
  const points: [number, number, number][] = [
    [startX + .45, 0, 5.575],
    [1.347, rise * (isUpper ? 4 : 5) / 16, 5.575],
  ]
  for (let step = 1; step <= 6; step++) {
    const angle = Math.PI / 2 + step * (Math.PI / 2) / 6
    const progress = (isUpper ? 4 : 5) + step * 3.5 / 6
    points.push([1.347 + .5 * Math.cos(angle), rise * progress / 16, 5.075 + .5 * Math.sin(angle)])
  }
  points.push([.847, rise * (isUpper ? 8.5 : 9) / 16, 4.861])
  for (let step = 1; step <= 6; step++) {
    const angle = Math.PI + step * (Math.PI / 2) / 6
    const progress = (isUpper ? 8.5 : 9) + step * 3.5 / 6
    points.push([1.347 + .5 * Math.cos(angle), rise * progress / 16, 4.861 + .5 * Math.sin(angle)])
  }
  points.push([endX + .5, rise, 4.361])
  return points
}
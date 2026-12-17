import { partner, siteHouseEnvelope } from './context'
import { modelRoofSetbackInput, roofSetbackProfile } from './roofSetback'

export type SetbackPoint = [number, number]
export type SetbackParameters = { width: number; depth: number; wall: number; attic: number; knee: number; pitch: number; roofNormal: number; ridgeAllowance: number; terrain: number; partnerOffset: number; north?: number; partnerWidth?: number; partnerDepth?: number }
export type SetbackFace = { id: string; name: string; points: SetbackPoint[]; wall: SetbackPoint[]; outer: SetbackPoint[]; minimum: number; maximum: number }
export const currentSetbackParameters = (): SetbackParameters => ({ ...modelRoofSetbackInput(siteHouseEnvelope().depth), width: siteHouseEnvelope().width, north: siteHouseEnvelope().z, partnerOffset: partner.z, partnerWidth: partner.width, partnerDepth: partner.depth })

export function houseSetbacks(side: 'east' | 'west', parameters = currentSetbackParameters()) {
  const { wall, partnerOffset, terrain } = parameters
  const eastHouse = { width: parameters.width, depth: parameters.depth }, westHouse = { width: parameters.partnerWidth ?? parameters.width, depth: parameters.partnerDepth ?? parameters.depth }
  const own = side === 'east' ? eastHouse : westHouse, other = side === 'east' ? westHouse : eastHouse
  const { width, depth } = own
  if (Object.values(parameters).some(value => value !== undefined && !Number.isFinite(value)) || eastHouse.width <= 0 || westHouse.width <= 0 || eastHouse.depth <= 2 * wall || westHouse.depth <= 2 * wall || wall < 0 || parameters.roofNormal < 0 || parameters.ridgeAllowance < 0 || parameters.pitch < 0 || parameters.pitch >= 90) throw new Error('Invalid setback parameters')
  const { eaves, ridge, traufDepth, gableRaw } = roofSetbackProfile({ ...parameters, depth })
  const transform = ([east, south]: SetbackPoint): SetbackPoint => side === 'east' ? [east, south + (parameters.north ?? 0)] : [-east, south + (parameters.north ?? 0) + partnerOffset]
  const faces: SetbackFace[] = []
  const add = (id: string, name: string, wallPoints: SetbackPoint[], normal: SetbackPoint, depths: number[]) => {
    const wall = wallPoints.map(transform)
    const outer = wallPoints.map(([east, south], index) => transform([east + normal[0] * depths[index], south + normal[1] * depths[index]]))
    faces.push({ id, name, wall, outer, points: [...wall, ...outer.toReversed()], minimum: Math.min(...depths), maximum: Math.max(...depths) })
  }
  add('north', 'Nordtraufe', [[0, 0], [width, 0]], [0, -1], [traufDepth, traufDepth])
  add('south', 'Südtraufe', [[0, depth], [width, depth]], [0, 1], [traufDepth, traufDepth])
  const gable = (id: string, name: string, east: number, start: number, end: number, direction: number) => {
    if (end <= start) return
    const breaks = [...new Set([start, end, ...[depth / 2].filter(value => value > start && value < end)])].sort((first, second) => first - second)
    const crossings = breaks.slice(1).flatMap((last, index) => {
      const first = breaks[index], low = gableRaw(first), high = gableRaw(last)
      return (low - 3) * (high - 3) < 0 ? [first + (3 - low) / (high - low) * (last - first)] : []
    })
    const samples = [...breaks, ...crossings].sort((first, second) => first - second)
    add(id, name, samples.map(south => [east, south]), [direction, 0], samples.map(south => Math.max(3, gableRaw(south))))
  }
  gable('gable', side === 'east' ? 'Ostgiebel' : 'Westgiebel', width, 0, depth, 1)
  const otherStart = side === 'east' ? partnerOffset : -partnerOffset
  const sharedStart = Math.max(0, otherStart), sharedEnd = Math.min(depth, otherStart + other.depth)
  if (sharedStart < sharedEnd) {
    gable('return-north', 'Versatz Nord', 0, 0, sharedStart, -1)
    gable('return-south', 'Versatz Süd', 0, sharedEnd, depth, -1)
  } else gable('return', 'Freier innerer Giebel', 0, 0, depth, -1)
  return { faces, sharedWall: sharedStart < sharedEnd ? [transform([0, sharedStart]), transform([0, sharedEnd])] : [], eaves, ridge, terrain, traufDepth }
}
// EG-Holzbau, Beiblatt „Abstandsflächen“ zum E3 (10.12.2026).
// Its drawn footprint agrees with the E3.1 site plan. Reproduce the labelled
// depths and the straight gable flanks; this is not a new legal calculation.
export const egSetback = { eavesDepth: 3.27, gableEdge: 3, gablePeak: 4.27, northCornerGap: 3.35 } as const

export function sitePlanSetbacks(side: 'east' | 'west') {
  const model = houseSetbacks(side)
  if (side === 'west') return model
  const { x, z, width, depth } = siteHouseEnvelope()
  const eaves = (id: string, name: string, south: number, direction: -1 | 1): SetbackFace => {
    const wall: SetbackPoint[] = [[x, south], [x + width, south]]
    const outer = wall.map(([east, from]): SetbackPoint => [east, from + direction * egSetback.eavesDepth])
    return { id, name, wall, outer, points: [...wall, ...outer.toReversed()], minimum: egSetback.eavesDepth, maximum: egSetback.eavesDepth }
  }
  const ridgeStations = [z, z + depth / 2, z + depth]
  const wall: SetbackPoint[] = ridgeStations.map(south => [x + width, south])
  const outer: SetbackPoint[] = ridgeStations.map((south, index) => [x + width + (index === 1 ? egSetback.gablePeak : egSetback.gableEdge), south])
  return {
    ...model,
    traufDepth: egSetback.eavesDepth,
    faces: [eaves('north', 'Nordtraufe', z, -1), eaves('south', 'Südtraufe', z + depth, 1),
      { id: 'gable', name: 'Ostgiebel', wall, outer, points: [wall[0], wall[2], ...outer.toReversed()], minimum: egSetback.gableEdge, maximum: egSetback.gablePeak }],
  }
}

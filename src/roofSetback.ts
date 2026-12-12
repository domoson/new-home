import { construction, elevations, house } from './model'

export type RoofSetbackInput = { depth: number; wall: number; attic: number; knee: number; pitch: number; roofNormal: number; ridgeAllowance: number; terrain: number }

export const modelRoofSetbackInput = (depth: number): RoofSetbackInput => ({ depth, wall: construction.exteriorWall, attic: elevations.DG, knee: house.knee, pitch: house.pitch, roofNormal: construction.roofNormal, ridgeAllowance: construction.ridgeCapAllowance, terrain: construction.terrain })

// Art. 6 BayBO: 0,4 H, mindestens 3 m. Traufe mit einem Drittel der Dachhöhe (bis 70°), Giebel mit voller lokaler Höhe.
export function roofSetbackProfile({ depth, wall, attic, knee, pitch, roofNormal, ridgeAllowance, terrain }: RoofSetbackInput) {
  const slope = Math.tan(pitch * Math.PI / 180)
  const roofAt = (south: number) => attic + knee + (Math.min(south, depth - south) - wall) * slope + roofNormal / Math.cos(pitch * Math.PI / 180)
  const eaves = roofAt(0), ridge = roofAt(depth / 2) + ridgeAllowance
  const traufDepth = Math.max(3, .4 * (eaves - terrain + (ridge - eaves) * (pitch <= 70 ? 1 / 3 : 1)))
  const gableRaw = (south: number) => .4 * (roofAt(south) + ridgeAllowance - terrain)
  return { eaves, ridge, traufDepth, gableRaw }
}

import { boundaryAttachedPoint, footprintPlacement, neighborFootprints, placementPoint } from './neighborhoodLayout'

const placement = footprintPlacement(neighborFootprints[8], 9, 9.5)
placement.origin = placementPoint(placement, -3.2, 0)
const metresPerLocalSouth = Math.hypot(...placement.south)
// Anhaltspunkte aus ALKIS und Luftbild; kein vermessenes Bestandsmaß.
const garage = { x: 0, z: -2.5, width: 3.2, depth: 7.5 / metresPerLocalSouth, height: 2.6 }
const garageFront = garage.z + garage.depth

export const neighbor8 = {
  parcel: '74/5',
  number: 8,
  placement,
  house: { x: 3.2, z: 0, width: 9, depth: 9.5, eaves: 5.5 },
  garage,
  garageFront,
  // Nur die Dachsilhouette an der Straße, ohne bestätigte Seitenwände oder Pfosten.
  garageCanopy: { x: garage.x, z: garageFront, width: garage.width, depth: 2.7 / metresPerLocalSouth, thickness: .12 },
  roofPitch: 38,
  ground: -.14,
}

export function neighbor8Point(x: number, z: number): [number, number] {
  return placementPoint(neighbor8.placement, x, z)
}

export function neighbor8GarageLocalPoint(east: number, south: number) {
  const garage = neighbor8.garage
  return boundaryAttachedPoint(neighbor8.placement, garage.x + garage.width, garage.x, 1, east, south)
}

export function neighbor8GaragePoint(east: number, south: number) {
  return neighbor8Point(...neighbor8GarageLocalPoint(east, south))
}
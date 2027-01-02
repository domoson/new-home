import { boundaryAttachedPoint, footprintPlacement, neighborFootprints, placementPoint } from './neighborhoodLayout'
import { siteBoundary } from './siteSurvey'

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
// Bestandsmauer hinter der Grenzgarage aus dem Nutzerfoto: Länge folgt der
// rekonstruierten Ostgrenze zum nordöstlichen Eck, Höhe und Dicke sind eine
// vorsichtige visuelle Schätzung (keine Bestandsvermessung).
const northEast=siteBoundary[1],rear=neighbor8GaragePoint(garage.x,garage.z)
const behindLength=Math.hypot(rear[0]-northEast[0],rear[1]-northEast[1])
const alongSouth:[number,number]=[(rear[0]-northEast[0])/behindLength,(rear[1]-northEast[1])/behindLength]
const intoNeighbor:[number,number]=[alongSouth[1],-alongSouth[0]]
const cornerGap=.09
export const neighbor8RearWall={
  start:[northEast[0]+alongSouth[0]*cornerGap,northEast[1]+alongSouth[1]*cornerGap] as [number,number],
  end:rear, length:behindLength-cornerGap, thickness:.20, height:1.50,
  setback:.055, copingOverhang:.035, copingHeight:.065,
  alongSouth,intoNeighbor,estimated:true
}
export function neighbor8RearWallPoint(east:number,south:number):[number,number]{
  const {start,alongSouth,intoNeighbor,setback}=neighbor8RearWall
  return [start[0]+(east+setback)*intoNeighbor[0]+south*alongSouth[0],start[1]+(east+setback)*intoNeighbor[1]+south*alongSouth[1]]
}

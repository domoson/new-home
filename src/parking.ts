import {doubleCarport, doubleStudy, doubleEntry} from './doubleStudy'
import { boundaryDistance, boundaryX, boundaryZ, partner, siteBoundary, siteParcels } from './context'
import { house, housePlacement } from './model'

export type SiteRect = { x: number; z: number; width: number; depth: number }
export const carportRoof = { pitch: 0, lowEdge: 2.55, thickness: .14 }
export const carportScreen = { depth: .06, width: .06, pitch: .1, base: -.04 }

// Visual design only, not a dimensioning or approval of timber sections.
export const eastCarportTimber = {
  headroom: 2.27, post: .12, roofTop: 2.56, roofEdge: .105,
  bikeDepth: 1.95,
  screens: [
    { id: 'back', axis: 'x', x: .175, z: .20, span: 2.65 },
    { id: 'bike-east', axis: 'z', x: 2.88, z: -1.78, span: 1.71 },
    { id: 'garden', axis: 'z', x: .14, z: .26, span: 2.40 },
  ],
  screen: { width: .044, depth: .044, pitch: .089, bottom: .17, top: 2.27 },
} as const

// All dimensions are local to the carport, positive z points toward the road.
export const eastBikeRacks = ['#406b60', '#aa785c', '#5a7682', '#696556'].map((color, i) => ({ x: doubleCarport ? 4.03+(i % 2)*.66 : .53+i*.65, z: (doubleCarport ? .56+Math.floor(i/2)*1.95 : -1.55) + (i % 2) * .10, wheelbase: 1.06, radius: .325, handleHeight: .97 + (i % 2) * .10, color }))
export const eastBinSpecs = [
  { id: 'rest', vol: 80, w: .445, d: .52, h: .935, pitch: .54, color: '#454640' },
  { id: 'bio', vol: 120, w: .48, d: .55, h: .98, pitch: .56, color: '#796253' },
  { id: 'paper', vol: 240, w: .582, d: .73, h: 1.075, pitch: .72, color: '#657653' },
] as const


const originalDriveway: [number, number][] = [
  [9.681, boundaryZ(9.681, 2)],
  [siteBoundary[2][0], siteBoundary[2][1]],
  [boundaryX(10.467, 1), 10.467],
  [9.244, 10.884],
  // Only the entrance end moves with the house; street and parking remain registered to the site.
  ...([[8.716, 2.029], [8.716, 0], [8.2, 0], [8.2, .29], [7.2, .29], [7.2, 1.889], [7.807, 1.889]] as const)
    .map(([x, z]): [number, number] => [x + housePlacement.x, z + housePlacement.z]),
  [8.348, 10.971],
]

export const rectCorners = ({ x, z, width, depth }: SiteRect): [number, number][] => [[x, z], [x + width, z], [x + width, z + depth], [x, z + depth]]

// East frontage coordinate system: s runs east along the street, n runs into the lot.
const [eastStreetEnd, eastStreetStart] = [siteParcels.east[2], siteParcels.east[3]]
const frontage = Math.hypot(eastStreetEnd[0]-eastStreetStart[0],eastStreetEnd[1]-eastStreetStart[1])
export const streetTangent = [(eastStreetEnd[0]-eastStreetStart[0])/frontage,(eastStreetEnd[1]-eastStreetStart[1])/frontage] as const
export const streetPoint = (s: number,n: number): [number,number] => [eastStreetStart[0]+s*streetTangent[0]+n*streetTangent[1], eastStreetStart[1]+s*streetTangent[1]-n*streetTangent[0]]
export const toStreet = ([x,z]: [number,number]): [number,number] => {
  const east=x-eastStreetStart[0], south=z-eastStreetStart[1]
  return [east*streetTangent[0]+south*streetTangent[1],east*streetTangent[1]-south*streetTangent[0]]
}
export const doubleRoof: SiteRect = {x:0,z:0,width:5.20,depth:5.50}
export const doubleGapEast=.05
export const doubleGapStreet=.50
const depthInside=doubleRoof.depth+doubleGapStreet
const eastEdgeAt = (n:number)=>{
 const d=boundaryDistance(streetPoint(0,n),1), rate=boundaryDistance(streetPoint(1,n),1)-d
 return (doubleGapEast-d)/rate
}
const sEast=Math.min(eastEdgeAt(doubleGapStreet),eastEdgeAt(depthInside))
export const doubleSWest=sEast-doubleRoof.width
export const doublePoint = (x:number,z:number):[number,number] => streetPoint(doubleSWest+x,depthInside-z)
// The low bin cabinet sits against the actual eastern property line, not
// in the middle of the garden. Allow 5 cm inside the estimated boundary.
const cabinetNorth=-1.98,cabinetSouth=-.08,cabinetWidth=.90
const cabinetOuterX=Math.min(eastEdgeAt(depthInside-cabinetNorth),eastEdgeAt(depthInside-cabinetSouth))-doubleSWest
export const eastBins = doubleStudy ? {x:3.75,z:-2.20,width:.90,depth:2.00} : doubleCarport ? {x:cabinetOuterX-cabinetWidth,z:cabinetNorth,width:cabinetWidth,depth:1.90} : { x: 2.24, z: -5.20, width: .90, depth: 2.00 }
export const eastBinHeight = doubleCarport && !doubleStudy ? 1.25 : 1.885
export const eastBinContents = eastBinSpecs.map((bin, i) => ({ ...bin, x: eastBins.x + .115, z: eastBins.z + .08 + eastBinSpecs.slice(0, i).reduce((sum, item) => sum + item.pitch, 0) }))
export const doubleStalls: [SiteRect,SiteRect]=[
 {x:.20,z:.25,width:2.40,depth:5},{x:2.60,z:.25,width:2.40,depth:5},
]
// The route overlaps the east stall in bicycle mode, not a third paved strip.
export const doubleSharedPassage:SiteRect={x:2.60,z:0,width:1.10,depth:5.5}
export const doubleRearOpening={from:2.40,to:doubleStudy?3.70:4.20} as const
const pathCenter=doubleSharedPassage.x+doubleSharedPassage.width/2
const pathLeft=pathCenter-.40, pathRight=pathCenter+.40
export const doubleApron:SiteRect={x:0,z:5.50,width:doubleRoof.width,depth:.50}
const landingZ=housePlacement.z+doubleEntry.z+doubleEntry.depth
const southEntryPath:[number,number][]=[
 doublePoint(pathLeft,0),doublePoint(pathRight,0),
 doublePoint(pathRight,-2.62),
 [8.64,landingZ],[7.69,landingZ],
 doublePoint(pathLeft,-2.62),
]
// Shared east bay route; after the rear opening the 80 cm stepping path begins.
// A single direct axis from the existing rear opening to the entrance.
// Local bin coordinates share that axis, so the roll-out strip is the house
// path itself rather than a second paved square plus overlapping slabs.
const straightPathRearX=3.72
export const straightPathStart=doublePoint(straightPathRearX,0)
export const straightPathEnd:[number,number]=[7.94,housePlacement.z+1.50]
const routeLength=Math.hypot(straightPathStart[0]-straightPathEnd[0],straightPathStart[1]-straightPathEnd[1])
const routeSouth=[(straightPathStart[0]-straightPathEnd[0])/routeLength,(straightPathStart[1]-straightPathEnd[1])/routeLength] as const
export const straightPathPoint=(x:number,z:number):[number,number]=>[straightPathStart[0]+x*routeSouth[1]+z*routeSouth[0],straightPathStart[1]-x*routeSouth[0]+z*routeSouth[1]]
// Shared approach: a slight taper follows the line of the path while the
// east edge follows the cabinet. No extra apron apart from the roll-out lane.
const carportSouth=[-streetTangent[1],streetTangent[0]] as const
const southProjection=routeSouth[0]*carportSouth[0]+routeSouth[1]*carportSouth[1]
const sideProjection=routeSouth[0]*streetTangent[0]+routeSouth[1]*streetTangent[1]
const pathLeftAt=(z:number)=>straightPathRearX+z*sideProjection/southProjection-.40/southProjection
const laneWest=(z:number)=>Math.min(eastBins.x-1.0,pathLeftAt(z)-.015)
const laneNorth=laneWest(cabinetNorth),laneSouth=laneWest(0)
export const eastBinAccess:SiteRect={x:Math.min(laneNorth,laneSouth),z:cabinetNorth,width:eastBins.x-Math.min(laneNorth,laneSouth),depth:-cabinetNorth}
export const eastBinAccessOutline:[number,number][]=[[laneNorth,cabinetNorth],[eastBins.x,cabinetNorth],[eastBins.x,0],[laneSouth,0]]
// First slab begins north of the end of the compact lane (including its
// oblique cut across the path) so there is never a duplicated surface.
const routeApronEnd=cabinetNorth/southProjection-.40*Math.abs(sideProjection)/southProjection
// The historic southwest-entry study retains its original route and bin frame.
const northeastPath=rectCorners({x:-.40,z:-routeLength,width:.80,depth:routeLength}).map(([x,z])=>straightPathPoint(x,z))
export const doubleHousePath=doubleStudy?southEntryPath:northeastPath
export const doubleHousePlates = doubleStudy ? [doubleHousePath] : (()=>{
  const length=routeLength+routeApronEnd,count=Math.max(1,Math.floor(length/.60))
  const gap=(length-count*.35)/(count+1)
  return Array.from({length:count},(_,i)=>rectCorners({x:-.40,z:routeApronEnd-gap-.35-i*(.35+gap),width:.80,depth:.35}).map(([x,z])=>straightPathPoint(x,z)))
})()
// Rear three metres only: the front 2.5 m remain entirely free of sidewalls.
export const doubleScreens = [
  {id:'double-west',axis:'z',x:.10,z:.18,span:2.78},
  {id:'double-east',axis:'z',x:doubleRoof.width-.15,z:.18,span:2.78},
  {id:'double-back-west',axis:'x',x:.20,z:.13,span:doubleRearOpening.from-.20},
  {id:'double-back-east',axis:'x',x:doubleRearOpening.to,z:.13,span:doubleRoof.width-.20-doubleRearOpening.to},
] as const
// Freestanding, removable storage items: no fixed construction within the second stall.
export const doubleStorageCabinet: SiteRect={x:4.22,z:4.23,width:.72,depth:.57}
export const e3DrivewayPolygon=doubleCarport ? rectCorners(doubleApron).map(([x,z])=>doublePoint(x,z)):originalDriveway
export const doublePosts: SiteRect[]= [ .035,doubleRoof.width-.195 ].flatMap(x=>[.105,5.235].map(z=>({x,z,width:.16,depth:.16})))

export const eastParallelBay = {x:4.28,z:0,width:5.30,depth:2.50} as const
export const eastParallelApron = {x:9.58,z:0,width:.42,depth:2.25} as const
export const eastDrivewayEntrance = [6.8,siteBoundary[2][0]+.1] as const

export const siteParking = (['east', 'west'] as const).map(side => {
  if(side==='east' && doubleCarport){
    const angle=Math.atan2(streetTangent[1],streetTangent[0]), p=doublePoint(0,0)
    const origin={x:p[0],z:p[1]}, carport=doubleRoof, open=doubleStalls[1], covered=doubleStalls[0]
    const binAccess=doubleStudy?{x:eastBins.x-1.40,z:-2.20,width:1.40,depth:2.00}:eastBinAccess
    return {side,carport,roof:carport,covered,open,openPoint:doublePoint,bins:eastBins,binAccess,binAccessOutline:doubleStudy?rectCorners(binAccess):eastBinAccessOutline,binPoint:doublePoint,binAngle:angle,binOrigin:origin,gardenEdge:0,
      bikeBay:undefined,bikeAccess:undefined,openApron:undefined,angle,origin,point:doublePoint,streetZ:()=>6,
      passage:{x:doubleSharedPassage.x,z:0,width:doubleSharedPassage.width},passagePoints:[] as [number,number][],approach:doubleHousePath}
  }
  const angle = side === 'west' ? Math.atan2(siteBoundary[4][0] - siteBoundary[3][0], siteBoundary[3][1] - siteBoundary[4][1]) : -Math.atan2(siteBoundary[2][0] - siteBoundary[1][0], siteBoundary[2][1] - siteBoundary[1][1])
  const cosine = Math.cos(angle), sine = Math.sin(angle)
  const carportWidth = 3
  const origin = side === 'west' ? { x: boundaryX(12, 3) + .18 / cosine, z: 12 } : { x: boundaryX(12, 1) - (carportWidth + .18) / cosine, z: 12 }
  const point = (x: number, z: number): [number, number] => [origin.x + cosine * x - sine * z, origin.z + sine * x + cosine * z]
  const carport = { x: 0, z: 0, width: carportWidth, depth: 6 }
  {
    const clearance = Math.min(...rectCorners(carport).map(([x, z]) => boundaryDistance(point(x, z), 2)))
    const rate = boundaryDistance(point(0, 1), 2) - boundaryDistance(point(0, 0), 2)
    const shift = (3 - clearance) / rate
    origin.x -= sine * shift; origin.z += cosine * shift
  }
  const streetZ = (x: number) => {
    const distance = boundaryDistance(point(x, 0), 2)
    const rate = boundaryDistance(point(x, 1), 2) - distance
    return -distance / rate
  }
  const openX = 4.15
  const open = side === 'east' ? eastParallelBay : { x: openX, z: Math.min(streetZ(openX), streetZ(openX + 2.5)) - .45 - 5, width: 2.5, depth: 5 }
  const openPoint = side === 'east' ? streetPoint : point
  const openApron = side === 'east' ? eastParallelApron : undefined
  const passage = { x: side === 'east' ? -.9 : carport.width, z: carport.z - 1.85, width: .9 }
  const gardenEdge = side === 'east' ? carport.x : carport.x + carport.width
  // Stall sits .125 m from the fence edge so the lamella side keeps .375 m for opening doors
  const covered = { x: carport.x + (side === 'east' ? .375 : .125), z: carport.z + .5, width: 2.5, depth: 5 }
  const bikeBay = side === 'east' ? { x: carport.x, z: -eastCarportTimber.bikeDepth, width: carport.width, depth: eastCarportTimber.bikeDepth } : undefined
  const apronStart = eastBins.z + eastBins.depth
  const bikeAccess = bikeBay ? { x: bikeBay.x, z: apronStart, width: bikeBay.width, depth: bikeBay.z - apronStart } : undefined
  const roof = bikeBay ? { ...carport, z: bikeBay.z, depth: carport.depth + bikeBay.depth } : carport
  const bins = side === 'east' ? eastBins : { x: carport.x + .5, z: carport.z - .95, width: 2.25, depth: .9 }
  const binAccess = side === 'east' ? { x: 1.10, z: eastBins.z, width: eastBins.x - 1.10, depth: eastBins.depth } : { x: carport.x, z: carport.z - 1.85, width: carport.width, depth: .9 }
  const passagePoints: [number, number][] = [[passage.x, passage.z], [passage.x + passage.width, passage.z], [passage.x + passage.width, streetZ(passage.x + passage.width)], [passage.x, streetZ(passage.x)]]
  const entrance: [number, number] = side === 'east' ? [house.width + 1 + housePlacement.x, 1.1 + housePlacement.z] : [-partner.width - 1 - housePlacement.x, partner.z + 1.1 + housePlacement.z]
  const join = point(passage.x + passage.width / 2, passage.z)
  const approach: [number, number][] = [[entrance[0] - .45, entrance[1]], [entrance[0] + .45, entrance[1]], [join[0] + .45, join[1]], [join[0] - .45, join[1]]]
  return { side, carport, roof, bikeBay, bikeAccess, covered, open, openPoint, openApron, passage, bins, binAccess, binAccessOutline:rectCorners(binAccess),binPoint:point,binAngle:angle,binOrigin:origin, gardenEdge, angle, origin, point, streetZ, passagePoints, approach }
})

export function parkingEntrance(east: number) {
  if (doubleCarport ? east>=doublePoint(0,6)[0]-1e-8 && east<=doublePoint(doubleRoof.width,6)[0]+1e-8 : east >= eastDrivewayEntrance[0] && east <= eastDrivewayEntrance[1]) return true
  return siteParking.some(({ side, carport, open, point, streetZ }) => {
    if(side === 'east') return false
    const edges = [carport.x, carport.x + carport.width, open.x, open.x + open.width].map(x => point(x, streetZ(x))[0])
    return east >= Math.min(...edges) - .1 && east <= Math.max(...edges) + .1
  })
}
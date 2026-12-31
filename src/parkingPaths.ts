import {doubleCarport} from './doubleStudy'
import { doubleStalls, doublePoint, eastParallelBay, siteParking, streetPoint, streetTangent, toStreet } from './parking'
import { seatLeonDimensions as car } from './seatLeon'

export type ParkingId = 'carport' | 'parallel'
export type ParkingPose = { s: number; n: number; heading: number; steering: number }
export const rearOffset = car.length / 2 - car.rearOverhang
export const parkingVehicleNames: Record<ParkingId,string> = { carport:'seat-leon-st-grey', parallel:'seat-leon-st-red' }
const poses = (count:number, fn:(t:number)=>ParkingPose) => Array.from({length:count+1},(_,i)=>fn(i/count))
const mix = (a:number,b:number,t:number)=>a+(b-a)*t

// Rear-axle path. Both demonstration endpoints and maneuvers were checked against the lot
// and against the other car at either end. The curb and pavement widths are only modeled.
function parallelRoute():ParkingPose[] {
  const end = eastParallelBay.x + eastParallelBay.width/2 - rearOffset
  const shared = end + 2.0, parkedN = 1.18, roadN = -2.20, radius = 4
  const angle = Math.acos(1-(parkedN-roadN)/(2*radius))
  const roadStart = shared + 2*radius*Math.sin(angle)
  const steering = Math.atan(car.wheelbase/radius)
  const inbound = [
    ...poses(24,t=>({s:mix(18.3,roadStart,t),n:roadN,heading:0,steering:0})),
    ...poses(64,t=>{const p=angle*t;return {s:roadStart-radius*Math.sin(p),n:roadN+radius*(1-Math.cos(p)),heading:-p,steering}}),
    ...poses(64,t=>{const p=angle*(1-t); return {s:roadStart-radius*(2*Math.sin(angle)-Math.sin(p)),n:roadN+radius*(1+Math.cos(p)-2*Math.cos(angle)),heading:-p,steering:-steering}}),
    ...poses(24,t=>({s:mix(shared,end,t),n:parkedN,heading:0,steering:0})),
  ]
  return inbound.reverse()
}
function carportRoute(): ParkingPose[] {
  const east=siteParking[0], x=east.covered.x+east.covered.width/2
  const [sCenter,nCenter]=toStreet(east.point(x,3))
  const [sAhead,nAhead]=toStreet(east.point(x,2))
  const yaw=Math.atan2(nAhead-nCenter,sAhead-sCenter)
  const sPark=sCenter-rearOffset*Math.cos(yaw), nPark=nCenter-rearOffset*Math.sin(yaw)
  const radius=4.2, roadN=-4.43, nTurn=roadN+radius*(1+Math.cos(yaw))
  const straight=(nPark-nTurn)/Math.sin(yaw), sTurn=sPark-straight*Math.cos(yaw)
  const sRoad=sTurn+radius*Math.sin(yaw), steering=-Math.atan(car.wheelbase/radius)
  const inbound=[
    ...poses(55,t=>({s:mix(22.30,sRoad,t),n:roadN,heading:Math.PI,steering:0})),
    ...poses(96,t=>{const p=mix(Math.PI,yaw,t);return {s:sRoad-radius*Math.sin(p),n:roadN+radius*(1+Math.cos(p)),heading:p,steering}}),
    ...poses(55,t=>({s:mix(sTurn,sPark,t),n:mix(nTurn,nPark,t),heading:yaw,steering:0})),
  ]
  return inbound.reverse()
}
// Both cars reverse into their adjacent bays from opposite directions; the rear
// overhang makes the narrow frontage viable in the conservative swept-path test.
// The outward animation follows the same route forwards.
function doubleRoute(west:boolean):ParkingPose[] {
 const bay=doubleStalls[west?0:1], [s,n]=toStreet(doublePoint(bay.x+bay.width/2,2.75))
 const radius=4.2, roadN=-4.5, sign=west?1:-1, begin=s-sign*radius
 const turnN=roadN+radius, rear=n+rearOffset
 const steering=(west?1:-1)*Math.atan(car.wheelbase/radius)
 return [
   ...poses(24,t=>({s:mix(begin-sign*3,begin,t),n:roadN,heading:west?0:Math.PI,steering:0})),
   ...poses(90,t=>({s:begin+sign*radius*Math.sin(t*Math.PI/2),n:roadN+radius*(1-Math.cos(t*Math.PI/2)),heading:west?t*Math.PI/2:Math.PI-t*Math.PI/2,steering})),
   ...poses(45,t=>({s,n:mix(turnN,rear,t),heading:Math.PI/2,steering:0})),
 ].map(p=>({...p,heading:p.heading+Math.PI,steering:-p.steering})).reverse()
}
export const parkingPaths: Record<ParkingId,ParkingPose[]> = {parallel:doubleCarport?doubleRoute(false):parallelRoute(),carport:doubleCarport?doubleRoute(true):carportRoute()}
export function mapParkingPose(p:ParkingPose) {
  const c=Math.cos(p.heading), s=Math.sin(p.heading)
  const [x,z]=streetPoint(p.s+rearOffset*c,p.n+rearOffset*s)
  return {x,z,rotation:Math.atan2(streetTangent[0]*c+streetTangent[1]*s,streetTangent[1]*c-streetTangent[0]*s)}
}
export function parkingFootprint(p:ParkingPose):[number,number][] {
  const c=Math.cos(p.heading), s=Math.sin(p.heading), half=car.mirrorWidth/2
  const front=car.length-car.rearOverhang, rear=-car.rearOverhang
  return ([[rear,-half],[front,-half],[front,half],[rear,half]] as const).map(([a,b])=>[p.s+a*c-b*s,p.n+a*s+b*c])
}

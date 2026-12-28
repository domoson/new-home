vi.hoisted(()=>vi.stubGlobal('location',{search:'?carport=einzeln'}))
import * as THREE from 'three'
import { expect,test,vi } from 'vitest'
import { createCarParking } from './carParking'
import { mapParkingPose, parkingFootprint, parkingPaths } from './parkingPaths'
import type {ParkingId} from './parkingPaths'
import { eastParallelBay, eastParallelApron, e3DrivewayPolygon, parkingEntrance, streetPoint, toStreet } from './parking'
import { neighborhoodRoads, polylineZ } from './neighborhoodLayout'
import { gardenAreas } from './gardenAreas'

const ids=['carport','parallel'] as const
const sides=(p:[number,number][])=>p.map(([x,z],i)=>{const [a,b]=p[(i+1)%p.length];const l=Math.hypot(a-x,b-z);return [-(b-z)/l,(a-x)/l]})
function sep(a:[number,number][],b:[number,number][]) {
  return Math.max(...[...sides(a),...sides(b)].map(([x,y])=>{
    const A=a.map(([u,v])=>x*u+y*v),B=b.map(([u,v])=>x*u+y*v)
    return Math.max(Math.min(...A)-Math.max(...B),Math.min(...B)-Math.max(...A))
  }))
}
const withinPoly=(x:number,y:number,pts:[number,number][])=>pts.reduce((inside,[a,b],i)=>{
  const [c,d]=pts[(i+1)%pts.length]
  return (b>y)!==(d>y)&&x < (c-a)*(y-b)/(d-b)+a ? !inside:inside
},false)
const within=(x:number,y:number,r:typeof eastParallelBay|typeof eastParallelApron)=>x>=r.x-1e-7&&x<=r.x+r.width+1e-7&&y>=r.z-1e-7&&y<=r.z+r.depth+1e-7
test('both routes remain clear with the other car either parked or on the street',()=>{
  const driveway=e3DrivewayPolygon.map(toStreet)
  const road=neighborhoodRoads.find(r=>r.id==='an-der-roeth')!
  const north=road.north.map(p=>toStreet(p))
  const south=road.south.map(p=>toStreet(p))
  for(const id of ids){
    const path=parkingPaths[id], other=parkingPaths[id==='carport'?'parallel':'carport']
    for(const parked of [other[0],other.at(-1)!]) {
      const o=parkingFootprint(parked)
      expect(Math.min(...path.map(p=>sep(parkingFootprint(p),o)))).toBeGreaterThan(.18)
    }
    const streetEnd=parkingFootprint(path.at(-1)!)
    for(const [x,n] of streetEnd){
      expect(n).toBeLessThan(polylineZ(north,x)-1.0)
      expect(n).toBeGreaterThan(polylineZ(south,x)+1.08)
    }
    // Approximate open side; sample the entire conservative body/mirror rectangle.
    for(const pose of path.filter((_,i)=>i%3===0)) {
      const f=parkingFootprint(pose)
      for(let j=0;j<20;j++) for(let k=0;k<8;k++){
        const a=j/19,b=k/7
        const u=f[0][0]+a*(f[1][0]-f[0][0])+b*(f[3][0]-f[0][0]), v=f[0][1]+a*(f[1][1]-f[0][1])+b*(f[3][1]-f[0][1])
        if(v>=0 && v<.06)expect(parkingEntrance(streetPoint(u,0)[0])).toBe(true)
        if(id==='parallel'&&v>.00001)expect(within(u,v,eastParallelBay)||within(u,v,eastParallelApron)||withinPoly(u,v,driveway)).toBe(true)
      }
    }
  }
  expect(gardenAreas.find(z=>z.id==='south')!.net).toBeCloseTo(66.56,1)
})

test('child hit, reverse in place, reduced motion and a shared-driveway queue',()=>{
  const carport=new THREE.Group(),parallel=new THREE.Group(),child=new THREE.Group()
  parallel.add(child)
  const model=createCarParking({carport,parallel})
  const pose=(id:ParkingId,out=false)=>mapParkingPose(out?parkingPaths[id].at(-1)!:parkingPaths[id][0])
  const isAt=(o:THREE.Object3D,id:ParkingId,out=false)=>{
    expect(o.position.x).toBeCloseTo(pose(id,out).x,8)
    expect(o.position.z).toBeCloseTo(pose(id,out).z,8)
  }
  isAt(carport,'carport')
  isAt(parallel,'parallel')
  expect(model.activate(new THREE.Group())).toBe(false)
  expect(model.activate(child)).toBe(true)
  model.update(.1)
  const moving=parallel.position.clone()
  model.activate(child);expect(parallel.position.equals(moving)).toBe(true)
  model.update(0,true);isAt(parallel,'parallel')
  model.activate(child);model.activateId('carport')
  model.update(0,true);isAt(parallel,'parallel',true);isAt(carport,'carport')
  model.update(0,true);isAt(carport,'carport',true)
  expect(model.update(.1)).toBe(false)
  model.activateId('parallel')
  for(let f=0;f<1200;f++)model.update(1/60)
  isAt(parallel,'parallel');isAt(carport,'carport',true)
})

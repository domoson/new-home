import { expect, test } from 'vitest'
import { doubleCarport, doubleStudy } from './doubleStudy'
import { boundaryDistance, siteHouseEnvelope, polygonArea, siteParcels } from './context'
import { doubleSharedPassage, doubleRearOpening, doubleHousePath, doubleHousePlates, doublePoint, doublePosts, doubleRoof, doubleScreens, doubleStalls, doubleStorageCabinet, eastBikeRacks, eastBins, straightPathStart, straightPathEnd, straightPathPoint, eastBinAccessOutline, rectCorners, siteParking, toStreet, streetPoint, parkingEntrance } from './parking'
import { doubleStudyBalance } from './gardenAreas'
import {makeFloor} from './model'
import {neighborhoodRoads,polylineZ} from './neighborhoodLayout'
import {parkingPaths,parkingFootprint} from './parkingPaths'

const within=(point:[number,number],r:{x:number,z:number,width:number,depth:number})=> point[0]>=r.x-1e-8&&point[0]<=r.x+r.width+1e-8&&point[1]>=r.z-1e-8&&point[1]<=r.z+r.depth+1e-8

test('Default exterior keeps E3.1 north-east entry and two independently reachable stalls',()=>{
 expect(doubleCarport).toBe(true);expect(doubleStudy).toBe(false)
 const entry=makeFloor('EG').walls.find(w=>w.id==='east')!.openings.find(o=>o.id==='entrance')!
 expect(entry.start).toBeLessThan(2)
 expect(doubleRoof.width*doubleRoof.depth).toBeCloseTo(28.6)
 const east=siteParking[0]
 expect(east.covered).toEqual(doubleStalls[0]);expect(east.open).toEqual(doubleStalls[1])
 for(const p of rectCorners(doubleRoof).map(([x,z])=>doublePoint(x,z))){
   expect(boundaryDistance(p,2)).toBeGreaterThanOrEqual(.5-1e-8)
   expect(boundaryDistance(p,1)).toBeGreaterThanOrEqual(0)
 }
 expect(Math.min(...rectCorners(doubleRoof).map(([x,z])=>boundaryDistance(doublePoint(x,z),2)))).toBeCloseTo(.5)
 expect(doubleSharedPassage.width).toBe(1.1)
 expect(doubleSharedPassage.x).toBe(doubleStalls[1].x)
 expect(doubleStalls[0].x+doubleStalls[0].width).toBeCloseTo(doubleStalls[1].x)
 expect(doubleRearOpening.to-doubleRearOpening.from).toBeCloseTo(1.8)
 expect(doubleScreens.find(s=>s.id==='double-back-west')!.span+.20).toBeCloseTo(doubleRearOpening.from)
 expect(doubleScreens.find(s=>s.id==='double-back-east')!.x).toBe(doubleRearOpening.to)
 for(const line of doubleScreens.filter(s=>s.axis==='z'))expect(doubleRoof.depth-line.z-line.span).toBeGreaterThanOrEqual(2.5)
 for(const stall of doubleStalls){expect(stall.width).toBe(2.4);expect(stall.depth).toBe(5);expect(parkingEntrance(doublePoint(stall.x+stall.width/2,6)[0])).toBe(true)}
 for(const post of doublePosts)for(const stall of doubleStalls)expect(post.x+post.width<=stall.x||post.x>=stall.x+stall.width).toBe(true)
 for(const r of [eastBins,east.binAccess])for(const p of rectCorners(r).map(([x,z])=>east.binPoint(x,z))) expect(boundaryDistance(p,1)).toBeGreaterThanOrEqual(0)
 for(const bike of eastBikeRacks){expect(bike.x-.325).toBeGreaterThan(doubleSharedPassage.x+doubleSharedPassage.width);expect(bike.x+.325).toBeLessThan(doubleRoof.width-.15)}
 expect(doubleStorageCabinet.z).toBeGreaterThan(Math.max(...eastBikeRacks.map(b=>b.z+b.wheelbase+b.radius)))
 expect(doubleStorageCabinet.x).toBeGreaterThan(doubleSharedPassage.x+doubleSharedPassage.width)
 expect(doubleStorageCabinet.x+doubleStorageCabinet.width).toBeLessThan(doubleRoof.width-.15)
 for(const id of ['carport','parallel'] as const){
  expect(Math.sin(parkingPaths[id][0].heading)).toBeCloseTo(-1)
  const parked=parkingFootprint(parkingPaths[id][0]).map(([s,n])=>[s-toStreet(doublePoint(0,0))[0],6-n] as [number,number])
  expect(parked.every(p=>within(p,doubleStalls[id==='carport'?0:1]))).toBe(true)
 }
})
test('Stepping plates remain on the property, and alternative area counts only slabs',()=>{
 expect(doubleHousePlates.length).toBeGreaterThan(15)
 const dx=straightPathStart[0]-straightPathEnd[0],dz=straightPathStart[1]-straightPathEnd[1]
 for(const plate of doubleHousePlates){const x=plate.reduce((s,p)=>s+p[0],0)/4,z=plate.reduce((s,p)=>s+p[1],0)/4;expect((x-straightPathEnd[0])*dz-(z-straightPathEnd[1])*dx).toBeCloseTo(0,8)}
 const [northWest,northEast]=eastBinAccessOutline;expect(northEast[0]-northWest[0]).toBeGreaterThanOrEqual(1-1e-8);expect(eastBins.x).toBeCloseTo(northEast[0]);expect(straightPathPoint(0,0)).toEqual(straightPathStart)
 const house=siteHouseEnvelope()
 for(const plate of doubleHousePlates){expect(polygonArea(plate)).toBeCloseTo(.8*.35);for(const p of plate){expect(p[0]).toBeGreaterThan(house.width);expect(boundaryDistance(p,1)).toBeGreaterThan(0)}}
 expect(doubleHousePath.some(p=>p[1]<2.2)).toBe(true)
 expect(doubleHousePath.every(p=>p[0]>house.width)).toBe(true)
 const balance=doubleStudyBalance();expect(balance.full).toBeGreaterThan(balance.platesOnly);expect(balance.plateRatio).toBeLessThan(balance.ratio)
 expect(balance.full).toBeLessThan(polygonArea(siteParcels.east))
 console.log('GRZ',balance,'recess',doubleStudyBalance(true),'plates',doubleHousePlates.length)
})

function separation(a:[number,number][],b:[number,number][]){
 const normals=(p:[number,number][])=>p.map(([x,z],i)=>{const [u,v]=p[(i+1)%p.length];const h=Math.hypot(u-x,v-z);return [-(v-z)/h,(u-x)/h]})
 return Math.max(...[...normals(a),...normals(b)].map(([x,z])=>{
  const aa=a.map(([u,v])=>x*u+z*v),bb=b.map(([u,v])=>x*u+z*v)
  return Math.max(Math.min(...aa)-Math.max(...bb),Math.min(...bb)-Math.max(...aa))
 }))
}
test('Both illustrated routes clear the other vehicle and carport structure; frontage crossing stays within apron',()=>{
 const road=neighborhoodRoads.find(r=>r.id==='an-der-roeth')!
 const north=road.north.map(p=>toStreet(p)),south=road.south.map(p=>toStreet(p))
 const posts=doublePosts.map(r=>rectCorners(r).map(([x,z])=>toStreet(doublePoint(x,z))))
 const screens=doubleScreens.map(r=>rectCorners({x:r.x,z:r.z,width:r.axis==='x'?r.span:.072,depth:r.axis==='z'?r.span:.072}).map(([x,z])=>toStreet(doublePoint(x,z))))
 for(const id of ['carport','parallel'] as const){
  const path=parkingPaths[id],other=parkingPaths[id==='carport'?'parallel':'carport']
  for(const parked of [other[0],other.at(-1)!]){
    const min=Math.min(...path.map(p=>separation(parkingFootprint(p),parkingFootprint(parked))))
    console.log(id,'other min',min);expect(min).toBeGreaterThan(.18)
  }
  for(const obstacle of [...posts,...screens]){
    const min=Math.min(...path.map(p=>separation(parkingFootprint(p),obstacle)))
    if(min<.015)console.log(id,'obstacle',obstacle,min)
    expect(min).toBeGreaterThan(.005)
  }
  for(const [x,n] of parkingFootprint(path.at(-1)!)){
   expect(n).toBeLessThan(polylineZ(north,x)-1)
   expect(n).toBeGreaterThan(polylineZ(south,x)+1.08)
  }
  for(const pose of path.filter((_,i)=>i%3===0)){
   const f=parkingFootprint(pose)
   for(let j=0;j<20;j++)for(let k=0;k<8;k++){
    const a=j/19,b=k/7,u=f[0][0]+a*(f[1][0]-f[0][0])+b*(f[3][0]-f[0][0]),v=f[0][1]+a*(f[1][1]-f[0][1])+b*(f[3][1]-f[0][1])
    if(v>=0&&v<.06)expect(parkingEntrance(streetPoint(u,0)[0])).toBe(true)
   }
  }
 }
})

test('shared right bay has a continuous 1.10 m route and 1.80 m rear opening in the actual 3D scene',async()=>{
 const THREE=await import('three')
 const {buildScene}=await import('./scene')
 if(!('document' in globalThis)){
   const gradient={addColorStop(){}}
   const context=new Proxy({},{
     get:(_target,prop)=>prop==='createLinearGradient'||prop==='createRadialGradient'?()=>gradient:
       prop==='createImageData'?(width:number,height:number)=>({data:new Uint8ClampedArray(width*height*4)}):
       prop==='getImageData'?()=>({data:new Uint8ClampedArray(4)}):()=>{},
   })
   Object.assign(globalThis,{document:{createElement:()=>({width:0,height:0,getContext:()=>context})}})
 }
 const model=buildScene('EG',true,true,true,false,true)
 try{
   const group=model.group.getObjectByName('carport-east')!
   expect(group).toBeTruthy()
   expect(model.group.getObjectByName('double-through-aisle')).toBeUndefined()
   expect(group.getObjectByName('carport-bicycle-detail')).toBeTruthy()
   const rearW=group.getObjectByName('carport-lamellen-double-back-west') as import('three').InstancedMesh
   const rearE=group.getObjectByName('carport-lamellen-double-back-east') as import('three').InstancedMesh
   const bounds=(o:import('three').InstancedMesh)=>{
     o.computeBoundingBox();return o.boundingBox!
   }
   expect(bounds(rearE).min.x-bounds(rearW).max.x).toBeGreaterThanOrEqual(1.80-1e-6)
   const cabinet=group.getObjectByName('carport-removable-storage') as import('three').Mesh
   cabinet.geometry.computeBoundingBox()
   expect(cabinet.position.x+cabinet.geometry.boundingBox!.min.x).toBeGreaterThan(doubleSharedPassage.x+doubleSharedPassage.width)
   const deck=group.getObjectByName('carport-timber-deck') as import('three').Mesh
   deck.geometry.computeBoundingBox()
   expect(deck.geometry.boundingBox!.getSize(new THREE.Vector3()).x).toBeCloseTo(doubleRoof.width-.062)
 }finally{
   model.group.traverse(o=>{
     if(o instanceof THREE.Mesh)o.geometry.dispose()
   })
 }
})

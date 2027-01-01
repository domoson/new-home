import {expect,test,vi} from 'vitest'
import * as T from 'three'
import {raffstores} from '../raffstore'
import {createRaffstore} from '../raffstoreScene'
import {shadeTransmission} from './probes'
test.each(['','sitznische2'])('closed real EG Raffstores cover aperture interior at high and low solar incidence: %s',async variant=>{
vi.stubGlobal('location',{search:'?variante='+variant});vi.resetModules()
const {makeFloor}=await import('../model'),{initialSettings,sunPosition}=await import('../context')
try{
const s=initialSettings,floor=makeFloor('EG','east',s.windows,s.entryRecess,s.bathPlan,s.galleryPlan),mat=new T.MeshStandardMaterial(),results=[]
for(const blind of raffstores(floor).filter(b=>b.kind==='raffstore')){
 const rendered=createRaffstore(blind,0,mat,mat);rendered.set(1,75)
 const n=blind.axis==='x'?new T.Vector3(0,0,1):new T.Vector3(1,0,0),across=blind.axis==='x'?new T.Vector3(1,0,0):new T.Vector3(0,0,1)
 const solar=sunPosition(13.5,'summer'),sun=new T.Vector3(-Math.sin(solar.azimuth)*Math.cos(solar.altitude),Math.sin(solar.altitude),Math.cos(solar.azimuth)*Math.cos(solar.altitude)).normalize()
 for(const direction of [n.clone().add(new T.Vector3(0,.15,0)).normalize(),n.clone().add(new T.Vector3(0,2,0)).normalize(),sun]){
  if(n.dot(direction)<.001)continue
  let center=0,count=0,edge=0,edgeCount=0
  for(let u=.005;u<blind.width;u+=.035)for(let y=.005;y<blind.height;y+=.035){
   const point=new T.Vector3(blind.x,blind.sill,blind.z).addScaledVector(across,u).add(new T.Vector3(0,y,0))
   // Start a short distance along the incident ray toward the room, casting
   // through the intended closure point independent of the window's reveal.
   const ray=new T.Raycaster(point.clone().addScaledVector(direction,-.12),direction,0,.24)
   const blocked=ray.intersectObject(rendered.group,true).some(hit=>hit.object.visible)
   if(u>.08&&u<blind.width-.08&&y>.09&&y<blind.height-.09){count++;if(!blocked)center++}else{edgeCount++;if(!blocked)edge++}
  }
  results.push({id:blind.id,dir:direction.toArray(),center,count,edge,edgeCount,transmission:shadeTransmission({id:blind.id,shade:'raffstore',v:.5,normal:n.toArray()} as Parameters<typeof shadeTransmission>[0],{extension:1,tilt:75},direction)})
  expect(center,blind.id+' center gap').toBe(0)
  expect(edge/(count+edgeCount)).toBeLessThan(.035)
  expect(results.at(-1)!.transmission).toBeCloseTo(.025)
 }
 rendered.dispose();rendered.group.traverse(o=>{if(o instanceof T.Mesh)o.geometry.dispose()})
}
mat.dispose()
expect(results.length).toBeGreaterThanOrEqual(10)
}finally{vi.unstubAllGlobals()}
},60000)

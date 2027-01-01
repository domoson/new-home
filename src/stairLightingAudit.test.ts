import { expect,test,vi } from 'vitest'
import * as THREE from 'three'
import { createIndirectLighting,revealLightingWeight } from './indirectLighting'
import { roomDaylight } from './roomDaylight'
import { makeFloor,house,roofInnerElevation,roofOuterElevation,stair } from './model'
import { initialSettings as s } from './context'

const floors=['EG','OG','DG'] as const
const at=(floor:typeof floors[number])=>roomDaylight(floor,'east',s.windows,s.bathPlan,true,s.galleryPlan)

test('unwindowed attic hall borrows from the open stairwell, even with both bedroom doors closed',()=>{
 const hall=at('DG').find(d=>d.id==='DG-hall')!,up=at('DG').find(d=>d.id==='DG-stairs')!
 expect(hall.glazing).toBe(0);expect(hall.strength).toBeGreaterThan(.30)
 expect(hall.strength).toBeLessThan(.60);expect(hall.strength).toEqual(up.strength);expect(hall.center.equals(up.center)).toBe(true)
 const rig=createIndirectLighting([...floors],[],new THREE.Matrix4(),'east',s.windows,s.bathPlan,true,s.galleryPlan)
 const original=rig.uniforms.roomDaylightSources.value.map(v=>v.clone())
 rig.setOpening('DG-child-north',1)
 const open=rig.volumes.find(v=>v.id==='DG-hall')!
 expect(open.daylight.strength).toBeGreaterThan(hall.strength)
 expect(rig.volumes.find(v=>v.id==='DG-stairs')!.daylight.strength).toEqual(open.daylight.strength)
 expect(rig.volumes.filter(v=>v.id.startsWith('DG-child')).every(v=>v.daylight.glazing>0)).toBe(true)
 rig.setOpening('DG-child-north',0)
 expect(rig.uniforms.roomDaylightSources.value).toEqual(original)
 // The ground floor's enclosed utility room isn't lit until the door opens.
 const tech=rig.volumes.find(v=>v.id==='EG-tech')!
 expect(tech.daylight.strength).toBe(0);rig.setOpening('EG-tech',1);expect(tech.daylight.strength).toBeGreaterThan(0)
 rig.setOpening('EG-tech',0);expect(tech.daylight.strength).toBe(0)
})

test('DG pendant illuminates the entire connected landing at night, without any light leaking to closed rooms or exterior',()=>{
 const rig=createIndirectLighting([...floors],[],new THREE.Matrix4(),'east',s.windows,s.bathPlan,true,s.galleryPlan)
 const off=rig.uniforms.roomLampSources.value.map(v=>v.clone())
 const restore=rig.beginPhotoLamps([{floor:'DG',room:'hall',x:3.17,y:8.25,z:4.94,lumens:960}])
 const lit=rig.volumes.map((v,i)=>({id:v.id,source:rig.uniforms.roomLampSources.value[i]}))
 const field=lit.find(v=>v.id==='DG-hall')!.source
 expect(field.w).toBeGreaterThan(.6);expect(field.w).toBeLessThan(2.4)
 for(const v of lit)expect(v.source.w).toBe(['DG-hall','DG-stairs'].includes(v.id)?field.w:0)
 expect(rig.volumes.some(v=>rig.contains(v,new THREE.Vector3(2,roofOuterElevation(4),4)))).toBe(false)
 restore();expect(rig.uniforms.roomLampSources.value).toEqual(off)
})

test.each(['','sitznische','sitznische2','architekt','architekt2'])('complete daylight field audit for all rooms and stairs in %s',async variant=>{
 vi.stubGlobal('location',{search:'?variante='+variant});vi.resetModules()
 try{
  const {createIndirectLighting}=await import('./indirectLighting'),{roomDaylight,stairLanding}=await import('./roomDaylight'),{makeFloor,elevations,roofInnerElevation}=await import('./model'),{initialSettings:s}=await import('./context')
  const rig=createIndirectLighting(['EG','OG','DG'],[],new THREE.Matrix4(),'east',s.windows,s.bathPlan,true,s.galleryPlan)
  for(const id of ['EG','OG','DG'] as const){
    const floor=makeFloor(id,'east',s.windows,true,s.bathPlan,s.galleryPlan)
    const daylight=roomDaylight(id,'east',s.windows,s.bathPlan,true,s.galleryPlan)
    const landing=stairLanding(floor)!
    const stairSource=daylight.find(d=>d.id===id+'-stairs')!
    const hallSource=daylight.find(d=>d.id===id+'-'+landing.id)!
    expect(Number.isFinite(stairSource.strength)).toBe(true)
    {
      expect(stairSource.strength).toBeGreaterThan(.20)
      expect(stairSource.strength).toEqual(hallSource.strength)
      expect(stairSource.center.equals(hallSource.center)).toBe(true)
    }
    // Sample the floor, eye-level and actual ceiling of each room (including
    // under both slopes), not just the centre of one bounding box.
    for(const room of floor.rooms)for(const p of room.parts)for(const a of [.05,.5,.95])for(const b of [.05,.5,.95]){
      const x=p.x+p.width*a,z=p.z+p.depth*b
      const ceiling=id==='DG'?roofInnerElevation(z):elevations[id]+floor.height
      for(const y of [elevations[id]+.003,Math.min(elevations[id]+1.6,ceiling-.002),ceiling-.002]){
        const v=rig.volumes.filter(v=>v.id===id+'-'+room.id)
        expect(v.some(v=>rig.contains(v,new THREE.Vector3(x,y,z))),[variant,id,room.id,x,y,z].join(' ')).toBe(true)
      }
    }
  }
 }finally{vi.unstubAllGlobals()}
},30000)

test('narrow room-facing plaster returns can fill a partition gap but exterior material cannot',()=>{
 const plaster=new THREE.MeshStandardMaterial(),outside=new THREE.MeshStandardMaterial()
 const rig=createIndirectLighting([...floors],[plaster,outside],new THREE.Matrix4(),'east',s.windows,s.bathPlan,true,s.galleryPlan,new Set([outside]),new Set(),new Set(),new Set(),new Set([plaster]))
 const shader={uniforms:{},vertexShader:'#include <project_vertex>',fragmentShader:'#include <lights_fragment_end>'}
 plaster.onBeforeCompile(shader as never,{} as THREE.WebGLRenderer)
 expect(shader.fragmentShader).toContain('if(roomCoverage<.5)')
 expect(shader.fragmentShader).toContain('revealRecess.x*revealRecess.y')
 expect(outside.customProgramCacheKey()).not.toContain('reveal')
 expect(rig.volumes.some(v=>rig.contains(v,new THREE.Vector3(house.east+.30,4,4)))).toBe(false)
 expect(rig.volumes.some(v=>rig.contains(v,new THREE.Vector3(stair.x,roofInnerElevation(5)+.1,5)))).toBe(false)
})

test('all interior door heads and trim own a light sample at their real centre, including DG and stair thresholds',()=>{
 const rig=createIndirectLighting([...floors],[],new THREE.Matrix4(),'east',s.windows,s.bathPlan,true,s.galleryPlan)
 let checked=0,formerlyMissed=0
 for(const id of floors){
  const floor=makeFloor(id,'east',s.windows,true,s.bathPlan,s.galleryPlan)
  for(const w of floor.walls)for(const o of w.openings){
   if(o.kind!=='door'||['entrance','service','terrace'].includes(o.id)||w.id.startsWith('entry-recess'))continue
   const x=w.x+(w.axis==='x'?o.start+o.width/2:w.width/2),z=w.z+(w.axis==='z'?o.start+o.width/2:w.depth/2)
   const p=new THREE.Vector3(x,floor.elevation+o.height-.001,z)
   const volumes=rig.volumes.filter(v=>v.floor===id)
   if(!volumes.some(v=>rig.contains(v,p)))formerlyMissed++
   expect(Math.max(...volumes.map(v=>revealLightingWeight(p,v,floor.entryRecess))),id+' '+o.id).toBeGreaterThan(.80)
   checked++
  }
 }
 expect(checked).toBeGreaterThanOrEqual(8);expect(formerlyMissed).toBeGreaterThanOrEqual(6)
 for(const v of rig.volumes){
  expect(revealLightingWeight(new THREE.Vector3(house.east+.1,4,4),v)).toBe(0)
  expect(revealLightingWeight(new THREE.Vector3(2,roofOuterElevation(4),4),v)).toBe(0)
 }
})

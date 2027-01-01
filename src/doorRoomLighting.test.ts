import {beforeAll,expect,test,vi} from 'vitest'
import * as THREE from 'three'
import {buildScene} from './scene'
import {createIndirectLighting,doorLightingSample} from './indirectLighting'
import {housePlacement} from './model'
import {initialSettings} from './context'
import {photoRig} from './photoScene'

beforeAll(()=>{
 const grad={addColorStop(){}}
 const context=new Proxy({}, {get:(_,p)=>p==='createLinearGradient'||p==='createRadialGradient'?()=>grad:p==='createImageData'?(w:number,h:number)=>({data:new Uint8ClampedArray(w*h*4)}):p==='getImageData'?()=>({data:new Uint8ClampedArray(4)}):()=>{}})
 vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>context})})
})

test('closed and open interior door faces in actual EG/OG/DG sample their adjacent rooms without changing finishes',()=>{
 const s=initialSettings,model=buildScene('DG',true,true,true,false,true,{east:false},{east:s.windows,bathPlan:s.bathPlan,galleryPlan:s.galleryPlan},'shell',true)
 const room=createIndirectLighting(['EG','OG','DG'],[],new THREE.Matrix4(),'east',s.windows,s.bathPlan,true,s.galleryPlan),fixtures=photoRig(null,true)
 const checked=new Set<string>(),oldMiss=new Set<string>(),litDoorFaces=new Set<string>()
 const offset=new THREE.Vector3(housePlacement.x,0,housePlacement.z)
 try {
  const restore=room.beginPhotoLamps(fixtures.previewLamps(-.5,'on'))
  for(const d of model.doors){
   if(d.kind!=='door'||Array.isArray(d.object.material)||!(d.object.material instanceof THREE.MeshStandardMaterial)||d.object.material.color.getHexString()!=='ffffff')continue
   checked.add(d.id)
   expect(d.object.material.customProgramCacheKey()).toContain('door-face')
   for(const amount of [0,.5,1]){
    expect(model.setOpening(d.id,amount)).toBe(true);model.group.updateMatrixWorld(true)
    d.object.geometry.computeBoundingBox();const b=d.object.geometry.boundingBox!
    for(const sign of [-1,1]){
     const n=new THREE.Vector3(0,0,sign).transformDirection(d.object.matrixWorld)
     const p=new THREE.Vector3((b.min.x+b.max.x)/2,(b.min.y+b.max.y)/2,sign===1?b.max.z:b.min.z).applyMatrix4(d.object.matrixWorld).sub(offset)
     const direct=room.volumes.filter(v=>room.contains(v,p))
     const side=room.volumes.filter(v=>room.contains(v,doorLightingSample(p,n)))
     if(amount===0&&direct.length===0)oldMiss.add(d.id)
     expect(direct.length+side.length,`${d.id} ${amount} ${sign}`).toBeGreaterThan(0)
     if(amount===0&&[...direct,...side].some(v=>room.uniforms.roomLampSources.value[room.volumes.indexOf(v)].w>0))litDoorFaces.add(d.id)
     if(amount===0){
      const ray=new THREE.Raycaster(p.clone().add(offset).addScaledVector(n,.28),n.clone().negate(),0,.5)
      expect(ray.intersectObject(d.object).length).toBeGreaterThan(0)
     }
    }
   }
   model.setOpening(d.id,0)
  }
  restore()
  expect(checked.size).toBeGreaterThan(6);expect(oldMiss.size).toBeGreaterThan(3)
  expect([...checked].some(id=>id.startsWith('DG-'))).toBe(true)
  expect([...oldMiss].some(id=>id.startsWith('DG-'))).toBe(true)
  expect([...litDoorFaces].some(id=>id.startsWith('DG-'))).toBe(true)
  const door=model.doors.find(d=>checked.has(d.id))!.object.material as THREE.MeshStandardMaterial
  const shader={uniforms:{},vertexShader:'#include <project_vertex>',fragmentShader:'#include <lights_fragment_end>'}
  door.onBeforeCompile(shader as never,{} as THREE.WebGLRenderer)
  expect(shader.fragmentShader).toContain('doorInside.x*doorInside.y*doorInside.z')
  expect(shader.fragmentShader).toContain('mat3(bounceCoordinates)*inverseTransformDirection(normal,viewMatrix)')
  model.setFinish('interiorDoor','#dfd6c2');expect(door.color.getHexString()).toBe('dfd6c2')
  model.setFinish('interiorDoor','#ffffff');expect(door.color.getHexString()).toBe('ffffff')
  const outer=model.group.getObjectByName('EG-wall-west') as THREE.Mesh
  expect((outer.material as THREE.Material[])[1].customProgramCacheKey()).not.toContain('door-face')
 }finally{fixtures.dispose();model.dispose()}
},30000)

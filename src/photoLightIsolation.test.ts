import {beforeAll,expect,test,vi} from 'vitest'
import * as THREE from 'three'
import {createIndirectLighting} from './indirectLighting'
import {drawClippedPhotoPreview} from './beautyLighting'
import {photoRig,photoScene} from './photoScene'
import {buildScene} from './scene'
import {housePlacement,house} from './model'
import {initialSettings} from './context'

beforeAll(()=>{
 const grad={addColorStop(){}}
 const context=new Proxy({}, {get:(_,p)=>p==='createLinearGradient'||p==='createRadialGradient'?()=>grad:p==='createImageData'?(w:number,h:number)=>({data:new Uint8ClampedArray(w*h*4)}):p==='getImageData'?()=>({data:new Uint8ClampedArray(4)}):()=>{}})
 vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>context})})
})

test('moving photographic preview uses wall-clipped room lighting, never unshadowed moving lights; restores standard global fill',()=>{
 const room=createIndirectLighting(['EG','OG','DG'],[]),rig=photoRig(null,true)
 const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(),sun=new THREE.DirectionalLight(),sky=new THREE.DirectionalLight(),ambient=new THREE.HemisphereLight(),globalFill=new THREE.Group()
 scene.add(rig.preview,sun,sky,ambient,globalFill);sun.position.y=-20
 room.setPreviewFill(.85);room.setDaylight(0)
 const render=vi.fn(),renderer={render,toneMapping:THREE.ACESFilmicToneMapping,toneMappingExposure:1.2} as unknown as THREE.WebGLRenderer
 const seen:number[][][]=[]
 render.mockImplementation(()=>{
  expect(room.uniforms.previewFill.value).toBe(0)
  expect(room.uniforms.photoLampMode.value).toBe(1)
  seen.push(room.uniforms.roomLampSources.value.map(v=>v.toArray()))
  expect(scene.children.filter(o=>o instanceof THREE.PointLight)).toHaveLength(0)
  expect(rig.preview.children.filter(o=>o instanceof THREE.PointLight)).toHaveLength(0)
 })
 const lighting={sun,sky,ambient,globalFill,beginPhotoLamps:room.beginPhotoLamps,setDaylight:room.setDaylight,normalDaylight:()=>0,setPreviewFill:room.setPreviewFill,normalPreviewFill:()=>.85}
 try {
  for(const [x,y,z] of [[2,1.7,8],[4,1.7,9],[7,1.7,12],[-3,1.7,11],[3,4.7,4]]){
   camera.position.set(x+housePlacement.x,y,z+housePlacement.z)
   drawClippedPhotoPreview(renderer,scene,camera,lighting,rig.previewLamps(-.5,'auto'),0)
   expect(room.uniforms.previewFill.value).toBe(.85);expect(room.uniforms.photoLampMode.value).toBe(0)
   expect(renderer.toneMappingExposure).toBe(1.2)
  }
  expect(seen[0].some(v=>v[3]>0)).toBe(true)
  for(const frame of seen)expect(frame).toEqual(seen[0])
  drawClippedPhotoPreview(renderer,scene,camera,lighting,rig.previewLamps(-.5,'off'),0)
  expect(seen.at(-1)!.every(v=>v[3]===0)).toBe(true)
 }finally{rig.dispose()}
})

test('standard global field and artificial fixture field never hit exterior shell or party-wall outside surfaces',()=>{
 const s=initialSettings,model=buildScene('EG',true,true,true,false,true,{east:false},{east:s.windows,bathPlan:s.bathPlan,galleryPlan:s.galleryPlan},'shell',true)
 try {
  const shell=model.group.getObjectByName('house-west-shell')!
  expect(shell).toBeDefined()
  shell.traverse(o=>{if(o instanceof THREE.Mesh)for(const m of Array.isArray(o.material)?o.material:[o.material])expect(m.customProgramCacheKey()).not.toContain('room-bounce')})
  const party=model.group.getObjectByName('EG-wall-west') as THREE.Mesh
  expect(party).toBeDefined()
  const p=party.material as THREE.MeshStandardMaterial[]
  expect(p[1].customProgramCacheKey()).not.toContain('room-bounce')
  expect(p[0].customProgramCacheKey()).toContain('room-bounce')
  const shader={uniforms:{},vertexShader:'#include <project_vertex>',fragmentShader:'#include <lights_fragment_end>'}
  p[0].onBeforeCompile(shader as never,{} as THREE.WebGLRenderer)
  model.setPreviewFill(.85)
  const uniforms=shader.uniforms as Record<string,{value:any}>
  expect(uniforms.previewFill.value).toBe(.85)
  expect(shader.fragmentShader).toContain('roomCoverage=max(roomCoverage,volumeMask)')
  expect(shader.fragmentShader).toContain('roomCoverage * previewFill')
  const rig=createIndirectLighting(['EG','OG','DG'],[],new THREE.Matrix4(),'east',s.windows,s.bathPlan,true,s.galleryPlan)
  // Representative surfaces along the opaque party wall and outside the
  // south facade, as seen from the neighbor side. None is a room volume.
  for(const point of [new THREE.Vector3(-.02,1.5,9),new THREE.Vector3(-.02,4.7,9),new THREE.Vector3(.08,7.3,4),new THREE.Vector3(2,1.6,house.depth+.02),new THREE.Vector3(2,4.7,house.depth+.02)])
   expect(rig.volumes.some(v=>rig.contains(v,point))).toBe(false)
  expect(rig.volumes.some(v=>rig.contains(v,new THREE.Vector3(.35,1.2,9)))).toBe(true)
 }finally{model.dispose()}
})

test('true traced scene retains physical lights, opaque wall occlusion and transmissive glazing rather than hiding light exit',()=>{
 const rig=photoRig('EG',true),camera=new THREE.PerspectiveCamera(),root=new THREE.Group()
 const wallMaterial=new THREE.MeshStandardMaterial(),glassMaterial=new THREE.MeshBasicMaterial({transparent:true,opacity:.055})
 const wall=new THREE.Mesh(new THREE.BoxGeometry(.35,2.6,2),wallMaterial);wall.position.set(0,1.3,1)
 const window=new THREE.Mesh(new THREE.BoxGeometry(.03,1.4,1),glassMaterial);window.position.set(0,1.3,3);window.userData.glazing=true
 root.add(wall,window);root.updateMatrixWorld(true)
 rig.update(-.5,'on',camera,null)
 const snapshot=photoScene([root],rig)
 try {
  expect(rig.lamps.every(l=>l.light.visible&&l.light.intensity>0)).toBe(true)
  expect(rig.lamps.every(l=>snapshot.scene.children.includes(l.light))).toBe(true)
  expect(rig.preview.children.some(o=>o instanceof THREE.PointLight)).toBe(false)
  const meshes=snapshot.scene.children.filter(c=>c instanceof THREE.Mesh) as THREE.Mesh[]
  const converted=meshes.find(m=>m.material instanceof THREE.MeshPhysicalMaterial)!
  expect((converted.material as THREE.MeshPhysicalMaterial).transmission).toBe(1)
  expect((converted.material as THREE.MeshPhysicalMaterial).transparent).toBe(false)
  expect(meshes.some(m=>m.material===wallMaterial)).toBe(true)
  snapshot.scene.updateMatrixWorld(true)
  const hit=new THREE.Raycaster(new THREE.Vector3(1,1.3,1),new THREE.Vector3(-1,0,0),0,2).intersectObjects(meshes)
  expect(hit[0].object).toBe(meshes.find(m=>m.material===wallMaterial))
  const throughWindow=new THREE.Raycaster(new THREE.Vector3(1,1.3,3),new THREE.Vector3(-1,0,0),0,2).intersectObjects(meshes)
  expect(throughWindow[0].object).toBe(converted)
 }finally{snapshot.dispose();rig.dispose();wall.geometry.dispose();window.geometry.dispose();wallMaterial.dispose();glassMaterial.dispose()}
})

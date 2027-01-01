import { expect,test,vi } from 'vitest'
import * as THREE from 'three'
import { createIndirectLighting, type PhotoLamp } from './indirectLighting'
import { createRasterStudio } from './rasterPhoto'
import { makeFloor,housePlacement,elevations } from './model'
import { createFixtureModels } from './fixtureModels'

const floors=['EG','OG','DG'] as const
const night = (rig:ReturnType<typeof createIndirectLighting>) => rig.uniforms.roomLampSources.value.map(v=>v.toArray())

test('room light field aggregates each real fixture, respects on/off, and restores preview',()=>{
 const wall=new THREE.MeshStandardMaterial(),rig=createIndirectLighting([...floors],[wall]); const fixtures=createFixtureModels([...floors],true)
 try {
  const lamps:PhotoLamp[]=fixtures.models.map(m=>({floor:m.spec.floor as PhotoLamp['floor'],room:m.spec.room,x:m.position.x,y:m.position.y,z:m.position.z,lumens:m.spec.lumens*m.spec.evening}))
  const start=night(rig),restore=rig.beginPhotoLamps(lamps)
  const lit=night(rig)
  const count=(room:string)=>rig.volumes.filter((v,i)=>v.id===room&&lit[i][3]>0).length
  expect(count('EG-living')).toBeGreaterThan(0)
  expect(count('EG-entry')).toBeGreaterThan(0)
  expect(count('OG-bath')).toBeGreaterThan(0)
  expect(count('DG-child-north')).toBeGreaterThan(0)
  expect(count('DG-child-south')).toBeGreaterThan(0)
  expect(count('EG-tech')).toBe(0)
  // Removing just one of several living-room lamps changes the field without
  // making any other room flicker or extinguishing the living room.
  const restoreOne=rig.beginPhotoLamps(lamps.filter(l=>!(l.floor==='EG'&&l.room==='living'&&l.x>5)))
  const one=night(rig)
  expect(rig.volumes.some((v,i)=>v.id==='EG-living'&&one[i][3]>0&&one[i][3]<lit[i][3])).toBe(true)
  expect(rig.volumes.every((v,i)=>v.id==='EG-living'||JSON.stringify(one[i])===JSON.stringify(lit[i]))).toBe(true)
  restoreOne(); expect(night(rig)).toEqual(lit)
  const off=rig.beginPhotoLamps([]); expect(night(rig).every(v=>v[3]===0)).toBe(true);off();expect(night(rig)).toEqual(lit)
  restore();expect(night(rig)).toEqual(start)
  const shader={uniforms:{},vertexShader:'#include <project_vertex>',fragmentShader:'#include <lights_fragment_end>'}
  wall.onBeforeCompile(shader as never,{} as THREE.WebGLRenderer)
  expect(shader.fragmentShader).toContain('uniform vec4 roomLampSources['+rig.volumes.length+']')
  expect(shader.fragmentShader).not.toContain('uniform float bounceStrength[')
  expect(shader.fragmentShader).toContain('lampFalloff')
  expect(shader.fragmentShader).not.toContain('cameraPosition')
 }finally{fixtures.dispose();wall.dispose()}
})

test('mobile Schönrender stays identical while walking, looking around and changing floors; auto/on/off and idle unchanged',()=>{
 let ratio=2
 const render=vi.fn(),renderer={getContext:()=>({isContextLost:()=>false}),getSize:(v:THREE.Vector2)=>v.set(412,915),domElement:{width:824,height:1830},getPixelRatio:()=>ratio,setPixelRatio:(r:number)=>{ratio=r},toneMapping:THREE.ACESFilmicToneMapping,toneMappingExposure:1,shadowMap:{needsUpdate:false},render} as unknown as THREE.WebGLRenderer
 const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(),root=new THREE.Group(),sun=new THREE.DirectionalLight(),sky=new THREE.DirectionalLight(),ambient=new THREE.HemisphereLight(),globalFill=new THREE.Group(),rig=createIndirectLighting([...floors],[])
 scene.add(root,sun,sky,ambient,globalFill); sun.position.y=-20
 const statuses:string[]=[],snapshots:number[][][]=[]
 render.mockImplementation(()=>snapshots.push(night(rig)))
 const studio=createRasterStudio(renderer,scene,camera,[root],sun,null,true,true,m=>statuses.push(m),{kind:'beauty',floors:floors.map(f=>makeFloor(f)),lighting:{ambient,sky,sun,globalFill,setDaylight:rig.setDaylight,normalDaylight:()=>0,beginPhotoLamps:rig.beginPhotoLamps}})
 const auto={enabled:true,backend:'beauty' as const,lamps:'auto' as const,high:false,denoise:false,ev:0}
 const poses:[number,number,number,typeof floors[number]][]=[[1.2,1.7,8.2,'EG'],[1.4,1.7,8.2,'EG'],[3.1,1.7,8.2,'EG'],[5.6,1.7,8.2,'EG'],[5.6,1.7,4.2,'EG'],[5.5,1.7,1.2,'EG'],[4, elevations.OG+1.6,1.2,'OG'],[3.2,elevations.DG+1.5,5,'DG'],[9,1.7,6,'EG']]
 try {
  poses.forEach(([x,y,z,level],i)=>{camera.position.set(x+housePlacement.x,y,z+housePlacement.z);camera.rotation.y=i*.4;expect(studio.frame(i*30,auto,false,level)).toBe(true)})
  expect(snapshots.length).toBe(poses.length)
  expect(snapshots[0].some(v=>v[3]>0)).toBe(true)
  for(const sample of snapshots)expect(sample).toEqual(snapshots[0])
  const lighting=scene.getObjectByName('compatible-photo-lighting')!
  expect(lighting.children.filter(o=>o instanceof THREE.PointLight)).toHaveLength(0)
  expect(412*915*ratio*ratio).toBeLessThanOrEqual(1_150_001)
  studio.frame(600,auto,false,'EG');studio.frame(800,auto,false,'EG');expect(render).toHaveBeenCalledTimes(poses.length)
  expect(statuses.at(-1)).toContain('Fertig (WebGL)')
  studio.frame(900,{...auto,lamps:'off'},false,'EG');expect(snapshots.at(-1)!.every(v=>v[3]===0)).toBe(true)
  studio.frame(950,{...auto,lamps:'on'},false,'EG');expect(snapshots.at(-1)!.some(v=>v[3]>0)).toBe(true)
  sun.position.y=30;studio.frame(1000,auto,false,'EG');expect(snapshots.at(-1)!.every(v=>v[3]===0)).toBe(true)
  expect(night(rig).every(v=>v[3]===0)).toBe(true)
 }finally{studio.dispose()}
 expect(ratio).toBe(2)
})

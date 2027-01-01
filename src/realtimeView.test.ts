import { expect,test } from 'vitest'
import * as THREE from 'three'
import { realtimePixelRatio,changedCamera } from './realtimeView'
import { readVariantView,storeVariantView,clearVariantView,type RealtimeViewPose } from './variantView'
import { initialSettings } from './context'
import { readSceneSettings } from './sceneDesigns'
import { createFixtureModels } from './fixtureModels'

test('one engine automatically bounds moving and stationary framebuffer sizes',()=>{
  for(const mobile of [false,true])for(const [w,h,dpr] of [[390,844,3],[1440,1000,2],[3840,2160,2]]){
    const moving=realtimePixelRatio(w,h,dpr,mobile,true),rest=realtimePixelRatio(w,h,dpr,mobile,false)
    expect(moving).toBeLessThanOrEqual(rest)
    expect(w*h*moving*moving).toBeLessThanOrEqual(mobile?550_000.01:1_300_000.01)
    expect(w*h*rest*rest).toBeLessThanOrEqual(mobile?1_100_000.01:2_500_000.01)
  }
  expect(realtimePixelRatio(390,844,1,true,true)).toBeLessThanOrEqual(1)
})
test('stationary camera is not redrawn by micro-step noise but zoom and look are visible',()=>{
  const camera=new THREE.PerspectiveCamera(55,1,.04,150)
  camera.position.set(1,2,3);camera.updateMatrixWorld()
  const world=camera.matrixWorld.clone(),projection=camera.projectionMatrix.clone()
  expect(changedCamera(camera,world,projection)).toBe(false)
  camera.position.x+=.00001
  expect(changedCamera(camera,world,projection)).toBe(false)
  camera.position.x+=.02
  expect(changedCamera(camera,world,projection)).toBe(true)
  camera.position.set(1,2,3); camera.fov=65; camera.updateProjectionMatrix()
  expect(changedCamera(camera,world,projection)).toBe(true)
})
test('legacy saved plans remain readable, while explicit room-light overrides persist',()=>{
  const {lampMode,...legacy}=initialSettings
  expect(lampMode).toBe('auto')
  const s=readSceneSettings({...legacy,lightingMode:'global',lights:{'OG-bath':true}})
  expect(s.lampMode).toBe('auto');expect(s.lightingMode).toBe('global')
  expect(s.lights['OG-bath']).toBe(true)
  expect(readSceneSettings({...s,lampMode:'off'}).lampMode).toBe('off')
  expect(()=>readSceneSettings({...s,lampMode:'broken'})).toThrow()
})
test('variant view transfer is validated, single-use, time-bounded and scoped to target',()=>{
  const values=new Map<string,string>()
  const storage={getItem:(key:string)=>values.get(key)??null,setItem:(key:string,value:string)=>values.set(key,value),removeItem:(key:string)=>values.delete(key)}
  const pose:RealtimeViewPose={mode:'walk',floor:'EG',roof:true,position:[1,2,3],target:[0,0,0],feet:[1,.32,3],walk:{pitch:.1,yaw:.4,fov:55}}
  storeVariantView(storage,'sitznische2',pose,1)
  expect(readVariantView(storage,'sitznische',2)).toBeNull()
  expect(readVariantView(storage,'sitznische2',2)).toEqual(pose)
  expect(readVariantView(storage,'sitznische2',2)).toEqual(pose) // StrictMode double initializer
  expect(readVariantView(storage,'sitznische2',100000)).toBeNull()
  clearVariantView(storage);expect(readVariantView(storage,'sitznische2',2)).toBeNull()
  storeVariantView(storage,'sitznische2',{...pose,feet:[NaN,0,1]},1)
  expect(readVariantView(storage,'sitznische2',2)).toBeNull()
})
test('real fixture meshes carry photometry and source orientation for the GI core',()=>{
  const model=createFixtureModels(['EG','OG','DG'],true)
  try {
    expect(model.models.length).toBeGreaterThan(10)
    for(const entry of model.models){
      const shade=entry.fixture.getObjectByName(entry.spec.id+'-diffuser')!
      expect(shade.userData.giFixture).toMatchObject({id:entry.spec.id,floor:entry.spec.floor,room:entry.spec.room,lumens:entry.spec.lumens,kelvin:entry.spec.kelvin})
      expect(new THREE.Vector3().fromArray(shade.userData.giFixture.direction).length()).toBeCloseTo(1)
    }
  }finally{model.dispose()}
})

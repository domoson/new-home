import {test,expect,vi} from 'vitest'
import * as THREE from 'three'
import {initialSettings} from './context'
import {readSceneSettings} from './sceneDesigns'
import {createFixtureModels} from './fixtureModels'
import {fixtureLightFactor,fixtureSwitchKey,setRoomCircuits,visibleLamp} from './lampSwitches'

test('individual fixture switch overrides automatic and room light without changing other lamps; room controls reset it',()=>{
 const circuit='EG-living',id='EG-pendant-1',other='EG-kitchen-peninsula'
 const state={...initialSettings,lampMode:'off' as const,lights:{}}
 expect(fixtureLightFactor(state,circuit,id,.85)).toBe(0)
 const on=readSceneSettings({...state,lights:{[fixtureSwitchKey(circuit,id)]:true}})
 expect(fixtureLightFactor(on,circuit,id,.85)).toBe(1)
 expect(fixtureLightFactor(on,circuit,other,.85)).toBe(0)
 const both={...on,lights:setRoomCircuits(on.lights,[circuit],true)}
 expect(fixtureLightFactor(both,circuit,other,.85)).toBe(1)
 const oneOff={...both,lights:{...both.lights,[fixtureSwitchKey(circuit,id)]:false}}
 expect(fixtureLightFactor(oneOff,circuit,id,.85)).toBe(0)
 expect(fixtureLightFactor(oneOff,circuit,other,.85)).toBe(1)
 expect(setRoomCircuits(oneOff.lights,[circuit],false)).toEqual({[circuit]:false})
 const auto={...state,lampMode:'auto' as const}
 expect(fixtureLightFactor(auto,circuit,id,.85,1)).toBe(0)
 expect(fixtureLightFactor(auto,circuit,id,.85,-1)).toBeCloseTo(.85)
})

test('actual physical lamp is selectable on its housing but not through a wall or hidden geometry',()=>{
 const fixtures=createFixtureModels(['EG'],true)
 const wall=new THREE.Mesh(new THREE.BoxGeometry(),new THREE.MeshBasicMaterial())
 const invisible=new THREE.Mesh(wall.geometry,new THREE.MeshBasicMaterial({colorWrite:false}))
 try {
  const fixture=fixtures.models.find(m=>m.spec.id==='EG-pendant-1')!
  const shade=fixture.fixture.getObjectByName(fixture.spec.id+'-diffuser')!
  const body=fixture.fixture.children.find(o=>o!==shade)!
  const hit=(object:THREE.Object3D,distance:number)=>({object,distance,point:new THREE.Vector3()})
  expect(visibleLamp([hit(shade,2)])?.spec.id).toBe(fixture.spec.id)
  expect(visibleLamp([hit(body,2)])?.shade).toBe(shade)
  expect(visibleLamp([hit(invisible,1),hit(body,2)])?.shade).toBe(shade)
  expect(visibleLamp([hit(wall,1),hit(shade,2)])).toBeUndefined()
  fixture.fixture.visible=false
  expect(visibleLamp([hit(shade,2)])).toBeUndefined()
 }finally{fixtures.dispose();wall.geometry.dispose();wall.material.dispose();invisible.material.dispose()}
})

test('ray from the dining area hits the real pendant in the full model',async()=>{
 const context=new Proxy({}, {get:(_,key)=>key==='createLinearGradient'||key==='createRadialGradient'?()=>({addColorStop(){}}):key==='createImageData'||key==='getImageData'?(w=1,h=1)=>({data:new Uint8ClampedArray(w*h*4)}):()=>{}})
 vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>context})})
 const {buildScene}=await import('./scene')
 const {housePlacement}=await import('./model')
 const model=buildScene('EG',true,true,true,false,true,{}, {east:initialSettings.windows,bathPlan:initialSettings.bathPlan,galleryPlan:initialSettings.galleryPlan},'shell',initialSettings.entryRecess)
 try{
  model.group.updateMatrixWorld(true)
  const id='EG-pendant-1'
  const shade=model.group.getObjectByName(id+'-diffuser')!
  const target=shade.getWorldPosition(new THREE.Vector3())
  const origin=new THREE.Vector3(6.48+housePlacement.x,1.58,6.37+housePlacement.z)
  const ray=new THREE.Raycaster(origin,target.clone().sub(origin).normalize())
  expect(visibleLamp(ray.intersectObjects(model.group.children,true))?.spec.id).toBe(id)
 }finally{model.dispose();vi.unstubAllGlobals()}
},60000)

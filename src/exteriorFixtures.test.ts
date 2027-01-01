import { afterAll, beforeAll, expect, test, vi } from 'vitest'
import * as THREE from 'three'
import { initialSettings } from './context'
import { construction, makeFloor } from './model'
import { seatNicheSouthWindows } from './seatNicheStudy'
import { terraceMain } from './terrace'
import { pergola } from './terraceShade'
import { siteParking, eastCarportTimber } from './parking'
import { exteriorCircuit, exteriorFixtureIds, createExteriorFixtureLighting, createEntranceFixture, createTerraceFixture, createCarportFixture } from './exteriorFixtures'
import { fixtureRoom, fixtureSwitchKey, visibleLamp, setRoomCircuits } from './lampSwitches'
import { buildScene } from './scene'
import { createStaticBatches } from './gi/staticBatch'

const expectedIds=Object.values(exteriorFixtureIds)
const namedShade=(group:THREE.Object3D,id:string)=>group.getObjectByName(id+'-diffuser')! as THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>
const namedLight=(group:THREE.Object3D,id:string)=>group.getObjectByName(id+'-source')! as THREE.SpotLight
const world=(object:THREE.Object3D)=>object.getWorldPosition(new THREE.Vector3())
function visibleGeometries(group:THREE.Object3D){
  group.traverse(o=>{if(o instanceof THREE.Mesh)o.geometry.dispose();else if(o instanceof THREE.SpotLight)o.dispose()})
}

test('recess and terrace fittings mount on their real facade surfaces in both window layouts',()=>{
  const materials:THREE.Material[]=[]
  for(const windowEdits of [initialSettings.windows,{...initialSettings.windows,...seatNicheSouthWindows}]){
    const floor=makeFloor('EG','east',windowEdits,true,initialSettings.bathPlan,initialSettings.galleryPlan)
    const entrance=createEntranceFixture(floor,materials)!,terrace=createTerraceFixture(floor,terraceMain,materials)!
    expect(floor.entryRecess).toBeDefined()
    for(const fixture of [entrance,terrace]){
      fixture.updateMatrixWorld(true)
      const id=fixture.name.replace(/-physical$/,'')
      const shade=namedShade(fixture,id),light=namedLight(fixture,id)
      expect(shade.userData.giFixture).toMatchObject({id,exterior:true,floor:'EG',room:'exterior',kelvin:2700})
      expect(fixtureRoom(floor,shade.userData.giFixture,4,5)).toBe('exterior') // not a nearest indoor room
      expect(light.castShadow).toBe(true)
      expect(world(light).y).toBeLessThan(world(shade).y)
      expect(world(light.target).y).toBeLessThan(world(light).y)
      expect(light.shadow.mapSize.x).toBe(512)
    }
    const r=floor.entryRecess!
    const entryLight=namedLight(entrance,exteriorFixtureIds.entry)
    expect(world(entryLight).x).toBeGreaterThan(r.x);expect(world(entryLight).x).toBeLessThan(r.x+r.width)
    expect(world(entryLight).z).toBeLessThan(r.z+r.depth-.02)
    expect(world(entryLight.target).z).toBeLessThan(world(entryLight).z)
    const south=floor.walls.find(w=>w.id==='south')!
    const terraceLight=namedLight(terrace,exteriorFixtureIds.terrace)
    expect(world(terraceLight).z).toBeGreaterThan(south.z+south.depth+.025)
    expect(world(terraceLight.target).z).toBeGreaterThan(world(terraceLight).z)
    // Leave even the lowest optional wall-ledger bottom above the luminaire.
    expect(new THREE.Box3().setFromObject(terrace).max.y).toBeLessThan(pergola.backY-.15)
    expect(south.openings.every(o=>o.sill+o.height<terrace.position.y-.065||Math.abs(south.x+o.start+o.width/2-terrace.position.x)>o.width/2+.065)).toBe(true)
    visibleGeometries(entrance);visibleGeometries(terrace)
  }
  // Also mounted next to the door when the owner disables the entry recess.
  const flat=makeFloor('EG','east',initialSettings.windows,false,initialSettings.bathPlan,initialSettings.galleryPlan)
  const entrance=createEntranceFixture(flat,materials)!
  entrance.updateMatrixWorld(true)
  expect(world(namedLight(entrance,exteriorFixtureIds.entry)).x).toBeGreaterThan(7.23)
  visibleGeometries(entrance);materials.forEach(m=>m.dispose())
})

test('the carport bar mounts flush underneath a transverse joist on the shared carport',()=>{
  const parking=siteParking.find(p=>p.side==='east')!
  const materials:THREE.Material[]=[]
  const fixture=createCarportFixture(parking.roof,parking.carport,construction.terrain,eastCarportTimber.headroom,materials)
  fixture.updateMatrixWorld(true)
  const box=new THREE.Box3().setFromObject(fixture.getObjectByName(exteriorFixtureIds.carport+'-housing')!)
  expect(box.max.y).toBeCloseTo(construction.terrain+eastCarportTimber.headroom+.102)
  expect(box.min.x).toBeGreaterThan(parking.carport.x+.2);expect(box.max.x).toBeLessThan(parking.carport.x+parking.carport.width-.2)
  const joistDepth=parking.carport.width>=4?.064:.043,first=parking.roof.z+.4
  const centre=(box.min.z+box.max.z)/2
  expect((centre-joistDepth/2-first)/.42).toBeCloseTo(Math.round((centre-joistDepth/2-first)/.42))
  expect(box.max.z-box.min.z).toBeLessThan(joistDepth)
  const lamp=namedLight(fixture,exteriorFixtureIds.carport)
  expect(world(lamp.target).x).toBeCloseTo(world(lamp).x)
  expect(world(lamp.target).z).toBeCloseTo(world(lamp).z)
  expect(lamp.distance).toBeLessThanOrEqual(6.5)
  visibleGeometries(fixture);materials.forEach(m=>m.dispose())
})

beforeAll(()=>{
  if(typeof document!=='undefined')return
  const context=new Proxy({}, {get:(_,key)=>key==='createLinearGradient'||key==='createRadialGradient'?()=>({addColorStop(){}}):key==='createImageData'||key==='getImageData'?(w=1,h=1)=>({data:new Uint8ClampedArray(w*h*4)}):()=>{}})
  vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>context})})
})
afterAll(()=>vi.unstubAllGlobals())

test('all outdoor fixtures exist in the rendered model and switch their opal and actual lights independently',()=>{
  const settings={...initialSettings,hour:23,season:'summer' as const,lampMode:'auto' as const}
  const model=buildScene('EG',true,true,true,false,true,{east:settings.entryCanopy},{east:settings.windows,bathPlan:settings.bathPlan,galleryPlan:settings.galleryPlan},'shell',true)
  try {
    model.group.updateMatrixWorld(true)
    // The parking light stays under the true rotated carport assembly.
    const carport=model.group.getObjectByName('carport-east')!
    expect(carport.getObjectByName(exteriorFixtureIds.carport+'-physical')).toBeDefined()
    const source=namedLight(model.group,exteriorFixtureIds.carport)
    expect(new THREE.Box3().setFromObject(carport).containsPoint(world(source))).toBe(true)
    const lights=createExteriorFixtureLighting(model.group)
    lights.update({...settings,hour:13.5})
    for(const id of expectedIds){expect(namedLight(model.group,id).visible).toBe(false);expect(namedLight(model.group,id).intensity).toBe(0);expect(namedShade(model.group,id).material.emissiveIntensity).toBe(0)}
    lights.update(settings)
    for(const id of expectedIds){expect(namedLight(model.group,id).visible).toBe(true);expect(namedLight(model.group,id).intensity).toBeGreaterThan(2);expect(namedShade(model.group,id).material.emissiveIntensity).toBeGreaterThan(1)}
    const entry=exteriorFixtureIds.entry,terrace=exteriorFixtureIds.terrace
    const shade=namedShade(model.group,entry),light=namedLight(model.group,entry)
    const click=visibleLamp([{object:shade,distance:1,point:world(shade)}])
    expect(click?.spec.id).toBe(entry)
    // Raycast the actual installed body from the recess / terrace, not merely
    // invoke a mocked switch. Opaque facade remains in the scene.
    for(const id of [entry,terrace]){
      const housing=model.group.getObjectByName(id===entry?'entry-recess-wall-light':id+'-housing')!
      const p=world(housing)
      const normal=new THREE.Vector3(0,0,1).transformDirection(housing.matrixWorld)
      const origin=p.clone().addScaledVector(normal,id===entry?.47:1.55)
      const ray=new THREE.Raycaster(origin,p.clone().sub(origin).normalize())
      expect(visibleLamp(ray.intersectObjects(model.group.children,true))?.spec.id).toBe(id)
    }
    // A ray from the entry source through its opaque south return must meet
    // the real cast-shadow wall before reaching the kitchen; no proximity
    // fill or unoccluded exterior light is used inside.
    const emitter=world(light)
    const target=new THREE.Vector3(emitter.x,emitter.y,emitter.z+.9)
    const behind=new THREE.Raycaster(emitter,target.clone().sub(emitter).normalize(),light.shadow.camera.near,emitter.distanceTo(target))
    expect(behind.intersectObjects(model.group.children,true).filter(hit=>hit.object.castShadow).map(hit=>hit.object.name)).toContain('EG-wall-entry-recess-south')
    const changed={...settings,lights:{[fixtureSwitchKey(exteriorCircuit,entry)]:false}}
    lights.update(changed)
    expect(light.visible).toBe(false);expect(shade.material.emissiveIntensity).toBe(0)
    expect(namedLight(model.group,terrace).visible).toBe(true)
    // Explicit overrides also work during daytime: no camera/active floor input.
    lights.update({...settings,hour:13.5,lights:{[fixtureSwitchKey(exteriorCircuit,entry)]:true}})
    expect(light.visible).toBe(true);expect(namedLight(model.group,terrace).visible).toBe(false)
    // Whole outdoor circuit clears fixture overrides in the existing controls.
    lights.update({...changed,lights:setRoomCircuits(changed.lights,[exteriorCircuit],true)})
    for(const id of expectedIds)expect(namedLight(model.group,id).visible).toBe(true)
    lights.update({...settings,lampMode:'off',lights:{}})
    for(const id of expectedIds)expect(namedLight(model.group,id).visible).toBe(false)
  }finally{model.dispose()}
},90000)

test('real standing-eye rays reach the terrace diffuser and carport bar with wood cladding, before and after batching',()=>{
  for(const windowEdits of [initialSettings.windows,{...initialSettings.windows,...seatNicheSouthWindows}]){
    const model=buildScene('EG',true,true,true,false,true,{east:false},{east:windowEdits,bathPlan:initialSettings.bathPlan,galleryPlan:initialSettings.galleryPlan},'shell',true)
    try{
      const fixture=model.group.getObjectByName(exteriorFixtureIds.terrace+'-physical')!
      const check=(id:string,z:number)=>{
        model.group.updateMatrixWorld(true)
        const shade=namedShade(model.group,id),p=world(shade)
        for(const y of [construction.terrain+1.65,1.47,1.65]){
          const origin=new THREE.Vector3(p.x,y,p.z+z)
          const ray=new THREE.Raycaster(origin,p.clone().sub(origin).normalize())
          const hits=ray.intersectObjects(model.group.children,true)
          const pick=visibleLamp(hits)
          expect(pick?.spec.id, hits.slice(0,5).map(h=>h.object.name).join(' → ')).toBe(id)
        }
      }
      model.setCladding('plaster',0,'boards')
      const plasterPosition=fixture.position.clone()
      check(exteriorFixtureIds.terrace,1.3)
      model.setCladding('lower',0,'boards')
      expect(fixture.position.z-plasterPosition.z).toBeGreaterThan(.05)
      check(exteriorFixtureIds.terrace,1.3)
      check(exteriorFixtureIds.carport,-.8)
      const batches=createStaticBatches(model.group)
      try{
        check(exteriorFixtureIds.terrace,1.3)
        check(exteriorFixtureIds.carport,-.8)
      }finally{batches.dispose()}
      model.setCladding('lower',0,'alternating-depth')
      expect(fixture.position.z-plasterPosition.z).toBeGreaterThan(.06)
      check(exteriorFixtureIds.terrace,1.3)
      model.setCladding('plaster',0,'boards')
      expect(fixture.position.z).toBeCloseTo(plasterPosition.z,7)
      check(exteriorFixtureIds.terrace,1.3)
    }finally{model.dispose()}
  }
},90000)

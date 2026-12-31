import { expect,test,vi } from 'vitest'
import * as THREE from 'three'
import { beautyContactFootprints,beautyLightLevels,createBeautyContacts,withBeautyLighting } from './beautyLighting'
import { makeFloor,housePlacement } from './model'
import { beautyPixelRatio,createRasterStudio,defaultPhotoBackend } from './rasterPhoto'

test('mobile defaults to real lightweight renderer, desktop to unchanged path tracer; strict resolution budget',()=>{
  expect(defaultPhotoBackend(true)).toBe('beauty'); expect(defaultPhotoBackend(false)).toBe('pathtracing')
  const w=412,h=915,base=2
  const normal=beautyPixelRatio(w,h,base,false,true), fine=beautyPixelRatio(w,h,base,true,true)
  expect(normal).toBeLessThan(base);expect(fine).toBeGreaterThan(normal)
  expect(w*h*normal**2).toBeLessThanOrEqual(1_150_001)
  expect(w*h*fine**2).toBeLessThanOrEqual(1_800_001)
})

test('photographic day and night lighting has truthful darkness, improved room bounce, one sun shadow and exact restore even on failure',()=>{
  expect(beautyLightLevels(.7,true).bounce).toBeGreaterThan(1)
  expect(beautyLightLevels(-.3,true).sun).toBe(0)
  expect(beautyLightLevels(-.3,true).bounce).toBe(0)
  const ambient=new THREE.HemisphereLight('#abcabc','#888888',.11),sky=new THREE.DirectionalLight('#eeeeee',.55),sun=new THREE.DirectionalLight('#fff5e0',3)
  sky.castShadow=true;sun.castShadow=true;sun.position.y=25
  const fill=new THREE.Group(), camera=new THREE.PerspectiveCamera();camera.position.set(housePlacement.x+3,1.7,housePlacement.z+5)
  const setDaylight=vi.fn(),lights={ambient,sky,sun,globalFill:fill,setDaylight,normalDaylight:()=>.83}
  expect(()=>withBeautyLighting(lights,camera,levels=>{
    expect(sky.castShadow).toBe(false);expect(sun.castShadow).toBe(true)
    expect(sun.shadow.radius).toBe(2.2);expect(sun.intensity).toBeLessThan(3)
    expect(ambient.intensity).toBeGreaterThan(.11);expect(fill.visible).toBe(false)
    expect(setDaylight).toHaveBeenLastCalledWith(levels.bounce)
    throw new Error('test render failure')
  })).toThrow('test render failure')
  expect(sky.castShadow).toBe(true);expect(sun.intensity).toBe(3);expect(sky.intensity).toBe(.55)
  expect(ambient.color.getHexString()).toBe('abcabc');expect(ambient.intensity).toBe(.11);expect(fill.visible).toBe(true)
  expect(setDaylight).toHaveBeenLastCalledWith(.83)
})

test('contact shadows use actual furnishing rectangles inside room surfaces, one instanced draw, no float textures or shadow passes',()=>{
  const floors=[makeFloor('EG'),makeFloor('OG'),makeFloor('DG')]
  const contact=createBeautyContacts(floors)
  try {
    expect(contact.mesh).toBeInstanceOf(THREE.InstancedMesh);expect(contact.mesh.count).toBeGreaterThan(10)
    expect(contact.mesh.castShadow).toBe(false);expect(contact.mesh.receiveShadow).toBe(false)
    expect(contact.mesh.material).toBeInstanceOf(THREE.MeshBasicMaterial)
    expect((contact.mesh.material as THREE.MeshBasicMaterial).map?.type).toBe(THREE.UnsignedByteType)
    expect((contact.mesh.material as THREE.MeshBasicMaterial).depthWrite).toBe(false)
    for(const floor of floors)for(const p of beautyContactFootprints(floor)){
      expect(p.elevation).toBeCloseTo(floor.elevation+.0035)
      expect(floor.rooms.some(room=>room.parts.some(r=>p.x>=r.x && p.z>=r.z && p.x+p.width<=r.x+r.width+.00001 && p.z+p.depth<=r.z+r.depth+.00001))).toBe(true)
      expect(floor.furniture.find(i=>i.id===p.id)?.bottom??0).toBeLessThanOrEqual(.04)
    }
  }finally{contact.dispose()}
})

test('lightweight mode uses real scene and unchanged camera, idles without extra frames, never requests float GPU capability',()=>{
  let ratio=2
  const render=vi.fn(),getExtension=vi.fn()
  const renderer={getContext:()=>({isContextLost:()=>false}),extensions:{has:getExtension},getSize:(v:THREE.Vector2)=>v.set(412,915),domElement:{width:824,height:1830},
    getPixelRatio:()=>ratio,setPixelRatio:(n:number)=>{ratio=n},toneMapping:THREE.ACESFilmicToneMapping,toneMappingExposure:1,shadowMap:{needsUpdate:false},render} as unknown as THREE.WebGLRenderer
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(), root=new THREE.Group(),sun=new THREE.DirectionalLight('#fff5e0',3),sky=new THREE.DirectionalLight(),ambient=new THREE.HemisphereLight(),globalFill=new THREE.Group(),statuses:string[]=[]
  sky.castShadow=true;sun.castShadow=true;sun.position.y=25;scene.add(root,sun,sky,ambient,globalFill)
  camera.position.set(housePlacement.x+3,1.7,housePlacement.z+5)
  const studio=createRasterStudio(renderer,scene,camera,[root],sun,'EG',true,true,message=>statuses.push(message),{kind:'beauty',floors:[makeFloor('EG')],lighting:{sun,sky,ambient,globalFill,setDaylight:vi.fn(),normalDaylight:()=>.8}})
  render.mockImplementation((actualScene,actualCamera)=>{expect(actualScene).toBe(scene);expect(actualCamera).toBe(camera);expect(sky.castShadow).toBe(false);expect(renderer.toneMapping).toBe(THREE.AgXToneMapping)})
  try {
    expect(studio.kind).toBe('beauty')
    const options={enabled:true,backend:'beauty' as const,lamps:'off' as const,high:false,denoise:false,ev:0}
    expect(studio.frame(0,options,false,'EG')).toBe(true)
    expect(getExtension).not.toHaveBeenCalled();expect(render).toHaveBeenCalledTimes(1)
    expect(scene.getObjectByName('photo-soft-contact-shadows')).toBeDefined()
    studio.frame(200,options,false,'EG');studio.frame(220,options,false,'EG');expect(render).toHaveBeenCalledTimes(1)
    expect(statuses.at(-1)).toBe('Schönrender · Fertig (WebGL)')
    expect(studio.display()).toBe(true);expect(render).toHaveBeenCalledTimes(2)
    expect(sky.castShadow).toBe(true);expect(renderer.toneMapping).toBe(THREE.ACESFilmicToneMapping)
  }finally{studio.dispose()}
  expect(ratio).toBe(2);expect(scene.getObjectByName('photo-soft-contact-shadows')).toBeUndefined();expect(renderer.shadowMap.needsUpdate).toBe(true)
})

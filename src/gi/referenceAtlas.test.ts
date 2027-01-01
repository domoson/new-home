import {expect,test} from 'vitest'
import * as T from 'three'
import {MeshBVH} from 'three-mesh-bvh'
import {createContactAtlas,contactOcclusion,contactStructureKey} from './referenceAtlas'
import {initialSettings} from '../context'
import type {SceneModel} from '../scene'

function waitFor(check:()=>boolean,timeout=5000){return new Promise<void>((resolve,reject)=>{
  const start=Date.now();const tick=()=>check()?resolve():Date.now()-start>timeout?reject(Error('atlas timed out')):setTimeout(tick,10);tick()
})}
const worldFloor=(name='EG-slab')=>{const mesh=new T.Mesh(new T.BoxGeometry(1,.1,1),new T.MeshStandardMaterial({color:'#fff'}));mesh.position.y=-.05;mesh.name=name;return mesh}
const n=new T.Vector3(0,1,0),a=new T.Vector3(1,0,0),b=new T.Vector3(0,0,1)
test('short directional contact rays do not attenuate open space but shade nearby static corners',()=>{
  const plane=new T.BoxGeometry(2,.1,2).translate(0,-.05,0),open=new MeshBVH(plane)
  const corner=new T.BoxGeometry(.1,2,2).translate(.13,1,0),near=new MeshBVH(corner)
  expect(contactOcclusion(open,new T.Vector3(0,0,0),n,a,b,24)).toBeCloseTo(1)
  expect(contactOcclusion(near,new T.Vector3(0,0,0),n,a,b,24)).toBeLessThan(.97)
  expect(contactOcclusion(near,new T.Vector3(-3,0,0),n,a,b,24)).toBeCloseTo(1)
})
test('chart bridge copies source geometry, excludes moving roots, chains shader and restores on invalidation/dispose',async()=>{
  const group=new T.Group(),floor=worldFloor(),wall=new T.Mesh(new T.BoxGeometry(.12,1,1),floor.material);wall.name='EG-wall-corner';wall.position.set(.56,.5,0);group.add(floor,wall)
  const pivot=new T.Group(),moving=worldFloor('EG-wall-fake-moving');pivot.add(moving);group.add(pivot)
  const glass=worldFloor('EG-wall-fake-glass');(glass.material as T.Material).transparent=true;group.add(glass)
  const original=floor.geometry, mat=floor.material as T.Material, old=mat.onBeforeCompile
  mat.onBeforeCompile=function(shader,renderer){old.call(this,shader,renderer)}
  const baseCompile=mat.onBeforeCompile, model={group,doors:[{pivot}]} as unknown as SceneModel
  const atlas=createContactAtlas({model,settings:initialSettings,renderer:{capabilities:{maxTextureSize:512}} as T.WebGLRenderer,mobile:true})
  try{
    expect(atlas.stats().status).toBe('pending');expect(floor.geometry).toBe(original)
    await waitFor(()=>atlas.stats().status!=='pending')
    const stats=atlas.stats();expect(stats.status).toBe('ready');expect(stats.receivers).toBe(2);expect(stats.done).toBe(stats.samples);expect(stats.triangles).toBe(24)
    expect(floor.geometry).not.toBe(original);expect(original.attributes.rtContactUV).toBeUndefined();expect(floor.geometry.attributes.rtContactUV.count).toBe(original.attributes.position.count)
    expect(moving.geometry.attributes.rtContactUV).toBeUndefined();expect(glass.geometry.attributes.rtContactUV).toBeUndefined()
    const shader={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'vec3 test;\n// REALTIME_GI_BAKED_BLEND'} as unknown as T.WebGLProgramParametersWithUniforms
    mat.onBeforeCompile(shader,{} as T.WebGLRenderer)
    expect(shader.fragmentShader).toContain('reflectedLight.indirectDiffuse *=');expect(shader.vertexShader).toContain('vRtContactUV=rtContactUV');expect(shader.fragmentShader).not.toContain('reflectedLight.directDiffuse *=')
    const uniforms=shader.uniforms as Record<string,{value:unknown}>
    expect((uniforms.rtContactAtlas.value as T.DataTexture).image.width).toBe(stats.texture[0])
    expect(atlas.beforeRender(10)).toBe(true);expect(atlas.beforeRender(300)).toBe(true);expect(atlas.beforeRender(320)).toBe(false)
    atlas.update({...initialSettings,hour:3,people:true,raffstoreExtension:1})
    expect(atlas.stats().status).toBe('ready')
    atlas.update({...initialSettings,interiorCeiling:'plaster'})
    expect(atlas.stats().status).toBe('pending');expect(floor.geometry).toBe(original);expect(mat.onBeforeCompile).toBe(baseCompile)
  }finally{atlas.dispose()}
  expect(floor.geometry).toBe(original);expect(mat.onBeforeCompile).toBe(baseCompile);expect(atlas.stats().status).toBe('disposed')
})
test('contact shape invalidation independent of sun, lamp or blind state',()=>{
  expect(contactStructureKey({...initialSettings,hour:17,people:true,lights:{foo:true},raffstoreExtension:.5})).toBe(contactStructureKey(initialSettings))
  expect(contactStructureKey({...initialSettings,interiorCeiling:'plaster'})).not.toBe(contactStructureKey({...initialSettings,interiorCeiling:'beams'}))
})

test('current complete house on phone budget builds chart contacts asynchronously without altering door or structural transforms',async()=>{
  const {vi}=await import('vitest'),{buildScene}=await import('../scene')
  const gradient={addColorStop(){}}
  const context=new Proxy({}, {get:(_,p)=>p==='createLinearGradient'||p==='createRadialGradient'?()=>gradient:p==='createImageData'?(w:number,h:number)=>({data:new Uint8ClampedArray(w*h*4)}):p==='getImageData'?()=>({data:new Uint8ClampedArray(4)}):()=>{}})
  vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>context})})
  const s=initialSettings, model=buildScene('EG',true,true,true,false,true,{east:false},{east:s.windows,bathPlan:s.bathPlan,galleryPlan:s.galleryPlan},'shell',s.entryRecess)
  model.setInteriorCeiling(s.interiorCeiling,s.interiorCeilingOG)
  const opening=model.doors.at(0)!,geo=opening.object.geometry,position=opening.pivot.position.clone()
  const atlas=createContactAtlas({model,settings:s,renderer:{capabilities:{maxTextureSize:2048}} as T.WebGLRenderer,mobile:true})
  try {
    await waitFor(()=>atlas.stats().status!=='pending',20_000)
    const stats=atlas.stats();console.log('mobile contact atlas',stats)
    expect(stats.status).toBe('ready');expect(stats.receivers).toBeGreaterThan(50);expect(stats.samples).toBeLessThan(23401);expect(stats.texture[0]).toBe(512);expect(stats.texture[1]).toBeLessThanOrEqual(512)
    expect(opening.object.geometry).toBe(geo);expect(opening.pivot.position.equals(position)).toBe(true)
    model.setOpening(opening.id,.5);atlas.update({...s,raffstoreExtension:.5});expect(atlas.stats().status).toBe('ready')
  }finally{atlas.dispose();model.dispose();vi.unstubAllGlobals()}
},30000)

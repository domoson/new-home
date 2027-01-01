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

test('contact occluders and receivers respect render drawRange, material groups and a removed slab face',async()=>{
  const group=new T.Group()
  const floor:T.Mesh=worldFloor()
  // Six indexed box faces of two triangles each. Remove the bottom group,
  // make one side translucent and limit drawRange to first five faces.
  const opaque=new T.MeshStandardMaterial(),glass=new T.MeshStandardMaterial({transparent:true,opacity:.2})
  floor.material=Array.from({length:6},(_,i)=>i===1?glass:opaque)
  floor.geometry.groups=floor.geometry.groups.filter(g=>g.materialIndex!==3)
  floor.geometry.setDrawRange(0,30)
  group.add(floor)
  const model={group,doors:[]} as unknown as SceneModel
  const atlas=createContactAtlas({model,settings:initialSettings,renderer:{capabilities:{maxTextureSize:512}} as T.WebGLRenderer,mobile:true})
  try{
    await waitFor(()=>atlas.stats().status!=='pending')
    expect(atlas.stats().status).toBe('ready')
    // First five faces minus transparent and deleted face => six triangles.
    expect(atlas.stats().triangles).toBe(6)
    const uv=floor.geometry.attributes.rtContactUV
    expect(uv).toBeDefined()
    for(const i of [1,3,5])for(let v=0;v<4;v++){expect(uv.getX(i*4+v)).toBe(0);expect(uv.getY(i*4+v)).toBe(0)}
    expect(atlas.stats().patch).toBeUndefined()
  }finally{atlas.dispose();floor.geometry.dispose();opaque.dispose();glass.dispose()}
})

test('contact subchart belongs only to visible dining furniture and real upward slab face; invalidation removes it',async()=>{
  const group=new T.Group(),east=new T.Group()
  east.name='house-east';group.add(east)
  const slab=worldFloor()
  slab.geometry.dispose()
  slab.geometry=new T.BoxGeometry(4,.10,4)
  east.add(slab)
  const furniture=new T.Group();east.add(furniture)
  const leg=new T.Mesh(new T.CylinderGeometry(.025,.025,.5,12),new T.MeshStandardMaterial())
  leg.position.set(.1,.25,.1);leg.userData.furniture='dining-chair-test'
  furniture.add(leg)
  const bench=new T.Mesh(new T.BoxGeometry(1,.3,.4),new T.MeshStandardMaterial())
  bench.position.set(.70,.15,.25);bench.userData.furniture='dining-bench'
  furniture.add(bench)
  const model={group,doors:[]} as unknown as SceneModel
  const atlas=createContactAtlas({model,settings:initialSettings,renderer:{capabilities:{maxTextureSize:512}} as T.WebGLRenderer,mobile:true})
  const original=slab.geometry
  try{
    await waitFor(()=>atlas.stats().status!=='pending')
    expect(atlas.stats().status).toBe('ready')
    expect(atlas.stats().supportTriangles).toBeGreaterThan(12)
    expect(atlas.stats().patch?.metersPerTexel).toBeLessThan(.06)
    const uv=slab.geometry.attributes.rtContactPatchUV
    expect(uv).toBeDefined()
    for(const face of [0,1,3,4,5])for(let i=0;i<4;i++){expect(uv.getX(face*4+i)).toBe(-2);expect(uv.getY(face*4+i)).toBe(-2)}
    expect(uv.getX(8)).not.toBe(-2)
    furniture.visible=false
    atlas.invalidate()
    expect(slab.geometry).toBe(original);expect(slab.geometry.attributes.rtContactPatchUV).toBeUndefined()
    await waitFor(()=>atlas.stats().status!=='pending')
    expect(atlas.stats().status).toBe('ready')
    expect(atlas.stats().supportTriangles).toBe(0)
    expect(atlas.stats().patch).toBeUndefined()
    expect(slab.geometry.attributes.rtContactPatchUV).toBeUndefined()
  }finally{atlas.dispose();slab.geometry.dispose();(slab.material as T.Material).dispose();leg.geometry.dispose();leg.material.dispose();bench.geometry.dispose();bench.material.dispose()}
})

test('extra near-floor contact responds only to actual support triangles and leaves wall/far floor unchanged',()=>{
  const geometry=new T.CylinderGeometry(.025,.025,.5,16).translate(.048,.25,0)
  const bvh=new MeshBVH(geometry,{indirect:true})
  const count=geometry.index!.count/3,p=new T.Vector3(.020,0,0)
  const old=contactOcclusion(bvh,p,n,a,b,64)
  const nonSupport=contactOcclusion(bvh,p,n,a,b,64,[count,count*2])
  const support=contactOcclusion(bvh,p,n,a,b,64,[0,count])
  expect(nonSupport).toBe(old)
  expect(support).toBeLessThan(old-.015)
  const far=new T.Vector3(-.6,0,0)
  expect(contactOcclusion(bvh,far,n,a,b,64,[0,count])).toBeCloseTo(1)
  geometry.dispose()
})

test('directional contacts identify which side blocks the incoming light and clear between texels',()=>{
  const geometry=new T.BoxGeometry(.05,1,1).translate(.075,.5,0)
  const bvh=new MeshBVH(geometry),moment=new T.Vector3()
  const occlusion=contactOcclusion(bvh,new T.Vector3(),n,a,b,64,undefined,moment)
  expect(occlusion).toBeLessThan(1)
  expect(moment.x).toBeGreaterThan(.05)
  expect(Math.abs(moment.z)).toBeLessThan(moment.x)
  expect(contactOcclusion(bvh,new T.Vector3(-3,0,0),n,a,b,64,undefined,moment)).toBe(1)
  expect(moment.length()).toBe(0)
  geometry.dispose()
})

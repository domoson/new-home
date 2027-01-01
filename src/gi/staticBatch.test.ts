import { afterAll, beforeAll, expect, test, vi } from 'vitest'
import * as T from 'three'
import { createStaticBatches, staticBatchLimits } from './staticBatch'
import { buildScene } from '../scene'
import { initialSettings as s } from '../context'
vi.hoisted(()=>vi.stubGlobal('location',{search:'?variante=sitznische2'}))

beforeAll(()=>{
 const gradient={addColorStop(){}}
 const context=new Proxy({}, {get:(_,p)=>p==='createLinearGradient'||p==='createRadialGradient'?()=>gradient:p==='getImageData'?()=>({data:new Uint8ClampedArray(4)}):p==='createImageData'?(w:number,h:number)=>({data:new Uint8ClampedArray(w*h*4)}):()=>{}})
 vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>context})})
})
afterAll(()=>vi.unstubAllGlobals())

function sceneFixture(mirrored=false) {
 const root=new T.Group(), host=new T.Group(), frame=new T.Group()
 root.add(host);host.name=mirrored?'house-west':'house-east'; host.scale.x=mirrored?-1:1; host.position.set(1,0,2); host.add(frame)
 frame.rotation.y=.27
 const mat=new T.MeshStandardMaterial({color:'#777777'})
 const originals=Array.from({length:8},(_,i)=>{
 const geom=new T.BoxGeometry(.24,.4,.24), mesh=new T.Mesh(geom,mat);mesh.position.set(.35+(i%4)*.35,1+Math.floor(i/4)*.4,.4);mesh.rotation.z=.09*i;mesh.scale.y=1+.1*i;mesh.userData.furniture='fitted-cabinet';mesh.castShadow=true;mesh.receiveShadow=true;frame.add(mesh);return mesh
 })
 const dispose=()=>{mat.dispose();for(const mesh of originals)mesh.geometry.dispose()}
 root.updateMatrixWorld(true)
 return {root,host,frame,mat,originals,dispose}
}
const close3=(a:T.Vector3,b:T.Vector3)=>a.distanceTo(b)<1e-5
const rendered=(root:T.Object3D)=>{
 let n=0
 root.traverseVisible(o=>{if(o instanceof T.Mesh&&o.layers.isEnabled(0)&&o.material instanceof T.Material&&o.material.visible)n++})
 return n
}
test('static copies preserve world geometry, material, shadows and exact original ray identity in the mirrored house',()=>{
 for(const mirrored of [false,true]){
 const {root,host,mat,originals,dispose}=sceneFixture(mirrored)
 const originalBounds=new T.Box3()
 originals.forEach(o=>originalBounds.union(new T.Box3().setFromObject(o,true)))
 const g=originals[0].geometry, pos=g.getAttribute('position').array.slice(), originalWorld=originals.map(o=>o.matrixWorld.clone())
 const center=originals[0].getWorldPosition(new T.Vector3())
 const ray=new T.Raycaster(center.clone().add(new T.Vector3(0,0,-2)),new T.Vector3(0,0,1))
 const expected=ray.intersectObject(root,true).map(h=>({id:h.object.uuid,point:h.point.clone()}))
 let proxyDisposed=false
 const batching=createStaticBatches(root)
 try{
  expect(batching.stats()).toMatchObject({sourceDraws:8,proxyDraws:1,savedDraws:7,triangles:96})
  expect(rendered(root)).toBe(1)
  const proxy=host.children.find(o=>o.userData.staticBatchProxy) as T.Mesh
  proxy.geometry.addEventListener('dispose',()=>{proxyDisposed=true})
  expect(proxy.material).toBe(mat)
  expect(proxy.castShadow).toBe(true);expect(proxy.receiveShadow).toBe(true)
  const mergedBounds=new T.Box3().setFromObject(proxy,true)
  expect(close3(mergedBounds.min,originalBounds.min)).toBe(true);expect(close3(mergedBounds.max,originalBounds.max)).toBe(true)
  expect(Array.from(g.getAttribute('position').array)).toEqual(Array.from(pos))
  originals.forEach((o,i)=>{expect(o.parent?.parent).toBe(host);expect(o.matrixWorld.equals(originalWorld[i])).toBe(true);expect(o.layers.mask).toBe(0)})
  const actual=ray.intersectObject(root,true).map(h=>({id:h.object.uuid,point:h.point.clone()}))
  expect(actual).toEqual(expected)
  host.visible=false;expect(rendered(root)).toBe(0);expect(batching.sync()).toBe(false);host.visible=true
  expect(rendered(root)).toBe(1)
 }finally{batching.dispose();expect(proxyDisposed).toBe(true);expect(rendered(root)).toBe(8);expect(originals.every(m=>m.layers.mask===1&&!m.userData.staticBatchOriginal)).toBe(true);dispose()}
 }
})

test('custom shaders, interaction meshes, blending, non-static hosts and altered geometry are never silently frozen',()=>{
 const {root,host,mat,originals,dispose}=sceneFixture()
 const excluded:T.Mesh[]=[]
 for(const key of ['opening','windowFrame','glazing','rasterFixture','kitchenModule','mirrorOccluder']) {
  const mesh=new T.Mesh(new T.BoxGeometry(.1,.1,.1),mat);mesh.userData={furniture:'fake',[key]:true};host.add(mesh);excluded.push(mesh)
 }
 const hidden=new T.Group();hidden.visible=false;host.add(hidden); const hiddenMesh=new T.Mesh(new T.BoxGeometry(.1,.1,.1),mat);hiddenMesh.userData.furniture='hidden';hidden.add(hiddenMesh);excluded.push(hiddenMesh)
 const transparentMat=new T.MeshStandardMaterial({transparent:true,opacity:.8})
 const transparent=new T.Mesh(new T.BoxGeometry(.1,.1,.1),transparentMat);transparent.userData.furniture='glass';host.add(transparent);excluded.push(transparent)
 const custom=new T.Mesh(new T.BoxGeometry(.1,.1,.1),mat);custom.userData.furniture='custom';custom.onBeforeRender=()=>{};host.add(custom);excluded.push(custom)
 const moved=new T.Mesh(new T.BoxGeometry(.1,.1,.1),mat);moved.userData.furniture='moving';root.add(moved);excluded.push(moved)
 const dynamicGroup=new T.Group();dynamicGroup.name='raffstore-active';host.add(dynamicGroup);const blind=new T.Mesh(new T.BoxGeometry(.1,.1,.1),mat);blind.userData.furniture='dynamic';dynamicGroup.add(blind);excluded.push(blind)
 const batching=createStaticBatches(root)
 try{
   expect(batching.stats().sourceDraws).toBe(8);expect(excluded.every(o=>o.layers.mask===1)).toBe(true)
   // Any transformed/edited mesh immediately retires its batch; the original
   // source is then rendered and picked in its current state.
   originals[0].geometry.getAttribute('position').needsUpdate=true
   expect(batching.sync()).toBe(true);expect(batching.stats().savedDraws).toBe(0)
   expect(originals.every(o=>o.layers.mask===1)).toBe(true)
   const update=createStaticBatches(root)
   try{originals[0].position.x+=.1;expect(update.sync()).toBe(true);expect(update.stats().proxyDraws).toBe(0)}finally{update.dispose()}
 }finally{batching.dispose();transparentMat.dispose();excluded.forEach(o=>o.geometry.dispose());dispose()}
})

test('progressive install yields at initialization and disposing cancels stale work',async()=>{
 const {root,dispose}=sceneFixture()
 let ready!:()=>void
 const done=new Promise<void>(resolve=>{ready=resolve})
 const batch=createStaticBatches(root,{progressive:true,onChange:ready})
 try{expect(batch.stats().savedDraws).toBe(0);expect(batch.stats().pendingBatches).toBe(1);await done
   expect(batch.stats().savedDraws).toBe(7);expect(batch.stats().pendingBatches).toBe(0)
 }finally{batch.dispose()}
 const second=createStaticBatches(root,{progressive:true})
 second.dispose();await new Promise(r=>setTimeout(r,20))
 expect(second.stats().savedDraws).toBe(0);expect(rendered(root)).toBe(8);dispose()
},10000)

test('complete Sitznische2 model saves substantial render submissions while doors, windows, shading and collision geometry are unaffected',()=>{
 const model=buildScene('EG',true,true,true,false,true,{east:false},{east:s.windows,bathPlan:s.bathPlan,galleryPlan:s.galleryPlan},'shell',s.entryRecess)
 const initial=renderCalls(model.group);model.group.updateMatrixWorld(true)
 const colliders=model.colliders.map(c=>[c.position.toArray(),c.size.toArray(),c.rotation.toArray()])
 const dynamic=new Map<T.Object3D,number>()
 for(const door of model.doors)door.pivot.traverse(o=>dynamic.set(o,o.layers.mask))
 model.group.traverse(o=>{if(o.name==='opening-target'||o.userData.rasterFixture||o.userData.windowFrame||o instanceof T.InstancedMesh)dynamic.set(o,o.layers.mask)})
 const start=performance.now(),batches=createStaticBatches(model.group),ms=performance.now()-start
 try{
  const budget=batches.stats(),after=renderCalls(model.group)
  console.log('static batching full-scene budget:',JSON.stringify({before:initial,after,...budget,ms:Number(ms.toFixed(1))}))
  expect(budget.savedDraws).toBeGreaterThan(900)
  expect(budget.copiedBytes).toBeLessThanOrEqual(staticBatchLimits.maxCopyBytes)
  expect(after.calls).toBe(initial.calls-budget.savedDraws)
  expect(after.triangles).toBe(initial.triangles)
  expect(after.shadowCalls).toBeLessThan(initial.shadowCalls)
  for(const [object,mask] of dynamic)expect(object.layers.mask).toBe(mask)
  expect(model.colliders.map(c=>[c.position.toArray(),c.size.toArray(),c.rotation.toArray()])).toEqual(colliders)
  model.doors.slice(0,4).forEach(o=>model.setOpening(o.id,.55))
  model.setRaffstores(.5,30);model.setInteriorCeiling('plaster','beams')
  expect(batches.sync()).toBe(false)
  expect(batches.stats().savedDraws).toBe(budget.savedDraws)
  for(const [object,mask] of dynamic)expect(object.layers.mask).toBe(mask)
 }finally{batches.dispose();model.dispose()}
},120000)

function renderCalls(root:T.Object3D) {
 let calls=0,triangles=0,shadowCalls=0
 root.traverseVisible(o=>{
  if(!(o instanceof T.Mesh)||!o.layers.isEnabled(0))return
  const materials=Array.isArray(o.material)?o.geometry.groups.map((g:{materialIndex?:number})=>o.material[g.materialIndex??0]):[o.material]
  const count=materials.filter((m:T.Material)=>m.visible).length
  calls+=count;shadowCalls+=o.castShadow?count:0
  triangles+=(o.geometry.index?.count??o.geometry.getAttribute('position').count)/3*(o instanceof T.InstancedMesh?o.count:1)
 })
 return {calls,shadowCalls,triangles}
}

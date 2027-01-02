import {expect,test} from 'vitest'
import * as T from 'three'
import {createWindowEnvironment} from './windowEnvironment'
import {exteriorGlassResponse,makeWindowEnvironment} from './windowGlazing'
import {createDaySky} from './daySky'

test('near-glass response reduces daylight reflection and admits transmission; grazing and night are preserved',()=>{
  const far=exteriorGlassResponse(1,.5,3),near=exteriorGlassResponse(1,.5,.08)
  expect(near.reflection).toBeLessThan(far.reflection*.25);expect(near.transmission).toBeGreaterThan(.7);expect(far.transmission).toBeLessThan(.05)
  expect(exteriorGlassResponse(.02,.5,.08)).toEqual(exteriorGlassResponse(.02,.5,3))
  expect(exteriorGlassResponse(1,-.3,.08)).toEqual(exteriorGlassResponse(1,-.3,3))
  for(let d=.05;d<1.1;d+=.01){const a=exteriorGlassResponse(.85,.5,d),b=exteriorGlassResponse(.85,.5,d+.01);expect(b.reflection).toBeGreaterThanOrEqual(a.reflection);expect(b.reflection-a.reflection).toBeLessThan(.01)}
})

test('fallback probes capture the real visible scene once per face, hide own shell and glazing, retain old textures until atomic refresh',()=>{
  const scene=new T.Scene(),home=new T.Group(),neighbor=new T.Group(),sky=createDaySky();home.name='house-east';neighbor.name='house-west';neighbor.position.x=12
  const pane=new T.Mesh(new T.BoxGeometry(1,1,.03),new T.MeshBasicMaterial());pane.userData.glazing=true;neighbor.add(pane);scene.add(home,neighbor,sky.mesh)
  const env=createWindowEnvironment(true),u=makeWindowEnvironment(),u2=makeWindowEnvironment();env.register(home,new T.Vector3(4,0,6),u);env.register(home,new T.Vector3(4,0,6),u2)
  const cam=new T.PerspectiveCamera(),expected=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]],faces:number[]=[]
  let target:T.WebGLRenderTarget|null=null,face=0
  const fake={shadowMap:{autoUpdate:true,needsUpdate:false},xr:{enabled:true},autoClear:true,extensions:{has:()=>false},state:{buffers:{depth:{setMask:()=>{}}}},getRenderTarget:()=>target,getActiveCubeFace:()=>face,getActiveMipmapLevel:()=>0,setRenderTarget:(value:T.WebGLRenderTarget|null,index=0)=>{target=value;face=index},getViewport:(v:T.Vector4)=>v.set(0,0,640,480),getScissor:(v:T.Vector4)=>v.set(0,0,640,480),getScissorTest:()=>true,setViewport:()=>{},setScissor:()=>{},setScissorTest:()=>{},render:(_s:T.Scene,c:T.Camera)=>{expect(home.visible).toBe(false);expect(neighbor.visible).toBe(true);expect(pane.visible).toBe(false);expect(sky.mesh.visible).toBe(true);expect(fake.shadowMap.needsUpdate).toBe(false);expect(c.getWorldDirection(new T.Vector3()).distanceTo(new T.Vector3(...expected[face]))).toBeLessThan(.001);faces.push(face)}}
  const capture=(now:number)=>env.capture(fake as unknown as T.WebGLRenderer,scene,cam,now)
  const wanted=new Set(['house-east']);env.request(wanted,'day:garden',0);expect(capture(100)).toBe(false)
  for(let i=0;i<6;i++){expect(capture(200+i*100)).toBe(true);expect(u.environmentReady.value).toBe(i===5?1:0);expect(home.visible).toBe(true);expect(neighbor.visible).toBe(true);expect(pane.visible).toBe(true);expect(fake.xr.enabled).toBe(true);expect(target).toBeNull()}
  expect(faces).toEqual([0,1,2,3,4,5]);expect(u.environmentMap.value).toBe(u2.environmentMap.value);expect(u.environmentCenter.value.toArray()).toEqual([4,2.6,6]);const old=u.environmentMap.value
  // Changing only viewing camera does not invalidate the cube cache.
  cam.position.set(1,2,3);env.request(wanted,'day:garden',900);expect(capture(1000)).toBe(false);expect(env.stats()).toMatchObject({passes:6,ready:1,size:128})
  env.request(wanted,'evening:garden',1100);for(let i=0;i<5;i++){expect(capture(1300+i*100)).toBe(true);expect(u.environmentMap.value).toBe(old)}
  expect(capture(1800)).toBe(true);expect(u.environmentMap.value).not.toBe(old);expect(env.stats()).toMatchObject({passes:12,ready:1,targets:2})
  env.invalidate();expect(u.environmentReady.value).toBe(0);expect(u.environmentMap.value).toBeNull();env.dispose();sky.dispose();pane.geometry.dispose();pane.material.dispose()
})

test('sky-glass material and planar shader can share the same neighborhood texture independently of active plane',()=>{
  const scene=new T.Group(),home=new T.Group();home.name='house-east';scene.add(home)
  const glass=new T.MeshBasicMaterial();glass.userData.skyGlass=true;const a=new T.Mesh(new T.BoxGeometry(1,1,.02),glass),b=new T.Mesh(new T.BoxGeometry(1,1,.02),glass);a.userData.glazing=b.userData.glazing=true;home.add(a,b)
  const sky=createDaySky();sky.glaze(scene,{width:7.2,depth:10.59})
  expect(a.material.userData.windowEnvironment).toBe(b.material.userData.windowEnvironment)
  const u=a.material.userData.windowEnvironment;expect(u.environmentReady.value).toBe(0);expect(glass.customProgramCacheKey()).toBe('sky-glass-v3')
  sky.dispose();a.geometry.dispose();b.geometry.dispose();glass.dispose()
})

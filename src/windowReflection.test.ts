import {expect,test} from 'vitest'
import * as T from 'three'
import {coplanar,glassPlane,terraceReflectionOpening,windowFresnel,createWindowReflections,displayReflectionAlpha,reflectionCrop} from './windowReflection'
import {clearRasterGlazing} from './windowGlazing'

test('Schlick reflectance is symmetric, weak face on and stronger oblique',()=>{
  expect(windowFresnel(1)).toBeCloseTo(.04,8)
  expect(windowFresnel(-1)).toBeCloseTo(.04,8)
  expect(windowFresnel(.5)).toBeCloseTo(.07,8)
  expect(windowFresnel(Math.cos(80*Math.PI/180))).toBeCloseTo(.410,2)
  expect(windowFresnel(0)).toBeCloseTo(1,8)
  expect(windowFresnel(.2)).toBe(windowFresnel(-.2))
})
test('dark LDR approximate alpha is bounded, with no change in daylight',()=>{
  const f=windowFresnel(1);expect(displayReflectionAlpha(f,0)).toBe(f);expect(displayReflectionAlpha(f,1)).toBeCloseTo(.16);expect(displayReflectionAlpha(1,1)).toBe(1)
})
test('only real EG terrace openings are selected, not bathroom, balcony or DFF',()=>{
  for(const id of ['e06w-living-south','e06-terrace','garden-fixed','terrace','garden-door-west','garden-door-east'])expect(terraceReflectionOpening('EG',id)).toBe(true)
  for(const id of ['e03-hall-fixed','e04-kitchen','wc','o04-sleep-south','d01-child1-east','e05-living-fixed'])expect(terraceReflectionOpening('EG',id)).toBe(false)
  expect(terraceReflectionOpening('OG','e06-terrace')).toBe(false)
})
test('glazing follows actual rotated sash and mirrored west instance; no coplanar cross-house match',()=>{
  const eye=new T.Vector3(2,1,1),home=new T.Group();home.name='house-east';const other=new T.Group();other.name='house-west';other.scale.x=-1
  const mesh=()=>new T.Mesh(new T.BoxGeometry(1.2,2,.03),clearRasterGlazing())
  const a=mesh(),b=mesh(),c=mesh();a.position.set(1,1,3);b.position.set(2.2,1,3);c.position.set(1,1,3);home.add(a,b);other.add(c)
  const pa=glassPlane(a,eye),pb=glassPlane(b,eye),pc=glassPlane(c,eye)
  expect(pa.normal.z).toBeCloseTo(-1);expect(pc.normal.z).toBeCloseTo(-1)
  expect(coplanar(pa,pb)).toBe(true);expect(coplanar(pa,pc)).toBe(false)
  const swung=new T.Group();home.add(swung);swung.position.set(2,1,3);swung.rotation.y=Math.PI/4;const sash=mesh();sash.position.set(.6,0,0);swung.add(sash)
  const ps=glassPlane(sash,eye);expect(Math.abs(ps.normal.x)).toBeCloseTo(Math.SQRT1_2);expect(Math.abs(ps.normal.z)).toBeCloseTo(Math.SQRT1_2)
  expect(coplanar(pa,ps)).toBe(false)
  const front=glassPlane(a,new T.Vector3(1,1,4));expect(front.normal.z).toBeCloseTo(1)
  expect(windowFresnel(front.normal.z)).toBe(windowFresnel(pa.normal.z))
  for(const m of [a,b,c,sash]){m.geometry.dispose();m.material.dispose()}
})
test('nonregistered glazing remains transparent and unchanged when a reflection set is created and disposed',()=>{
  const root=new T.Group(),glass=clearRasterGlazing(),pane=new T.Mesh(new T.BoxGeometry(2,2,.03),glass);root.add(pane)
  const reflection=createWindowReflections(root,true);expect(reflection.stats()).toMatchObject({panes:0,passes:0,active:0})
  reflection.dispose();expect(pane.material).toBe(glass);expect(glass.transparent).toBe(true);expect(glass.depthWrite).toBe(false);expect(glass.side).toBe(T.FrontSide)
  pane.geometry.dispose();glass.dispose()
})

test('high-quality pass, visibility and shadow flags restore; camera motion, state and sash change refresh',()=>{
  const scene=new T.Scene(),home=new T.Group();home.name='house-east';scene.add(home)
  const glass=clearRasterGlazing(),pane=new T.Mesh(new T.BoxGeometry(1.6,2,.03),glass);pane.userData.glazing=true;pane.userData.terraceReflection=true;pane.position.set(1,1,3);home.add(pane)
  const hidden=new T.Mesh(new T.BoxGeometry(.03,.03,.03),glass);hidden.userData.glazing=true;hidden.visible=false;home.add(hidden)
  const camera=new T.PerspectiveCamera(60,4/3,.025,90);camera.position.set(1,1,1);camera.lookAt(pane.position)
  let target:any=null,draws=0,shadowOnPass:boolean[]=[]
  const fake={shadowMap:{autoUpdate:false,needsUpdate:true},xr:{enabled:true},autoClear:true,extensions:{has:()=>false},
    info:{render:{calls:44,triangles:123}},state:{buffers:{depth:{setMask:()=>{}}}},getDrawingBufferSize:(v:T.Vector2)=>v.set(640,480),
    getRenderTarget:()=>target,setRenderTarget:(value:any)=>{target=value},getViewport:(v:T.Vector4)=>v.set(0,0,640,480),getScissor:(v:T.Vector4)=>v.set(0,0,640,480),getScissorTest:()=>false,setViewport:()=>{},setScissor:()=>{},setScissorTest:()=>{},
    render:()=>{expect(pane.visible).toBe(false);expect(hidden.visible).toBe(false);shadowOnPass.push(fake.shadowMap.needsUpdate);draws++;fake.shadowMap.needsUpdate=false}}
  const r=createWindowReflections(home,true),draw=(key:string,now:number)=>r.update(fake as unknown as T.WebGLRenderer,scene,camera,key,now)
  expect(draw('a',1000)).toBe(true);expect(draws).toBe(1);expect(r.stats()).toMatchObject({passes:1,active:1,quality:"high",lastPassCalls:44})
  expect(target).toBeNull();expect(pane.visible).toBe(true);expect(hidden.visible).toBe(false);expect(fake.xr.enabled).toBe(true);expect(fake.shadowMap.needsUpdate).toBe(false);expect(shadowOnPass).toEqual([true])
  expect(draw('a',1010)).toBe(true);expect(draws).toBe(1)
  camera.position.x+=.03;camera.lookAt(pane.position);expect(draw('a',1040)).toBe(true);expect(draws).toBe(2)
  expect(draw('b',1041)).toBe(true);expect(draws).toBe(3)
  fake.shadowMap.needsUpdate=true;expect(draw('b',1042)).toBe(true);expect(draws).toBe(4);expect(shadowOnPass.at(-1)).toBe(true)
  pane.rotation.y=.3;expect(draw('b',1043)).toBe(true);expect(draws).toBe(5)
  camera.position.x+=.03;camera.lookAt(pane.position);expect(draw('b',1150)).toBe(true);expect(draws).toBe(6)
  expect(r.update(fake as unknown as T.WebGLRenderer,scene,camera,'b',1151,true)).toBe(true);expect(draws).toBe(7)
  camera.position.set(1,1,-20);camera.lookAt(pane.position);expect(draw('b',1250)).toBe(true);expect(draws).toBe(8)
  camera.lookAt(1,1,-30);expect(draw('b',1350)).toBe(false);expect(pane.material).toBe(glass);expect(draws).toBe(8)
  r.dispose();hidden.geometry.dispose();pane.geometry.dispose();glass.dispose()
})

test('a hidden-layer static batch original still blocks a reflection ray through a wall',()=>{
  const scene=new T.Scene(),home=new T.Group();home.name='house-east';scene.add(home)
  const pane=new T.Mesh(new T.BoxGeometry(1.6,2,.03),clearRasterGlazing());pane.position.set(1,1,3);pane.userData.glazing=true;pane.userData.terraceReflection=true;home.add(pane)
  const wall=new T.Mesh(new T.BoxGeometry(2,2,.15),new T.MeshStandardMaterial());wall.position.set(1,1,2);wall.userData.mirrorOccluder=true;wall.userData.staticBatchOriginal=true;wall.layers.disable(0);home.add(wall)
  const camera=new T.PerspectiveCamera(60,4/3,.025,90);camera.position.set(1,1,1);camera.lookAt(pane.position)
  const r=createWindowReflections(home,true)
  expect(r.update({} as T.WebGLRenderer,scene,camera)).toBe(false);expect(r.stats()).toMatchObject({passes:0,active:0,failed:false})
  r.dispose();for(const mesh of [wall,pane]){mesh.geometry.dispose();mesh.material.dispose()}
})

test('cropped high render retains exactly the same projected pixels per NDC unit, even for narrow edge-on panes',()=>{
  const proj=new T.Matrix4(),bounds=(width:number)=>[new T.Box3(new T.Vector3(-width/2,-.6,0),new T.Vector3(width/2,.6,0))]
  const broad=reflectionCrop(bounds(1.3),proj,1280,1920),edge=reflectionCrop(bounds(.012),proj,1280,1920)
  expect(edge.w).toBeLessThan(broad.w)
  for(const c of [broad,edge]){
    expect(c.transform.elements[0]*c.w).toBeCloseTo(1280,8)
    expect(c.transform.elements[5]*c.h).toBeCloseTo(1920,8)
  }
})
test('both visible perpendicular planes get independent high quality passes at grazing angles, with stable resolution during motion',()=>{
  const scene=new T.Scene(),home=new T.Group();home.name='house-east';scene.add(home)
  const make=(w:number,h:number,d:number,x:number,z:number)=>{
    const pane=new T.Mesh(new T.BoxGeometry(w,h,d),clearRasterGlazing());pane.userData.glazing=true;pane.userData.terraceReflection=true;pane.position.set(x,1.3,z);home.add(pane);return pane
  }
  const a=make(.03,1.8,1.4,7.2,9.3),b=make(1.4,1.8,.03,6,10.59)
  const cam=new T.PerspectiveCamera(82,1,.025,90);cam.position.set(8.7,1.4,12.1);cam.lookAt(6.7,1.3,9.9)
  let target:T.WebGLRenderTarget|null=null,size=480,draws=0
  const fake={shadowMap:{autoUpdate:false,needsUpdate:false},xr:{enabled:true},autoClear:true,extensions:{has:()=>false},
    info:{render:{calls:10,triangles:20}},state:{buffers:{depth:{setMask:()=>{}}}},getDrawingBufferSize:(v:T.Vector2)=>v.set(size,size),
    getRenderTarget:()=>target,setRenderTarget:(value:T.WebGLRenderTarget|null)=>{target=value},getViewport:(v:T.Vector4)=>v.set(0,0,size,size),getScissor:(v:T.Vector4)=>v.set(0,0,size,size),getScissorTest:()=>false,setViewport:()=>{},setScissor:()=>{},setScissorTest:()=>{},
    render:()=>{expect(a.visible).toBe(false);expect(b.visible).toBe(false);draws++}}
  const r=createWindowReflections(home,true,()=>false,()=>.5,()=>'',()=>[640,640]),draw=(now:number)=>r.update(fake as unknown as T.WebGLRenderer,scene,cam,'same',now)
  expect(draw(1000)).toBe(true);expect(r.stats()).toMatchObject({active:2,passes:2,quality:'high'});expect(a.material).not.toBe(b.material)
  const targets=r.stats().targets
  size=640;r.setMoving(false);expect(draw(1010)).toBe(true);expect(r.stats().targets).toEqual(targets);expect(draws).toBe(2)
  r.setMoving(true);size=320;cam.position.set(7.23,1.4,12.1);cam.lookAt(6.7,1.3,9.9)
  expect(draw(1020)).toBe(true);expect(r.stats()).toMatchObject({active:2,passes:4,quality:'high'});expect(a.material).not.toBe(b.material)
  r.dispose();for(const mesh of [a,b]){mesh.geometry.dispose();mesh.material.dispose()}
})

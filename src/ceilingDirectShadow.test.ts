import {expect,test,vi} from 'vitest'
import * as T from 'three'

test('actual exposed living ceiling blocks upstairs sun, without blocking sunlight through terrace window',async()=>{
 vi.stubGlobal('location',{search:'?variante=sitznische2'});vi.resetModules()
 const ctx=new Proxy({}, {get:(_,p)=>p==='createLinearGradient'||p==='createRadialGradient'?()=>({addColorStop(){}}):p==='createImageData'?(w:number,h:number)=>({data:new Uint8ClampedArray(w*h*4)}):p==='getImageData'?()=>({data:new Uint8ClampedArray(4)}):()=>{}})
 vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>ctx})})
 const {initialSettings:s,sunPosition}=await import('./context'),{buildScene}=await import('./scene'),{housePlacement}=await import('./model')
 const scene=buildScene('EG',true,true,true,false,true,{}, {east:s.windows,bathPlan:s.bathPlan,galleryPlan:s.galleryPlan},'shell',s.entryRecess)
 try{
  scene.setInteriorCeiling('beams','plaster');scene.group.updateMatrixWorld(true)
  const casters:T.Mesh[]=[]
  scene.group.traverseVisible(o=>{if(o instanceof T.Mesh&&o.layers.isEnabled(0)&&o.castShadow&&(/wall|slab|roof|ceiling|joist|frame|bay-lining/.test(o.name)))casters.push(o)})
  // Reverse the shadow-map ray, so FrontSide geometry here corresponds to
  // Three's default BackSide shadow material. The old slab is open below.
  const solarRay=(hour:number,point:T.Vector3)=>{
   const solar=sunPosition(hour,'march'),up=Math.sin(solar.altitude)
   const direction=new T.Vector3(-Math.sin(solar.azimuth)*Math.cos(solar.altitude),up,Math.cos(solar.azimuth)*Math.cos(solar.altitude)).normalize()
   point.add(new T.Vector3(housePlacement.x,0,housePlacement.z))
   return new T.Raycaster(point,direction,.00001,50).intersectObjects(casters,false)[0]
  }
  for(const [hour,x] of [[10.5,.55],[11.25,.55],[12.5,1.55]]){
   const hit=solarRay(hour,new T.Vector3(x,2.675,6.898725))
   expect(hit?.object.name).toBe('EG-exposed-bay-lining')
   expect(hit?.point.y).toBeCloseTo(2.89,5)
  }
  // Real morning/late-morning sunlight through the fixed terrace window
  // travels below its head and exits the actual facade without a blocker.
  expect(solarRay(11.25,new T.Vector3(1.5,.3,9.0))).toBeUndefined()
 }finally{scene.dispose();vi.unstubAllGlobals()}
},60000)

import {expect,test,vi} from 'vitest'
import * as T from 'three'

test.each(['','sitznische2'])('recess exposed return and north end have continuous exterior finishes; actual door jamb still splits: %s',async variant=>{
 vi.stubGlobal('location',{search:'?variante='+variant});vi.resetModules()
 const ctx=new Proxy({}, {get:(_,p)=>p==='createLinearGradient'||p==='createRadialGradient'?()=>({addColorStop(){}}):p==='createImageData'?(w:number,h:number)=>({data:new Uint8ClampedArray(w*h*4)}):p==='getImageData'?()=>({data:new Uint8ClampedArray(4)}):()=>{}})
 vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>ctx})})
 const {initialSettings:s}=await import('./context'),{buildScene}=await import('./scene'),{makeFloor}=await import('./model')
 const scene=buildScene('EG',true,true,true,false,true,{}, {east:s.windows,bathPlan:s.bathPlan,galleryPlan:s.galleryPlan},'shell',true)
 try{
  scene.group.updateMatrixWorld(true)
  const root=scene.group.getObjectByName('house-east')!,floor=makeFloor('EG','east',s.windows,true,s.bathPlan,s.galleryPlan)
  const main=floor.walls.find(w=>w.id==='east')!,cheek=floor.walls.find(w=>w.id==='entry-recess-south')!,back=floor.walls.find(w=>w.id==='entry-recess-back')!
  const walls:T.Mesh[]=[];root.traverseVisible(o=>{if(o instanceof T.Mesh&&o.name.startsWith('EG-wall-'))walls.push(o)})
  function materialAt(x:number,y:number,z:number,dir:T.Vector3,names:string[],distance=.10){
   const origin=root.localToWorld(new T.Vector3(x,y,z)),worldDir=dir.transformDirection(root.matrixWorld)
   const hit=new T.Raycaster(origin,worldDir,0,distance+.005).intersectObjects(walls.filter(o=>names.includes(o.name)))[0]
   expect(hit,`${x}/${y}/${z}`).toBeDefined()
   expect(hit.distance).toBeCloseTo(distance,4)
   return ((hit.object as T.Mesh).material as T.Material[])[hit.face!.materialIndex]
  }
  const cheekMat=materialAt(cheek.x+.60,1.5,cheek.z-.1,new T.Vector3(0,0,1),['EG-wall-entry-recess-south'])
  expect(cheekMat.userData.giWallReveal).toBeUndefined()
  // The actual north-facing cap of the main east wall is a continuation
  // of the recessed cheek, NOT a window reveal. Its whole width must use
  // the identical exterior finish, even in the outer half.
  for(const height of [.25,1.5,2.4])for(const fraction of [.10,.40,.60,.90]){
   const finish=materialAt(main.x+main.width*fraction,height,main.z-.1,new T.Vector3(0,0,1),['EG-wall-east'])
   expect(finish).toBe(cheekMat)
  }
  // Existing north-facing exterior cap of the recessed back wall is also
  // uninterrupted paint. Its door still has a white room-facing reveal.
  for(const fraction of [.10,.40,.60,.90]){
   expect(materialAt(back.x+back.width*fraction,1.5,back.z-.1,new T.Vector3(0,0,1),['EG-wall-entry-recess-back'])).toBe(cheekMat)
  }
  const door=back.openings.find(o=>o.id==='entrance')!,centre=back.x+back.width/2
  const inside=materialAt(centre-.07,1.3,back.z+door.start+.025,new T.Vector3(0,0,-1),['EG-wall-entry-recess-back'],.025)
  const outside=materialAt(centre+.07,1.3,back.z+door.start+.025,new T.Vector3(0,0,-1),['EG-wall-entry-recess-back'],.025)
  expect(inside.userData.giWallReveal).toBe(true)
  expect(outside).toBe(cheekMat)
 }finally{scene.dispose();vi.unstubAllGlobals()}
},60000)

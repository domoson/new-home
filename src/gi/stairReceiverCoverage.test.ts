import {expect,test,vi} from 'vitest'
import * as T from 'three'

test.each(['','sitznische2'])('real EG bottom tread, adjacent stair wall and overhead beam have continuous room receiver labels: %s',async variant=>{
 vi.stubGlobal('location',{search:'?variante='+variant});vi.resetModules()
 const ctx=new Proxy({}, {get:(_,p)=>p==='createLinearGradient'||p==='createRadialGradient'?()=>({addColorStop(){}}):p==='createImageData'?(w:number,h:number)=>({data:new Uint8ClampedArray(w*h*4)}):p==='getImageData'?()=>({data:new Uint8ClampedArray(4)}):()=>{}})
 vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>ctx})})
 const {initialSettings:s}=await import('../context'),{buildScene}=await import('../scene'),{floorIds,makeFloor,stairOpeningPartsFor}=await import('../model')
 const {ceilingBeams}=await import('../interiorCeiling'),{buildGiLayout,GI_RECEIVER_OFFSETS}=await import('./realtime')
 const scene=buildScene('EG',true,true,true,false,true,{}, {east:s.windows,bathPlan:s.bathPlan,galleryPlan:s.galleryPlan},'shell',s.entryRecess)
 try{
  scene.setInteriorCeiling('beams','plaster');scene.group.updateMatrixWorld(true)
  const root=scene.group.getObjectByName('house-east')!,plans=floorIds.map(id=>makeFloor(id,'east',s.windows,s.entryRecess,s.bathPlan,s.galleryPlan))
  const layout=buildGiLayout(scene,s,plans,true,true),label=layout.domains[0].regions.get('EG-stairs')!
  const {origin,step,dims,bytes}=layout.labels
  const sample=(p:T.Vector3)=>{
    const x=Math.floor((p.x-origin.x)/step),z=Math.floor((p.z-origin.y)/step),level=p.y>=6.03?3:p.y>=3.03?2:p.y>=0?1:0
    const index=((level*dims.y+z)*dims.x+x)*4
    return level===1&&bytes[index+3]<255&&bytes[index+1]&&p.y>=bytes[index+3]*.01?bytes[index+1]:bytes[index]
  }
  const walls:T.Mesh[]=[],steps:T.Mesh[]=[],joists:T.Mesh[]=[]
  root.traverseVisible(o=>{if(o instanceof T.Mesh){
    if(o.name==='EG-wall-eg_stair_s')walls.push(o)
    if(o.name==='stair-step-1')steps.push(o)
    if(o.name.startsWith('EG-exposed-joist'))joists.push(o)
  }})
  const ray=new T.Raycaster(),beam=ceilingBeams('EG').find(b=>b.z>5.1&&b.z+b.depth<6.075&&b.x<=2.4&&b.x+b.width>2.4)!
  function hitAt(meshes:T.Mesh[],xyz:T.Vector3,direction:T.Vector3){
    ray.set(root.localToWorld(xyz),direction.transformDirection(root.matrixWorld))
    const hit=ray.intersectObjects(meshes,false)[0]
    expect(hit,`${xyz.toArray()}`).toBeDefined()
    const n=hit.face!.normal.clone().transformDirection(hit.object.matrixWorld)
    let room=0
    for(const offset of GI_RECEIVER_OFFSETS){
      room=sample(hit.point.clone().addScaledVector(n,offset))
      if(room)break
    }
    return room
  }
  // All three distinct rendered surfaces cross the actual first stair tread.
  // The upstairs slab opening ends 26cm earlier than that tread; using only
  // its footprint left a whole unlabelled, bright 10cm receiver column.
  for(const x of [2.36,2.38,2.40,2.42,2.44]){
    for(const z of [5.55,6.065])expect(hitAt(steps,new T.Vector3(x,.6,z),new T.Vector3(0,-1,0)),`tread ${x}/${z}`).toBe(label)
    expect(hitAt(walls,new T.Vector3(x,1.3,5.95),new T.Vector3(0,0,1))).toBe(label)
    expect(hitAt(joists,new T.Vector3(x,2.5,beam.z+beam.depth/2),new T.Vector3(0,1,0))).toBe(label)
  }
  // Fix receiver occupancy, not the physical inter-storey opening: the
  // slab remains opaque above the first tread, and no vertical transfer ID
  // is added to the new receiver column under it.
  expect(stairOpeningPartsFor('OG').some(p=>2.4>=p.x&&2.4<=p.x+p.width&&5.55>=p.z&&5.55<=p.z+p.depth)).toBe(false)
  const p=root.localToWorld(new T.Vector3(2.4,1,5.55))
  const i=Math.floor((p.x-origin.x)/step),j=Math.floor((p.z-origin.y)/step),index=((dims.y+j)*dims.x+i)*4
  expect(bytes[index]).toBe(label)
  expect(bytes[index+2]).toBe(0)
  const under=root.localToWorld(new T.Vector3(.8,.4,4.38))
  const above=root.localToWorld(new T.Vector3(.8,2,4.38))
  expect(sample(under)).toBe(layout.domains[0].regions.get('EG-tech'))
  expect(sample(above)).toBe(label)
 }finally{scene.dispose();vi.unstubAllGlobals()}
},60000)

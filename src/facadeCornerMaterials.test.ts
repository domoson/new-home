import { expect,test,vi } from 'vitest'
import * as T from 'three'

test.each(['','sitznische2'])('exterior shell corner ends are facade throughout, not room-facing window reveal: %s',async variant=>{
  vi.stubGlobal('location',{search:'?variante='+variant});vi.resetModules()
  const ctx=new Proxy({}, {get:(_,p)=>p==='createLinearGradient'||p==='createRadialGradient'?()=>({addColorStop(){}}):p==='createImageData'?(w:number,h:number)=>({data:new Uint8ClampedArray(w*h*4)}):p==='getImageData'?()=>({data:new Uint8ClampedArray(4)}):()=>{}})
  vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>ctx})})
  const {initialSettings:s}=await import('./context'),{buildScene}=await import('./scene')
  const {makeFloor,elevations,houseEnvelope}=await import('./model')
  const scene=buildScene('EG',true,true,true,false,true,{}, {east:s.windows,west:s.west.windows,bathPlan:s.bathPlan,galleryPlan:s.galleryPlan},'detailed',s.entryRecess)
  try {
    scene.group.updateMatrixWorld(true)
    let checked=0
    for(const side of ['east','west'] as const){
      const root=scene.group.getObjectByName('house-'+side)!
      for(const id of ['EG','OG','DG'] as const){
        const envelope=houseEnvelope(id),plan=makeFloor(id,side,side==='east'?s.windows:s.west.windows,side==='east'&&s.entryRecess,side==='east'?s.bathPlan:undefined,side==='east'?s.galleryPlan:undefined)
        for(const wall of plan.walls.filter(w=>w.axis==='z'&&['east','west','entry-recess-back'].includes(w.id))){
          const meshes:T.Mesh[]=[];root.traverseVisible(o=>{if(o instanceof T.Mesh&&o.name===id+'-wall-'+wall.id)meshes.push(o)})
          for(const [z,direction] of [[envelope.z,1],[envelope.z+envelope.depth,-1]]){
            if(Math.abs(z-wall.z)>1e-6&&Math.abs(z-wall.z-wall.depth)>1e-6)continue
            const y=elevations[id]+(id==='DG'?.07:1.3)
            for(const fraction of [.10,.40,.60,.90]){
              const origin=root.localToWorld(new T.Vector3(wall.x+wall.width*fraction,y,z-direction*.1))
              const ray=new T.Raycaster(origin,new T.Vector3(0,0,direction).transformDirection(root.matrixWorld),0,.12)
              const hit=ray.intersectObjects(meshes)[0]
              // A corner window may physically remove this face.
              if(!hit)continue
              expect(hit.distance).toBeCloseTo(.1,5)
              const mat=((hit.object as T.Mesh).material as T.Material[])[hit.face!.materialIndex]
              expect(mat.userData.giWallReveal,`${side}/${id}/${wall.id}/${z}/${fraction}`).toBeUndefined()
              if(wall.id==='entry-recess-back')expect((mat as T.MeshStandardMaterial).color.getHexString()).toBe(new T.Color(s.facade).getHexString())
              else expect(mat.customProgramCacheKey(),`${side}/${id}/${wall.id}/${z}/${fraction}`).toContain('facade-profiles')
              checked++
            }
          }
        }
      }
    }
    expect(checked).toBeGreaterThan(35)
  }finally{scene.dispose();vi.unstubAllGlobals()}
},60000)

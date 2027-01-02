import {expect,test,vi} from 'vitest'
import * as T from 'three'

test.each(['','sitznische2'])('interior masonry jamb and head use white room-side finish, exterior unchanged: %s',async variant=>{
  vi.stubGlobal('location',{search:'?variante='+variant});vi.resetModules()
  const ctx=new Proxy({}, {get:(_,p)=>p==='createLinearGradient'||p==='createRadialGradient'?()=>({addColorStop(){}}):p==='createImageData'?(w:number,h:number)=>({data:new Uint8ClampedArray(w*h*4)}):p==='getImageData'?()=>({data:new Uint8ClampedArray(4)}):()=>{}})
  vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>ctx})})
  const {initialSettings:s}=await import('./context'),{buildScene}=await import('./scene')
  const {makeFloor,elevations}=await import('./model')
  const model=buildScene('EG',true,true,true,false,true,{}, {east:s.windows,west:s.west.windows,bathPlan:s.bathPlan,galleryPlan:s.galleryPlan},'detailed',s.entryRecess)
  try {
    model.group.updateMatrixWorld(true)
    let checked=0
    for(const side of ['east','west'] as const){
      const root=model.group.getObjectByName('house-'+side)!
      for(const id of ['EG','OG','DG'] as const){
        const plan=makeFloor(id,side,side==='east'?s.windows:s.west.windows,side==='east'&&s.entryRecess,side==='east'?s.bathPlan:undefined,side==='east'?s.galleryPlan:undefined)
        for(const wall of plan.walls.filter(w=>['south','north','east'].includes(w.id))){
          const meshes:T.Mesh[]=[]
          root.traverseVisible(o=>{if(o instanceof T.Mesh&&o.name===id+'-wall-'+wall.id)meshes.push(o)})
          for(const o of wall.openings.filter(o=>o.kind==='window')){
            const alongX=wall.axis==='x',middle=alongX?wall.z+wall.depth/2:wall.x+wall.width/2
            const start=(alongX?wall.x:wall.z)+o.start
            const sign=wall.id==='north'?1:-1
            function ray(through:number,head=false){
              const along=head?start+o.width/2:start+.025
              const height=elevations[id]+o.sill+(head?o.height-.025:o.height/2)
              const origin=root.localToWorld(new T.Vector3(alongX?along:through,height,alongX?through:along))
              const direction=(head?new T.Vector3(0,1,0):alongX?new T.Vector3(-1,0,0):new T.Vector3(0,0,-1)).transformDirection(root.matrixWorld)
              return new T.Raycaster(origin,direction,0,.06).intersectObjects(meshes)[0]
            }
            const inner=ray(middle+sign*.07),outer=ray(middle-sign*.07)
            // Roof gable windows and corner openings may omit a particular
            // nominal jamb; all physically present cut faces are classified.
            if(!inner||!outer)continue
            const mat=(hit:T.Intersection)=>((hit.object as T.Mesh).material as T.Material[])[hit.face!.materialIndex] as T.MeshStandardMaterial
            expect(inner.distance).toBeCloseTo(.025,4)
            expect(outer.distance).toBeCloseTo(.025,4)
            expect(mat(inner).userData.giWallReveal,`${side}/${id}/${o.id}`).toBe(true)
            expect(mat(inner).color.getHexString()).toBe('ffffff')
            expect(mat(inner).customProgramCacheKey()).toContain('inset')
            expect(mat(outer).userData.giWallReveal).toBeUndefined()
            expect(mat(outer).customProgramCacheKey()).not.toContain('daylight-v9')
            const head=ray(middle+sign*.07,true)
            if(head)expect(mat(head).userData.giWallReveal).toBe(true)
            // A raised sill is wall masonry, unlike the zero-sill oak slab
            // tested separately. Its inner half must keep the inset receiver.
            if(o.sill>.06){
              const along=start+o.width/2
              const origin=root.localToWorld(new T.Vector3(alongX?along:middle+sign*.09,elevations[id]+o.sill+.025,alongX?middle+sign*.09:along))
              const sill=new T.Raycaster(origin,new T.Vector3(0,-1,0),0,.06).intersectObjects(meshes)[0]
              if(sill)expect(mat(sill).userData.giWallReveal).toBe(true)
            }

            checked++
          }
        }
      }
    }
    expect(checked).toBeGreaterThan(10)
    // Exact supplied dinner-view black strip on the inner south jamb. It is
    // exposed masonry, not the nearby dark outer aluminum frame or seal.
    if(variant==='sitznische2'){
      const east=model.group.getObjectByName('house-east')!
      const camera=new T.PerspectiveCamera(55,784/544,.025,90)
      camera.position.set(6.480000019073486,1.6749999761581421,6.659999847412109)
      camera.rotation.set(-.08510041536308506,2.367794897885052,0,'YXZ');camera.updateMatrixWorld(true)
      const meshes:T.Mesh[]=[];east.traverseVisible(o=>{if(o instanceof T.Mesh&&o.name==='EG-wall-south')meshes.push(o)})
      for(let x=261;x<=268;x++){
        const ray=new T.Raycaster();ray.setFromCamera(new T.Vector2(2*(x+.5)/784-1,1-2*200.5/544),camera)
        const hit=ray.intersectObjects(meshes)[0]
        expect(hit).toBeDefined()
        const material=((hit.object as T.Mesh).material as T.Material[])[hit.face!.materialIndex]
        expect(material.userData.giWallReveal).toBe(true)
      }
    }
  }finally{model.dispose();vi.unstubAllGlobals()}
},60000)

test('finish split preserves the original wall surface and bounds without added overlap or caps',async()=>{
  const {splitWallRevealGeometry}=await import('./wallRevealGeometry')
  const original=new T.BoxGeometry(.8,2.4,.191)
  const split=splitWallRevealGeometry(original,'z',.06,-1)
  try {
    const area=(g:T.BufferGeometry)=>{
      const p=g.attributes.position
      let total=0
      for(let i=0;i<(g.index?.count??p.count)-2;i+=3){
        const [a,b,c]=[0,1,2].map(j=>new T.Vector3().fromBufferAttribute(p,g.index?g.index.getX(i+j):i+j))
        total+=b.sub(a).cross(c.sub(a)).length()/2
      }
      return total
    }
    expect(area(split)).toBeCloseTo(area(original),6)
    original.computeBoundingBox();split.computeBoundingBox()
    expect(split.boundingBox!.min.distanceTo(original.boundingBox!.min)).toBeLessThan(1e-8)
    expect(split.boundingBox!.max.distanceTo(original.boundingBox!.max)).toBeLessThan(1e-8)
    expect(split.groups.map(g=>g.materialIndex)).toEqual([0,1,2])
    // No new face normal to the split plane except the pre-existing ends.
    const p=split.attributes.position,n=split.attributes.normal
    for(let i=0;i<p.count;i++)if(Math.abs(n.getZ(i))>.99)expect(Math.abs(p.getZ(i))).toBeCloseTo(.191/2,6)
  }finally{original.dispose();split.dispose()}
})

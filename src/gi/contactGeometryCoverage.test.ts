import {test,expect,vi} from 'vitest'
import * as T from 'three'
import {MeshBVH} from 'three-mesh-bvh'

const triCount=(m:T.Mesh)=>(m.geometry.index?.count??m.geometry.attributes.position.count)/3
const countBy=(meshes:T.Mesh[],key:(m:T.Mesh)=>string)=>{
  const groups:Record<string,{meshes:number;triangles:number;receiverMeshes:number;receiverVertices:number;vertices:number}>={}
  for(const m of meshes){
    const row=groups[key(m)]??={meshes:0,triangles:0,receiverMeshes:0,receiverVertices:0,vertices:0}
    row.meshes++;row.triangles+=triCount(m);row.vertices+=m.geometry.attributes.position.count
    const uv=m.geometry.attributes.rtContactUV
    if(uv){row.receiverMeshes++;for(let i=0;i<uv.count;i++)if(uv.getX(i)!==0||uv.getY(i)!==0)row.receiverVertices++}
  }
  return groups
}
function waitFor(check:()=>boolean,timeout=60000){return new Promise<void>((resolve,reject)=>{
  const start=Date.now();const tick=()=>check()?resolve():Date.now()-start>timeout?reject(Error('atlas timed out')):setTimeout(tick,10);tick()
})}

test('actual Sitznische short-contact coverage diagnostic: support feet, floor, wall, steps and reveals',async()=>{
  vi.stubGlobal('location',{search:'?variante=sitznische2'})
  vi.resetModules()
  const ctx=new Proxy({}, {get:(_,key)=>key==='createLinearGradient'||key==='createRadialGradient'?()=>({addColorStop(){}}):key==='createImageData'||key==='getImageData'?(w=1,h=1)=>({data:new Uint8ClampedArray(w*h*4)}):()=>{}})
  vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>ctx})})
  try{
    const {initialSettings:s}=await import('../context')
    const {buildScene}=await import('../scene')
    const {createContactAtlas,contactOcclusion}=await import('./referenceAtlas')
    const model=buildScene('EG',true,true,true,false,true,{east:false},{east:s.windows,bathPlan:s.bathPlan,galleryPlan:s.galleryPlan},'shell',s.entryRecess)
    model.setInteriorCeiling(s.interiorCeiling,s.interiorCeilingOG)
    model.group.updateWorldMatrix(true,true)
    const house=model.group.getObjectByName('house-east')!
    const all:T.Mesh[]=[];house.traverseVisible(o=>{if(o instanceof T.Mesh)all.push(o)})
    const selected=all.filter(m=>/^(?:dining|sofa|coffee|kitchen-stool)/.test(m.userData.furniture??''))
    const nearFloor=selected.filter(m=>{
      const b=new T.Box3().setFromObject(m),sz=b.getSize(new T.Vector3())
      return b.min.y<.33&&b.max.y>.002&&Math.max(sz.x,sz.y,sz.z)>.01
    })
    expect(nearFloor.length).toBeGreaterThan(10)
    const leg=selected.find(m=>/^dining-chair/.test(m.userData.furniture)&&m.geometry.type==='CylinderGeometry'&&new T.Box3().setFromObject(m).min.y<.02)!
    const floor=all.find(m=>m.name==='EG-slab')!
    expect(leg).toBeDefined();expect(floor).toBeDefined()
    // Ground-contact visibility oracle from an independent real rendered
    // support geometry, not an axis-aligned furniture bounding box.
    const realLeg=leg.geometry.clone().applyMatrix4(leg.matrixWorld),legBvh=new MeshBVH(realLeg)
    const floorGeometry=new T.BoxGeometry(2,.10,2).translate(0,-.05,0),empty=new MeshBVH(floorGeometry)
    const b=new T.Box3().setFromObject(leg),centre=b.getCenter(new T.Vector3())
    const n=new T.Vector3(0,1,0),a=new T.Vector3(1,0,0),v=new T.Vector3(0,0,1)
    const samples:T.Vector3[]=[]
    for(let i=0;i<16;i++){
      const angle=i*Math.PI/8
      for(const r of [.025,.04,.055,.075,.11]){
        const p=new T.Vector3(centre.x+Math.cos(angle)*r,.001,centre.z+Math.sin(angle)*r)
        if(!legBvh.raycastFirst(new T.Ray(p.clone(),n),T.DoubleSide,.001,.04))samples.push(p)
      }
    }
    const scored=samples.map(p=>({p,real:contactOcclusion(legBvh,p,n,a,v,64)})).sort((l,r)=>l.real-r.real)
    const near=scored[0],far=new T.Vector3(centre.x+.8,0,centre.z+.8)
    expect(near.real).toBeLessThan(.97)
    expect(contactOcclusion(empty,near.p,n,a,v,64)).toBeCloseTo(1)
    expect(contactOcclusion(legBvh,far,n,a,v,64)).toBeCloseTo(1)
    const originalFloor=floor.geometry
    const atlas=createContactAtlas({model,settings:s,renderer:{capabilities:{maxTextureSize:2048}} as T.WebGLRenderer,mobile:true})
    try{
      await waitFor(()=>atlas.stats().status!=='pending')
      expect(atlas.stats().status).toBe('ready')
      expect(floor.geometry.attributes.rtContactUV).toBeDefined()
      const counts=countBy(selected,m=>m.geometry.type)
      const low=countBy(nearFloor,m=>m.geometry.type)
      const receivers=countBy(all.filter(m=>/^(?:EG-slab|EG-wall-(?:south|eg_mediawall)|stair-|.*(?:reveal|lining)|EG-tile)/i.test(m.name)),m=>
        m.name==='EG-slab'?'EG floor':/^EG-wall-/.test(m.name)?'dining/front wall':/^stair-/.test(m.name)?'stair solids':/EG-tile/.test(m.name)?'tiles':'reveal/lining')
      const shader={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'// REALTIME_GI_BAKED_BLEND'} as unknown as T.WebGLProgramParametersWithUniforms
      const floorMaterial=(floor.material as T.Material[])[2]
      floorMaterial.onBeforeCompile(shader,{} as T.WebGLRenderer)
      const tex=(shader.uniforms as Record<string,{value:unknown}>).rtContactAtlas.value as T.DataTexture
      const uv=floor.geometry.attributes.rtContactUV,positions=floor.geometry.attributes.position
      const patchUV=floor.geometry.attributes.rtContactPatchUV
      expect(patchUV).toBeDefined()
      const pmap=(shader.uniforms as Record<string,{value:unknown}>).rtContactPatchMap.value as T.Vector4
      const pmeters=(shader.uniforms as Record<string,{value:unknown}>).rtContactPatchMeters.value as T.Vector2
      const at=(p:T.Vector3,usePatch=true)=>{
        const hit=new T.Raycaster(p.clone().setY(.05),new T.Vector3(0,-1,0)).intersectObject(floor,false)[0]
        if(!hit?.face)return NaN
        const local=floor.worldToLocal(hit.point.clone()),{a,b,c}=hit.face
        const weights=T.Triangle.getBarycoord(local,new T.Vector3().fromBufferAttribute(positions,a),new T.Vector3().fromBufferAttribute(positions,b),new T.Vector3().fromBufferAttribute(positions,c),new T.Vector3())
        if(!weights)return NaN
        const u=uv.getX(a)*weights.x+uv.getX(b)*weights.y+uv.getX(c)*weights.z,v=uv.getY(a)*weights.x+uv.getY(b)*weights.y+uv.getY(c)*weights.z
        const bilinear=(u:number,v:number)=>{
        const x=u*tex.image.width-.5,y=v*tex.image.height-.5
        const x0=Math.floor(x),y0=Math.floor(y),fx=x-x0,fy=y-y0
        const data=tex.image.data as Uint8Array
        const sample=(a:number,b:number)=>data[(b*tex.image.width+a)*4]/255
        return sample(x0,y0)*(1-fx)*(1-fy)+sample(x0+1,y0)*fx*(1-fy)+sample(x0,y0+1)*(1-fx)*fy+sample(x0+1,y0+1)*fx*fy
        }
        const coarse=bilinear(u,v)
        if(!usePatch)return coarse
        const pu=patchUV.getX(a)*weights.x+patchUV.getX(b)*weights.y+patchUV.getX(c)*weights.z
        const pv=patchUV.getY(a)*weights.x+patchUV.getY(b)*weights.y+patchUV.getY(c)*weights.z
        if(pu<0||pu>1||pv<0||pv>1)return coarse
        const confidence=T.MathUtils.smoothstep(Math.min(Math.min(pu,1-pu)*pmeters.x,Math.min(pv,1-pv)*pmeters.y),0,.09)
        return T.MathUtils.lerp(coarse,bilinear(pmap.x+pu*pmap.z,pmap.y+pv*pmap.w),confidence)
      }
      const baselineNear=at(near.p,false),baselineFar=at(far,false)
      const detailedNear=at(near.p),detailedFar=at(far)
      const visibleContacts=scored.slice(0,12).map(s=>({oracle:s.real,coarse:at(s.p,false),detail:at(s.p)}))
      const best=visibleContacts.reduce((a,b)=>a.detail<b.detail?a:b)
      expect(atlas.stats().supportTriangles).toBeGreaterThan(5000)
      expect(atlas.stats().patch?.metersPerTexel).toBeLessThan(.031)
      expect(best.detail).toBeLessThan(.75)// measured visible contact, no painted decal
      expect(best.detail).toBeLessThan(best.coarse-.025)
      expect(Math.abs(detailedFar-baselineFar)).toBeLessThan(.02)
      expect(shader.fragmentShader).toContain('visibility=mix(visibility,detail,confidence)')
      expect(shader.fragmentShader).toContain('dot(giContactFlow,obstruction)')
      expect(shader.fragmentShader.match(/reflectedLight.indirectDiffuse \*=/g)?.length).toBe(1)
      const floorHit=new T.Raycaster(near.p.clone().setY(.05),new T.Vector3(0,-1,0)).intersectObject(floor,false)[0]
      const fa=floorHit.face!
      const densities=[ [fa.a,fa.b],[fa.a,fa.c],[fa.b,fa.c] ].map(([i,j])=>Math.hypot((uv.getX(i)-uv.getX(j))*tex.image.width,(uv.getY(i)-uv.getY(j))*tex.image.height)/new T.Vector3().fromBufferAttribute(positions,i).distanceTo(new T.Vector3().fromBufferAttribute(positions,j)))
      const missed=all.filter(m=>/^(?:stair-|.*(?:reveal|lining))/i.test(m.name)&&!m.geometry.attributes.rtContactUV).map(m=>({name:m.name,type:m.geometry.type,vertices:m.geometry.attributes.position.count}))
      console.info('CONTACT_GEOMETRY_DIAGNOSTIC',JSON.stringify({stats:atlas.stats(),counts,low,receivers,floorPxPerMeter:densities,missed,
        actualLeg:{triangles:triCount(leg),legacyBoxEligible:leg.geometry.type==='BoxGeometry',position:near.p.toArray(),actualNear:near.real,actualFar:1,atlasNear:baselineNear,atlasFar:baselineFar,detailedNear,detailedFar,best}}))
      expect(Number.isFinite(baselineNear)).toBe(true)
      expect(Number.isFinite(baselineFar)).toBe(true)
      expect(atlas.stats().triangles).toBeLessThanOrEqual(55000)
      expect(atlas.stats().samples).toBeLessThanOrEqual(23400)
    }finally{
      atlas.dispose();expect(floor.geometry).toBe(originalFloor)
      realLeg.dispose();floorGeometry.dispose();model.dispose()
    }
  }finally{vi.unstubAllGlobals()}
},90000)

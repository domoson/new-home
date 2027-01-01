import * as T from 'three'
import { MeshBVH, SAH } from 'three-mesh-bvh'
import type { SceneModel } from '../scene'
import type { SceneSettings } from '../context'

/** A local, static contact-occlusion atlas (NOT the demo's directional light bake).
 * It attenuates only the dynamic renderer's diffuse indirect irradiance. No
 * illumination, lamp, sky, or solar energy is added. Recomputed for the live
 * model; no state- or material-dependent baked data are ever reused.
 */
const marker = '// REALTIME_GI_BAKED_BLEND'
const attr = 'rtContactUV'
const MAX_DISTANCE = .32
const MIN_CHART_AREA = .018
const MAX_OCCLUDER_TRIANGLES = 55_000
const structural = /^(?:(?:EG|OG|DG|KG)-(?:wall-|slab|tile-|plaster-infill|ceiling|stair-ceiling|exposed-joist|oak-skirting)|stair-(?!handrail)|attic-ceiling|storage-soffit|storage-fascia|soffit-return|passage-soffit|passage-fascia)/
const cabinet = /^(?:furniture-body-|kitchen-module-|kitchen-front-|dining-standalone-|sofa-|sideboard-|furniture-)/

type Chart = {
  mesh: Receiver; verts: number[]; n: T.Vector3; a: T.Vector3; b: T.Vector3; d: number;
  loA: number; hiA: number; loB: number; hiB: number;
  x: number; y: number; w: number; h: number;
}
type Receiver = { object:T.Mesh; geo:T.BufferGeometry; points:T.Vector3[]; charts:Chart[] }
type Prepared = { receivers:Receiver[]; charts:Chart[]; bvh:MeshBVH; width:number; height:number; samples:number; triangles:number }
export type ContactAtlasStats = { status:'pending'|'ready'|'fallback'|'disposed'; receivers:number; charts:number; samples:number; done:number; rays:number; triangles:number; texture:[number,number]; ms:number; compiled:number; reason?:string }

type Options={model:SceneModel; settings:SceneSettings; renderer:T.WebGLRenderer; mobile:boolean; onReady?:()=>void}
const staticOpaque = (m:T.Material) => m.visible && m.colorWrite && !m.transparent && m.opacity>=.99 && !(m as T.MeshPhysicalMaterial).transmission
const mats = (o:T.Mesh) => Array.isArray(o.material)?o.material:[o.material]
const isDynamicDescendant=(o:T.Object3D, dynamic:Set<T.Object3D>)=>{for(let p:T.Object3D|null=o;p;p=p.parent)if(dynamic.has(p))return true;return false}
const isStructural=(o:T.Mesh)=>structural.test(o.name)
const isStaticBoxFurniture=(o:T.Mesh)=>o.geometry.type==='BoxGeometry' && (Boolean(o.userData.furniture)||cabinet.test(o.name))
const clamp = (x:number,a:number,b:number) => Math.min(b,Math.max(a,x))
const nowMs=()=>typeof performance!=='undefined'?performance.now():Date.now()

/** Only settings that affect static shape/visibility. Lighting, people,
 * blinds and door motion intentionally cannot invalidate/contact-bake.
 * Model-owned geometry revisions call invalidate explicitly or recreate bridge.
 */
export function contactStructureKey(s:SceneSettings) {
  return JSON.stringify([s.familyStudy,s.bathPlan,s.galleryPlan,s.entryRecess,s.windows,s.west?.windows,s.westHouseView,
    s.interiorCeiling,s.interiorCeilingOG,s.dgDrempel])
}

function chartsFor(object:T.Mesh):Receiver|null {
  const geo=object.geometry as T.BufferGeometry, pos=geo.attributes.position, norm=geo.attributes.normal
  if(!pos||!norm||!pos.count||pos.count>40_000) return null
  const matrix=object.matrixWorld, nm=new T.Matrix3().getNormalMatrix(matrix)
  const points=Array.from({length:pos.count},(_,i)=>new T.Vector3().fromBufferAttribute(pos,i).applyMatrix4(matrix))
  const normals=Array.from({length:norm.count},(_,i)=>new T.Vector3().fromBufferAttribute(norm,i).applyNormalMatrix(nm))
  const receiver:Receiver={object,geo,points,charts:[]}
  const groups=new Map<string,Chart>(), owners=new Map<number,Chart>(), index=geo.index
  const count=index?.count??pos.count
  for(let i=0;i+2<count;i+=3){
    const ids=[index?.getX(i)??i,index?.getX(i+1)??(i+1),index?.getX(i+2)??(i+2)]
    const n=normals[ids[0]], p=points[ids[0]]
    if(!n||!p||n.lengthSq()<.9||ids.some(id=>n.dot(normals[id])<.99999))continue
    const d=p.dot(n)
    if(ids.some(id=>Math.abs(points[id].dot(n)-d)>.0005))continue
    const key=[n.x,n.y,n.z,d].map(v=>Math.round(v*10_000)).join(',')
    let c=groups.get(key)
    if(!c){
      const a=new T.Vector3().crossVectors(n,Math.abs(n.y)>.9?new T.Vector3(1,0,0):new T.Vector3(0,1,0)).normalize()
      const b=new T.Vector3().crossVectors(n,a).normalize()
      c={mesh:receiver,verts:[],n,a,b,d,loA:Infinity,hiA:-Infinity,loB:Infinity,hiB:-Infinity,x:0,y:0,w:0,h:0};groups.set(key,c)
    }
    for(const id of ids){
      if(owners.has(id) && owners.get(id)!==c)return null // shared nonplanar vertices cannot use an unambiguous chart
      if(owners.has(id))continue
      owners.set(id,c); c.verts.push(id)
      const q=points[id],u=q.dot(c.a),v=q.dot(c.b)
      c.loA=Math.min(c.loA,u);c.hiA=Math.max(c.hiA,u);c.loB=Math.min(c.loB,v);c.hiB=Math.max(c.hiB,v)
    }
  }
  receiver.charts=[...groups.values()].filter(c=>(c.hiA-c.loA)*(c.hiB-c.loB)>=MIN_CHART_AREA)
  return receiver.charts.length?receiver:null
}

/** Copy actual triangles. No bounding-box substitutes, movable shutters,
 * vehicles, people, doors or transparent surfaces are allowed into the BVH. */
function meshTriangles(object:T.Mesh, out:number[]) {
  const g=object.geometry as T.BufferGeometry, p=g.attributes.position, idx=g.index
  if(!p)return
  const n=idx?.count??p.count
  if(out.length/9+n/3>MAX_OCCLUDER_TRIANGLES)return
  const v=new T.Vector3()
  for(let i=0;i+2<n;i+=3){for(let j=0;j<3;j++){
    v.fromBufferAttribute(p,idx?.getX(i+j)??i+j).applyMatrix4(object.matrixWorld)
    out.push(v.x,v.y,v.z)
  }}
}

function packCharts(charts:Chart[],width:number,maxH:number,budget:number,mobile:boolean) {
  // Adaptive density for a bounded working set; no atlas edge can overlap.
  const area=charts.reduce((sum,c)=>sum+(c.hiA-c.loA)*(c.hiB-c.loB),0)
  let density=Math.min(mobile?11:17, Math.sqrt(budget/Math.max(1,area))*.83)
  for(let attempt=0;attempt<7;attempt++){
    for(const c of charts){c.w=clamp(Math.ceil((c.hiA-c.loA)*density)+1,2,Math.floor(width/2)-2);c.h=clamp(Math.ceil((c.hiB-c.loB)*density)+1,2,Math.floor(maxH/2)-2)}
    charts.sort((a,b)=>b.h-a.h||b.w-a.w)
    let x=2,y=2,row=0,samples=0
    for(const c of charts){
      if(x+c.w+1>=width){x=1;y+=row+2;row=0}
      c.x=x;c.y=y; x+=c.w+2;row=Math.max(row,c.h);samples+=c.w*c.h
    }
    const height=y+row+1
    if(height<=maxH && samples<=budget*1.3)return {height,samples}
    density*=.72
  }
  return null
}

function prepare(model:SceneModel,maxTexture:number,mobile:boolean):Prepared|null {
  model.group.updateWorldMatrix(true,true)
  const dynamic=new Set<T.Object3D>(model.doors.map(d=>d.pivot))
  const receivers:Receiver[]=[], positions:number[]=[]
  // The actual architecture is processed first, so furniture can never
  // exhaust the static-triangle cap before walls, ceiling and stairs.
  const objects:T.Mesh[]=[]
  model.group.traverseVisible(o=>{
    if(!(o instanceof T.Mesh)||o instanceof T.InstancedMesh||o instanceof T.SkinnedMesh||(!o.layers.isEnabled(0)&&!o.userData.staticBatchOriginal)||o.userData.staticBatchProxy||!mats(o).every(staticOpaque)||isDynamicDescendant(o,dynamic)||o.userData.rasterFixture)return
    if(isStructural(o)||isStaticBoxFurniture(o))objects.push(o)
  })
  for(const o of objects.filter(isStructural)){meshTriangles(o,positions);const r=chartsFor(o);if(r)receivers.push(r)}
  for(const o of objects.filter(o=>!isStructural(o)))meshTriangles(o,positions)
  const charts=receivers.flatMap(r=>r.charts)
  const width=Math.min(maxTexture,mobile?512:1024),maxH=width
  if(width<128||!positions.length||!charts.length||charts.length>2500)return null
  const packed=packCharts(charts,width,maxH,mobile?18_000:44_000,mobile)
  if(!packed)return null
  const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  const bvh=new MeshBVH(geometry,{strategy:SAH,maxLeafSize:8})
  return {bvh,receivers,charts,width,height:packed.height,samples:packed.samples,triangles:positions.length/9}
}

/** Pair each normal with deterministic cosine-weighted directions, and
 * smoothly reduce the contribution of hits as their distance approaches the
 * local radius. A permanently closed door is deliberately absent. */
export function contactOcclusion(bvh:MeshBVH,p:T.Vector3,n:T.Vector3,a:T.Vector3,b:T.Vector3,rays:number) {
  const origin=p.clone().addScaledVector(n,.003),ray=new T.Ray(origin,new T.Vector3())
  let blocked=0
  for(let j=0;j<rays;j++){
    const r=(j+.5)/rays,theta=j*2.39996323
    ray.direction.copy(a).multiplyScalar(Math.sqrt(r)*Math.cos(theta)).addScaledVector(b,Math.sqrt(r)*Math.sin(theta)).addScaledVector(n,Math.sqrt(1-r))
    const hit=bvh.raycastFirst(ray,T.DoubleSide,.003,MAX_DISTANCE)
    if(hit){const v=1-clamp(hit.distance/MAX_DISTANCE,0,1);blocked+=v*v}
  }
  return 1-.46*blocked/rays
}

type MaterialHook={m:T.Material;oldCompile:T.Material['onBeforeCompile'];oldKey:T.Material['customProgramCacheKey'];oldDefaults:Record<string,number[]>|undefined;compile:T.Material['onBeforeCompile'];key:string}
type GeometryHook={mesh:T.Mesh;original:T.BufferGeometry;applied:T.BufferGeometry}

/** Optional contact chart refinement; called only AFTER the dynamic GI hook is installed.
 * A renderer/atlas failure is intentionally graceful and immediately neutral.
 */
export function createContactAtlas({model,settings,renderer,mobile,onReady}:Options){
  let key=contactStructureKey(settings),revision=0,disposed=false
  let stats:ContactAtlasStats={status:'pending',receivers:0,charts:0,samples:0,done:0,rays:mobile?8:12,triangles:0,texture:[0,0],ms:0,compiled:0}
  const neutral=new T.DataTexture(new Uint8Array([255,255,255,255]),1,1,T.RGBAFormat,T.UnsignedByteType);neutral.needsUpdate=true
  const atlasUniform={value:neutral as T.Texture}, blend={value:0}
  let currentAtlas:T.DataTexture|null=null, readyAt:number|null=null
  let hooks:MaterialHook[]=[],geometries:GeometryHook[]=[]
  let pendingCancel:(()=>void)|null=null, pendingGeometry:T.BufferGeometry|null=null
  const idle=(cb:()=>void)=>{
    if(typeof requestIdleCallback==='function'){
      const id=requestIdleCallback(()=>{pendingCancel=null;cb()},{timeout:200})
      pendingCancel=()=>cancelIdleCallback(id)
    }else{
      const id=setTimeout(()=>{pendingCancel=null;cb()},12);pendingCancel=()=>clearTimeout(id)
    }
  }
  function detach(){
    blend.value=0;readyAt=null;atlasUniform.value=neutral
    pendingGeometry?.dispose();pendingGeometry=null
    currentAtlas?.dispose();currentAtlas=null
    for(const {mesh,original,applied} of geometries){if(mesh.geometry===applied)mesh.geometry=original;applied.dispose()}
    geometries=[]
    for(const h of hooks){
      if(h.m.onBeforeCompile!==h.compile)continue
      h.m.onBeforeCompile=h.oldCompile;h.m.customProgramCacheKey=h.oldKey
      const dm=h.m as T.Material & {defaultAttributeValues?:Record<string,number[]>}
      if(h.oldDefaults)dm.defaultAttributeValues=h.oldDefaults;else delete dm.defaultAttributeValues
      h.m.needsUpdate=true
    }
    hooks=[]
  }
  function install(prepared:Prepared,pixels:Uint8Array){
    const {width:w,height:h}=prepared
    // RGBA byte linear data; neutral texel [0,0] is always white, and
    // replicated padding prevents contact smearing across chart seams.
    const t=new T.DataTexture(pixels,w,h,T.RGBAFormat,T.UnsignedByteType)
    t.minFilter=t.magFilter=T.LinearFilter;t.generateMipmaps=false;t.needsUpdate=true
    currentAtlas=t;atlasUniform.value=t
    const materials=new Set<T.Material>()
    for(const receiver of prepared.receivers){
      if(receiver.object.geometry!==receiver.geo)continue
      const uv=new Float32Array(receiver.points.length*2)
      for(const chart of receiver.charts){
        for(const i of chart.verts){
          const p=receiver.points[i],u=clamp((p.dot(chart.a)-chart.loA)/(chart.hiA-chart.loA),0,1),v=clamp((p.dot(chart.b)-chart.loB)/(chart.hiB-chart.loB),0,1)
          uv[i*2]=(chart.x+.5+u*(chart.w-1))/w;uv[i*2+1]=(chart.y+.5+v*(chart.h-1))/h
        }
      }
      // Independent geometry clone keeps the original and its shared buffers
      // untouched, including material UVs, positions, collision and ray tests.
      const applied=receiver.geo.clone();applied.setAttribute(attr,new T.BufferAttribute(uv,2));receiver.object.geometry=applied
      geometries.push({mesh:receiver.object,original:receiver.geo,applied})
      mats(receiver.object).filter(m=>(m as T.MeshStandardMaterial).isMeshStandardMaterial).forEach(m=>materials.add(m))
    }
    for(const m of materials){
      const oldCompile=m.onBeforeCompile,oldKey=m.customProgramCacheKey,key=oldKey.call(m)
      const dm=m as T.Material & {defaultAttributeValues?:Record<string,number[]>},oldDefaults=dm.defaultAttributeValues
      // Shared materials can be used by unbaked meshes. The vertex default
      // explicitly maps those to the neutral texel (no inherited attribute).
      dm.defaultAttributeValues={...oldDefaults,[attr]:[0,0]}
      const compile:T.Material['onBeforeCompile']=function(this:T.Material,shader,r){
        oldCompile.call(this,shader,r)
        if(!shader.fragmentShader.includes(marker))return // no effect outside the dynamic path
        Object.assign(shader.uniforms,{rtContactAtlas:atlasUniform,rtContactBlend:blend})
        shader.vertexShader='attribute vec2 rtContactUV;\nvarying vec2 vRtContactUV;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvRtContactUV=rtContactUV;')
        shader.fragmentShader='uniform sampler2D rtContactAtlas;\nuniform float rtContactBlend;\nvarying vec2 vRtContactUV;\n'+shader.fragmentShader.replace(marker,marker+'\nreflectedLight.indirectDiffuse *= mix(1.0,texture2D(rtContactAtlas,vRtContactUV).r,rtContactBlend);')
        stats.compiled++
      }
      m.onBeforeCompile=compile;m.customProgramCacheKey=()=>key+'|contact-atlas-v1';m.needsUpdate=true
      hooks.push({m,oldCompile,oldKey,oldDefaults,compile,key})
    }
  }
  const start=()=>{
    const version=++revision;pendingCancel?.();pendingCancel=null;detach()
    stats={status:'pending',receivers:0,charts:0,samples:0,done:0,rays:mobile?8:12,triangles:0,texture:[0,0],ms:0,compiled:0}
    idle(()=>{
      if(disposed||version!==revision)return
      try{
        const begin=nowMs(), prepared=prepare(model,renderer.capabilities.maxTextureSize,mobile)
        stats.ms=nowMs()-begin
        if(!prepared){stats.status='fallback';stats.reason='Keine passende oder ausreichend kleine statische Geometrie';onReady?.();return}
        const {charts,width:w,height:h,bvh}=prepared
        pendingGeometry=bvh.geometry
        Object.assign(stats,{receivers:prepared.receivers.length,charts:charts.length,samples:prepared.samples,triangles:prepared.triangles,texture:[w,h]})
        const pixels=new Uint8Array(w*h*4).fill(255),point=new T.Vector3()
        let chartIndex=0,texel=0
        function write(x:number,y:number,v:number){const i=(y*w+x)*4;pixels[i]=pixels[i+1]=pixels[i+2]=v}
        function padding(c:Chart){
          const value=(x:number,y:number)=>pixels[(y*w+x)*4]
          for(let x=0;x<c.w;x++){write(c.x+x,c.y-1,value(c.x+x,c.y));write(c.x+x,c.y+c.h,value(c.x+x,c.y+c.h-1))}
          for(let y=-1;y<=c.h;y++){write(c.x-1,c.y+y,value(c.x,c.y+y));write(c.x+c.w,c.y+y,value(c.x+c.w-1,c.y+y))}
        }
        const slice=()=>{
          if(disposed||version!==revision)return
          const tick=nowMs(),limit=mobile?2.0:3.5
          try{
            do{
              const c=charts[chartIndex],x=texel%c.w,y=Math.floor(texel/c.w)
              const u=c.loA+(c.hiA-c.loA)*clamp(x/(c.w-1),.012,.988),v=c.loB+(c.hiB-c.loB)*clamp(y/(c.h-1),.012,.988)
              point.copy(c.n).multiplyScalar(c.d).addScaledVector(c.a,u).addScaledVector(c.b,v)
              write(c.x+x,c.y+y,Math.round(255*contactOcclusion(bvh,point,c.n,c.a,c.b,stats.rays)))
              stats.done++;texel++
              if(texel===c.w*c.h){padding(c);texel=0;chartIndex++}
            }while(chartIndex<charts.length&&nowMs()-tick<limit)
            stats.ms+=nowMs()-tick
            if(chartIndex<charts.length){idle(slice);return}
            bvh.geometry.dispose();pendingGeometry=null;install(prepared,pixels);stats.status='ready';readyAt=null;onReady?.()
          }catch(e){detach();stats.status='fallback';stats.reason=String(e);onReady?.()}
        }
        idle(slice)
      }catch(e){detach();stats.status='fallback';stats.reason=String(e);onReady?.()}
    })
  }
  start()
  return {
    update(next:SceneSettings){const k=contactStructureKey(next);if(k!==key){key=k;start()}},
    invalidate(){if(!disposed)start()},
    beforeRender(now:number){
      if(stats.status!=='ready'||blend.value>=1)return false
      readyAt??=now;blend.value=clamp((now-readyAt)/240,0,1)
      return true
    },
    stats:()=>({...stats,texture:[...stats.texture] as [number,number]}),
    dispose(){if(disposed)return;disposed=true;revision++;pendingCancel?.();pendingCancel=null;detach();neutral.dispose();stats.status='disposed'},
  }
}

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
const patchAttr = 'rtContactPatchUV'
const MAX_DISTANCE = .55
const MIN_CHART_AREA = .018
const MAX_OCCLUDER_TRIANGLES = 55_000
const structural = /^(?:(?:EG|OG|DG|KG)-(?:wall-|slab|tile-|plaster-infill|ceiling|stair-ceiling|exposed-joist|exposed-bay-lining|oak-skirting)|stair-(?!handrail)|attic-ceiling|storage-soffit|storage-fascia|soffit-return|passage-soffit|passage-fascia)/
const cabinet = /^(?:furniture-body-|kitchen-module-|kitchen-front-|dining-standalone-|sofa-|sideboard-|furniture-)/

type Chart = {
  mesh: Receiver; verts: number[]; n: T.Vector3; a: T.Vector3; b: T.Vector3; d: number;
  loA: number; hiA: number; loB: number; hiB: number;
  x: number; y: number; w: number; h: number; local?:boolean;
}
type Receiver = { object:T.Mesh; geo:T.BufferGeometry; points:T.Vector3[]; charts:Chart[] }
type Prepared = { receivers:Receiver[]; charts:Chart[]; patch?:Chart; bvh:MeshBVH; width:number; height:number; samples:number; triangles:number; supportTriangles:number; supportRange:[number,number] }
export type ContactAtlasStats = { status:'pending'|'ready'|'fallback'|'disposed'; receivers:number; charts:number; samples:number; done:number; rays:number; triangles:number; texture:[number,number]; ms:number; compiled:number; supportTriangles:number; patch?:{bounds:[number,number,number,number];texture:[number,number];samples:number;metersPerTexel:number}; reason?:string }

type Options={model:SceneModel; settings:SceneSettings; renderer:T.WebGLRenderer; mobile:boolean; onReady?:()=>void}
const staticOpaque = (m:T.Material) => m.visible && m.colorWrite && !m.transparent && m.opacity>=.99 && !(m as T.MeshPhysicalMaterial).transmission
const mats = (o:T.Mesh) => Array.isArray(o.material)?o.material:[o.material]
const isDynamicDescendant=(o:T.Object3D, dynamic:Set<T.Object3D>)=>{for(let p:T.Object3D|null=o;p;p=p.parent)if(dynamic.has(p))return true;return false}
const isStructural=(o:T.Mesh)=>structural.test(o.name)
const isStaticBoxFurniture=(o:T.Mesh)=>o.geometry.type==='BoxGeometry' && (Boolean(o.userData.furniture)||cabinet.test(o.name))
const selectedFurniture = /^(?:dining(?:-|$)|sofa(?:-|$)|coffee(?:-|$)|kitchen-stool(?:-|$))/
const isDining = (o:T.Mesh) => /^(?:dining(?:-|$))/.test(o.userData.furniture??'')
const floorContactGeometry = new Set(['CylinderGeometry','RoundedBoxGeometry','ExtrudeGeometry','LatheGeometry','BoxGeometry','BufferGeometry'])
const isFurniture = (o:T.Mesh) => typeof o.userData.furniture==='string'||cabinet.test(o.name)
// Honor exactly the triangle ranges the renderer uses, including a removed
// slab underside and mixed opaque/glazed face groups. A single material
// ignores geometry.groups, as in Three's WebGLRenderer.
function opaqueRanges(o:T.Mesh){
  const g=o.geometry as T.BufferGeometry,count=g.index?.count??g.attributes.position?.count??0
  const start=Math.max(0,g.drawRange.start),end=Math.min(count,start+g.drawRange.count)
  const groups=Array.isArray(o.material)?g.groups:[{start:0,count,materialIndex:0}]
  const materials=mats(o)
  return groups.flatMap(group=>{
    const m=materials[group.materialIndex??0],a=Math.max(start,group.start),b=Math.min(end,group.start+group.count)
    return m&&staticOpaque(m)&&b-a>=3?[{start:a,end:a+Math.floor((b-a)/3)*3}]:[]
  })
}
const clamp = (x:number,a:number,b:number) => Math.min(b,Math.max(a,x))
const nowMs=()=>typeof performance!=='undefined'?performance.now():Date.now()

/** Only settings that affect static shape/visibility. Lighting, people,
 * blinds and door motion intentionally cannot invalidate/contact-bake.
 * Model-owned geometry revisions call invalidate explicitly or recreate bridge.
 */
export function contactStructureKey(s:SceneSettings) {
  return JSON.stringify([s.familyStudy,s.bathPlan,s.galleryPlan,s.entryRecess,s.windows,s.west?.windows,s.westHouseView,
    s.interiorCeiling,s.interiorCeilingOG,s.interiorCeilingDG,s.dgDrempel])
}

function chartsFor(object:T.Mesh):Receiver|null {
  const geo=object.geometry as T.BufferGeometry, pos=geo.attributes.position, norm=geo.attributes.normal
  if(!pos||!norm||!pos.count||pos.count>40_000) return null
  const matrix=object.matrixWorld, nm=new T.Matrix3().getNormalMatrix(matrix)
  const points=Array.from({length:pos.count},(_,i)=>new T.Vector3().fromBufferAttribute(pos,i).applyMatrix4(matrix))
  const normals=Array.from({length:norm.count},(_,i)=>new T.Vector3().fromBufferAttribute(norm,i).applyNormalMatrix(nm))
  const receiver:Receiver={object,geo,points,charts:[]}
  const groups=new Map<string,Chart>(), owners=new Map<number,Chart>(), index=geo.index
  for(const range of opaqueRanges(object))for(let i=range.start;i+2<range.end;i+=3){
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
  const minArea=/stair-ceiling-reveal|exposed-bay-lining/.test(object.name)?.003:MIN_CHART_AREA
  receiver.charts=[...groups.values()].filter(c=>(c.hiA-c.loA)*(c.hiB-c.loB)>=minArea)
  return receiver.charts.length?receiver:null
}

/** Copy actual triangles. No bounding-box substitutes, movable shutters,
 * vehicles, people, doors or transparent surfaces are allowed into the BVH. */
function meshTriangles(object:T.Mesh, out:number[]) {
  const g=object.geometry as T.BufferGeometry,p=g.attributes.position,idx=g.index
  if(!p)return 0
  const ranges=opaqueRanges(object),count=ranges.reduce((n,r)=>n+(r.end-r.start)/3,0)
  if(out.length/9+count>MAX_OCCLUDER_TRIANGLES)return 0
  const v=new T.Vector3(),before=out.length
  for(const range of ranges)for(let i=range.start;i+2<range.end;i+=3)for(let j=0;j<3;j++){
    v.fromBufferAttribute(p,idx?.getX(i+j)??i+j).applyMatrix4(object.matrixWorld)
    out.push(v.x,v.y,v.z)
  }
  return (out.length-before)/9
}

// This denser sub-chart is entirely on the real EG floor under the dining
// table/chairs/bench. Its UVs come from the original slab's vertices, so
// rotated furniture, world translation and the other house cannot move it.
function diningPatch(receivers:Receiver[],objects:T.Mesh[],east:T.Object3D|undefined,mobile:boolean):Chart|undefined{
  if(!east)return
  const receiver=receivers.find(r=>r.object.name==='EG-slab'&&isDynamicDescendant(r.object,new Set([east])))
  if(!receiver)return
  const top=receiver.charts.find(c=>c.n.y>.999&&Math.abs(c.d)<.015)
  if(!top)return
  const bounds=new T.Box3()
  for(const o of objects)if(isDining(o)&&isDynamicDescendant(o,new Set([east])))bounds.union(new T.Box3().setFromObject(o))
  if(bounds.isEmpty())return
  const slab=new T.Box3().setFromPoints(receiver.points)
  const loA=Math.max(slab.min.x,bounds.min.x-.15),hiA=Math.min(slab.max.x,bounds.max.x+.15)
  const loB=Math.max(slab.min.z,bounds.min.z-.15),hiB=Math.min(slab.max.z,bounds.max.z+.15)
  const area=(hiA-loA)*(hiB-loB)
  if(area<.1||area>30)return
  const density=Math.min(mobile?35:44,Math.sqrt((mobile?6100:10500)/area)*.96)
  return {mesh:receiver,verts:[],n:new T.Vector3(0,1,0),a:new T.Vector3(1,0,0),b:new T.Vector3(0,0,1),d:top.d,
    loA,hiA,loB,hiB,x:0,y:0,w:Math.ceil((hiA-loA)*density)+1,h:Math.ceil((hiB-loB)*density)+1,local:true}
}

function packCharts(charts:Chart[],width:number,maxH:number,budget:number,mobile:boolean) {
  // Reserve real world detail at the selected floor junction within the
  // existing sample/texture budget. Quiet whole-room charts may be coarser.
  const patchSamples=charts.filter(c=>c.local).reduce((sum,c)=>sum+c.w*c.h,0)
  const area=charts.filter(c=>!c.local).reduce((sum,c)=>sum+(c.hiA-c.loA)*(c.hiB-c.loB),0)
  let density=Math.min(mobile?11:17, Math.sqrt(Math.max(1,budget-patchSamples/1.3)/Math.max(1,area))*.83)
  for(let attempt=0;attempt<9;attempt++){
    for(const c of charts)if(!c.local){c.w=clamp(Math.ceil((c.hiA-c.loA)*density)+1,2,Math.floor(width/2)-2);c.h=clamp(Math.ceil((c.hiB-c.loB)*density)+1,2,Math.floor(maxH/2)-2)}
    charts.sort((a,b)=>b.h-a.h||b.w-a.w)
    let x=2,y=2,row=0,samples=0
    for(const c of charts){
      if(x+c.w+1>=width){x=1;y+=row+2;row=0}
      if(c.w+3>=width||c.h+3>=maxH)return null
      c.x=x;c.y=y; x+=c.w+2;row=Math.max(row,c.h);samples+=c.w*c.h
    }
    const height=y+row+1
    if(height<=maxH && samples<=budget*1.3)return {height,samples}
    // Avoid overshooting the best available quiet-surface density when a
    // local patch has consumed only part of the texel budget.
    const quiet=Math.max(1,samples-patchSamples),allowed=Math.max(1,budget*1.3-patchSamples)
    density*=Math.min(.93,Math.max(.66,Math.sqrt(allowed/quiet)*.96),height>maxH?Math.max(.65,Math.sqrt(maxH/height)*.96):1)
  }
  return null
}

// A thin textile sits just above the slab and otherwise hides all of its
// computed contacts. Project the whole rounded surface into one top chart.
// The textile is a receiver only, never a self-occluding second floor.
function rugReceiver(object:T.Mesh,mobile:boolean):Receiver {
  const geo=object.geometry as T.BufferGeometry, pos=geo.attributes.position
  const points=Array.from({length:pos.count},(_,i)=>new T.Vector3().fromBufferAttribute(pos,i).applyMatrix4(object.matrixWorld))
  const {min,max}=new T.Box3().setFromPoints(points)
  const receiver:Receiver={object,geo,points,charts:[]}
  const density=mobile?12:19
  receiver.charts.push({mesh:receiver,verts:points.map((_,i)=>i),n:new T.Vector3(0,1,0),a:new T.Vector3(1,0,0),b:new T.Vector3(0,0,1),
    d:max.y,loA:min.x,hiA:max.x,loB:min.z,hiB:max.z,x:0,y:0,
    w:Math.ceil((max.x-min.x)*density)+1,h:Math.ceil((max.z-min.z)*density)+1,local:true})
  return receiver
}

function prepare(model:SceneModel,maxTexture:number,mobile:boolean):Prepared|null {
  model.group.updateWorldMatrix(true,true)
  const dynamic=new Set<T.Object3D>(model.doors.map(d=>d.pivot))
  const receivers:Receiver[]=[], positions:number[]=[]
  // Copy actual opaque world triangles, not furniture envelopes. Structure
  // first, then near-ground support pieces, then legacy boxes. Never spend the
  // budget on sofa seam tubes/cushions or arbitrary high-poly ornaments.
  const objects:T.Mesh[]=[]
  model.group.traverseVisible(o=>{
    if(!(o instanceof T.Mesh)||o instanceof T.InstancedMesh||o instanceof T.SkinnedMesh||(!o.layers.isEnabled(0)&&!o.userData.staticBatchOriginal)||o.userData.staticBatchProxy||!opaqueRanges(o).length||isDynamicDescendant(o,dynamic)||o.userData.rasterFixture||o.userData.glazing)return
    if(o.userData.rugReceiver)receivers.push(rugReceiver(o,mobile))
    else if(isStructural(o)||isFurniture(o))objects.push(o)
  })
  for(const o of objects.filter(isStructural)){meshTriangles(o,positions);const r=chartsFor(o);if(r)receivers.push(r)}
  const east=model.group.getObjectByName('house-east'),support:T.Mesh[]=[]
  for(const o of objects){
    if(isStructural(o)||!selectedFurniture.test(o.userData.furniture??'')||!floorContactGeometry.has(o.geometry.type))continue
    // Current selected seating is on EG. Actual full meshes whose lower
    // edge reaches the short-contact radius include feet, apron and the
    // rounded sofa base. Higher rounded sofa backs can contact the wall.
    const b=new T.Box3().setFromObject(o),size=b.getSize(new T.Vector3())
    const triangles=opaqueRanges(o).reduce((n,r)=>n+(r.end-r.start)/3,0)
    if(triangles>1800||Math.max(size.x,size.y,size.z)<.018||b.max.y<.001||b.min.y>1.3)continue
    if(b.min.y<.33||(/^sofa/.test(o.userData.furniture??'')&&o.geometry.type==='RoundedBoxGeometry'))support.push(o)
  }
  // Prefer inexpensive actual legs and frame pieces even if some future
  // layout consumes the shared bounded static BVH. Do not copy twice.
  support.sort((a,b)=>Number(b.geometry.type==='CylinderGeometry')-Number(a.geometry.type==='CylinderGeometry'))
  let supportTriangles=0
  const supportStart=positions.length/9
  for(const o of support)supportTriangles+=meshTriangles(o,positions)
  const supportRange:[number,number]=[supportStart,positions.length/9]
  const supportSet=new Set(support)
  for(const o of objects.filter(o=>!isStructural(o)&&!supportSet.has(o)&&isStaticBoxFurniture(o)))meshTriangles(o,positions)
  const charts=receivers.flatMap(r=>r.charts)
  const width=Math.min(maxTexture,mobile?512:1024),maxH=width
  if(width<128||!positions.length||!charts.length||charts.length>2500)return null
  let patch=diningPatch(receivers,objects,east,mobile)
  if(patch)charts.push(patch)
  let packed=packCharts(charts,width,maxH,mobile?18_000:44_000,mobile)
  // Very small texture limits or unusually complicated future models still
  // keep their normal contact map instead of depending on the local patch.
  if(!packed&&patch){charts.splice(charts.indexOf(patch),1);patch=undefined;packed=packCharts(charts,width,maxH,mobile?18_000:44_000,mobile)}
  if(!packed)return null
  const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  // Preserve original triangle IDs so the local extra near-contact term can
  // identify actual furniture hits, not nearby architecture. No second BVH.
  const bvh=new MeshBVH(geometry,{strategy:SAH,maxLeafSize:8,indirect:true})
  return {bvh,receivers,charts,patch,width,height:packed.height,samples:packed.samples,triangles:positions.length/9,supportTriangles,supportRange}
}

/** Pair each normal with deterministic cosine-weighted directions, and
 * smoothly reduce the contribution of hits as their distance approaches the
 * local radius. A permanently closed door is deliberately absent. */
export function contactOcclusion(bvh:MeshBVH,p:T.Vector3,n:T.Vector3,a:T.Vector3,b:T.Vector3,rays:number,supportRange?:[number,number],blockedMoment?:T.Vector3) {
  blockedMoment?.set(0,0,0)
  const origin=p.clone().addScaledVector(n,.003),ray=new T.Ray(origin,new T.Vector3())
  let blocked=0,nearSupport=0
  for(let j=0;j<rays;j++){
    const r=(j+.5)/rays,theta=j*2.39996323
    ray.direction.copy(a).multiplyScalar(Math.sqrt(r)*Math.cos(theta)).addScaledVector(b,Math.sqrt(r)*Math.sin(theta)).addScaledVector(n,Math.sqrt(1-r))
    const hit=bvh.raycastFirst(ray,T.DoubleSide,.003,MAX_DISTANCE)
    if(hit){
      const v=1-clamp(hit.distance/MAX_DISTANCE,0,1);blocked+=v*v
      // First directional moment of blocked radiance, centred about
      // the expected cosine-sampled hemisphere (2/3 along the normal).
      // A uniformly obstructed hemisphere has no preferred direction.
      blockedMoment?.addScaledVector(ray.direction,v*v/rays).addScaledVector(n,-2*v*v/(3*rays))
      // Only the actual closest support face and only at <12cm contribute
      // this additional very-near term, near an actual floor contact.
      // Architecture, distant furniture and unoccluded floor are unchanged.
      if(supportRange&&typeof hit.faceIndex==='number'&&hit.faceIndex>=supportRange[0]&&hit.faceIndex<supportRange[1]){
        const near=1-clamp(hit.distance/.12,0,1)
        nearSupport+=near*near
      }
    }
  }
  return Math.max(.18,1-.83*blocked/rays-.14*nearSupport/rays)
}

type MaterialHook={m:T.Material;oldCompile:T.Material['onBeforeCompile'];oldKey:T.Material['customProgramCacheKey'];oldDefaults:Record<string,number[]>|undefined;compile:T.Material['onBeforeCompile'];key:string}
type GeometryHook={mesh:T.Mesh;original:T.BufferGeometry;applied:T.BufferGeometry}

/** Optional contact chart refinement; called only AFTER the dynamic GI hook is installed.
 * A renderer/atlas failure is intentionally graceful and immediately neutral.
 */
export function createContactAtlas({model,settings,renderer,mobile,onReady}:Options){
  let key=contactStructureKey(settings),revision=0,disposed=false
  let stats:ContactAtlasStats={status:'pending',receivers:0,charts:0,samples:0,done:0,rays:mobile?8:12,triangles:0,texture:[0,0],ms:0,compiled:0,supportTriangles:0}
  const neutral=new T.DataTexture(new Uint8Array([255,255,255,255]),1,1,T.RGBAFormat,T.UnsignedByteType);neutral.needsUpdate=true
  const atlasUniform={value:neutral as T.Texture}, blend={value:0}
  const patchMap={value:new T.Vector4(0,0,0,0)},patchEnabled={value:0},patchMeters={value:new T.Vector2(1,1)}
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
    blend.value=0;readyAt=null;atlasUniform.value=neutral;patchEnabled.value=0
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
    const {width:w,height:h,patch}=prepared
    // RGBA byte linear data; neutral texel [0,0] is always white, and
    // replicated padding prevents contact smearing across chart seams.
    const t=new T.DataTexture(pixels,w,h,T.RGBAFormat,T.UnsignedByteType)
    t.minFilter=t.magFilter=T.LinearFilter;t.generateMipmaps=false;t.needsUpdate=true
    currentAtlas=t;atlasUniform.value=t
    if(patch){patchMap.value.set((patch.x+.5)/w,(patch.y+.5)/h,(patch.w-1)/w,(patch.h-1)/h);patchMeters.value.set(patch.hiA-patch.loA,patch.hiB-patch.loB);patchEnabled.value=1}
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
      const applied=receiver.geo.clone();applied.setAttribute(attr,new T.BufferAttribute(uv,2))
      if(patch?.mesh===receiver){
        const patchUV=new Float32Array(receiver.points.length*2).fill(-2)
        // The upward slab face owns separate vertices from its sides; no
        // contact overlay on the wall, underside or other shared materials.
        for(const chart of receiver.charts)if(chart.n.y>.999&&Math.abs(chart.d-patch.d)<.001){
          for(const i of chart.verts){const p=receiver.points[i];patchUV[i*2]=(p.x-patch.loA)/(patch.hiA-patch.loA);patchUV[i*2+1]=(p.z-patch.loB)/(patch.hiB-patch.loB)}
        }
        applied.setAttribute(patchAttr,new T.BufferAttribute(patchUV,2))
      }
      receiver.object.geometry=applied
      geometries.push({mesh:receiver.object,original:receiver.geo,applied})
      mats(receiver.object).filter(m=>(m as T.MeshStandardMaterial).isMeshStandardMaterial).forEach(m=>materials.add(m))
    }
    for(const m of materials){
      const oldCompile=m.onBeforeCompile,oldKey=m.customProgramCacheKey,key=oldKey.call(m)
      const dm=m as T.Material & {defaultAttributeValues?:Record<string,number[]>},oldDefaults=dm.defaultAttributeValues
      // Shared materials can be used by unbaked meshes. The vertex default
      // explicitly maps those to the neutral texel (no inherited attribute).
      dm.defaultAttributeValues={...oldDefaults,[attr]:[0,0],[patchAttr]:[-2,-2]}
      const compile:T.Material['onBeforeCompile']=function(this:T.Material,shader,r){
        oldCompile.call(this,shader,r)
        if(!shader.fragmentShader.includes(marker))return // no effect outside the dynamic path
        Object.assign(shader.uniforms,{rtContactAtlas:atlasUniform,rtContactBlend:blend,rtContactPatchMap:patchMap,rtContactPatchEnabled:patchEnabled,rtContactPatchMeters:patchMeters})
        shader.vertexShader='attribute vec2 rtContactUV,rtContactPatchUV;\nvarying vec2 vRtContactUV,vRtContactPatchUV;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvRtContactUV=rtContactUV;vRtContactPatchUV=rtContactPatchUV;')
        shader.fragmentShader='uniform sampler2D rtContactAtlas;\nuniform float rtContactBlend,rtContactPatchEnabled;\nuniform vec4 rtContactPatchMap;\nuniform vec2 rtContactPatchMeters;\nvarying vec2 vRtContactUV,vRtContactPatchUV;\n'+shader.fragmentShader.replace(marker,marker+`
          vec4 visibility=texture2D(rtContactAtlas,vRtContactUV);
          float contactFactor=visibility.r;
          if(rtContactPatchEnabled>.5&&all(greaterThanEqual(vRtContactPatchUV,vec2(0.)))&&all(lessThanEqual(vRtContactPatchUV,vec2(1.)))){
            vec2 edge=min(vRtContactPatchUV,1.-vRtContactPatchUV)*rtContactPatchMeters;
            float confidence=smoothstep(0.,.09,min(edge.x,edge.y));
            vec4 detail=texture2D(rtContactAtlas,rtContactPatchMap.xy+vRtContactPatchUV*rtContactPatchMap.zw);
            visibility=mix(visibility,detail,confidence);
            contactFactor=visibility.r;
          }
          // Account for which side of a corner faces the current light.
          // Neutral texels stay white on non-charted shared materials.
          vec3 obstruction=visibility.gba-vec3(128./255.);
          float directionalLoss=dot(giContactFlow,obstruction)*1.8;
          contactFactor=clamp(contactFactor-clamp(directionalLoss,-.55*(1.-contactFactor),.55*(1.-contactFactor)),.18,1.);
          // Exact local source rays already account for dining furniture
          // occlusion. Preserve near contact on transported residual only.
          contactFactor=mix(contactFactor,1.,giFineDirectFraction);
          reflectedLight.indirectDiffuse *= mix(1.,contactFactor,rtContactBlend);
        `)
        stats.compiled++
      }
      m.onBeforeCompile=compile;m.customProgramCacheKey=()=>key+'|contact-atlas-v3';m.needsUpdate=true
      hooks.push({m,oldCompile,oldKey,oldDefaults,compile,key})
    }
  }
  const start=()=>{
    const version=++revision;pendingCancel?.();pendingCancel=null;detach()
    stats={status:'pending',receivers:0,charts:0,samples:0,done:0,rays:mobile?8:12,triangles:0,texture:[0,0],ms:0,compiled:0,supportTriangles:0}
    idle(()=>{
      if(disposed||version!==revision)return
      try{
        const begin=nowMs(), prepared=prepare(model,renderer.capabilities.maxTextureSize,mobile)
        stats.ms=nowMs()-begin
        if(!prepared){stats.status='fallback';stats.reason='Keine passende oder ausreichend kleine statische Geometrie';onReady?.();return}
        const {charts,width:w,height:h,bvh}=prepared
        pendingGeometry=bvh.geometry
        Object.assign(stats,{receivers:prepared.receivers.length,charts:charts.length,samples:prepared.samples,triangles:prepared.triangles,supportTriangles:prepared.supportTriangles,texture:[w,h]})
        if(prepared.patch){const p=prepared.patch;stats.patch={bounds:[p.loA,p.loB,p.hiA,p.hiB],texture:[p.w,p.h],samples:p.w*p.h,metersPerTexel:Math.max((p.hiA-p.loA)/(p.w-1),(p.hiB-p.loB)/(p.h-1))}}
        const pixels=new Uint8Array(w*h*4).fill(255),point=new T.Vector3()
        let chartIndex=0,texel=0
        const moment=new T.Vector3()
        const offset=(x:number,y:number)=>(y*w+x)*4
        function pad(c:Chart){
          for(let y=-1;y<=c.h;y++)for(let x=-1;x<=c.w;x++){
            if(x>=0&&x<c.w&&y>=0&&y<c.h)continue
            const source=offset(c.x+clamp(x,0,c.w-1),c.y+clamp(y,0,c.h-1))
            pixels.copyWithin(offset(c.x+x,c.y+y),source,source+4)
          }
        }
        const slice=()=>{
          if(disposed||version!==revision)return
          const tick=nowMs(),limit=mobile?2.0:3.5
          try{
            do{
              const c=charts[chartIndex],x=texel%c.w,y=Math.floor(texel/c.w)
              const u=c.loA+(c.hiA-c.loA)*clamp(x/(c.w-1),c.local?0:.012,c.local?1:.988),v=c.loB+(c.hiB-c.loB)*clamp(y/(c.h-1),c.local?0:.012,c.local?1:.988)
              point.copy(c.n).multiplyScalar(c.d).addScaledVector(c.a,u).addScaledVector(c.b,v)
              const i=offset(c.x+x,c.y+y)
              pixels[i]=Math.round(255*contactOcclusion(bvh,point,c.n,c.a,c.b,c.local?(mobile?16:24):stats.rays,c.local?prepared.supportRange:undefined,moment))
              pixels[i+1]=clamp(Math.round(128+255*moment.x),0,255)
              pixels[i+2]=clamp(Math.round(128+255*moment.y),0,255)
              pixels[i+3]=clamp(Math.round(128+255*moment.z),0,255)
              stats.done++;texel++
              if(texel===c.w*c.h){pad(c);texel=0;chartIndex++}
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

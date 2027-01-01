import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/**
 * A small render-only optimization. The source scene graph remains canonical:
 * no source geometry, transform, hierarchy, material or collider is changed.
 * Only opaque, individually tagged rigid furniture and fixed neighbor buildings
 * are eligible. The copy preserves every vertex attribute and the exact source
 * material (including its GI hooks). Runtime edits retire the affected batch.
 */
export const staticBatchLimits = {
  minimumParts: 4, maxVerticesPerPart: 32_000, maxVerticesPerBatch: 96_000,
  maxCopyBytes: 32 * 1024 * 1024, roomCell: 4,
} as const

export type StaticBatchStats = {
  candidates: number
  sourceDraws: number
  proxyDraws: number
  savedDraws: number
  copiedBytes: number
  triangles: number
  pendingBatches: number
}
export type StaticBatches = {
  stats: () => StaticBatchStats
  /** Call after state changes and before painting. Invalidated groups stay in
   * their original renderable state; no asynchronous or stale rebuild. */
  sync: () => boolean
  dispose: () => void
}

type Source = {
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>
  host: THREE.Object3D
  material: THREE.MeshStandardMaterial
  geometry: THREE.BufferGeometry
  local: THREE.Matrix4
  mask: number
  castShadow: boolean
  receiveShadow: boolean
  signature: string
  attributes: { name: string; attr: THREE.BufferAttribute; version: number }[]
  index: THREE.BufferAttribute | null
  indexVersion: number
  bytes: number
  vertices: number
  triangles: number
}
type Batch = {
  sources: Source[]
  proxy: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>
  bytes: number
  triangles: number
}

const isHouse = (o: THREE.Object3D) => o.name === 'house-east' || o.name === 'house-west'
const isNeighbor = (o: THREE.Object3D) =>
  (/^neighbor-[\da-z]+$/i.test(o.name) || o.name === 'context-annex') && o.parent?.name === 'neighborhood'
const isFixedHost = (o: THREE.Object3D) => isHouse(o) || isNeighbor(o)
const hasForbiddenTag = (o: THREE.Object3D) =>
  !!(o.userData.opening || o.userData.windowFrame || o.userData.glazing || o.userData.rasterFixture
  || o.userData.kitchenModule || o.userData.mirrorOccluder || o.userData.staticBatchProxy
  || o.userData.staticBatchOriginal)

function fixedHost(mesh: THREE.Object3D) {
  let obj: THREE.Object3D | null = mesh
  // Check the whole ancestry below the rigid host for interaction metadata,
  // local render order and visibility. Root-level visibility is inherited by
  // the proxy. We never batch if an ancestor below the host is hidden.
  while (obj && !isFixedHost(obj)) {
    if (!obj.visible || obj.renderOrder !== 0 || hasForbiddenTag(obj) || /^(opening-target|person-|vehicle-|raffstore|roller|blind|moving-)/i.test(obj.name)) return undefined
    obj = obj.parent
  }
  if (!obj || !obj.visible || obj.renderOrder !== 0) return undefined
  if (isHouse(obj)) {
    if (typeof mesh.userData.furniture !== 'string') return undefined
    if (/entry-recess-bench/.test(mesh.userData.furniture)) return undefined
  }
  return obj
}

function geometrySignature(g: THREE.BufferGeometry) {
  if (g.drawRange.start !== 0 || g.drawRange.count !== Infinity || Object.keys(g.morphAttributes).length) return undefined
  if (!g.getAttribute('position') || !g.getAttribute('normal')) return undefined
  const attrs = Object.keys(g.attributes).sort()
  for (const name of attrs) {
    const attr = g.attributes[name]
    if (!(attr instanceof THREE.BufferAttribute) || attr.count !== g.getAttribute('position').count) return undefined
    // Unknown vertex-space data may require its own transform. Only keep
    // known surface attributes; per-receiver irradianceUV is an atlas address.
    if (!['position','normal','tangent','uv','uv1','uv2','color','irradianceUV','aoUV','rtContactUV','rtContactPatchUV'].includes(name)) return undefined
  }
  return (g.index ? 'i:' : 'n:') + attrs.map(name => {
    const attr=g.attributes[name] as THREE.BufferAttribute
    return [name,attr.itemSize,attr.array.constructor.name,attr.normalized,attr.gpuType].join('/')
  }).join(',')
}

function copyBytes(g: THREE.BufferGeometry) {
  return Object.values(g.attributes).reduce((sum,a)=>sum+(a instanceof THREE.BufferAttribute?a.array.byteLength:0),0)
    // Merged indexed meshes may need Uint32 even if sources were Uint16.
    + (g.index?.count??0)*4
}

function candidate(mesh: THREE.Object3D): Source | undefined {
  if (!(mesh instanceof THREE.Mesh) || mesh instanceof THREE.InstancedMesh || mesh instanceof THREE.SkinnedMesh
    || (mesh as THREE.Mesh & {isBatchedMesh?:boolean}).isBatchedMesh || mesh.children.length !== 0
    || mesh.layers.mask !== 1 || !mesh.frustumCulled || hasForbiddenTag(mesh)) return undefined
  if (mesh.customDepthMaterial || mesh.customDistanceMaterial || mesh.onBeforeRender!==THREE.Object3D.prototype.onBeforeRender
    || mesh.onAfterRender!==THREE.Object3D.prototype.onAfterRender
    || mesh.onBeforeShadow!==THREE.Object3D.prototype.onBeforeShadow
    || mesh.onAfterShadow!==THREE.Object3D.prototype.onAfterShadow) return undefined
  const material=mesh.material
  if (!(material instanceof THREE.MeshStandardMaterial) || material.transparent || material.opacity !== 1
    || !material.colorWrite || !material.depthWrite || material.alphaTest > 0 || !material.visible
    || material.customProgramCacheKey().includes('facade-profiles')) return undefined
  const host=fixedHost(mesh); if (!host) return undefined
  const g=mesh.geometry, signature=geometrySignature(g)
  const vertices=g.getAttribute('position')?.count??0
  if (!signature || vertices<=0 || vertices>staticBatchLimits.maxVerticesPerPart) return undefined
  const local=new THREE.Matrix4().copy(host.matrixWorld).invert().multiply(mesh.matrixWorld)
  // applyMatrix4 transforms positions/normals/tangents correctly but does not
  // reverse triangle winding; the mirrored *host* is fine, local reflections
  // within it are conservatively left alone.
  if (!Number.isFinite(local.determinant()) || local.determinant()<=0) return undefined
  return {
    mesh:mesh as Source['mesh'], host, material, geometry:g, local, mask:mesh.layers.mask, castShadow:mesh.castShadow, receiveShadow:mesh.receiveShadow, signature,
    attributes:Object.keys(g.attributes).map(name=>{const attr=g.attributes[name] as THREE.BufferAttribute;return {name,attr,version:attr.version}}),
    index:g.index,indexVersion:g.index?.version??0,bytes:copyBytes(g),vertices,triangles:(g.index?.count??vertices)/3,
  }
}

function key(source:Source) {
  const size=staticBatchLimits.roomCell
  // Small spatial cells retain per-room/floor frustum culling. Neighbor
  // buildings each own a rigid host, not one batch spanning the whole street.
  const v=new THREE.Vector3().setFromMatrixPosition(source.local)
  const region=isHouse(source.host)?[Math.floor(v.x/size),Math.floor(v.y/2.8),Math.floor(v.z/size)].join('/'):'building'
  return [source.host.uuid,source.material.uuid,source.signature,region,+source.mesh.castShadow,+source.mesh.receiveShadow].join('|')
}

function unchanged(s: Source, inverse: THREE.Matrix4, check: THREE.Matrix4, expectedMask=0) {
  const {mesh,geometry,host}=s
  if (mesh.geometry!==geometry || mesh.material!==s.material || mesh.layers.mask!==expectedMask
    || s.material.transparent || s.material.opacity!==1 || !s.material.depthWrite || !s.material.colorWrite || s.material.alphaTest>0
    || mesh.castShadow!==s.castShadow
    || mesh.receiveShadow!==s.receiveShadow
    || !mesh.frustumCulled || mesh.children.length || mesh.customDepthMaterial || mesh.customDistanceMaterial
    || mesh.onBeforeRender!==THREE.Object3D.prototype.onBeforeRender || mesh.onAfterRender!==THREE.Object3D.prototype.onAfterRender
    || mesh.onBeforeShadow!==THREE.Object3D.prototype.onBeforeShadow || mesh.onAfterShadow!==THREE.Object3D.prototype.onAfterShadow
    || geometry.index!==s.index || (geometry.index?.version??0)!==s.indexVersion
    || Object.keys(geometry.attributes).length!==s.attributes.length
    || geometry.drawRange.start!==0 || geometry.drawRange.count!==Infinity) return false
  for (const a of s.attributes) if (geometry.attributes[a.name]!==a.attr || a.attr.version!==a.version) return false
  // Every source must still be visible below the original host. Host/root
  // visibility itself is intentionally ignored (inherited by render proxy).
  let obj:THREE.Object3D|null=mesh
  while(obj&&obj!==host) { if(!obj.visible||obj.renderOrder!==0) return false;obj=obj.parent }
  if (obj!==host || host.renderOrder!==0) return false
  check.multiplyMatrices(inverse,mesh.matrixWorld)
  return check.elements.every((x,i)=>Math.abs(x-s.local.elements[i])<1e-8)
}

export function createStaticBatches(root:THREE.Object3D, options:{progressive?:boolean;onChange?:()=>void}={}):StaticBatches {
  const groups=new Map<string,Source[]>(), batches:Batch[]=[]
  let candidates=0, copiedBytes=0, sourceDraws=0, triangles=0, disposed=false, timer:ReturnType<typeof setTimeout>|undefined
  root.updateMatrixWorld(true)
  root.traverseVisible(mesh=>{
    const s=candidate(mesh);if(!s)return
    candidates++
    const k=key(s), old=groups.get(k)
    if(old)old.push(s);else groups.set(k,[s])
  })
  // Prioritize many inexpensive small pieces over expensive monolithic
  // meshes. This bounds CPU memory duplication without sacrificing the main
  // draw-call reduction (the small details on furniture and neighboring homes).
  const parts:Source[][]=[]
  for(const list of groups.values()){
    let pending:Source[]=[], n=0
    for(const source of list){
      if(n+source.vertices>staticBatchLimits.maxVerticesPerBatch){if(pending.length>=staticBatchLimits.minimumParts)parts.push(pending);pending=[];n=0}
      pending.push(source);n+=source.vertices
    }
    if(pending.length>=staticBatchLimits.minimumParts)parts.push(pending)
  }
  const bytesOf=(ss:Source[])=>ss.reduce((sum,s)=>sum+s.bytes,0)
  parts.sort((a,b)=>(b.length-1)/bytesOf(b)-(a.length-1)/bytesOf(a))
  function install(sources:Source[]){
    const bytes=bytesOf(sources)
    if(copiedBytes+bytes>staticBatchLimits.maxCopyBytes)return
    if(options.progressive){
      const host=sources[0].host
      host.updateWorldMatrix(true,false);inverse.copy(host.matrixWorld).invert()
      for(const s of sources){
        s.mesh.updateWorldMatrix(true,false)
        if(!unchanged(s,inverse,check,s.mask))return
        // The intermediate source geometry might have been detached while
        // waiting for an idle slice (room or building changed).
        let o:THREE.Object3D|null=s.host
        while(o&&o!==root)o=o.parent
        if(o!==root)return
      }
    }
    const copies=sources.map(s=>s.geometry.clone().applyMatrix4(s.local))
    let g:THREE.BufferGeometry|null=null
    try {g=mergeGeometries(copies,false)} finally {for(const copy of copies)copy.dispose()}
    if(!g)return
    g.computeBoundingSphere();g.computeBoundingBox()
    const first=sources[0], proxy=new THREE.Mesh(g,first.material)
    proxy.castShadow=first.mesh.castShadow;proxy.receiveShadow=first.mesh.receiveShadow
    proxy.name='static-batch-render-'+batches.length
    proxy.userData.staticBatchProxy=true
    // Keep picking / occlusion exact. Three skips originals by layer, then
    // this proxy calls their untouched mesh.raycast, so returned hit.object
    // remains the genuine model object, not the anonymous aggregate.
    proxy.raycast=(raycaster,hits)=>{
      for(const s of sources)if(s.mesh.layers.mask===0)s.mesh.raycast(raycaster,hits)
    }
    const count=sources.reduce((sum,s)=>sum+s.triangles,0)
    for(const s of sources){
      s.mesh.userData.staticBatchOriginal=true
      s.mesh.layers.mask=0
    }
    first.host.add(proxy)
    batches.push({sources,proxy,bytes,triangles:count})
    sourceDraws+=sources.length;copiedBytes+=bytes;triangles+=count
  }
  const inverse=new THREE.Matrix4(),check=new THREE.Matrix4()
  let cursor=0
  function processSlice(){
    timer=undefined
    if(disposed)return
    const began=performance.now()
    do {
      // Optimization must never delay or interrupt the renderer on an
      // unusual geometry. Invalid groups stay as originals.
      try{install(parts[cursor++])}catch(e){console.warn('Statische Zeichenoptimierung übersprungen',e)}
    }while(cursor<parts.length && performance.now()-began<7)
    if(cursor<parts.length)timer=setTimeout(processSlice,0)
    else {parts.length=0;cursor=0;root.updateMatrixWorld(true);options.onChange?.()}
  }
  if(options.progressive){
    // Leave the first frame and camera controls live. Work through the
    // inexpensive groups first, yielding between approx. 7 ms CPU slices.
    if(parts.length)timer=setTimeout(processSlice,0)
    else options.onChange?.()
  } else {
    while(cursor<parts.length)install(parts[cursor++])
    parts.length=0;cursor=0;root.updateMatrixWorld(true)
  }
  function retire(batch:Batch) {
    batch.proxy.removeFromParent()
    batch.proxy.geometry.dispose()
    for(const s of batch.sources){
      if(s.mesh.layers.mask===0)s.mesh.layers.mask=s.mask
      delete s.mesh.userData.staticBatchOriginal
    }
    sourceDraws-=batch.sources.length;copiedBytes-=batch.bytes;triangles-=batch.triangles
  }
  return {
    stats:()=>({candidates,sourceDraws,proxyDraws:batches.length,savedDraws:sourceDraws-batches.length,copiedBytes,triangles,pendingBatches:parts.length-cursor}),
    sync(){
      if(disposed||!batches.length)return false
      // Scene updates its world matrices immediately before rendering and
      // door animation. Force transforms here for any source edits since then.
      root.updateMatrixWorld(true)
      let changed=false
      for(let i=batches.length-1;i>=0;i--){
        const batch=batches[i],host=batch.sources[0].host
        inverse.copy(host.matrixWorld).invert()
        if(batch.sources.some(s=>!unchanged(s,inverse,check))){
          retire(batch);batches.splice(i,1);changed=true
        }
      }
      return changed
    },
    dispose(){
      if(disposed)return
      disposed=true
      if(timer!==undefined)clearTimeout(timer);parts.length=0;cursor=0
      for(const batch of batches)retire(batch)
      batches.length=0
    },
  }
}

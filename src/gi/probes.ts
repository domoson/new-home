import { INTERIOR_SKY_GAIN } from '../lightCalibration'
import { BufferGeometry, Float32BufferAttribute, Vector3, Ray, DoubleSide } from 'three'
import { MeshBVH } from 'three-mesh-bvh'

/** Geometry-based, progressive directional irradiance cache. All units are world
 * metres. The worker owns these copied arrays; never mutate render geometry. */
export type XYZ = [number,number,number]
export type Grid = { origin:XYZ; step:number; dims:XYZ; labels:Uint8Array }
export type Triangles = { positions:Float32Array; albedo:Float32Array }
export type ApertureSample = {
  id:string; point:XYZ; outside:XYZ; normal:XYZ; area:number; across:number; height:number
  // Fraction from bottom along the opening plane, not a room-wide dimmer.
  v:number; shade?:'roller'|'raffstore'|'roof-roller'
}
export type LampEmitterSample = {point:XYZ;weight:number;radius:number}
// Samples describe pieces of the same physical aperture, not independent
// lamps. The switch, total flux, stable id and atlas row remain singular.
export type LampSample = {id:string; region?:number; point:XYZ; direction:XYZ; rgb:XYZ; lumens:number; beam:number; radius:number; factor:number; kind?:string; lensWidth?:number; samples?:LampEmitterSample[]}
export type Shade = {extension:number;tilt:number}
export type LightState = { daylight:number; sunDir:XYZ; sunStrength:number; apertures:ApertureSample[]; lamps:LampSample[]; shades:Record<string,Shade>; dynamic:Triangles; stairPrior?:Record<number,number> }
export type ProbeResult = { energy:Uint8Array; direction:Uint8Array; roomMean:Uint8Array; lampDirect:Uint8Array; lampCount:number; valid:number; exteriorProbes:number; spillWindows:number; spillEnergy:number; milliseconds:number; rays:number; surfaceAudit?:SurfaceAudit; surfacePatch?:SurfaceProbeResult }
export const GI_MAX_ENERGY = 4
// Reserve a distinct label for the *outside* of the building envelope. It
// never participates in interior diffuse transport or room mean fallback.
export const GI_EXTERIOR = 255
const SPILL_RANGE = 4.0
export const emptyTriangles = ():Triangles=>({positions:new Float32Array(0), albedo:new Float32Array(0)})
const V = (p:XYZ)=>new Vector3(...p)
const clamp=(x:number,a=0,b=1)=>Math.min(b,Math.max(a,x))
export const gridIndex=(grid:Grid,x:number,y:number,z:number)=>(z*grid.dims[1]+y)*grid.dims[0]+x
export const gridPoint=(grid:Grid,index:number):XYZ=>{
  const [nx,ny]=grid.dims, z=Math.floor(index/(nx*ny)),y=Math.floor(index/nx)%ny,x=index%nx
  return [grid.origin[0]+x*grid.step,grid.origin[1]+y*grid.step,grid.origin[2]+z*grid.step]
}

/** Diffuse transmission at an actual point in a window. A partial curtain
 * shades only the covered aperture; an open blind ignores its tilt. */
export function shadeTransmission(sample:ApertureSample, shade:Shade|undefined, direction:Vector3) {
  const extension=clamp(shade?.extension??0)
  if(!sample.shade||extension<.001)return 1
  // Rollladen extends from the upper edge; Raffstore slats lower over their
  // actual vertical opening and transmit sky at a directional projected gap.
  if(sample.v < 1-extension)return 1
  if(sample.shade!=='raffstore')return .015
  const n=V(sample.normal),normalDot=Math.max(.10,Math.abs(direction.dot(n)))
  const slope=direction.y/normalDot, tilt=clamp(shade!.tilt,0,75)*Math.PI/180
  // C-shaped 80mm slats with 70mm pitch. Use their projected overlap,
  // accounting for the viewing elevation, and 6mm solid edge.
  const projected=.080*Math.abs(Math.sin(tilt)+slope*Math.cos(tilt))+.006
  return clamp(1-projected/.070,.025,.90)
}

function makeBvh(tris:Triangles){
  if(tris.positions.length<9)return undefined
  const geometry=new BufferGeometry()
  geometry.setAttribute('position',new Float32BufferAttribute(tris.positions,3))
  // Indirect mode leaves triangle order intact so its albedo index is stable.
  const bvh=new MeshBVH(geometry,{maxLeafSize:8,indirect:true})
  return {bvh,geometry,albedo:tris.albedo}
}
type Occluder=ReturnType<typeof makeBvh>

class Visibility {
  private ray=new Ray()
  rays=0
  private dynamic:Occluder
  private staticBvh:Occluder
  constructor(staticBvh:Occluder,tris:Triangles){this.staticBvh=staticBvh;this.dynamic=makeBvh(tris)}
  dispose(){this.dynamic?.geometry.dispose()}
  visible(a:Vector3,b:Vector3, margin=.025, mode:0|1|2=0){
    this.ray.origin.copy(a)
    this.ray.direction.subVectors(b,a)
    const length=this.ray.direction.length()
    if(length<margin*2)return true
    this.ray.direction.divideScalar(length)
    this.rays++
    const far=length-margin
    return (mode===2||!this.staticBvh?.bvh.raycastFirst(this.ray,DoubleSide,margin,far)) &&
      (mode===1||!this.dynamic?.bvh.raycastFirst(this.ray,DoubleSide,margin,far))
  }
  clear(a:Vector3,d:Vector3,distance:number){
    this.ray.origin.copy(a);this.ray.direction.copy(d)
    this.rays++
    return !this.staticBvh?.bvh.raycastFirst(this.ray,DoubleSide,.025,distance) &&
      !this.dynamic?.bvh.raycastFirst(this.ray,DoubleSide,.025,distance)
  }
  hit(a:Vector3,d:Vector3,distance:number){
    this.ray.origin.copy(a);this.ray.direction.copy(d)
    this.rays++
    let hit=this.staticBvh?.bvh.raycastFirst(this.ray,DoubleSide,.035,distance), occluder=this.staticBvh
    const moving=this.dynamic?.bvh.raycastFirst(this.ray,DoubleSide,.035,distance)
    if(moving&&(!hit||moving.distance<hit.distance)){hit=moving;occluder=this.dynamic}
    if(!hit)return
    const normal=hit.face?.normal.clone()??new Vector3(0,1,0)
    if(normal.dot(d)>0)normal.negate()
    const c=(hit.faceIndex??0)*3, color=occluder?.albedo
    const rgb:XYZ=color&&c+2<color.length?[color[c],color[c+1],color[c+2]]:[.70,.66,.60]
    return { point:hit.point.clone().addScaledVector(normal,.035),normal,rgb }
  }
}

type Emission={point:Vector3;rgb:XYZ;normal:Vector3;flux:number;kind:'window'|'sun-bounce'|'lamp';lamp?:LampSample;lampIndex?:number;radius?:number;window?:ApertureSample}
// The exact same incident-source units/attenuation are used at a probe
// and at a surface receiver. Only receiver position and visibility differ.
function incidentAt(e:Emission,delta:Vector3,d2:number,shades:Record<string,Shade>){
  const cosine=-delta.dot(e.normal)
  if(e.kind==='lamp'){
    const l=e.lamp!
    const cutoff=Math.cos(Math.min(179,l.beam/2)*Math.PI/180)
    const beam=l.beam>200?1:clamp((cosine-cutoff)/Math.max(.15,1-cutoff))*.85+.015*Math.max(0,cosine)
    const radius=e.radius??l.radius
    return e.flux*beam/(d2+Math.max(.18,radius*radius))
  }
  if(cosine<=.01)return 0
  let energy=e.flux*cosine/(d2+.18)
  if(e.kind==='window'&&e.window)energy*=.35+.65*shadeTransmission(e.window,shades[e.window.id],delta)
  return energy
}
export type SurfaceAuditRequest={points:{position:XYZ;region:number}[];localOccluders:Triangles;patch?:{width:number;height:number;region:number}}
export type SurfaceProbeResult={width:number;height:number;region:number;field:Float32Array;valid:Uint8Array;lampDirect:Float32Array;lampCount:number;directLuma:Float32Array;rays:number;milliseconds:number}
export type SurfaceAudit={coarse:Float32Array;residual:Float32Array;fine:Float32Array;fineWithFurniture:Float32Array;coarseLamp:Float32Array;fineLamp:Float32Array;fineFurnitureLamp:Float32Array;support:Float32Array;rays:number;milliseconds:number}
const Y=new Vector3(0,1,0)
const luma=(r:number,g:number,b:number)=>.2126*r+.7152*g+.0722*b

/** Fixed sky quadrature avoids temporal noise. Each window has its own exterior
 * visibility, including neighborhood/terrace roofs and actual aperture height. */
function sources(state:LightState,world:Visibility):Emission[]{
  const result:Emission[]=[]
  const sun=V(state.sunDir).normalize(), daylight=clamp(state.daylight)
  for(const sample of state.apertures){
    if(daylight<=.0001)continue
    const normal=V(sample.normal).normalize(), exterior=V(sample.outside), point=V(sample.point)
    const tangent=new Vector3().crossVectors(Y,normal)
    if(tangent.lengthSq()<.05)tangent.set(1,0,0);else tangent.normalize()
    let visible=0
    // Actual outward sky rays, not a constant ambient term. A small horizon
    // component models light reflected by the ground/other facades.
    for(const [side,height,weight] of [[0,.22,.21],[-.64,.55,.18],[.64,.55,.18],[0,1.0,.24],[0,-.12,.19]]){
      const d=normal.clone().multiplyScalar(.85).addScaledVector(Y,height).addScaledVector(tangent,side).normalize()
      if(world.clear(exterior,d,22))visible+=weight*shadeTransmission(sample,state.shades[sample.id],d)
    }
    const radiation=.92*visible+.08*shadeTransmission(sample,state.shades[sample.id],normal)
    if(radiation>.001){
      result.push({point,rgb:[1.00,.98,.97],normal:normal.clone().negate(),flux:sample.area*daylight*radiation*3.5*INTERIOR_SKY_GAIN,kind:'window',window:sample})
    }
    // Sun itself is rendered once by the project shadow map. Only its first
    // reflected hit enters this diffuse transport cache.
    const facing=normal.dot(sun), transmitted=shadeTransmission(sample,state.shades[sample.id],sun)
    if(facing<=.03||state.sunStrength<.01||transmitted<.02||!world.clear(exterior,sun,35))continue
    const inward=sun.clone().negate()
    const hit=world.hit(point.clone().addScaledVector(inward,.06),inward,17)
    if(!hit)continue
    // Sun patch radiance is proportional to true aperture area and material
    // reflectance, never another direct directional light.
    result.push({point:hit.point,normal:hit.normal,rgb:[hit.rgb[0]*1.12,hit.rgb[1]*.94,hit.rgb[2]*.74],flux:sample.area*facing*state.sunStrength*.9*transmitted,kind:'sun-bounce'})
  }
  for(const [lampIndex,lamp] of state.lamps.entries())if(lamp.factor>.001&&lamp.lumens>0){
    const normal=V(lamp.direction).normalize(),flux=lamp.factor*lamp.lumens*.0038
    const pieces=lamp.samples?.filter(s=>s.weight>0&&Number.isFinite(s.weight)&&s.point.every(Number.isFinite)&&Number.isFinite(s.radius))
    const total=pieces?.reduce((sum,s)=>sum+s.weight,0)??0
    if(pieces?.length&&Number.isFinite(total)&&total>0){
      for(const piece of pieces)result.push({point:V(piece.point),normal,rgb:lamp.rgb,flux:flux*piece.weight/total,kind:'lamp',lamp,lampIndex,radius:Math.max(0,piece.radius)})
    }else result.push({point:V(lamp.point),normal,rgb:lamp.rgb,flux,kind:'lamp',lamp,lampIndex,radius:lamp.radius})
  }
  return result
}

export function createProbeSolver(grid:Grid,staticGeometry:Triangles){
  const staticBvh=makeBvh(staticGeometry)
  const [nx,ny,nz]=grid.dims,n=nx*ny*nz
  const points=Array.from({length:n},(_,i)=>grid.labels[i]&&grid.labels[i]!==GI_EXTERIOR?V(gridPoint(grid,i)):null)
  const validIds=points.flatMap((p,i)=>p?[i]:[])
  const exteriorIds=Array.from({length:n},(_,i)=>i).filter(i=>grid.labels[i]===GI_EXTERIOR)
  const exteriorPoints=exteriorIds.map(i=>V(gridPoint(grid,i)))
  // Six neighbour graph. Build and verify static sight once, then test moving
  // doors for each solve. No crossing walls, even where room IDs differ.
  const offsets=[[-1,0,0],[1,0,0],[0,-1,0],[0,1,0],[0,0,-1],[0,0,1]]
  const edges=new Int32Array(n*6).fill(-1)
  const staticVisibility=new Visibility(staticBvh,emptyTriangles())
  for(const i of validIds){
    const x=i%nx,y=Math.floor(i/nx)%ny,z=Math.floor(i/(nx*ny))
    for(let k=0;k<6;k++){
      const [dx,dy,dz]=offsets[k],a=x+dx,b=y+dy,c=z+dz
      if(a<0||a>=nx||b<0||b>=ny||c<0||c>=nz)continue
      const j=gridIndex(grid,a,b,c),q=points[j]
      if(q&&staticVisibility.visible(points[i]!,q,.015))edges[i*6+k]=j
    }
  }
  const staticRays=staticVisibility.rays
  staticVisibility.dispose()
  const delta=new Vector3()
  const staticSourceVisibility=new Map<string,Uint8Array>()
  const staticSpillVisibility=new Map<string,Uint8Array>()
  const surfaceVisibility=new Map<string,Uint8Array>()
  let surfaceRequest:SurfaceAuditRequest|undefined,surfaceBvh:Occluder

  // Only actual apertures reradiate the warm interior/lamps outside. This
  // extra cache stores outdoor samples in world space, independently of
  // camera, and never gives an opaque wall the ability to emit light.
  function windowSpill(state:LightState,world:Visibility,artificial:Float32Array,energy:Uint8Array,direction:Uint8Array) {
    const field=new Float32Array(exteriorIds.length*6)
    const windows=new Set<string>()
    const normal=new Vector3(),inside=new Vector3(),outside=new Vector3(),ray=new Vector3()
    for(const sample of state.apertures){
      normal.fromArray(sample.normal).normalize()
      outside.fromArray(sample.outside)
      inside.fromArray(sample.point).addScaledVector(normal,-outside.distanceTo(V(sample.point))-.055)
      // A closed opaque door, actual window mullion or other blocked opening
      // does not radiate through its casing or outside the physical shaft.
      if(!world.visible(inside,outside,.018))continue
      const center=inside.clone().sub(V(grid.origin)).divideScalar(grid.step)
      const nReach=Math.ceil(1.35/grid.step)
      const nearest:{i:number,d:number}[]=[]
      for(let z=Math.floor(center.z)-nReach;z<=Math.ceil(center.z)+nReach;z++)
        for(let y=Math.floor(center.y)-nReach;y<=Math.ceil(center.y)+nReach;y++)
          for(let x=Math.floor(center.x)-nReach;x<=Math.ceil(center.x)+nReach;x++){
            if(x<0||y<0||z<0||x>=nx||y>=ny||z>=nz)continue
            const i=gridIndex(grid,x,y,z),p=points[i]
            if(!p||ray.subVectors(p,inside).dot(normal)>.18)continue
            const d=ray.lengthSq()
            if(d<=1.35**2)nearest.push({i,d})
          }
      nearest.sort((a,b)=>a.d-b.d)
      const rgb:XYZ=[0,0,0]
      let weight=0,count=0
      for(const {i,d} of nearest){
        if(!world.visible(points[i]!,inside,.018))continue
        const w=1/(.12+d)
        weight+=w
        for(let c=0;c<3;c++)rgb[c]+=artificial[i*3+c]*w
        if(++count>=6)break
      }
      if(weight<=0)continue
      for(let c=0;c<3;c++)rgb[c]/=weight
      if(luma(...rgb)<.002)continue
      windows.add(sample.id)
      const key=sample.id+':'+sample.outside.map(p=>p.toFixed(5)).join(',')
      let cache=staticSpillVisibility.get(key)
      if(!cache){cache=new Uint8Array(exteriorIds.length);staticSpillVisibility.set(key,cache)}
      for(let j=0;j<exteriorIds.length;j++){
        ray.subVectors(exteriorPoints[j],outside)
        const d2=ray.lengthSq()
        if(d2<.0004||d2>SPILL_RANGE**2)continue
        ray.multiplyScalar(1/Math.sqrt(d2))
        const facing=ray.dot(normal)
        if(facing<=.03)continue
        const transmission=shadeTransmission(sample,state.shades[sample.id],ray)
        const fade=1-clamp((Math.sqrt(d2)-SPILL_RANGE*.68)/(SPILL_RANGE*.32))
        // Warm diffuse radiance from the actual window area, attenuated by
        // pane transmission, the opening normal and inverse square distance.
        const flux=.94*sample.area*facing*transmission*fade*fade/(d2+.25)
        if(flux*luma(...rgb)<.00015)continue
        if(!cache[j])cache[j]=world.visible(outside,exteriorPoints[j],.018,1)?1:2
        if(cache[j]===2||(state.dynamic.positions.length&&!world.visible(outside,exteriorPoints[j],.018,2)))continue
        const ix=j*6
        const r=rgb[0]*flux,g=rgb[1]*flux,b=rgb[2]*flux,lum=luma(r,g,b)
        field[ix]+=r;field[ix+1]+=g;field[ix+2]+=b
        field[ix+3]-=lum*ray.x;field[ix+4]-=lum*ray.y;field[ix+5]-=lum*ray.z
      }
    }
    let spillEnergy=0
    for(let j=0;j<exteriorIds.length;j++){
      const i=exteriorIds[j],out=i*4,ix=j*6
      const lum=Math.max(.00001,luma(field[ix],field[ix+1],field[ix+2]))
      spillEnergy+=luma(field[ix],field[ix+1],field[ix+2])
      for(let c=0;c<3;c++){
        energy[out+c]=Math.round(255*Math.sqrt(clamp(field[ix+c]/GI_MAX_ENERGY)))
        direction[out+c]=Math.round(127.5*(1+clamp(field[ix+3+c]/lum,-1,1)))
      }
      energy[out+3]=255;direction[out+3]=GI_EXTERIOR
    }
    return {spillWindows:windows.size,spillEnergy}
  }
  function auditSurface(state:LightState,world:Visibility,emitters:Emission[],direct:Float32Array,total:Float32Array,lampDirect:Uint8Array,request:SurfaceAuditRequest):SurfaceAudit {
    const started=performance.now(),count=request.points.length
    if(count>4096)throw Error('Surface sample budget exceeded')
    if(surfaceRequest!==request){surfaceBvh?.geometry.dispose();surfaceBvh=makeBvh(request.localOccluders);surfaceRequest=request;surfaceVisibility.clear()}
    const extra=new Visibility(surfaceBvh,emptyTriangles())
    const coarse=new Float32Array(count*6),residual=new Float32Array(count*6),fine=new Float32Array(count*6),fineWithFurniture=new Float32Array(count*6)
    const coarseLamp=new Float32Array(count*state.lamps.length),fineLamp=new Float32Array(count*state.lamps.length),fineFurnitureLamp=new Float32Array(count*state.lamps.length),support=new Float32Array(count)
    const point=new Vector3(),ray=new Vector3(),lampRaw=new Float64Array(state.lamps.length*4),lampFurniture=new Float64Array(state.lamps.length*4)
    function add(out:Float32Array,at:number,rgb:XYZ,energy:number,vector:Vector3){
      const r=rgb[0]*energy,g=rgb[1]*energy,b=rgb[2]*energy,lum=luma(r,g,b)
      out[at]+=r;out[at+1]+=g;out[at+2]+=b;out[at+3]+=lum*vector.x;out[at+4]+=lum*vector.y;out[at+5]+=lum*vector.z
    }
    const beforeRays=world.rays
    try{
      for(let j=0;j<count;j++){
        const sample=request.points[j],at=j*6
        if(!sample.region)continue
        point.fromArray(sample.position)
        const c=sample.position.map((x,k)=>(x-grid.origin[k])/grid.step),lo=c.map(Math.floor),f=c.map((x,k)=>x-lo[k])
        for(let dz=0;dz<2;dz++)for(let dy=0;dy<2;dy++)for(let dx=0;dx<2;dx++){
          const x=lo[0]+dx,y=lo[1]+dy,z=lo[2]+dz
          if(x<0||y<0||z<0||x>=nx||y>=ny||z>=nz)continue
          const i=gridIndex(grid,x,y,z)
          if(grid.labels[i]!==sample.region)continue
          const w=(dx?f[0]:1-f[0])*(dy?f[1]:1-f[1])*(dz?f[2]:1-f[2])
          support[j]+=w
          for(let k=0;k<6;k++){coarse[at+k]+=direct[i*6+k]*w;residual[at+k]+=(total[i*6+k]-direct[i*6+k])*w}
          for(let l=0;l<state.lamps.length;l++)coarseLamp[j*state.lamps.length+l]+=(lampDirect[l*n+i]/255)**2*GI_MAX_ENERGY*w
        }
        if(support[j]<.19)continue
        for(let k=0;k<6;k++){coarse[at+k]/=support[j];residual[at+k]/=support[j]}
        for(let l=0;l<state.lamps.length;l++)coarseLamp[j*state.lamps.length+l]/=support[j]
        lampRaw.fill(0);lampFurniture.fill(0)
        for(const e of emitters){
          ray.subVectors(e.point,point);const d2=ray.lengthSq()
          if(d2<.0004||d2>125)continue
          ray.multiplyScalar(1/Math.sqrt(d2));const energy=incidentAt(e,ray,d2,state.shades)
          if(energy<.001)continue
          let withFurniture=false
          if(e.kind==='sun-bounce'){
            if(!world.visible(point,e.point,.018))continue
            withFurniture=extra.visible(point,e.point,.018)
          }else{
            // Static source positions/relevant mesh geometry are immutable
            // in this worker revision, dynamic leaves are rechecked every solve.
            const key=e.kind+':'+e.point.toArray().map(p=>p.toFixed(5)).join(',')
            let cache=surfaceVisibility.get(key)
            if(!cache){cache=new Uint8Array(count);surfaceVisibility.set(key,cache)}
            if(!cache[j])cache[j]=!world.visible(point,e.point,.018,1)?1:extra.visible(point,e.point,.018)?3:2
            if(cache[j]===1||(state.dynamic.positions.length&&!world.visible(point,e.point,.018,2)))continue
            withFurniture=cache[j]===3
          }
          if(e.lampIndex!==undefined){
            const offset=e.lampIndex*4
            lampRaw[offset]+=energy;lampRaw[offset+1]+=energy*ray.x;lampRaw[offset+2]+=energy*ray.y;lampRaw[offset+3]+=energy*ray.z
            if(withFurniture){lampFurniture[offset]+=energy;lampFurniture[offset+1]+=energy*ray.x;lampFurniture[offset+2]+=energy*ray.y;lampFurniture[offset+3]+=energy*ray.z}
          }else{
            const value=Math.min(3.2,energy)*.28
            add(fine,at,e.rgb,value,ray)
            if(withFurniture)add(fineWithFurniture,at,e.rgb,value,ray)
          }
        }
        for(const [accum,out,scalars] of [[lampRaw,fine,fineLamp],[lampFurniture,fineWithFurniture,fineFurnitureLamp]] as const)for(let l=0;l<state.lamps.length;l++){
          const offset=l*4,raw=accum[offset]
          if(raw<=0)continue
          const value=Math.min(3.2,raw)*.28
          scalars[j*state.lamps.length+l]=value
          ray.set(accum[offset+1],accum[offset+2],accum[offset+3]).divideScalar(raw)
          add(out,at,state.lamps[l].rgb,value,ray)
        }
      }
      return {coarse,residual,fine,fineWithFurniture,coarseLamp,fineLamp,fineFurnitureLamp,support,rays:world.rays-beforeRays+extra.rays,milliseconds:performance.now()-started}
    }finally{extra.dispose()}
  }
  function solve(state:LightState,request?:SurfaceAuditRequest):ProbeResult{
    const started=performance.now(), world=new Visibility(staticBvh,state.dynamic)
    try{
      const emitters=sources(state,world)
      const visibility=emitters.map(e=>{
        if(e.kind==='sun-bounce')return null
        const key=e.kind+':'+e.point.toArray().map(p=>p.toFixed(5)).join(',')
        let cached=staticSourceVisibility.get(key)
        if(!cached){cached=new Uint8Array(n);staticSourceVisibility.set(key,cached)}
        return cached
      })
      const direct=new Float32Array(n*6),links=new Int32Array(edges)
      // Keep artificial light separate from daytime sky/sun transport. Only
      // this component may become outgoing window radiance.
      const spillActive=exteriorIds.length>0&&state.lamps.some(l=>l.factor>.001&&l.lumens>0)
      const lampIncident=spillActive?new Float32Array(n*3):undefined
      const lampCount=state.lamps.length, lampDirect=new Uint8Array(n*lampCount)
      // Accumulate in linear space before the safety clamp and sqrt byte
      // encoding. Reuse scratch space for each probe (energy + 3 moments).
      const lampAccum=new Float64Array(lampCount*4)
      for(const i of validIds){
        const p=points[i]!,ix=i*6
        lampAccum.fill(0)
        for(const [emitterIndex,e] of emitters.entries()){
          delta.subVectors(e.point,p)
          const d2=delta.lengthSq()
          if(d2<.0004||d2>125)continue
          delta.multiplyScalar(1/Math.sqrt(d2))
          let energy=incidentAt(e,delta,d2,state.shades)
          if(energy<.001)continue
          const cached=visibility[emitterIndex]
          if(cached){
            if(!cached[i])cached[i]=world.visible(p,e.point,.018,1)?1:2
            if(cached[i]===2||(state.dynamic.positions.length&&!world.visible(p,e.point,.018,2)))continue
          }else if(!world.visible(p,e.point,.018))continue
          // Integrated incident radiance. Store first directional moment; the
          // shader uses both color and direction to illuminate surface normals.
          if(e.lampIndex!==undefined){
            // Every piece may have a different visibility and direction. An
            // extended source contributes the sum of its visible pieces.
            const at=e.lampIndex*4
            lampAccum[at]+=energy;lampAccum[at+1]+=energy*delta.x;lampAccum[at+2]+=energy*delta.y;lampAccum[at+3]+=energy*delta.z
            continue
          }
          energy=Math.min(3.2,energy)*.28
          const r=e.rgb[0]*energy,g=e.rgb[1]*energy,b=e.rgb[2]*energy,lum=luma(r,g,b)
          direct[ix]+=r;direct[ix+1]+=g;direct[ix+2]+=b
          direct[ix+3]+=lum*delta.x;direct[ix+4]+=lum*delta.y;direct[ix+5]+=lum*delta.z
        }
        for(let l=0;l<lampCount;l++){
          const at=l*4,raw=lampAccum[at]
          if(raw<=0)continue
          // A single cap for the real lamp preserves the established near-
          // field safety bound when increasing quadrature sample count.
          const energy=Math.min(3.2,raw)*.28,scale=energy/raw
          const [red,green,blue]=state.lamps[l].rgb
          const r=red*energy,g=green*energy,b=blue*energy
          lampDirect[l*n+i]=Math.round(255*Math.sqrt(clamp(energy/GI_MAX_ENERGY)))
          direct[ix]+=r;direct[ix+1]+=g;direct[ix+2]+=b
          if(lampIncident){lampIncident[i*3]+=r;lampIncident[i*3+1]+=g;lampIncident[i*3+2]+=b}
          const lum=luma(red,green,blue)*scale
          direct[ix+3]+=lum*lampAccum[at+1];direct[ix+4]+=lum*lampAccum[at+2];direct[ix+5]+=lum*lampAccum[at+3]
        }
        // Dynamic leaf visibility is re-tested on every solve (closed/open
        // door, window frames). Geometry orientation is current world-space.
        if(state.dynamic.positions.length)for(let k=0;k<6;k++){
          const j=links[i*6+k]
          if(j>=0&&!world.visible(p,points[j]!, .018,2))links[i*6+k]=-1
        }
      }
      // A few bounded diffuse transport steps on the visibility graph.
      // Loss at every hop means no cycling energy amplification. A window
      // light can travel around a corner / through stair openings, but not
      // through a solid wall. Reflections progressively take a subtle warm tint.
      let prev=new Float32Array(direct), next=new Float32Array(n*6)
      let lampPrev=lampIncident?.slice(),lampNext=lampIncident?.slice()
      const iterations=7
      for(let iteration=0;iteration<iterations;iteration++){
        next.set(direct)
        if(lampNext&&lampIncident)lampNext.set(lampIncident)
        for(const i of validIds){
          const ix=i*6,p=points[i]!
          let degree=0
          for(let k=0;k<6;k++)if(links[i*6+k]>=0)degree++
          // Normalize by the full transport solid angle so narrow door paths
          // cannot amplify brightness and enclosed spaces remain dim at night.
          const scale=.66/Math.max(4,degree)
          for(let k=0;k<6;k++){
            const j=links[i*6+k]
            if(j<0)continue
            const jx=j*6
            const r=prev[jx]*scale*.92,g=prev[jx+1]*scale*.88,b=prev[jx+2]*scale*.80
            next[ix]+=r;next[ix+1]+=g;next[ix+2]+=b
            if(lampPrev&&lampNext){lampNext[i*3]+=lampPrev[j*3]*scale*.92;lampNext[i*3+1]+=lampPrev[j*3+1]*scale*.88;lampNext[i*3+2]+=lampPrev[j*3+2]*scale*.80}
            delta.subVectors(points[j]!,p).normalize()
            const lum=luma(r,g,b)*.30
            next[ix+3]+=lum*delta.x;next[ix+4]+=lum*delta.y;next[ix+5]+=lum*delta.z
          }
        }
        const tmp=prev;prev=next;next=tmp
        const lampTmp=lampPrev;lampPrev=lampNext;lampNext=lampTmp
      }
      let surfaceAudit:SurfaceAudit|undefined,surfacePatch:SurfaceProbeResult|undefined
      if(request)try{
        surfaceAudit=auditSurface(state,world,emitters,direct,prev,lampDirect,request)
        if(request.patch){
          const {width,height,region}=request.patch,count=width*height
          const field=new Float32Array(count*6),valid=new Uint8Array(count),directLuma=new Float32Array(count)
          for(let i=0;i<count;i++){
            if(request.points[i].region!==region||surfaceAudit.support[i]<.19)continue
            valid[i]=1;const at=i*6,raw=[0,1,2].map(k=>Math.max(0,surfaceAudit!.residual[at+k]+surfaceAudit!.fineWithFurniture[at+k]))
            const rawLum=Math.max(.00001,luma(raw[0],raw[1],raw[2]))
            for(let k=0;k<3;k++)field[at+k]=Math.min(GI_MAX_ENERGY,raw[k])
            const lum=luma(field[at],field[at+1],field[at+2])
            for(let k=0;k<3;k++)field[at+3+k]=clamp((surfaceAudit.residual[at+3+k]+surfaceAudit.fineWithFurniture[at+3+k])/rawLum,-1,1)*lum
            directLuma[i]=luma(surfaceAudit.fineWithFurniture[at],surfaceAudit.fineWithFurniture[at+1],surfaceAudit.fineWithFurniture[at+2])
          }
          surfacePatch={width,height,region,field,valid,lampDirect:surfaceAudit.fineFurnitureLamp,lampCount,directLuma,rays:surfaceAudit.rays,milliseconds:surfaceAudit.milliseconds}
          // Only corrected residual+direct field, not redundant audit arrays,
          // is transferred to the production runtime.
          surfaceAudit=undefined
        }
      }catch(error){console.warn('Optional surface refinement:',error)}
      const energy=new Uint8Array(n*4), direction=new Uint8Array(n*4), roomMean=new Uint8Array(256*4)
      const roomTotals=new Float32Array(256*4)
      // RGBA unsigned normalized textures work on every WebGL2 device; sqrt
      // encoding gives useful precision in shadow and night scenes. Direction
      // uses signed normalized RGB, alpha carries exact room label (0=invalid).
      for(const i of validIds){
        const pos=i*6,out=i*4
        const minimum=(state.stairPrior?.[grid.labels[i]]??0)*state.daylight
        if(minimum>0){ 
          const current=luma(prev[pos],prev[pos+1],prev[pos+2])
          // Smooth daylight floor. Keep the gradient from the probe
          // transport even in the dim half of a connected landing.
          const missing=minimum*minimum/(minimum+2*current)
          prev[pos]+=missing*1.04;prev[pos+1]+=missing;prev[pos+2]+=missing*.92
        }
        const lum=Math.max(.00001,luma(prev[pos],prev[pos+1],prev[pos+2]))
        for(let c=0;c<3;c++){
          energy[out+c]=Math.round(255*Math.sqrt(clamp(prev[pos+c]/GI_MAX_ENERGY)))
          direction[out+c]=Math.round(127.5*(1+clamp(prev[pos+3+c]/lum,-1,1)))
        }
        energy[out+3]=255;direction[out+3]=grid.labels[i]
        const r=grid.labels[i]*4
        roomTotals[r]+=prev[pos];roomTotals[r+1]+=prev[pos+1];roomTotals[r+2]+=prev[pos+2];roomTotals[r+3]++
      }
      for(let r=1;r<256;r++){
        const i=r*4,count=roomTotals[i+3]
        if(!count)continue
        for(let c=0;c<3;c++)roomMean[i+c]=Math.round(255*Math.sqrt(clamp(roomTotals[i+c]/count/GI_MAX_ENERGY)))
        roomMean[i+3]=255
      }
      const spill=lampPrev?windowSpill(state,world,lampPrev,energy,direction):{spillWindows:0,spillEnergy:0}
      // A switched-off exterior field is explicitly black, with valid labels
      // for interpolation. No persistent light survives a lamp toggle.
      if(!lampPrev)for(const i of exteriorIds){energy[i*4+3]=255;direction[i*4]=direction[i*4+1]=direction[i*4+2]=128;direction[i*4+3]=GI_EXTERIOR}
      return {energy,direction,roomMean,lampDirect,lampCount,valid:validIds.length,exteriorProbes:exteriorIds.length,...spill,milliseconds:performance.now()-started,rays:world.rays+staticRays,...(surfaceAudit?{surfaceAudit}:{}),...(surfacePatch?{surfacePatch}:{})}
    }finally{world.dispose()}
  }
  return { solve, dispose(){staticBvh?.geometry.dispose();surfaceBvh?.geometry.dispose();surfaceVisibility.clear()} }
}

/** CPU equivalent of shader interpolation, used for tests/diagnostics.
 * Distinct region labels never interpolate through a partition. */
export function sampleProbeField(grid:Grid,result:ProbeResult,position:XYZ,room:number):XYZ{
  const c=position.map((x,i)=>(x-grid.origin[i])/grid.step), lo=c.map(Math.floor), f=c.map((x,i)=>x-lo[i])
  let weight=0
  const out:XYZ=[0,0,0]
  for(let dz=0;dz<2;dz++)for(let dy=0;dy<2;dy++)for(let dx=0;dx<2;dx++){
    const x=lo[0]+dx,y=lo[1]+dy,z=lo[2]+dz
    if(x<0||y<0||z<0||x>=grid.dims[0]||y>=grid.dims[1]||z>=grid.dims[2])continue
    const i=gridIndex(grid,x,y,z)*4
    if(result.direction[i+3]!==room||!result.energy[i+3])continue
    const w=(dx?f[0]:1-f[0])*(dy?f[1]:1-f[1])*(dz?f[2]:1-f[2])
    weight+=w
    for(let c=0;c<3;c++)out[c]+=w*(result.energy[i+c]/255)**2*GI_MAX_ENERGY
  }
  if(weight>0)for(let c=0;c<3;c++)out[c]/=weight
  return out
}

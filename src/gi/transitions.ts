import {copySurface,displaySurface,blendSurface,type DisplaySurface} from './surfacePatch'
import {GI_MAX_ENERGY,GI_EXTERIOR,type ProbeResult,type Grid,type LightState,type LampSample} from './probes'
const decode=Array.from({length:256},(_,b)=>(b/255)**2*GI_MAX_ENERGY)
const enc=(x:number)=>Math.round(255*Math.sqrt(Math.max(0,Math.min(1,x/GI_MAX_ENERGY))))
const direction=(b:number)=>b/127.5-1
const dirEnc=(x:number)=>Math.round(127.5*(1+Math.max(-1,Math.min(1,x))))
const luma=(r:number,g:number,b:number)=>.2126*r+.7152*g+.0722*b

export type DisplayField={energy:Uint8Array;direction:Uint8Array;roomMean:Uint8Array;direct:Uint8Array;surface?:DisplaySurface}
export const emptyField=(count:number):DisplayField=>({energy:new Uint8Array(count*4),direction:new Uint8Array(count*4),roomMean:new Uint8Array(256*4),direct:new Uint8Array(2*count)})
export const copyField=(f:DisplayField):DisplayField=>({energy:f.energy.slice(),direction:f.direction.slice(),roomMean:f.roomMean.slice(),direct:f.direct.slice(),surface:copySurface(f.surface)})

/** Worker direct arrays are indexed by the exact submitted source list.
 * Remap by ID, not array order, into the fixed two supplemental GPU slots. */
export function compactDirect(result:ProbeResult,submitted:readonly LampSample[],slots:readonly (string|undefined)[],output:Uint8Array){
  const n=result.energy.length/4
  output.fill(0)
  for(let slot=0;slot<2;slot++){
    const i=submitted.findIndex(l=>l.id===slots[slot])
    if(i>=0&&i<result.lampCount)output.set(result.lampDirect.subarray(i*n,(i+1)*n),slot*n)
  }
}
export function displayField(result:ProbeResult,submitted:readonly LampSample[],slots:readonly (string|undefined)[]):DisplayField{
  const out:DisplayField={energy:result.energy,direction:result.direction,roomMean:result.roomMean,direct:new Uint8Array(result.energy.length/2),surface:displaySurface(result.surfacePatch,submitted,slots)}
  compactDirect(result,submitted,slots,out.direct)
  return out
}

/** Interpolate linear energy and directional moments; labels and validity stay
 * exact. Regions temporarily using current fallback start at the incoming
 * field with independent fallback→GI blend in the shader. No byte blending. */
export function blendFields(out:DisplayField,from:DisplayField,to:DisplayField,t:number,fromRegionWeight:Uint8Array){
  out.surface=blendSurface(out.surface,from.surface,to.surface,t,fromRegionWeight)
  if(t>=1){out.energy.set(to.energy);out.direction.set(to.direction);out.roomMean.set(to.roomMean);out.direct.set(to.direct);return}
  const a=from.energy,b=to.energy,d0=from.direction,d1=to.direction,n=b.length/4
  for(let i=0;i<b.length;i+=4){
    const label=d1[i+3]
    const fraction=label!==GI_EXTERIOR&&fromRegionWeight[label]===0?1:t
    const f=1-fraction
    if(!a[i+3]||d0[i+3]!==label||fraction===1){
      for(let k=0;k<4;k++){out.energy[i+k]=b[i+k];out.direction[i+k]=d1[i+k]}
      continue
    }
    const aa=luma(decode[a[i]],decode[a[i+1]],decode[a[i+2]])*f
    const bb=luma(decode[b[i]],decode[b[i+1]],decode[b[i+2]])*fraction
    for(let k=0;k<3;k++){
      out.energy[i+k]=enc(decode[a[i+k]]*f+decode[b[i+k]]*fraction)
      out.direction[i+k]=dirEnc((direction(d0[i+k])*aa+direction(d1[i+k])*bb)/Math.max(.00001,aa+bb))
    }
    out.energy[i+3]=b[i+3];out.direction[i+3]=label
  }
  for(let i=0;i<to.roomMean.length;i+=4){
    const f=fromRegionWeight[i/4]===0||!from.roomMean[i+3]?1:t
    for(let k=0;k<3;k++)out.roomMean[i+k]=enc(decode[from.roomMean[i+k]]*(1-f)+decode[to.roomMean[i+k]]*f)
    out.roomMean[i+3]=to.roomMean[i+3]
  }
  for(let i=0;i<out.direct.length;i++){
    const label=d1[(i%n)*4+3]
    const f=fromRegionWeight[label]===0?1:t
    out.direct[i]=enc(decode[from.direct[i]]*(1-f)+decode[to.direct[i]]*f)
  }
}
/** Zero stale outgoing window light only within affected physical spill ranges. */
export function suppressExterior(field:DisplayField,grid:Grid,points:readonly (readonly number[])[],all=false){
  if(!all&&!points.length)return
  const [nx,ny]=grid.dims
  for(let i=0;i<grid.labels.length;i++){
    if(grid.labels[i]!==GI_EXTERIOR)continue
    const x=grid.origin[0]+(i%nx)*grid.step,y=grid.origin[1]+Math.floor(i/nx)%ny*grid.step,z=grid.origin[2]+Math.floor(i/(nx*ny))*grid.step
    if(all||points.some(p=>(x-p[0])**2+(y-p[1])**2+(z-p[2])**2<(4.0+grid.step)**2)){
      const j=i*4;field.energy[j]=field.energy[j+1]=field.energy[j+2]=0
      field.direction[j]=field.direction[j+1]=field.direction[j+2]=128
    }
  }
}

export type SourceSnapshot={light:Omit<LightState,'dynamic'>;doors:Record<string,number>;vehicles:string}
export type RegionTopology={
  regions:number[];
  lampRegions:Map<string,number>;
  apertureRegions:Map<string,number[]>;
  doorRegions:Map<string,number[]>;
  glazedOpenings?:ReadonlySet<string>;
  // physically continuous stair/landing air, and only open interior doors
  connections:readonly (readonly [number,number])[];
}
/** Conservative visible invalidation while the whole solver works. Mask the
 * connected indoor region for changed sources and openings, not closed rooms. */
export function affectedRegions(before:SourceSnapshot,after:SourceSnapshot,topology:RegionTopology){
  const regions=new Set<number>(),removed=new Set<number>(),a=before.light,b=after.light
  const global=a.daylight!==b.daylight||a.sunStrength!==b.sunStrength||a.sunDir.some((v,i)=>v!==b.sunDir[i])
  if(global)topology.regions.forEach(id=>{regions.add(id);removed.add(id)})
  const previous=new Map(a.lamps.map(l=>[l.id,l])),next=new Map(b.lamps.map(l=>[l.id,l]))
  for(const id of new Set([...previous.keys(),...next.keys()])){
    const x=previous.get(id),y=next.get(id)
    if(!x||!y||x.factor!==y.factor||x.lumens!==y.lumens||x.point.some((v,i)=>v!==y.point[i])){
      const r=topology.lampRegions.get(id)
      if(r){regions.add(r);if((x?.factor??0)*(x?.lumens??0)>(y?.factor??0)*(y?.lumens??0))removed.add(r)}
    }
  }
  for(const id of new Set([...Object.keys(a.shades),...Object.keys(b.shades)])){
    const x=a.shades[id],y=b.shades[id]
    if((x?.extension??0)!==(y?.extension??0)||((x?.extension??0)>0||(y?.extension??0)>0)&&(x?.tilt??0)!==(y?.tilt??0))
      if((y?.extension??0)>=(x?.extension??0))topology.apertureRegions.get(id)?.forEach(r=>{regions.add(r);removed.add(r)})
  }
  for(const id of new Set([...Object.keys(before.doors),...Object.keys(after.doors)])){
    // A window/glazed terrace leaf transports light in either position;
    // a newly opened opaque door only adds visibility. Keep compatible old
    // energy for these while real direct shadows already follow the pivot.
    if(!topology.glazedOpenings?.has(id)&&(before.doors[id]??0)>(after.doors[id]??0))
      topology.doorRegions.get(id)?.forEach(r=>{regions.add(r);removed.add(r)})
  }
  if(before.vehicles!==after.vehicles)for(const r of topology.apertureRegions.values())r.forEach(id=>{regions.add(id);removed.add(id)})
  // Expand across open air only. Include previous OR current door openness
  // so closing an opening also removes stale transferred light on both sides.
  const edges=[...topology.connections]
  for(const [id,labels] of topology.doorRegions)if(labels.length===2&&Math.max(before.doors[id]??0,after.doors[id]??0)>.015)edges.push([labels[0],labels[1]])
  const expand=(set:Set<number>)=>{
    // One physically connected neighbour: the full worker picks up more
    // distant diffuse changes. Recursing through every landing/door would
    // reset an otherwise unchanged room two storeys away, precisely the
    // flash this transition is intended to remove.
    const direct=new Set(set)
    for(const [x,y] of edges){if(direct.has(x))set.add(y);if(direct.has(y))set.add(x)}
    set.delete(0)
  }
  expand(regions);expand(removed)
  const spillPoints=b.apertures.filter(p=>topology.apertureRegions.get(p.id)?.some(r=>removed.has(r))).map(p=>p.outside)
  return {regions,spillPoints,global}
}

import {Vector3,type Matrix4,type Vector2} from 'three'
import {elevations,type Floor} from '../model'
import {windowSills,sillSample,sillContains,type WindowSill} from '../windowSill'
import {tableRows} from './doorways'

type Domain={side:'east'|'west';matrix:Matrix4;plans:Floor[]}
type Labels={origin:Vector2;step:number;dims:Vector2}
type Entry=WindowSill&{region:number;level:number}
export const sillTableRows=tableRows+2

export function sillReceiverIndex<D extends Domain>(domains:D[],labels:Labels,regionAt:(d:D,f:Floor,x:number,z:number)=>number){
  const {origin,step,dims}=labels,indices=new Uint8Array(dims.x*dims.y*4),entries:Entry[]=[]
  for(const d of domains)for(const f of d.plans)for(const local of windowSills(f)){
    const [sx,sz]=sillSample(local,(local.minX+local.maxX)/2,(local.minZ+local.maxZ)/2)
    const region=regionAt(d,f,sx,sz)
    if(!region||entries.length>=255)continue
    const a=new Vector3(local.minX,local.height,local.minZ).applyMatrix4(d.matrix),b=new Vector3(local.maxX,local.height,local.maxZ).applyMatrix4(d.matrix)
    const inward=new Vector3(local.inwardX,0,local.inwardZ).transformDirection(d.matrix)
    const level=['KG','EG','OG','DG'].indexOf(f.id)
    const s:Entry={id:(d.side==='west'?'west-':'')+local.id,minX:Math.min(a.x,b.x),minZ:Math.min(a.z,b.z),maxX:Math.max(a.x,b.x),maxZ:Math.max(a.z,b.z),height:a.y,inwardX:inward.x,inwardZ:inward.z,region,level}
    const slot=entries.push(s)
    // Index every texel touched by the footprint, including its partially
    // covered edge cells. The fragment must still pass the exact rect test.
    for(let j=Math.max(0,Math.floor((s.minZ-origin.y)/step));j<Math.min(dims.y,Math.ceil((s.maxZ-origin.y)/step)+1);j++){
      for(let i=Math.max(0,Math.floor((s.minX-origin.x)/step));i<Math.min(dims.x,Math.ceil((s.maxX-origin.x)/step)+1);i++){
        const x=origin.x+i*step,z=origin.y+j*step
        if(x>s.maxX||z>s.maxZ||x+step<s.minX||z+step<s.minZ)continue
        indices[(j*dims.x+i)*4+level]=slot
      }
    }
  }
  return {indices,entries}
}
export function sillReceiverAt(index:ReturnType<typeof sillReceiverIndex>,labels:Labels,x:number,y:number,z:number,level:number){
  const i=Math.floor((x-labels.origin.x)/labels.step),j=Math.floor((z-labels.origin.y)/labels.step)
  if(i<0||j<0||i>=labels.dims.x||j>=labels.dims.y)return undefined
  const s=index.entries[index.indices[(j*labels.dims.x+i)*4+level]-1]
  return s&&sillContains(s,x,y,z)?{region:s.region,point:sillSample(s,x,z),entry:s}:undefined
}
export function writeSillReceivers(table:Float32Array,entries:Entry[]){
  entries.forEach((s,i)=>{
    const offset=1024*tableRows+4*(i+1)
    table.set([s.minX,s.minZ,s.maxX,s.maxZ],offset)
    table.set([s.inwardX,s.inwardZ,s.height,s.region],offset+1024)
  })
}
export const sillReceiverShader=/*glsl*/`
bool giSillReceiver(vec3 P,vec3 N,inout vec3 p,inout float region){
  if(N.y<.8)return false;
  float y=P.y+.025;
  int level=y>=6.03 ? 3 : y>=3.03 ? 2 : y>=0.0 ? 1 : 0;
  float floorY=level==3?6.03:level==2?3.03:level==1?0.:${elevations.KG.toFixed(3)};
  if(abs(P.y-floorY)>.065)return false;
  ivec2 ij=ivec2(floor((P.xz-giRoomGrid.xy)/.10));
  if(any(lessThan(ij,ivec2(0)))||any(greaterThanEqual(ij,ivec2(giRoomGrid.zw))))return false;
  vec4 indices=texelFetch(giRooms,ij+ivec2(0,5*int(giRoomGrid.w)),0);
  int slot=int(round(indices[level]*255.));
  if(slot==0)return false;
  vec4 bounds=texelFetch(giRoomMean,ivec2(slot,${tableRows}),0);
  vec4 data=texelFetch(giRoomMean,ivec2(slot,${tableRows+1}),0);
  if(abs(P.y-data.z)>.035||any(lessThan(P.xz,bounds.xy-vec2(.00001)))||any(greaterThan(P.xz,bounds.zw+vec2(.00001))))return false;
  p=P+N*.055;
  if(data.x>.5)p.x=bounds.z+.065;
  if(data.x<-.5)p.x=bounds.x-.065;
  if(data.y>.5)p.z=bounds.w+.065;
  if(data.y<-.5)p.z=bounds.y-.065;
  region=data.w;
  return true;
}
`

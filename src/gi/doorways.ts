import {Vector3,type Matrix4,type Vector2} from 'three'
import type {Floor} from '../model'
import {roomRows} from './windowHighlights'

// One short lookup per floor receiver. The 10 cm grid is only a spatial
// index. All edges and distances in the shader are analytic, in metres.
type Domain={side:'east'|'west';matrix:Matrix4;plans:Floor[]}
type Labels={origin:Vector2;step:number;dims:Vector2}
type Threshold={
  id:string; passage:boolean; axisX:boolean; x:number; z:number; half:number
  hinge:number; reach:number; level:number; negative:number; positive:number; height:number
}
export const tableRows=roomRows+2
export function doorwayIndex<D extends Domain>(domains:D[],labels:Labels,regionAt:(d:D,f:Floor,x:number,z:number)=>number){
  const {origin,step,dims}=labels
  const indices=new Uint8Array(dims.x*dims.y*4)
  const distance=new Float32Array(indices.length).fill(Infinity)
  const entries:Threshold[]=[]
  for(const d of domains)for(const f of d.plans)for(const w of f.walls)for(const o of w.openings){
    if((o.kind!=='door'&&o.kind!=='passage')||o.sill>.025||o.height<1.6)continue
    const axisX=w.axis==='x',cx=w.x+(axisX?o.start+o.width/2:w.width/2),cz=w.z+(axisX?w.depth/2:o.start+o.width/2)
    const thickness=axisX?w.depth:w.width
    const offset=thickness/2+.065
    const side=(sign:number)=>regionAt(d,f,cx+(axisX?0:offset*sign),cz+(axisX?offset*sign:0))
    let negative=side(-1),positive=side(1)
    if(!negative||!positive||negative===positive)continue
    const mirrored=d.matrix.elements[0]<0
    if(!axisX&&mirrored)[negative,positive]=[positive,negative]
    const {x,z}=new Vector3(cx,f.elevation,cz).applyMatrix4(d.matrix)
    const half=o.width/2-(o.frame??0),reach=thickness/2+Math.min(.62,half*1.35)
    const id=(d.side==='west'?'west-':'')+f.id+'-'+o.id
    const level=['KG','EG','OG','DG'].indexOf(f.id)
    const hinge=(o.hinge==='end'?1:-1)*(axisX&&mirrored?-1:1)
    if(half<=0||entries.length>=255)continue
    const slot=entries.push({id,passage:o.kind==='passage',axisX,x,z,half,hinge,reach,level,negative,positive,height:f.elevation})
    const extent=Math.max(reach,half+.24)+step
    for(let j=Math.max(0,Math.floor((z-extent-origin.y)/step));j<Math.min(dims.y,(z+extent-origin.y)/step);j++){
      for(let i=Math.max(0,Math.floor((x-extent-origin.x)/step));i<Math.min(dims.x,(x+extent-origin.x)/step);i++){
        const dx=Math.abs(origin.x+(i+.5)*step-x),dz=Math.abs(origin.y+(j+.5)*step-z)
        const normal=axisX?dz:dx,lateral=axisX?dx:dz
        if(normal>reach+.051||lateral>half+.24+.051)continue
        const k=(j*dims.x+i)*4+level,score=normal+Math.max(0,lateral-half)*1.8
        if(score<distance[k]){indices[k]=slot;distance[k]=score}
      }
    }
  }
  return {indices,entries}
}

// Reuse the room table rather than allocating another texture unit on mobile.
// A hinged leaf covers the projection of its remaining width onto the jamb.
export function writeDoorways(table:Float32Array,entries:Threshold[],doors:readonly {id:string;amount:number}[]){
  const amounts=new Map(doors.map(d=>[d.id,d.amount]))
  entries.forEach((e,i)=>{
    const amount=e.passage?1:Math.max(0,Math.min(1,amounts.get(e.id)??0))
    const covered=amount===1?0:Math.cos(amount*Math.PI*.5)
    const shift=-e.hinge*e.half*covered
    const offset=roomRows*1024+4*(i+1)
    table.set([e.x+(e.axisX?shift:0),e.z+(e.axisX?0:shift),e.half*(1-covered),e.axisX?e.reach:-e.reach],offset)
    table.set([e.negative,e.positive,e.height,0],offset+1024)
  })
}

export const doorwayShader=/*glsl*/`
void giThreshold(vec3 p,inout float region,inout float other,inout float across){
  ivec2 ij=ivec2(floor((p.xz-giRoomGrid.xy)/.10));
  if(any(lessThan(ij,ivec2(0)))||any(greaterThanEqual(ij,ivec2(giRoomGrid.zw))))return;
  int level=p.y>=6.03 ? 3 : p.y>=3.03 ? 2 : p.y>=0. ? 1 : 0;
  vec4 indices=texelFetch(giRooms,ij+ivec2(0,4*int(giRoomGrid.w)),0);
  int slot=int(round(indices[level]*255.));
  if(slot==0)return;
  vec4 door=texelFetch(giRoomMean,ivec2(slot,${roomRows}),0);
  if(door.z<.002)return;
  vec3 ids=texelFetch(giRoomMean,ivec2(slot,${roomRows+1}),0).xyz;
  if((region!=ids.x&&region!=ids.y)||abs(p.y-ids.z)>.30)return;
  vec2 delta=p.xz-door.xy;
  if(door.w<0.)delta=delta.yx;
  float depth=abs(delta.y);
  float feather=min(door.z,.012+.34*depth);
  float edge=1.-smoothstep(door.z-feather,door.z+feather,abs(delta.x));
  float weight=edge*(1.-smoothstep(0.,min(abs(door.w),.12+door.z*1.55),depth));
  if(weight<=0.)return;
  // Both sides use exactly the same probe set at the wall centre,
  // even when a room-map texel spans the centre of the passage.
  region=delta.y<0.?ids.x:ids.y;
  other=delta.y<0.?ids.y:ids.x;
  across=weight;
  giPeer=other;
  giPeerMix=.5*weight;
}
`

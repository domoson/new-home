import * as T from 'three'

/** Split only existing surface triangles at the actual window/frame plane.
 * No extra cap, shell, wall width or collision geometry is introduced.
 * Material slots: 0 interior plaster, 1 exterior finish, 2 inside reveal,
 * 3 recessed exterior cheek when explicitly requested.
 * Side faces on the exterior retain façade material, even at recesses. */
export function splitWallRevealGeometry(source:T.BufferGeometry,axis:'x'|'z',plane:number,insideSign:1|-1,exteriorEndPlanes:readonly number[]=[],recessEndPlanes:readonly number[]=[]){
  const pos=source.attributes.position,uv=source.attributes.uv,idx=source.index
  const endAxis=axis==='x'?'z':'x'
  const bins=[{p:[] as number[],u:[] as number[]},{p:[] as number[],u:[] as number[]},{p:[] as number[],u:[] as number[]},{p:[] as number[],u:[] as number[]}]
  type Vertex={p:T.Vector3;uv:T.Vector2;d:number}
  const vertex=(i:number):Vertex=>{
    const p=new T.Vector3(pos.getX(i),pos.getY(i),pos.getZ(i))
    return {p,uv:uv?new T.Vector2(uv.getX(i),uv.getY(i)):new T.Vector2(),d:insideSign*(p[axis]-plane)}
  }
  const clip=(poly:Vertex[],sign:number)=>{
    const out:Vertex[]=[]
    for(let i=0;i<poly.length;i++){
      const a=poly[i],b=poly[(i+1)%poly.length],ina=a.d*sign>=-1e-8,inb=b.d*sign>=-1e-8
      if(ina)out.push(a)
      if(ina!==inb){
        const t=a.d/(a.d-b.d)
        out.push({p:a.p.clone().lerp(b.p,t),uv:a.uv.clone().lerp(b.uv,t),d:0})
      }
    }
    return out
  }
  const append=(poly:Vertex[],bin:number)=>{
    for(let i=1;i<poly.length-1;i++){
      const tri=[poly[0],poly[i],poly[i+1]]
      if(tri[1].p.clone().sub(tri[0].p).cross(tri[2].p.clone().sub(tri[0].p)).lengthSq()<1e-18)continue
      for(const v of tri){bins[bin].p.push(...v.p.toArray());bins[bin].u.push(...v.uv.toArray())}
    }
  }
  const groups=source.groups.length?source.groups:[{start:0,count:idx?.count??pos.count}]
  for(const g of groups)for(let i=g.start;i<g.start+g.count-2;i+=3){
    const tri=[0,1,2].map(j=>vertex(idx?idx.getX(i+j):i+j))
    // Full-depth side walls also form the perpendicular exterior wall
    // at the building's corners. Their exposed ends are facade throughout,
    // not interior window jambs; preserve actual outer cap triangles intact.
    // The entrance setback creates an exposed cheek inside the original
    // envelope; its perpendicular end also belongs entirely to the
    // exterior, with the recess's paint finish rather than window reveals.
    if(recessEndPlanes.some(end=>tri.every(v=>Math.abs(v.p[endAxis]-end)<1e-6))){
      append(tri,3)
      continue
    }
    if(exteriorEndPlanes.some(end=>tri.every(v=>Math.abs(v.p[endAxis]-end)<1e-6))){
      append(tri,1)
      continue
    }
    const n=tri[1].p.clone().sub(tri[0].p).cross(tri[2].p.clone().sub(tri[0].p)).normalize()[axis]*insideSign
    if(Math.abs(n)>.99){
      append(tri,n>0&&tri.every(v=>v.d>=-1e-8)?0:1)
    }else{
      // Coplanar cut on the frame plane belongs to the non-room side and
      // must not be duplicated in both bins.
      if(tri.every(v=>Math.abs(v.d)<1e-8))append(tri,1)
      else{append(clip(tri,1),2);append(clip(tri,-1),1)}
    }
  }
  const geometry=new T.BufferGeometry(),positions:number[]=[],uvs:number[]=[]
  for(const [i,bin] of bins.entries()){
    if(bin.p.length)geometry.addGroup(positions.length/3,bin.p.length/3,i)
    positions.push(...bin.p);uvs.push(...bin.u)
  }
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uvs,2))
  geometry.computeVertexNormals()
  return geometry
}

import * as THREE from 'three'

export function flatGeometry(vertices: Float32Array, indices: Uint32Array) {
  const indexed = new THREE.BufferGeometry()
  indexed.setAttribute('position', new THREE.BufferAttribute(vertices, 3))
  indexed.setIndex(new THREE.BufferAttribute(indices, 1))
  const geometry = indexed.toNonIndexed()
  indexed.dispose()
  geometry.computeVertexNormals()
  return geometry
}

// Partition a rectilinear finish into disjoint pieces while preserving its
// exact footprint. This trims only real positive intersections at inside
// corners, not touching surfaces or the structural room geometry.
export function disjointRectangles<T extends {x:number;z:number;width:number;depth:number}>(rectangles:readonly T[]):T[] {
  const result:T[]=[]
  const cut=(a:T,b:T):T[]=>{
    const x=Math.max(a.x,b.x),z=Math.max(a.z,b.z),right=Math.min(a.x+a.width,b.x+b.width),end=Math.min(a.z+a.depth,b.z+b.depth)
    if(right-x<1e-8||end-z<1e-8)return [a]
    return [
      {...a,width:x-a.x},
      {...a,x:right,width:a.x+a.width-right},
      {...a,x,width:right-x,depth:z-a.z},
      {...a,x,z:end,width:right-x,depth:a.z+a.depth-end},
    ].filter(r=>r.width>1e-8&&r.depth>1e-8)
  }
  for(const rectangle of rectangles){
    let parts:T[]=[rectangle]
    for(const existing of result)parts=parts.flatMap(part=>cut(part,existing))
    result.push(...parts)
  }
  return result
}

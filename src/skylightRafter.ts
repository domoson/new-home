import type { Rect } from './model'

// A combination of two roof windows may have one common interior reveal.
// The two exterior openings, flashing gap and PV remain as before. This is a
// visual option only: the builder must design the actual replacement headers.
export function pairedRoofOpenings<T extends Rect&{id:string}>(windows:readonly T[]) {
  const sorted=[...windows].sort((a,b)=>a.x-b.x)
  return sorted.flatMap((left,i)=>{
    const right=sorted[i+1]
    if(!right)return []
    const edge=left.x+left.width,gap=right.x-edge
    if(gap<.075||gap>.25||Math.abs(left.z-right.z)>.002||Math.abs(left.depth-right.depth)>.002)return []
    const z=Math.max(left.z,right.z),end=Math.min(left.z+left.depth,right.z+right.depth)
    return [{left,right,gap:{x:edge,z,width:gap,depth:end-z},bounds:{x:left.x,z,width:right.x+right.width-left.x,depth:end-z}}]
  })
}

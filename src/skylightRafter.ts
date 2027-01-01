import { roofInnerElevation } from './model'
import type { Rect } from './model'

// The combination flashing requires an actual central support and separate
// window reveals. The 12 cm strip of roof already exists above the lining;
// this is the finished interior boxing around that member, not extra glazing.
// A modest 60 mm vertical projection reads clearly against the smooth DG
// plaster roof. Exact structural rafter size/flashing is for the timber builder.
export const skylightRafterProjection = .06

export function skylightRafters(windows:readonly (Rect&{id:string})[]) {
  const sorted=[...windows].sort((a,b)=>a.x-b.x)
  return sorted.flatMap((left,i)=>{
    const right=sorted[i+1]
    if(!right)return []
    const edge=left.x+left.width,gap=right.x-edge
    if(gap<.075||gap>.25||Math.abs(left.z-right.z)>.002||Math.abs(left.depth-right.depth)>.002)return []
    const z=Math.max(left.z,right.z),end=Math.min(left.z+left.depth,right.z+right.depth)
    const bounds={x:edge,z,width:gap,depth:end-z}
    const top:[number,number]=[roofInnerElevation(z),roofInnerElevation(end)]
    const bottom:[number,number]=[top[0]-skylightRafterProjection,top[1]-skylightRafterProjection]
    return [{id:`${left.id}-central-rafter`,left:left.id,right:right.id,bounds,top,bottom}]
  })
}

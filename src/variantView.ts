import type { FloorId } from './model'
import type { WalkView } from './walkGestures'

type Vec3 = [number,number,number]
export type RealtimeViewPose = { mode:'orbit'|'walk'; floor:FloorId; roof:boolean; position:Vec3; target:Vec3; walk?:WalkView; feet?:Vec3 }
const key='new-home.variant-view-v1'
const maxAge=60_000
const validVec=(value:unknown):value is Vec3=>Array.isArray(value)&&value.length===3&&value.every(n=>typeof n==='number'&&Number.isFinite(n)&&Math.abs(n)<1000)

// One-shot carry only for an intentional variant change, not a persistent
// tracking of the user's location. Ordinary fresh links start as before.
export function storeVariantView(storage:Pick<Storage,'setItem'>,target:string,view:RealtimeViewPose,now=Date.now()){
  try {storage.setItem(key,JSON.stringify({target,at:now,view}))}catch{/* optional restore */}
}
export function readVariantView(storage:Pick<Storage,'getItem'>,target:string,now=Date.now()):RealtimeViewPose|null {
  try{
    const raw=storage.getItem(key)
    if(!raw)return null
    const data=JSON.parse(raw),pose=data.view
    if(data.target!==target||!Number.isFinite(data.at)||now-data.at<0||now-data.at>maxAge)return null
    if(!pose||!['walk','orbit'].includes(pose.mode)||!['KG','EG','OG','DG'].includes(pose.floor)||typeof pose.roof!=='boolean'||!validVec(pose.position)||!validVec(pose.target))return null
    if(pose.mode==='walk'&&(!validVec(pose.feet)||!pose.walk||![pose.walk.yaw,pose.walk.pitch,pose.walk.fov].every(Number.isFinite)||pose.walk.fov<10||pose.walk.fov>120||Math.abs(pose.walk.pitch)>Math.PI/2))return null
    return pose
  }catch{return null}
}

export function clearVariantView(storage:Pick<Storage,'removeItem'>){try{storage.removeItem(key)}catch{/* optional restore */}}

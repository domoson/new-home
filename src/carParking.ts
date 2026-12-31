import * as THREE from 'three'
import { doubleCarport } from './doubleStudy'
import { mapParkingPose, parkingPaths } from './parkingPaths'
import type { ParkingId, ParkingPose } from './parkingPaths'

export function createCarParking(cars:Record<ParkingId,THREE.Group>) {
  const ids = ['carport','parallel'] as const
  let active:ParkingId|null=null
  let queued:ParkingId|null=null
  const axes = { x:new THREE.Vector3(1,0,0), y:new THREE.Vector3(0,1,0) }
  const spin = new THREE.Quaternion(), turn = new THREE.Quaternion(), pivot=new THREE.Vector3()
  function controller(id:ParkingId) {
    const car = cars[id], path=parkingPaths[id]
    const pathDistance=path.map((sample,i)=>i===0?0:Math.hypot(sample.s-path[i-1].s,sample.n-path[i-1].n))
    for(let i=1;i<pathDistance.length;i++)pathDistance[i]+=pathDistance[i-1]
    const length=pathDistance[pathDistance.length-1]
    const wheels=car.children.filter(part=>/leon-(tire|rim|brake|rim-edge|alloy-spoke|hub)$/.test(part.name))
      .map(wheel=>({wheel,position:wheel.position.clone(),q:wheel.quaternion.clone(),front:wheel.position.z>0}))
    let distance=0,target=0, steering=0
    const apply=(dt:number,snap=false)=>{
      let low=0,high=path.length-1
      while(high-low>1){const mid=(low+high)>>>1;if(pathDistance[mid]<distance)low=mid;else high=mid}
      const span=pathDistance[high]-pathDistance[low], t=span>1e-10?(distance-pathDistance[low])/span:0
      const a=path[low], b=path[high], at=(key:keyof ParkingPose)=>THREE.MathUtils.lerp(a[key],b[key],t)
      const pose=mapParkingPose({s:at('s'),n:at('n'),heading:at('heading'),steering:0})
      car.position.x=pose.x;car.position.z=pose.z;car.rotation.y=pose.rotation
      steering=snap?0:THREE.MathUtils.lerp(steering,at('steering'),Math.min(1,dt*11))
      spin.setFromAxisAngle(axes.x,(doubleCarport||id==='parallel'?-1:1)*distance/.315)
      for(const {wheel,position,q,front} of wheels){
        const axle=front?1.433:-1.253
        pivot.set(position.x,.315,axle)
        turn.setFromAxisAngle(axes.y,front?-steering:0)
        wheel.position.copy(position).sub(pivot).applyQuaternion(spin).applyQuaternion(turn).add(pivot)
        wheel.quaternion.copy(turn).multiply(spin).multiply(q)
      }
      car.updateMatrixWorld(true)
    }
    apply(0,true)
    return {
      get moving(){return distance!==target},
      toggle(){target=target===0?length:0;car.userData.parkingMoving=distance!==target},
      update(delta:number,reducedMotion:boolean){
        if(distance===target)return false
        const dt=Math.max(0,Math.min(delta,.1))
        const speed=Math.min(2.4,.65+2.55*Math.min(distance,length-distance,Math.abs(distance-target)))
        const step=Math.min(Math.abs(target-distance),dt*speed)
        distance=reducedMotion?target:distance+Math.sign(target-distance)*step
        if(Math.abs(target-distance)<1e-8)distance=target
        car.userData.parkingMoving=distance!==target
        apply(dt,reducedMotion||distance===target)
        return true
      },
    }
  }
  const motion={carport:controller('carport'),parallel:controller('parallel')}
  const activateId=(id:ParkingId)=>{
    if(active && active!==id && motion[active].moving){queued=queued===id?null:id;return true}
    queued=null
    active=id
    motion[id].toggle()
    return true
  }
  return {
    activateId,
    activate(object:THREE.Object3D) {
      for(let node:THREE.Object3D|null=object;node;node=node.parent){
        const id=ids.find(key=>cars[key]===node)
        if(id)return activateId(id)
      }
      return false
    },
    update(delta:number,reducedMotion=false) {
      if(!active)return false
      const changed=motion[active].update(delta,reducedMotion)
      if(!motion[active].moving){
        active=null
        if(queued)activateId(queued)
      }
      return changed
    },
  }
}

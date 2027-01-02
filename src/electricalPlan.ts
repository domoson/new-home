import { roofHeight, wallSolids } from './model'
import type { Floor, Rect, Wall } from './model'

export const electricalPlate = { single:.080, double:.151, height:.080, depth:.009 } as const
export type ElectricalPoint = {
  id:string; floor:Floor['id']; wallId:string; room:string; face:-1|1; along:number; height:number
  x:number; z:number; width:number; kind:'switch'|'socket'; sockets?:1|2; circuit?:string
}
const roomContains=(floor:Floor,room:string,x:number,z:number)=>floor.rooms.find(r=>r.id===room)?.parts.some(p=>x>=p.x-1e-6&&x<=p.x+p.width+1e-6&&z>=p.z-1e-6&&z<=p.z+p.depth+1e-6)??false
const overlap=(a:Rect,b:Rect)=>a.x<b.x+b.width-1e-6&&a.x+a.width>b.x+1e-6&&a.z<b.z+b.depth-1e-6&&a.z+a.depth>b.z+1e-6

/** Physical finished-wall location; all depth goes into the room, not
 * into a window reveal. The same geometry is used for both layouts. */
export function electricalBounds(p:ElectricalPoint,wall:Wall,access=.009):Rect {
  return wall.axis==='x'?{x:p.x-p.width/2,z:p.z+(p.face<0?-access:0),width:p.width,depth:access}
    :{x:p.x+(p.face<0?-access:0),z:p.z-p.width/2,width:access,depth:p.width}
}

export function electricalPlacementValid(floor:Floor,p:ElectricalPoint) {
  const wall=floor.walls.find(w=>w.id===p.wallId)
  if(!wall)return false
  const low=p.height-electricalPlate.height/2,high=p.height+electricalPlate.height/2
  const start=wall[wall.axis],end=start+(wall.axis==='x'?wall.width:wall.depth),half=p.width/2
  if(low<.06||p.along-half<start+.003||p.along+half>end-.003||high>(wall.height??floor.height)+1e-6)return false
  // Check that the plate's full perimeter is solid and room-facing, not
  // a door/window opening, hidden internal wall junction, or a roof void.
  const solids=wallSolids(wall,Math.max(floor.height,high))
  const within=(s:ReturnType<typeof wallSolids>[number],u:number,y:number)=>u>=s[wall.axis]-1e-6&&u<=s[wall.axis]+(wall.axis==='x'?s.width:s.depth)+1e-6&&y>=s.bottom-1e-6&&y<=s.bottom+s.height+1e-6&&(
    wall.axis==='x'?Math.abs((p.face>0?s.z+s.depth:s.z)-p.z)<1e-6:Math.abs((p.face>0?s.x+s.width:s.x)-p.x)<1e-6)
  for(const u of [p.along-half,p.along,p.along+half]){
    const x=wall.axis==='x'?u:p.x+p.face*.028,z=wall.axis==='x'?p.z+p.face*.028:u
    if(!roomContains(floor,p.room,x,z)||floor.id==='DG'&&high>roofHeight(z)-.02)return false
    if([low,high].some(y=>!solids.some(s=>within(s,u,y))))return false
  }
  const patch=electricalBounds(p,wall,.028),access=electricalBounds(p,wall,.12)
  if(floor.walls.some(w=>w!==wall&&overlap(patch,w)&&wallSolids(w,Math.max(floor.height,high)).some(s=>overlap(patch,s)&&s.bottom<high&&s.bottom+s.height>low)))return false
  // The face and its first 12 cm of access must be clear at fitting height.
  if(floor.furniture.some(f=>overlap(access,f)&&(f.bottom??0)+f.height>low&&(f.bottom??0)<high))return false
  return true
}

export function electricalPlan(floor:Floor):ElectricalPoint[] {
  const result:ElectricalPoint[]=[]
  const mount=(id:string,wall:Wall|undefined,room:string,face:-1|1,along:number,height:number,kind:'switch'|'socket',sockets:1|2=1,circuit?:string)=>{
    if(!wall)return false
    const x=wall.axis==='x'?along:wall.x+(face>0?wall.width:0),z=wall.axis==='z'?along:wall.z+(face>0?wall.depth:0)
    const p:ElectricalPoint={id:`${floor.id}-${id}`,floor:floor.id,wallId:wall.id,room,face,along,height,x,z,width:kind==='socket'&&sockets===2?electricalPlate.double:electricalPlate.single,kind,...(kind==='socket'?{sockets}:{circuit})}
    if(!electricalPlacementValid(floor,p)||result.some(other=>other.wallId===p.wallId&&other.face===p.face&&Math.abs(other.along-p.along)<(other.width+p.width)/2+.008&&Math.abs(other.height-p.height)<electricalPlate.height+.008))return false
    result.push(p);return true
  }
  const wall=(id:string)=>floor.walls.find(w=>w.id===id)
  const sw=(id:string,wallId:string,room:string,face:-1|1,along:number,circuit=`${floor.id}-${room}`)=>mount(id,wall(wallId),room,face,along,1.05,'switch',1,circuit)
  const sock=(id:string,wallId:string,room:string,face:-1|1,along:number,height=.30,count:1|2=1)=>mount(id,wall(wallId),room,face,along,height,'socket',count)
  // Use the real opening's latch, including mirrored hinges, then fit the
  // closest available solid segment without obstructing the door or furniture.
  const doorSwitch=(id:string,room:string,face:-1|1,circuit=`${floor.id}-${room}`)=>{
    const w=floor.walls.find(w=>w.openings.some(o=>o.kind==='door'&&o.id===id))
    const o=w?.openings.find(o=>o.id===id)
    if(!w||!o)return false
    const before=o.hinge==='end',edge=w[w.axis]+o.start+(before?0:o.width),sign=before?-1:1
    return [.15,.12,.09,.06,.05].some(offset=>mount(`switch-${id}`,w,room,face,edge+sign*offset,1.05,'switch',1,circuit))
  }
  if(floor.id==='EG'){
    doorSwitch('entrance','entry',-1)
    doorSwitch('wc','wc',-1)
    doorSwitch('tech','tech',-1)
    sw('switch-living','eg_tech_e','living',1,2.38)
    sw('switch-stairs','eg_stair_s','living',-1,2.88,'EG-stairs')
    sock('socket-entry','north','entry',1,4.0)
    sock('socket-utility','eg_wc_s','tech',1,1.17)
    sock('socket-kitchen','east','living',-1,4.85,1.055,2)
    sock('socket-coffee','eg_coffee_niche_back','living',1,4.17,1.37,2)
    // The west sofa changes orientation with the Sitznische variant.
    sock('socket-sofa','west','living',1,floor.walls.some(w=>w.id==='eg_mediawall_trial')?7.08:7.67,.30,2)
    sock('socket-dining','east','living',-1,7.72)
  }else if(floor.id==='OG'){
    doorSwitch('tech','tech',-1)
    // The short bathroom latch-side pier continues into the hall corner.
    // Place its switch immediately around that corner, outside the wet room.
    sw('switch-bath','og_hall_e_north','hall',-1,2.72,'OG-bath')
    doorSwitch('bedroom','bedroom',1)
    doorSwitch('office','office',1)
    sw('switch-hall','og_hall_e_north','hall',-1,3.06)
    sw('switch-lower-stairs','og_hall_e_north','hall',-1,3.20,'EG-stairs')
    sw('switch-upper-stairs','og_gallery_straight','hall',-1,4.98,'OG-stairs')
    sock('socket-gallery','og_bath_store','hall',1,6.52)
    sock('socket-laundry','og_tech_e','tech',-1,.98,1.12,2)
    sock('socket-bed-n','west','bedroom',1,6.99,.64,2)
    sock('socket-bed-s','west','bedroom',1,9.37,.64,2)
    sock('socket-study','east','office',-1,6.58,.82,2)
    sock('socket-guest','og_gallery_straight','office',1,8.02,.30,2)
    // A vanity-side point well away from modeled bath/shower volumes;
    // the actual bathroom socket/RCD zones await electrical design.
    sock('socket-vanity','og_tech_e','bath',1,1.04,1.12)
  }else if(floor.id==='DG'){
    doorSwitch('child-north','child-north',1)
    doorSwitch('child-south','child-south',1)
    sw('switch-hall','dg_hall_to_s_e','hall',-1,5.48)
    sw('switch-stairs','dg_hall_to_s_e','hall',-1,5.62,'OG-stairs')
    sock('socket-hall','dg_hall_to_s_e','hall',-1,5.76)
    sock('socket-desk-n','west','child-north',1,2.13,.88,2)
    sock('socket-bed-n','east','child-north',-1,2.83,.64,2)
    sock('socket-desk-s','dg_child_separator','child-south',1,4.70,.90,2)
    sock('socket-bed-s','east','child-south',-1,7.78,.64,2)
  }
  return result
}

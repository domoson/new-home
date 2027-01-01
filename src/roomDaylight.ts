import * as THREE from 'three'
import { area, makeFloor, roofWindowsFor, stairOpeningPartsFor, stair } from './model'
import type { Floor, FloorId, Rect, WindowEdits } from './model'

function directDaylight(floor:Floor,houseSide:'east'|'west',bathPlan?:import('./familyWindows').BathPlan) {
  const floorId=floor.id
  const apertures = floor.walls.filter(wall => ['east', 'north', 'south'].includes(wall.id)).flatMap(wall => wall.openings.filter(opening => !opening.infill && (opening.kind === 'window' || opening.id === 'terrace' || opening.id.startsWith('garden-door'))).map(opening => ({
    east: wall.axis === 'x' ? wall.x + opening.start + opening.width / 2 : wall.x - .2,
    south: wall.axis === 'z' ? wall.z + opening.start + opening.width / 2 : wall.id === 'north' ? wall.z + wall.depth + .2 : wall.z - .2,
    area: opening.width * opening.height,
  })))
  if (floorId === 'DG') for (const window of roofWindowsFor(houseSide === 'east' ? bathPlan : undefined)) apertures.push({ east: window.x + window.width / 2, south: window.z + window.depth / 2, area: window.width * window.length })
  const rooms = [...floor.rooms, { id: 'stairs', parts: stairOpeningPartsFor(floorId) }]
  const contains = (parts: Rect[], east: number, south: number) => parts.some(part => east >= part.x && east <= part.x + part.width && south >= part.z && south <= part.z + part.depth)
  const sources=rooms.map(room => {
    const windows = apertures.filter(window => contains(room.parts, window.east, window.south))
    const glazing = windows.reduce((total, window) => total + window.area, 0)
    const center = new THREE.Vector2()
    for (const window of windows) center.addScaledVector(new THREE.Vector2(window.east, window.south), window.area / glazing)
    if(!glazing && room.parts.length){const p=room.parts[0];center.set(p.x+p.width/2,p.z+p.depth/2)}
    return { id: `${floorId}-${room.id}`, glazing, center, strength: Math.min(1.25, glazing / area(room.parts) * 4) * (floorId === 'KG' ? .08 : 1) }
  })
  return sources
}

type Source=ReturnType<typeof directDaylight>[number]
const circulation=new Set(['living','entry','hall','gallery'])
const stairCentre=new THREE.Vector2(stair.x+stair.width/2,stair.z+stair.depth/2)
const inside=(p:Rect,x:number,z:number,epsilon=.001)=>x>=p.x-epsilon&&x<=p.x+p.width+epsilon&&z>=p.z-epsilon&&z<=p.z+p.depth+epsilon

// Landings and their stairwell are the same connected air space, not separate
// rooms. Find the actual landing from plan geometry, not the nearest window
// (which may be on the other side of a closed bedroom wall).
export function stairLanding(floor:Floor) {
  const opening=stairOpeningPartsFor(floor.id)
  const separation=(a:Rect,b:Rect)=>Math.hypot(Math.max(0,a.x-b.x-b.width,b.x-a.x-a.width),Math.max(0,a.z-b.z-b.depth,b.z-a.z-a.depth))
  return floor.rooms.filter(r=>circulation.has(r.id)).map(room=>({room,gap:Math.min(...room.parts.flatMap(p=>opening.map(o=>separation(p,o))))})).sort((a,b)=>a.gap-b.gap||Number(['hall','gallery'].includes(b.room.id))-Number(['hall','gallery'].includes(a.room.id))||a.room.id.localeCompare(b.room.id))[0]?.room
}

export function roomDaylight(floorId: FloorId, houseSide: 'east' | 'west' = 'east', windows?: WindowEdits, bathPlan?: import('./familyWindows').BathPlan, entryRecess = false, galleryPlan?: import('./galleryLayout').GalleryPlan, openDoors:ReadonlyMap<string,number>=new Map()) {
  const floor=makeFloor(floorId,houseSide,windows,entryRecess,bathPlan,galleryPlan)
  const sources=directDaylight(floor,houseSide,bathPlan)
  if(floorId==='KG')return sources
  const stairs=sources.find(s=>s.id===floorId+'-stairs')!
  const landing=stairLanding(floor)
  const landingSource=sources.find(s=>s.id===floorId+'-'+landing?.id)
  const copy=(target:Source,source:Source,strength=source.strength)=>{target.center.copy(source.center);target.strength=strength}

  // Daylight enters through genuinely open interior doors as well. A closed
  // leaf does not transmit this light; the virtual source is the doorway,
  // not the window behind an opaque wall. Keep glazing measurement unchanged.
  for(const wall of floor.walls)for(const opening of wall.openings){
    if(opening.kind!=='door'||opening.infill)continue
    const amount=openDoors.get(floorId+'-'+opening.id)??0
    if(amount<=0)continue
    const x=wall.x+(wall.axis==='x'?opening.start+opening.width/2:wall.width/2)
    const z=wall.z+(wall.axis==='z'?opening.start+opening.width/2:wall.depth/2)
    const dx=wall.axis==='z'?wall.width/2+.03:0,dz=wall.axis==='x'?wall.depth/2+.03:0
    const a=floor.rooms.find(r=>r.parts.some(p=>inside(p,x-dx,z-dz)))
    const b=floor.rooms.find(r=>r.parts.some(p=>inside(p,x+dx,z+dz)))
    if(!a||!b||a.id===b.id)continue
    for(const [from,to] of [[a,b],[b,a]]) {
      const source=sources.find(s=>s.id===floorId+'-'+from.id)!,target=sources.find(s=>s.id===floorId+'-'+to.id)!
      // Only direct glazing is a source here: no cycles or light amplification.
      if(source.glazing<=0||target.glazing>0)continue
      const strength=source.strength*.60*Math.sin(amount*Math.PI/2)
      if(strength>target.strength){target.center.set(x,z);target.strength=strength}
    }
  }

  if(landingSource?.glazing) {
    // The daylight falloff from the actual window already dims the opposite
    // side of the landing and stair. Sharing this field removes hard stripes.
    copy(stairs,landingSource)
  } else {
    // A windowless attic landing still receives reflected daylight up the
    // permanently open stairwell from the floor underneath. No fictitious DFF.
    const below=floorId==='DG'?'OG':floorId==='OG'?'EG':undefined
    if(below){
      const lower=makeFloor(below,houseSide,windows,entryRecess,bathPlan,galleryPlan)
      const lowerRoom=stairLanding(lower)
      const lowerSource=roomDaylight(below,houseSide,windows,bathPlan,entryRecess,galleryPlan,openDoors).find(s=>s.id===below+'-'+lowerRoom?.id)
      if(lowerSource&&lowerSource.strength>0){
        const strength=Math.min(.55,lowerSource.strength*.53)
        if(landingSource&&landingSource.strength<strength){landingSource.center.copy(stairCentre);landingSource.strength=strength}
        if(stairs.strength<strength){stairs.center.copy(stairCentre);stairs.strength=strength}
      }
    }
    if(landingSource) {
      // Share a daylight field over the connected landing and stair, both
      // when doors are closed and when additional light enters through one.
      if(landingSource.strength>=stairs.strength)copy(stairs,landingSource)
      else copy(landingSource,stairs)
    }
  }
  return sources
}

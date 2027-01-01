import * as THREE from 'three'
import { area, makeFloor, roofWindowsFor, stairOpeningPartsFor, stair } from './model'
import type { FloorId, Rect, WindowEdits } from './model'

export function roomDaylight(floorId: FloorId, houseSide: 'east' | 'west' = 'east', windows?: WindowEdits, bathPlan?: import('./familyWindows').BathPlan, entryRecess = false, galleryPlan?: import('./galleryLayout').GalleryPlan) {
  const floor = makeFloor(floorId, houseSide, windows, entryRecess, bathPlan, galleryPlan)
  const apertures = floor.walls.filter(wall => ['east', 'north', 'south'].includes(wall.id)).flatMap(wall => wall.openings.filter(opening => !opening.infill && (opening.kind === 'window' || opening.id === 'terrace' || opening.id.startsWith('garden-door'))).map(opening => ({
    east: wall.axis === 'x' ? wall.x + opening.start + opening.width / 2 : wall.x - .2,
    south: wall.axis === 'z' ? wall.z + opening.start + opening.width / 2 : wall.id === 'north' ? wall.z + wall.depth + .2 : wall.z - .2,
    area: opening.width * opening.height,
  })))
  const roofLights=roofWindowsFor(houseSide==='east'?bathPlan:undefined)
  const stairLight=roofLights.find(w=>w.id==='DG-north-stair-skylight')
  if (floorId === 'DG') for (const window of roofLights) apertures.push({ east: window.x + window.width / 2, south: window.z + window.depth / 2, area: window.width * window.length })
  const rooms = [...floor.rooms, { id: 'stairs', parts: stairOpeningPartsFor(floorId) }]
  const contains = (parts: Rect[], east: number, south: number) => parts.some(part => east >= part.x && east <= part.x + part.width && south >= part.z && south <= part.z + part.depth)
  const sources=rooms.map(room => {
    const windows = apertures.filter(window => contains(room.parts, window.east, window.south))
    const glazing = windows.reduce((total, window) => total + window.area, 0)
    const center = new THREE.Vector2()
    for (const window of windows) center.addScaledVector(new THREE.Vector2(window.east, window.south), window.area / glazing)
    return { id: `${floorId}-${room.id}`, glazing, center, strength: Math.min(1.25, glazing / area(room.parts) * 4) * (floorId === 'KG' ? .08 : 1) }
  })
  // The open stairwell borrows light from the connected living room / landing.
  // The additional D05 is direct daylight in DG; below, light can only
  // arrive as attenuated reflected light through the open stairwell.
  if(floorId!=='KG') {
    const source=sources.find(s=>s.id===`${floorId}-stairs`)
    const centre=new THREE.Vector2(stair.x+stair.width/2,stair.z+stair.depth/2)
    if(source) {
      const connected=sources.filter(s=>s.id!==source.id && s.glazing>0)
        .sort((a,b)=>a.center.distanceToSquared(centre)-b.center.distanceToSquared(centre))
      const nearest=connected.find(s=>['living','entry','hall','gallery'].includes(s.id.replace(`${floorId}-`,''))) ?? connected[0]
      const borrowed=nearest?Math.min(.57,Math.max(.32,nearest.strength*.60)):0
      if(stairLight) {
        const roofCentre=new THREE.Vector2(stairLight.x+stairLight.width/2,stairLight.z+stairLight.depth/2)
        if(floorId==='DG'&&source.glazing>0) {
          // Direct aperture dominates; add a little of the adjoining daylight.
          source.center.copy(roofCentre)
          source.strength=Math.min(1.25,source.strength+borrowed*.30)
        }else {
          // Lower straight/winder runs are not in direct view of the entire
          // aperture. The local room shader contains the borrowed component.
          const extra=floorId==='OG'?.15:.06
          source.center.copy(nearest?.center??roofCentre).lerp(roofCentre,floorId==='OG'?.60:.25)
          source.strength=Math.min(floorId==='OG'?.78:.67,borrowed+extra)
        }
      } else if(nearest) {
        source.center.copy(nearest.center)
        source.strength=Math.max(source.strength,borrowed)
      }
    }
  }
  return sources
}
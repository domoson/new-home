import type { Floor, Furniture, Rect, Wall, WindowEdits } from './model'
import { subtract } from './suedostStudy'
import { tesoroSize } from './tesoroLowboard'
import { samsungFrameSize } from './samsungFrame'
import { tylkoShelf, tylkoSize } from './tylkoShelf'

const requestedSeatNiche = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('variante') : null
export const seatNicheVariantId = requestedSeatNiche === 'sitznische2' ? 'sitznische2' : requestedSeatNiche === 'sitznische' ? 'sitznische' : null
export const seatNicheStudy = seatNicheVariantId !== null
export const framelessSeatNicheStudy = seatNicheVariantId === 'sitznische2'
export const seatNicheWallId = 'eg_mediawall_trial'
export const seatNicheFrameId = 'eg_mediawall_niche'
export const seatNicheBenchId = 'dining-bench'
export const seatNicheWindowIds = ['EG-e06w-living-south','EG-e06-terrace'] as const
const fixed = {fixed:true,hinge:'start'} as const
const hingeEast = {fixed:false,hinge:'end'} as const
export const seatNicheSouthWindows: WindowEdits = {
  [seatNicheWindowIds[0]]: {start:1.085-.348,width:2.50,sill:0,height:2.22,windowLayout:{columns:2,fields:[fixed,fixed],split:.5}},
  [seatNicheWindowIds[1]]: {start:4.135-.348,width:2.50,sill:0,height:2.22,windowLayout:{columns:2,fields:[hingeEast,fixed],split:1.10/2.50}},
}
// A saved/imported older E3.1 preset may still contain the former contiguous
// terrace frontage. Use the independent variant's baseline instead of silently
// losing its masonry pier; valid split-front edits stay editable and persisted.
export function seatNicheWindowDefaults(edits: WindowEdits = {}): WindowEdits {
  const merged = {...structuredClone(seatNicheSouthWindows),...edits}
  const [west,east] = seatNicheWindowIds.map(id=>merged[id])
  if (west.width < 1.60 || east.width < 1.60 || east.start-(west.start+west.width) < .20-1e-6)
    return {...merged,...structuredClone(seatNicheSouthWindows)}
  return merged
}
const rect = (x:number,z:number,width:number,depth:number):Rect => ({x,z,width,depth})
const item = (id:string,kind:Furniture['kind'],x:number,z:number,width:number,depth:number,height:number,extra:Partial<Furniture>={}):Furniture => ({id,kind,...rect(x,z,width,depth),height,...extra})
// Keep the first study exactly as selected. The second version follows the
// approved frameless E study: a 175mm finished non-loadbearing planning
// partition, same western TV face and no wall-mounted trim.
const backWall: Wall = {id:seatNicheWallId,axis:'z',...(framelessSeatNicheStudy ? rect(3.65,7.00,.175,2.22) : rect(3.65,7.19,.155,1.90)),openings:[]}
const nicheFrame: Wall = {id:seatNicheFrameId,axis:'z',...rect(3.805,7.19,.18,1.90),openings:[{id:'bench-niche',kind:'passage',start:.12,width:1.66,sill:0,height:2.18}]}
const removed = new Set(['dining','dining-chair-w-0','dining-chair-w-1','dining-chair-w-2','dining-chair-e-0','dining-chair-e-1','dining-chair-e-2','sofa','sofa-east-wing','coffee','tv-lowboard','tv',tylkoShelf.id])

// A 270 cm four-seat modular study sofa keeps the fully sized, existing Tylko
// on the stair wall accessible; the 304 cm sofa remains untouched in E3.1.
export const seatNicheFurniture: readonly Furniture[] = [
  {...tylkoShelf,x:.59,z:6.30,width:tylkoSize.width,depth:tylkoSize.depth,front:'south'},
  item('sofa','sofa',.39,7.35,.96,1.92,.79,{angle:-Math.PI/2,openArm:'left',sofaLayout:{seats:3,armWidth:.1},color:'#b0a698'}),
  item('sofa-east-wing','sofa',.39,9.27,1.65,.78,.79,{angle:-Math.PI/2,openArm:'both',sofaLayout:{seats:1,armWidth:.1},color:'#b0a698'}),
  item('coffee','table',1.65,7.98,.61,.73,.32,{shape:'oval',color:'#806045'}),
  framelessSeatNicheStudy ? item('dining','table',4.24,7.16,.80,1.90,.75,{tableLegInsetWest:.20}) : item('dining','table',4.24,7.26,.80,1.80,.75,{tableLegInsetWest:.15}),
  framelessSeatNicheStudy ? item(seatNicheBenchId,'bench',3.835,7.06,.53,2.10,.91,{front:'east'}) : item(seatNicheBenchId,'bench',3.805,7.315,.51,1.65,.86,{front:'east'}),
  ...[7.39,7.945,8.50].map((z,index)=>item('dining-chair-e-'+index,'chair',5.18,z,.43,.43,.8,{angle:Math.PI/2})),
  item('tv-lowboard','cabinet',3.65-tesoroSize.depth,8.14-tesoroSize.width/2,tesoroSize.depth,tesoroSize.width,tesoroSize.height,{cabinetModel:'tesoro-6-oak',angle:Math.PI/2}),
  item('tv','tv',3.65-samsungFrameSize.depth,8.14-samsungFrameSize.width/2,samsungFrameSize.depth,samsungFrameSize.width,samsungFrameSize.height,{tvModel:'samsung-frame-55-2025',angle:Math.PI/2,bottom:.88}),
]
export function applySeatNiche(floor: Floor): Floor {
  if (floor.id!=='EG') return floor
  const living=floor.rooms.find(r=>r.id==='living')!
  if (framelessSeatNicheStudy) {
    // Shorten only the free east end of the EG wall, not the stair opening,
    // steps, handrails or bookshelf. Model feasibility, not structural sign-off.
    const stair=floor.walls.find(w=>w.id==='eg_stair_s')!
    stair.width-=.25
    living.parts.push(rect(stair.x+stair.width,stair.z,.25,stair.depth))
  }
  floor.walls.push(structuredClone(backWall))
  if (!framelessSeatNicheStudy) floor.walls.push(structuredClone(nicheFrame))
  floor.furniture = floor.furniture.filter(f=>!removed.has(f.id)).concat(structuredClone(seatNicheFurniture))
  // The framed study's lintel spans the seat; the frameless study has only
  // the single wall, without decorative cheeks or lintel.
  living.parts=living.parts.flatMap(part=>subtract(part,framelessSeatNicheStudy ? [backWall] : [backWall,rect(3.805,7.19,.18,.12),rect(3.805,8.97,.18,.12)]))
  living.spawn=[3.04,6.85]
  return floor
}

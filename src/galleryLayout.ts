import type { Floor, Furniture } from './model'

// E3.1 · gallery access B+, approved with a 15 cm westward shift of the
// bedroom/office partition. Dimensions are finished plan coordinates.
// New geometry is opt-in in the saved scene; older named designs retain
// their original partitions and furniture.
export type GalleryPlan = 'flurnische'
export const galleryNiche = {
  west:3.908, east:4.063, north:4.836, south:10.239,
  doorStart:4.13, doorWidth:.884,
  commode:{ x:3.508,z:5.12,width:.40,depth:.86,height:1.23 },
  stairEdge:2.274, bedroomDoorShift:.05,
  wardrobeFront:3.298, wardrobeEnd:10.029,
} as const

export function applyGalleryNiche(floor: Floor) {
  if (floor.id !== 'OG') return floor
  const g=galleryNiche
  const walls = Object.fromEntries(floor.walls.map(wall=>[wall.id,wall]))
  const oldDoor = walls.og_hall_e_south.openings.find(open=>open.id==='office')!
  Object.assign(walls.og_hall_e_south,{ id:'og_gallery_straight', x:g.west, z:g.north, width:g.east-g.west, depth:g.south-g.north, openings:[] })
  floor.walls = floor.walls.filter(w=>w.id!=='og_sleep_e')
  const officeNorth=walls.og_store_study
  Object.assign(officeNorth,{x:g.east,width:officeNorth.x+officeNorth.width-g.east,openings:[{...oldDoor,start:g.doorStart-g.east,width:g.doorWidth,hinge:undefined,swing:'reverse'}]})
  // End the bedroom cross-wall at the west face of the straight wall so
  // its area and collision meshes do not double-count the intersection.
  walls.og_sleep_n.width=g.west-walls.og_sleep_n.x
  walls.og_sleep_n.openings[0].start-=g.bedroomDoorShift
  const bedroom=floor.rooms.find(r=>r.id==='bedroom')!
  bedroom.parts[0].width=g.west-bedroom.parts[0].x
  const office=floor.rooms.find(r=>r.id==='office')!
  for(const p of office.parts) {p.width += p.x-g.east; p.x=g.east}
  const hall=floor.rooms.find(r=>r.id==='hall')!
  hall.parts.push({x:3.633,z:g.north,width:g.west-3.633,depth:6.075-g.north})
  const adjust=(id:string,props:Partial<Furniture>)=>Object.assign(floor.furniture.find(f=>f.id===id)!,props)
  adjust('sleep-wardrobe',{x:g.wardrobeFront,width:.60,depth:g.wardrobeEnd-6.30})
  adjust('gallery-sideboard-s',{x:5.04,width:1.80})
  adjust('study-plant',{x:6.24,z:5.42})
  adjust('study-west-cabinet',{x:4.073})
  adjust('guest-sofa',{x:4.09})
  // No need to duplicate the actual EG commode: this is an equally sized
  // upstairs cabinet study, opening to the west toward the free hall.
  floor.furniture.push({id:'gallery-hall-commode',kind:'cabinet',...g.commode,front:'west',color:'#9b8b72'})
  // The full 180 cm sideboard now reaches the east wall even if a saved
  // window preset raises the sill; do not reinsert the old window bench.
  floor.furniture=floor.furniture.filter(f=>f.id!=='gallery-window-seat')
  floor.galleryPlan='flurnische'
  return floor
}

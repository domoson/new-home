import type { Furniture, Opening, Rect, Room, Wall } from './model'
import { house, interiorWallThickness, standardDoor } from './model'
import { longOpening } from './architectStair'
import { subtract } from './suedostStudy'

const box = (x: number, z: number, X: number, Z: number): Rect =>
  ({ x, z, width: X-x, depth: Z-z })
const room = (id: string, name: string, parts: Rect[], spawn: Room['spawn'], color: string, note: string): Room =>
  ({ id, name, parts, spawn, color, note })
const item = (id: string, kind: Furniture['kind'], x: number, z: number, width: number, depth: number, height: number, options: Partial<Furniture> = {}): Furniture =>
  ({ id, kind, x, z, width, depth, height, ...options })
const cupboard = (id: string, x: number, z: number, width: number, depth: number, front: Furniture['front'], height = 2.35) =>
  item(id, 'cabinet', x, z, width, depth, height, { front })
const wall = (id: string, axis: Wall['axis'], bounds: Rect, openings: Opening[] = [], height?: number): Wall => ({
  id, axis, ...bounds, height, openings: openings.map(o => ({ ...o, start: o.start - bounds[axis] })),
})
const across = (id: string, x: number, X: number, z: number, openings?: Opening[], height?: number) =>
  wall(id,'x',box(x,z,X,z+interiorWallThickness),openings,height)
const along = (id: string, x: number, z: number, Z: number, openings?: Opening[], height?: number) =>
  wall(id,'z',box(x,z,x+interiorWallThickness,Z),openings,height)
const door = (id: string, start: number, reverse = false, end = false): Opening => ({
  id, start, kind: 'door', ...standardDoor, sill: 0,
  swing: reverse ? 'reverse' : undefined, hinge: end ? 'end' : undefined,
})
const oak = '#f1e4d0', tile = '#e0e8e4', pale = '#f1ebdf', green = '#dce8df', blue = '#dfe9ed'
const eastWall = Math.PI/2, westWall = -Math.PI/2

// Feedback variant: leave the stair's geometry and both landing axes untouched.
// The entire former north-east bedroom is now split into a compact laundry
// along the north facade and an open storage/reading gallery toward the east.
// The gallery is on the full OG slab; not an additional void or mezzanine.
export function architectUpperV2(walls: Wall[]): { rooms: Room[]; furniture: Furniture[] } {
  const { west:w, east:e, north:n, south:s } = house
  const screen = across('wc-sichtschutz',3.30,4.22,1.09,[],1.30)
  const guards = [
    along('bruestung-west',1.348,3.8,5.84,[],1.0),
    across('bruestung-nord',1.503,1.928,3.8,[],1.0),
    across('bruestung-sued',1.503,1.928,5.685,[],1.0),
  ]
  walls.push(
    across('bad-flur',w,4.22,2.645,[door('bath',2.14,false,true)]),
    along('bad-hwr',4.22,n,2.8),
    across('hwr-galerie',4.375,e,2.645,[door('hwr',4.91,false,true)]),
    screen,
    across('galerie-eltern',3.505,e,5.25),
    along('flur-eltern',3.35,5.25,7.445,[door('bedroom',6.10,false,true)]),
    across('buero-nord',w,3.35,6.84,[door('office',2.14,true)]),
    across('buero-knick',3.35,4.27,7.445),
    along('buero-eltern',4.115,7.60,s), ...guards,
  )
  const rooms = [
    room('bath','Familienbad',subtract(box(w,n,4.22,2.645),[screen]),[2.43,1.58],tile,'Großes Bad mit Doppelwaschtisch, bodengleicher Dusche, Badewanne und WC hinter halbhohem Sichtschutz.'),
    room('hwr','HWR',[box(4.375,n,e,2.645)],[5.49,1.88],blue,'Wäsche auf der Wohnebene: zwei Frontlader, Ablage und Wäscheschrank, Wandlüftungsgerät mit Wartungszone. Anschlüsse und Leitungsführung noch mit EG abzustimmen.'),
    room('gallery','Abstellgalerie',[box(3.505,2.8,e,5.25)],[5.23,4.05],oak,'Offene, helle Abstellgalerie ohne Trennwand oder Tür zum Flur. Zwei Schrankzeilen und Sitznische am Ostfenster.'),
    room('office','Büro / Gast',[box(w,6.995,3.35,7.60),box(w,7.60,4.115,s)],[2.65,8.52],green,'Arbeitszimmer im Südwesten mit Schreibtisch am Fenster und ausziehbarem Gästesofa.'),
    room('bedroom','Eltern',[box(3.505,5.405,e,7.445),box(4.27,7.445,e,s)],[5.48,8.80],pale,'Doppelbett 180 × 200 cm. Separate Schrankzone im Süden, ruhiger Zugang vom Flur.'),
    room('hall','Flur',[
      ...subtract(box(w,2.8,3.35,6.84),[...longOpening('OG'),...guards]),
      box(3.35,2.8,3.505,5.25),
    ],[2.56,4.52],oak,'Treppenantritt und Austritt bleiben frei, direkter Tageslichtbezug über die offene Galerie.'),
  ]
  const furniture: Furniture[] = [
    item('wanne','bath',.36,.36,1.73,.76,.58),
    item('bad-wc','wc',3.57,.54,.62,.39,.43,{angle:eastWall}),
    item('dusche','shower',3.18,1.62,1.03,1.01,2.06),
    ...[.43,1.20].map((x,i) => item('waschtisch-'+i,'sink',x,2.11,.75,.53,.88,{angle:Math.PI})),
    cupboard('bad-hochschrank',.36,1.28,.34,.65,'east',2.06),

    // Actual model dimensions (Miele reference pair and Vitoair CT 300 SMA).
    // Both front loaders face west, the ventilation unit faces east.
    item('washer','machine',6.18,.41,.643,.596,.85),
    item('dryer','machine',6.18,1.04,.643,.596,.85),
    item('kwl-unit','machine',4.39,.43,.599,.837,.777,{bottom:1.02}),
    cupboard('waesche-ablage',5.04,.365,1.09,.45,'south',.86),
    cupboard('hwr-waescheschrank',4.39,1.43,.42,1.18,'east',2.25),
    cupboard('hwr-kurzregal',6.38,1.83,.43,.77,'west',.88),

    // Keep an unobstructed line of sight from the stair landing to the
    // gallery window. Cupboards are along its edges, never between them.
    cupboard('galerie-nord',5.94,2.81,.89,.40,'south',2.26),
    cupboard('galerie-sued',3.90,4.79,2.18,.44,'north',2.28),
    item('galerie-fensterbank','bench',6.36,3.35,.47,1.13,.54,{front:'west',angle:westWall}),
    item('galerie-pflanze','plant',6.38,4.76,.36,.36,.81),

    item('schlafsofa','sofa',.39,7.11,.84,1.97,.83,{angle:westWall,sofaLayout:{seats:2,armWidth:.1}}),
    item('study-desk','desk',.92,9.42,1.91,.79,.75,{angle:Math.PI}),
    item('study-chair','chair',1.58,8.72,.59,.63,.94),
    cupboard('akten',3.61,7.63,.48,1.47,'west'),
    item('elternbett','bed',4.57,5.45,1.80,2.06,.94),
    ...[4.13,6.44].map((x,i) => cupboard('nacht-'+i,x,5.46,.36,.37,'south',.45)),
    cupboard('kleiderschrank',4.28,7.77,.60,2.44,'east'),
    cupboard('kommode',6.38,8,.45,1.15,'west',.88),
  ]
  return { rooms, furniture }
}

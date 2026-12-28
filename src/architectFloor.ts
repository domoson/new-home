import type { Floor, Furniture, Opening, Rect, Room, Wall } from './model'
import { elevations, house, interiorWallThickness, standardDoor } from './model'
import { subtract } from './suedostStudy'
import { architectV2, longOpening } from './architectStair'
import { architectGroundV2 } from './architectGroundV2'
import { architectUpperV2 } from './architectUpperV2'
import { frenchBalconyHeight } from './windowLayout'

type Level = Exclude<Floor['id'], 'KG'>
const box = (x: number, z: number, X: number, Z: number): Rect =>
  ({ x, z, width: X-x, depth: Z-z })
const room = (id: string, name: string, parts: Rect[], spawn: Room['spawn'], color: string, note: string): Room =>
  ({ id, name, parts, spawn, color, note })
const item = (id: string, kind: Furniture['kind'], x: number, z: number, width: number, depth: number, height: number, options: Partial<Furniture> = {}): Furniture =>
  ({ id, kind, x, z, width, depth, height, ...options })
const cupboard = (id: string, x: number, z: number, width: number, depth: number, front: Furniture['front'], height = 2.35) =>
  item(id, 'cabinet', x, z, width, depth, height, { front })
const wall = (id: string, axis: Wall['axis'], bounds: Rect, openings: Opening[] = [], height?: number): Wall => ({
  id, axis, ...bounds, height,
  // Specify opening coordinates on the common plan grid, then convert to wall-local metres.
  openings: openings.map(o => ({ ...o, start: o.start - bounds[axis] })),
})
const across = (id: string, x: number, X: number, z: number, openings?: Opening[], height?: number) =>
  wall(id,'x',box(x,z,X,z+interiorWallThickness),openings,height)
const along = (id: string, x: number, z: number, Z: number, openings?: Opening[], height?: number) =>
  wall(id,'z',box(x,z,x+interiorWallThickness,Z),openings,height)
const door = (id: string, start: number, reverse = false, end = false, extra: Partial<Opening> = {}): Opening => ({
  id, start, kind: 'door', ...standardDoor, sill: 0,
  swing: reverse ? 'reverse' : undefined, hinge: end ? 'end' : undefined, ...extra,
})
const win = (id: string, start: number, width: number, sill = .91, height = 1.30, layout: Opening['windowLayout'] = { columns: 1 }): Opening =>
  ({ id, start, width, height, sill, kind: 'window', windowLayout: layout })
const fixed = { columns: 1, fixed: true } as const
const paired: Opening['windowLayout'] = { columns: 2, fields: [{fixed:false, hinge:'start'}, {fixed:false, hinge:'end'}] }
const tall: Opening['windowLayout'] = { ...paired, frenchBalcony: frenchBalconyHeight }
const oak = '#f1e4d0', tile = '#e0e8e4', pale = '#f1ebdf', green = '#dce8df', blue = '#dfe9ed'
const eastWall = Math.PI/2, westWall = -Math.PI/2

// The shorter north pair fits between the knee wall and the stair partition.
export const architectSkylights = (['north','south'] as const).flatMap(side =>
  [1.24,5.04].map((x,i) => {
    const north = side === 'north', length = north ? 1.18 : 1.4
    const depth = length * Math.cos(35*Math.PI/180)
    return { x, z: north ? 1.64 : 8.94-depth, width: .94, depth, length,
      id: 'DG-'+side+'-'+i, name: 'Dachfenster '+(north ? 'Nord' : 'Süd')+(i ? 'ost' : 'west') }
  }))

function shell(id: Level) {
  const { west: w, east: e, north: n, south: s, width, depth } = house
  // Three consistent vertical axes; all north windows use the same upright
  // format, sill and lintel across both architect studies. The original
  // service door remains in study 1 and shares the left window axis.
  const northWindow = (id: string, start: number) => win(id,start,.62,1.10,1.11)
  const north = id === 'EG' ? [
    architectV2 ? northWindow('technik-nord',.83) : door('service',.68,true,false,{ width:.92, height:2.20, frame:.045 }),
    northWindow('wc-nord',2.68), northWindow('diele-nord',4.66),
  ] : id === 'OG' ? [northWindow('wanne',.83),northWindow('bad-nord',2.68),northWindow('gast-nord',4.66)] : []
  const east = id === 'EG' ? [
    win('entrance-fixed',1.11,.38,0,2.22,fixed),
    door('entrance',1.49,true,true,{ width:1.04, height:2.22, frame:.05 }),
    win('kueche-ost',3.41,2.48,1.00,1.22,{ columns:2, split:.32, fields:[{ fixed:false, hinge:'start' },{ fixed:true, hinge:'end' }] }),
    win('essen-ost',7.72,1.80,0,2.22,{ columns: 2, fixed: true }),
  ] : id === 'OG' ? [
    architectV2 ? win('galerie-ost',3.38,1.04,.91,1.30,fixed) : win('gast-ost',3.38,1.04,.91,1.30,paired), win('eltern-ost',6.37,1.04,.91,1.30,paired),
  ] : [
    win('kind-nord',3.38,1.04,0,2.00,tall), win('kind-sued',6.37,1.04,0,2.00,tall),
  ]
  const south = id === 'EG' ? [
    win('wohnen-sued',1.10,1.24,0,2.22,{ columns:2, fixed:true }),
    door('terrace',4.40,false,false,{ width:1.04, height:2.22, frame:0 }),
    win('garden-fixed',5.44,1.04,0,2.22,fixed),
  ] : id === 'OG' ? [win('arbeit-sued',1.10,1.24,.91,1.30,paired),win('eltern-sued',4.90,1.24,.91,1.30,paired)] : []
  return [
    wall('west','z',box(0,0,w,depth)), wall('east','z',box(e,0,width,depth),east),
    wall('north','x',box(w,0,e,n),north), wall('south','x',box(w,s,e,depth),south),
  ]
}

function ground(walls: Wall[]) {
  const { west:w, east:e, north:n, south:s } = house
  const inside = [
    along('technik-wc',2.31,n,2.645),
    along('wc-diele',3.65,n,2.645,[door('wc',.81,true)]),
    along('technik-nische',1.193,2.645,3.8,[],1.82),
    across('technik-hwr',1.348,2.31,2.645,[door('tech',1.39,false,true)]),
    across('wc-hwr',2.31,3.65,2.645),
    across('hall-kitchen',3.65,e,2.645,[door('entry',4.45)]),
    across('unter-lauf',w,1.348,3.80,[],1.82),
    along('treppe-hwr',1.348,3.8,5.84),
    along('hwr-kueche',3.65,2.8,6.35),
    across('hwr-sued',1.503,3.65,5.685,[door('pantry',2.165)]),
    along('medienwand',3.64,7.435,9.365),
  ]
  walls.push(...inside)
  const tech = [box(w,n,2.31,2.645),box(w,2.645,1.193,3.8)], wc = box(2.465,n,3.65,2.645), hall = box(3.805,n,e,2.645)
  const laundry = [box(1.503,2.8,3.65,5.685), box(1.348,2.8,1.503,3.8)]
  const living = subtract(box(w,n,e,s),[...tech,wc,hall,...laundry,...inside,...longOpening('EG')])
  const rooms = [
    room('living','Wohnen · Essen · Küche',living,[2.64,7.02],oak,'Offene Küche mit Halbinsel. Die Sitzbank nutzt die Rückseite der TV-Wand. Am Treppenantritt liegt eine Lesenische.'),
    room('entry','Diele',[hall],[5.29,1.61],pale,'Osteingang mit festem Glasseitenteil, Garderobe und kurzem Weg zur Küche.'),
    room('wc','Gäste-WC',[wc],[3.25,1.81],tile,'Tageslicht von Norden. Das Handwaschbecken sitzt neben der Tür.'),
    room('pantry','HWR & Vorrat',laundry,[2.58,4.52],tile,'Waschen und Vorräte direkt an der Küche. Der Durchgang zur Technik liegt unter den obersten Stufen.'),
    room('tech','Technik',tech,[1.31,1.45],blue,'Nordtür und Speichernische unter der Treppe. Die Grundfläche enthält die niedrige Nische. Geräte und Wartungsflächen sind Platzhalter.'),
  ]
  const furniture: Furniture[] = [
    cupboard('garderobe',5.39,.36,1.44,.60,'south'),
    item('sitzbank','bench',3.82,.36,.78,.42,.83,{angle:westWall}),
    item('handwaschbecken','sink',2.47,1.20,.31,.43,.86,{angle:westWall}),
    item('gaeste-wc','wc',2.47,2,.56,.38,.43,{angle:westWall}),
    item('speicher','machine',.43,2.92,.68,.68,1.73,{shape:'round'}),
    item('inneneinheit','machine',1.70,.47,.59,.78,1.90),
    cupboard('verteilung',.36,.51,.25,.92,'east',2.02),
    item('waschen','machine',1.51,3.98,.61,.60,.85),
    item('trocknen','machine',1.51,4.63,.61,.60,.85),
    cupboard('vorrat-nord',3.13,2.81,.51,1.06,'west'),
    item('ausguss','sink',3.15,3.91,.49,.66,.90,{angle:eastWall}),
    cupboard('vorrat-sued',3.13,4.61,.51,1.06,'west'),
    cupboard('anschluss',.36,1.46,.32,.88,'east',1.58),
    cupboard('kuehlgeraet',3.81,2.81,.59,.60,'east'),
    cupboard('ofen',3.81,3.42,.59,.60,'east'),
    cupboard('hochschrank',3.81,4.03,.59,2.30,'east'),
    item('nordzeile','counter',5.35,2.81,1.49,.60,.92),
    item('kitchen','counter',6.24,3.41,.60,1.99,.92),
    item('kitchen-sink','sink',6.30,4.02,.48,.74,.925,{angle:eastWall}),
    item('halbinsel','counter',5.35,5.4,1.49,.95,.92,{baseInset:{west:0,south:.30}}),
    item('kochfeld','hob',5.56,5.48,.68,.49,.015,{bottom:.92}),
    ...[5.57,6.18].map((x,i) => item('hocker-'+i,'chair',x,6.37,.40,.39,.84,{angle:Math.PI,seatHeight:.65})),
    item('lesebank','bench',.36,6.85,1.55,.50,.84,{angle:westWall}),
    item('wohnsofa','sofa',.38,7.39,.90,2.30,.85,{angle:westWall,sofaLayout:{seats:3,armWidth:.1}}),
    item('coffee','table',1.74,8.05,.70,.70,.38,{shape:'round'}),
    cupboard('lowboard',3.28,7.45,.35,1.9,'west',.44),
    item('fernseher','tv',3.55,7.77,.055,1.25,1.61,{angle:Math.PI}),
    item('essbank','bench',3.80,7.45,.52,1.9,.88,{front:'east'}),
    item('dining','table',4.40,7.48,.91,1.84,.75),
    ...[7.58,8.18,8.78].map((z,i) => item('essstuhl-'+i,'chair',5.38,z,.48,.46,.85,{angle:eastWall})),
    item('pflanze','plant',.53,9.78,.40,.40,.95),
  ]
  return { rooms, furniture }
}

function upper(walls: Wall[]) {
  const { west:w, east:e, north:n, south:s } = house
  const guards = [
    along('bruestung-west',1.348,3.8,5.84,[],1.0),
    across('bruestung-nord',1.503,1.928,3.8,[],1.0),
    across('bruestung-sued',1.503,1.928,5.685,[],1.0),
  ]
  walls.push(
    across('bad-flur',w,4.175,2.645,[door('bath',2.14,false,true)]),
    along('bad-gast',4.02,n,2.645),
    across('wc-sichtschutz',3.10,4.02,1.09,[],1.30),
    along('flur-ost',3.35,2.8,7.445,[door('guest',2.96),door('bedroom',5.04,false,true)]),
    across('gast-eltern',3.505,e,4.65),
    across('buero-nord',w,3.35,6.84,[door('office',2.14,true)]),
    across('buero-knick',3.35,4.27,7.445),
    along('buero-eltern',4.115,7.60,s), ...guards,
  )
  const rooms = [
    room('bath','Familienbad',subtract(box(w,n,4.02,2.645),[walls.find(wall=>wall.id==='wc-sichtschutz')!]),[2.32,1.54],tile,'Wanne im Norden, Doppelwaschtisch im Süden und Dusche neben dem Eingang. Halbhoher Sichtschutz vor dem WC.'),
    room('guest','Gästezimmer',[box(4.175,n,e,2.8),box(3.505,2.8,e,4.65)],[5.28,3.32],blue,'Einzelbett und zusätzlicher Arbeitsplatz mit Nord- und Ostlicht.'),
    room('office','Büro',[box(w,6.995,3.35,7.60),box(w,7.60,4.115,s)],[2.65,8.52],green,'Arbeitszimmer im Südwesten mit Schreibtisch am Fenster und einem Gästesofa.'),
    room('bedroom','Eltern',[box(3.505,4.805,e,7.445),box(4.27,7.445,e,s)],[5.75,8.16],pale,'Doppelbett mit Kopfende nach Norden, Schrankwand im südlichen Bereich.'),
    room('hall','Flur',subtract(box(w,2.8,3.35,6.84),[...longOpening('OG'),...guards]),[2.56,4.52],oak,'Ankunft im Norden, nächster Antritt im Süden. Offene Brüstung zur Treppe.'),
  ]
  const furniture: Furniture[] = [
    item('wanne','bath',.36,.36,1.73,.76,.58),
    item('bad-wc','wc',3.39,.54,.62,.39,.43,{angle:eastWall}),
    item('dusche','shower',3.03,1.64,.98,1,2.06),
    ...[.43,1.20].map((x,i) => item('waschtisch-'+i,'sink',x,2.11,.75,.53,.88,{angle:Math.PI})),
    item('gastbett','bed',4.22,.39,1,2.04,.91),
    item('schreibtisch-gast','desk',5.49,.38,1.32,.66,.75),
    item('stuhl-gast','chair',5.90,1.17,.48,.48,.84,{angle:Math.PI}),
    cupboard('gaesteschrank',6.24,1.82,.59,1.45,'west'),
    item('schlafsofa','sofa',.39,7.11,.84,1.97,.83,{angle:westWall,sofaLayout:{seats:2,armWidth:.1}}),
    item('study-desk','desk',.92,9.42,1.91,.79,.75,{angle:Math.PI}),
    item('study-chair','chair',1.58,8.72,.59,.63,.94),
    cupboard('akten',3.61,7.63,.48,1.47,'west'),
    item('elternbett','bed',4.76,4.85,1.60,2.06,.94),
    ...[4.29,6.43].map((x,i) => cupboard('nacht-'+i,x,4.87,.36,.37,'south',.45)),
    cupboard('kleiderschrank',4.28,7.77,.60,2.44,'east'),
    cupboard('kommode',6.38,8,.45,1.15,'west',.88),
  ]
  return { rooms, furniture }
}

function attic(walls: Wall[]) {
  const { west:w, east:e } = house
  const n = 1.615, s = 8.97
  const guards = [
    along('bruestung-west',1.348,3.8,5.84,[],1),
    across('bruestung-nord',1.503,1.928,3.8,[],1),
  ]
  walls.push(
    across('knee-north',w,e,n-.155), across('knee-south',w,e,s),
    // The full north strip belongs to the north child. No door or partition at x=3.35.
    across('flur-nord',w,3.505,2.645),
    along('flur-ost',3.35,2.8,6.265,[door('child-north',3.985)]),
    across('flur-sued',1.503,3.35,5,[door('child-south',2.23,true,true)]),
    along('lauf-ost',1.503,5.155,6.84),
    across('lauf-sued',w,1.658,6.84),
    across('kinder',3.505,e,6.11), ...guards,
  )
  const rooms = [
    room('child-north','Kind Nord',[box(w,n,e,2.645),box(3.505,2.645,e,6.11)],[5.03,4.64],green,'Die offene Lese- und Spielnische unter dem nordwestlichen Dachfenster gehört zum Zimmer. Eigener Schreibtisch und Schrank im hohen Raumbereich.'),
    room('child-south','Kind Süd',[box(w,6.995,e,s),box(1.658,5.155,3.35,6.995),box(3.35,6.265,e,6.995)],[3.58,7.45],oak,'Schranknische am Eingang, Schreibtisch unter dem südwestlichen Dachfenster und freier Spielbereich.'),
    room('hall','Flur',subtract(box(w,2.8,3.35,5),[...longOpening('DG'),...guards]),[2.63,4.28],pale,'Vom Treppenaustritt sind beide Kinderzimmer separat erreichbar.'),
  ]
  const furniture: Furniture[] = [
    item('lesen-nord','bench',.49,1.67,1.89,.52,.78,{angle:westWall}),
    cupboard('buecher-nord',2.45,1.65,1.32,.34,'south',.82),
    item('child1-bed','bed',4.69,1.76,1,2.05,.90),
    cupboard('schrank-nord',3.54,5.50,1.94,.60,'north',2.21),
    item('child1-desk','desk',6.13,4.62,.69,1.42,.75,{angle:eastWall}),
    item('child1-chair','chair',5.54,5.04,.55,.55,.92,{angle:westWall}),
    cupboard('schrank-sued',1.68,5.2,.52,1.64,'east',2.20),
    item('child2-bed','bed',4.69,6.44,1,2.05,.90),
    item('child2-desk','desk',.99,8.23,1.43,.69,.75,{angle:Math.PI}),
    item('child2-chair','chair',1.42,7.60,.55,.55,.92),
    cupboard('buecher-sued',2.60,8.57,1.66,.35,'north',.82),
    item('lesen-sued','bench',6.30,7.67,.51,1.22,.78),
  ]
  return { rooms, furniture }
}

export function architectFloor(id: Level): Floor {
  const walls = shell(id)
  const name = { EG: 'Erdgeschoss', OG: 'Obergeschoss', DG: 'Dachgeschoss' }[id]
  const interior = id === 'EG' ? (architectV2 ? architectGroundV2(walls) : ground(walls)) : id === 'OG' ? (architectV2 ? architectUpperV2(walls) : upper(walls)) : attic(walls)
  return { id, name, elevation: elevations[id], height: 2.6, walls, ...interior }
}

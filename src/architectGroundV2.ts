import type { Furniture, Opening, Rect, Room, Wall } from './model'
import { house, interiorWallThickness as t, standardDoor } from './model'
import { subtract } from './suedostStudy'
import { longOpening } from './architectStair'
import { utilityEquipment } from './utilityPlan'
import { coffeeStationFurniture } from './coffeeStation'
import { boschCookit } from './boschCookit'
import { entryTylko } from './tylkoEntryChest'
import { tesoroSize } from './tesoroLowboard'
import { samsungFrameSize } from './samsungFrame'

const box = (x:number,z:number,X:number,Z:number):Rect => ({x,z,width:X-x,depth:Z-z})
const F = (id:string,kind:Furniture['kind'],x:number,z:number,width:number,depth:number,height:number,options:Partial<Furniture>={}):Furniture =>
  ({id,kind,x,z,width,depth,height,...options})
const cabinet = (id:string,x:number,z:number,width:number,depth:number,front:Furniture['front'],height=2.35) =>
  F(id,'cabinet',x,z,width,depth,height,{front})
const door = (id:string,start:number,reverse=false,end=false):Opening =>
  ({id,start,kind:'door',...standardDoor,sill:0,...(reverse?{swing:'reverse'}:{}),...(end?{hinge:'end'}:{})})
const wall = (id:string,axis:Wall['axis'],bounds:Rect,openings:Opening[]=[],height?:number):Wall =>
  ({id,axis,...bounds,height,openings:openings.map(o=>({...o,start:o.start-bounds[axis]}))})
const xwall = (id:string,x:number,X:number,z:number,openings?:Opening[],height?:number) => wall(id,'x',box(x,z,X,z+t),openings,height)
const zwall = (id:string,x:number,z:number,Z:number,openings?:Opening[],height?:number) => wall(id,'z',box(x,z,x+t,Z),openings,height)
const r = (id:string,name:string,parts:Rect[],spawn:Room['spawn'],color:string,note:string):Room =>
  ({id,name,parts,spawn,color,note})

/** The original long stair runs along the west fire wall. Keep its tested
 * opening/landing, but remove the laundry volume that stood between entry
 * and living. The main access now runs on the east side of the stair, clear
 * of the kitchen work triangle and dining furniture. */
export function architectGroundV2(walls:Wall[]) {
  const {west:w,east:e,north:n,south:s}=house
  const inside = [
    zwall('technik-wc',2.31,n,2.645),
    zwall('wc-diele',3.65,n,2.645,[door('wc',.81,true)]),
    zwall('technik-nische',1.193,2.645,3.8,[],1.82),
    xwall('technik-hwr',1.348,2.31,2.645,[door('tech',1.39,false,true)]),
    xwall('wc-hwr',2.31,3.805,2.645),
    // A broad, doorless opening into the living spine, with an entry screen
    // only behind the tall kitchen units.
    xwall('hall-kitchen',5.15,e,2.645),
    xwall('unter-lauf',w,1.348,3.80,[],1.82),
    zwall('treppe-hwr',1.348,3.8,5.84),
    // Furniture-like, open above and around: TV west / upholstered bench east.
    zwall('medienwand',3.58,7.44,9.45,[],1.75),
  ]
  walls.push(...inside)
  const tech = [box(w,n,2.31,2.645),box(w,2.645,1.193,3.8)]
  const wc = box(2.465,n,3.65,2.645), hall=box(3.805,n,e,2.645)
  const living=subtract(box(w,n,e,s),[...tech,wc,hall,...inside,...longOpening('EG')])
  const rooms = [
    r('living','Wohnen · Essen · Küche',living,[2.93,6.65],'#f1e4d0',
      'Ein durchgehender, freier Weg von der Diele zum offenen Treppenantritt (ohne den Koch- oder Essplatz zu kreuzen). Küche mit 95 × 220 cm freier Insel, Sitzbank und nur 1,75 m hoher Medienwand. Der Wohnraum bleibt visuell zusammenhängend.'),
    r('entry','Diele',[hall],[5.35,1.56],'#f1ebdf','Garderobe, Sitzbank und vorhandene Tylko-Kommode. Breiter, türloser Durchgang zur Treppe und zum Wohnbereich; kein separater langer Flur.'),
    r('wc','Gäste-WC',[wc],[3.23,1.52],'#e0e8e4','Gäste-WC mit Nordfenster, Handwaschbecken und Stauraum.'),
    r('tech','Technik',tech,[1.34,1.61],'#dfe9ed','Nordfenster statt Außentür. Heizung, Warmwasser, Zählerschrank und PV-Referenzgeräte; die niedrige Nische nutzt den Raum unter der Treppe. Montage- und Wartungsabstände sind mit EG abzustimmen.'),
  ]
  // Manufacturer envelopes retained; these are indicative mounting positions.
  const source = Object.fromEntries(utilityEquipment('EG').map(i=>[i.id,i]))
  const device=(id:string,x:number,z:number,bottom=source[id].bottom):Furniture=>({...source[id],x,z,bottom})
  const furniture:Furniture[]=[
    cabinet('garderobe',5.29,.36,1.55,.60,'south'),
    {...entryTylko,x:4.22,z:.36},
    F('sitzbank','bench',3.82,1.72,.42,.76,.82,{angle:-Math.PI/2}),
    F('handwaschbecken','sink',2.47,1.18,.32,.44,.86,{angle:-Math.PI/2}),
    F('gaeste-wc','wc',2.47,2,.56,.38,.43,{angle:-Math.PI/2}),
    {...cabinet('wc-handtuecher',3.2,2.445,.42,.18,'north',.65),bottom:1.10},
    device('vitocal-indoor',.36,.63),
    device('vitocell-tank',.42,2.91),
    device('water-meter',.36,1.32),
    device('expansion-vessel',.42,1.96),
    device('meter-cabinet',1.49,.36),
    {...device('pv-reserva',.55,.36),angle:0},
    {...device('pv-symo',2.13,1.04),width:.180,depth:.529,angle:-Math.PI/2},
    // A full-height pantry immediately south of the WC, clear of the main
    // hallway opening and the access to the technical room.
    cabinet('vorrat-nord',2.51,2.805,1.22,.55,'south',2.35),
    ...coffeeStationFurniture(1.503,3.965),
    // Tall appliances behind the entry screen, wall run and independent island.
    F('fridge','cabinet',5.15,2.805,.60,.60,2.35),
    F('kitchen-tall','cabinet',5.75,2.805,.60,.60,2.35),
    cabinet('kitchen-food',6.35,2.805,.49,.60,'south'),
    F('kitchen','counter',6.24,3.41,.60,3.09,.92),
    F('kitchen-sink','sink',6.30,4.07,.48,.74,.925,{angle:Math.PI/2}),
    boschCookit(6.84,5.74),
    F('arch-island','counter',4.04,4.12,.95,2.20,.92),
    F('kochfeld','hob',4.15,4.72,.65,.60,.015,{bottom:.92}),
    // Sofa faces east (the TV), with the chaise on the garden end.
    F('wohnsofa','sofa',.38,7.02,.96,2.26,.79,{angle:-Math.PI/2,openArm:'left',sofaLayout:{seats:3,armWidth:.1}}),
    F('wohnsofa-chaise','sofa',.38,9.28,1.65,.78,.79,{angle:-Math.PI/2,openArm:'both',sofaLayout:{seats:1,armWidth:.1}}),
    F('coffee','table',1.69,7.99,.74,.65,.33,{shape:'oval',color:'#94724e'}),
    F('lowboard','cabinet',3.58-tesoroSize.depth,7.56,tesoroSize.depth,tesoroSize.width,tesoroSize.height,{cabinetModel:'tesoro-6-oak',angle:Math.PI/2}),
    F('fernseher','tv',3.58-samsungFrameSize.depth,7.82,samsungFrameSize.depth,samsungFrameSize.width,samsungFrameSize.height,{tvModel:'samsung-frame-55-2025',angle:Math.PI/2,bottom:.88}),
    F('essbank','bench',3.735,7.49,.51,1.91,.86,{front:'east'}),
    F('dining','table',4.32,7.51,.91,1.91,.75),
    ...[7.62,8.25,8.88].map((z,i)=>F('essstuhl-'+i,'chair',5.33,z,.48,.46,.85,{angle:Math.PI/2})),
    F('pflanze','plant',6.36,9.85,.40,.34,.95),
  ]
  return {rooms,furniture}
}

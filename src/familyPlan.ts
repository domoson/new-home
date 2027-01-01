import type { Floor, Furniture, Rect, Wall } from './model'
import type { BathPlan } from './familyWindows'
import { subtract } from './suedostStudy'
import { windowPanels } from './windowLayout'
import { crossShower as q } from './crossShower'

const fixture = (id: string, kind: Furniture['kind'], x: number, z: number, width: number, depth: number, height: number, angle = 0): Furniture =>
  ({ id: 'bath-'+id, kind, x,z,width,depth,height, angle, concealedFittings: true })
const wall = (id: string, x: number, z: number, width: number, depth: number, height: number): Wall =>
  ({ id: 'og_bath_'+id, x,z,width,depth,height, axis: width > depth ? 'x' : 'z', openings: [] })

// Dimensions are finished surfaces. The recess stops inside the independent
// shower service lining. Nothing is carved into the structural timber walls.
export const hwrWallShift = .09
// Finished WC privacy return and its concealed cistern share one level top,
// 100 mm above the normal 1.20 m bathroom window sill. The right edge of
// the window stays clear (15 mm reveal before the partition).
export const crossBathPrivacyHeight = 1.30
export function familyBath(plan: BathPlan) {
  const east = plan === 'ost'
  const head = east ? wall('shower_back',5.735,2.99,1.115,.191,2.6) : wall('shower_back',3.788,q.z-q.screen.thickness,.16,q.depth+q.screen.thickness,2.6)
  head.recesses = [{
    ...(east ? {x:5.97,z:2.99,width:.62,depth:.11} : {x:3.838,z:2.33,width:.11,depth:.62}),
    bottom:1.47,height:.31,
  }]
  const walls = [
    head,
    east ? wall('glass',5.735,1.96,.01,1.03,2.12) : wall('shower_screen',q.x,q.z-q.screen.thickness,q.screen.length,q.screen.thickness,q.screen.height),
    east ? wall('privacy',3.788,2.045,.90,.12,1.42) : wall('privacy',5.97,.527,.10,.77,crossBathPrivacyHeight),
    east ? wall('cistern',3.788,2.165,.18,1.016,1.18) : wall('cistern',5.97,.347,.88,.18,crossBathPrivacyHeight),
  ]
  const furniture: Furniture[] = [
    fixture('vanity','sink',2.644,.357,1.40,.51,.86),
    east ? fixture('tub','bath',5.04,.357,1.80,.78,.59) : fixture('tub','bath',4.24,.357,1.72,.76,.59),
    east ? fixture('shower','shower',5.745,1.19,1.10,1.80,.004,Math.PI)
         : {...fixture('shower','shower',q.x,q.z,q.width,q.depth,.004,Math.PI),showerLayout:'cross-seat'},
    east ? fixture('wc','wc',3.968,2.49,.54,.37,.43,-Math.PI/2) : fixture('wc','wc',6.275,.527,.37,.54,.43),
    east ? { ...fixture('towel-radiator','machine',2.624,.979,.10,.60,1.60,-Math.PI/2), bottom:.38 } : { ...fixture('towel-radiator','machine',4.00,q.z-q.screen.thickness-.065,.56,.065,1.60,Math.PI), bottom:.36 },
  ]
  if (east) furniture.push({...fixture('linen','cabinet',4.17,.357,.85,.39,.50),front:'south',color:'#b89570'})
  else furniture.push({...fixture('shower-seat','bench',q.x,q.z,q.seat.depth,q.depth,q.seat.height),concealedFittings:false})
  const envelope: Rect[] = [
    {x:2.534+hwrWallShift,z:.347,width:1.254-hwrWallShift,depth:2.035},
    {x:3.788,z:.347,width:3.062,depth:2.834},
  ]
  const parts = envelope.flatMap(rect=>subtract(rect,walls))
  return { walls, furniture, parts }
}

// Only modify freshly built east floors. Unversioned snapshots keep all
// original partitions, equipment and axes, even when a window is edited.
export function furnishFamilyFloor(floor: Floor, plan: BathPlan) {
  floor.bathPlan = plan
  const adjust = (id: string, props: Partial<Furniture>) => {
    const item = floor.furniture.find(item=>item.id===id)!
    Object.assign(item, props)
  }
  if (floor.id==='OG') {
    const bath = familyBath(plan)
    // Entire 155 mm partition shifts east by 90 mm, keeping the stair and all exterior openings.
    const hwrWall=floor.walls.find(w=>w.id==='og_tech_e')!, stairNorth=floor.walls.find(w=>w.id==='og_stair_n')!, bathEntry=floor.walls.find(w=>w.id==='og_bath_entry')!
    hwrWall.x+=hwrWallShift; stairNorth.width+=hwrWallShift
    bathEntry.x+=hwrWallShift; bathEntry.width-=hwrWallShift
    const hwr=floor.rooms.find(r=>r.id==='tech')!; hwr.parts[0].width+=hwrWallShift
    const hall=floor.rooms.find(r=>r.id==='hall')!
    hall.parts=hall.parts.flatMap(p=>p.x===2.534&&p.z===2.537?[{...p,x:p.x+hwrWallShift,width:p.width-hwrWallShift,depth:3.861-p.z},{...p,z:3.861,depth:p.z+p.depth-3.861}]:[p])
    adjust('washer',{x:1.686+hwrWallShift});adjust('dryer',{x:1.686+hwrWallShift})
    floor.walls = floor.walls.filter(w=>!['og_bath_privacy','og_bath_shower_partition'].includes(w.id)).concat(bath.walls)
    floor.furniture = floor.furniture.filter(f=>!f.id.startsWith('bath-')).concat(bath.furniture)
    const room = floor.rooms.find(r=>r.id==='bath')!
    room.parts = bath.parts
    room.spawn = [4.8,1.58]
    room.color = '#e6ded2'
    room.note = (plan==='ost'
      ? 'Walk-in-Dusche 180 × 110 cm im Osten, 103 cm Festglas und 77 cm seitlicher Einstieg, 82 cm bis zur Wanne (180 × 78 cm). WC hinter einer 142 cm hohen Wandscheibe, Wäscheauszüge am Fenster.'
      : 'Querdusche 170 × 108 cm, fester gefliester Sitz 108 × 42 cm, Sitzhöhe 47 cm. Freie Standfläche 128 × 108 cm, seitlicher Einstieg im Osten. Massive Duschwand 150 × 212 cm, 48 cm offen bis zur Decke. Regendusche und erreichbare Mischarmatur mit Handbrause an der Südwand, Haltegriff nahe Sitz. Wanne 172 × 76 cm und WC in der Nordostecke mit durchgehend 130 cm hoher Schamwand und Vorwand (10 cm über der Fensterbrüstung). Unterbau, Haltegriff-Verstärkung, Leitungen, Rutschhemmung und Abdichtung sind in der Werkplanung zu klären.') +
      ' Schwebender Eichenwaschtisch 140 × 51 cm mit zwei Armaturen, Wandspiegel und 160 cm hoher Handtuchheizung. Sichtschutzglas nach Norden. Entwurf, Gefälle, Leitungen und Abdichtung noch zu prüfen.'
    adjust('sleep-wardrobe',{x:3.448,width:.60})
    adjust('gallery-window-seat',{height:.43})
    // Monitor and plant stay south of / north of the opening sash.
    adjust('study-plant',{x:4.83,z:5.02,width:.34,depth:.34})
    adjust('study-desk',{z:6.05,depth:1.42})
    adjust('study-chair',{z:6.52})
    adjust('study-sideboard',{z:8.66,depth:1.01})
    adjust('study-tv',{bottom:.88,height:.73,z:8.76})
    adjust('guest-sofa',{x:4.24,z:8.15,width:.82,depth:2.02})
  } else if (floor.id==='DG') {
    // Shift only the 155 mm partition east of the landing. Both room
    // polygons meet its new faces. The stair, landing and doors stay fixed.
    const delta = .325
    const partition = floor.walls.find(w=>w.id==='dg_child_separator')!
    partition.z += delta
    const end = (id: string) => floor.rooms.find(r=>r.id===id)!.parts.find(part=>part.x===partition.x)!
    end('child-north').depth += delta
    const south = end('child-south')
    south.z += delta
    south.depth -= delta
    adjust('child1-bed',{x:4.85,width:1.99})
    // The twin roof windows light a broad desk in the low north-west bay.
    // The chair faces north; there is standing room on its south side.
    adjust('child1-desk',{x:.82,z:1.75,width:2.06,depth:.80,angle:0})
    adjust('child1-chair',{x:1.61,z:2.65,angle:Math.PI})
    adjust('child2-desk',{z:south.z+.01})
    adjust('child2-chair',{z:south.z+.88})
    adjust('child2-plant',{x:.52,z:8.05,width:.35,depth:.35})
  }
  return floor
}

// Move the television and its board as a pair when a family terrace opening
// reduces the usable south-wall segment, not based on a preset label. Older
// user-saved widths retain the original furniture position.
// Remove the small gallery seat only if it physically conflicts with the
// floor-level glazing; raised historical windows and saved drafts retain it.
export function fitFamilyGalleryFurniture(floor: Floor) {
  const opening = floor.walls.find(w=>w.id==='east')?.openings.find(o=>o.id==='o03a-gallery-east')
  if (opening && opening.sill < .43)
    floor.furniture = floor.furniture.filter(f=>f.id!=='gallery-window-seat')
}

export function fitFamilyTerraceFurniture(floor: Floor) {
  const south = floor.walls.find(w => w.id === 'south')!
  const starts = south.openings.filter(o => ['e06-terrace','e06w-living-south'].includes(o.id)).map(o => south.x + o.start)
  const board = floor.furniture.find(f => f.id === 'tv-lowboard')
  const tv = floor.furniture.find(f => f.id === 'tv')
  if (!board || !tv || !starts.length || board.angle === Math.PI / 2) return
  const newX = Math.max(.398, Math.min(board.x, Math.min(...starts) - .10 - board.width))
  tv.x += newX - board.x
  board.x = newX
}

// Describe the actual editable openings, including saved overrides.
export function describeFamilyRooms(floor: Floor, modern: boolean) {
  const byId = (id:string) => floor.walls.flatMap(w=>w.openings).find(o=>o.id===id)!
  const cm = (n:number) => (100*n).toLocaleString('de-DE',{maximumFractionDigits:1})
  const info = (id:string) => {
    const o = byId(id), layout = o.windowLayout, n = windowPanels(o).filter(p=>!p.fixed).length
    return cm(o.width)+' × '+cm(o.height)+' cm, BRH '+cm(o.sill)+' cm'+(n ? ', '+n+' Drehflügel' : ', fest')+
      (layout?.lowerFixed ? ', festes Unterlicht' : '')+(layout?.frenchBalcony ? ', Glasbrüstung OK '+cm(layout.frenchBalcony)+' cm' : '')
  }
  for(const room of floor.rooms) {
    switch(room.id) {
      case 'living': if(floor.walls.some(w=>w.id==='eg_mediawall_trial')&&!floor.walls.some(w=>w.id==='eg_mediawall_niche')) room.note = 'Rahmenlose, raumhohe 222 cm Medienwand mit 17,5 cm angenommener Fertigstärke; davor eigenständige 210 × 53 cm Eichen-Polsterbank und Tisch 190 × 80 cm. Treppenwand am freien Ende um 25 cm verkürzt, Tylko 216 × 40 × 213 cm am selben Ort. Sofa, TV und Tesoro unverändert; 90 cm nördlicher und 102 cm südlicher Durchgang, 124 cm hinter den eingeschobenen Essstühlen. Süd: zwei getrennte Elemente mit 55-cm-Pfeiler im Ausgangsentwurf, '+info('e06w-living-south')+' und '+info('e06-terrace')+'. Nichttragende Planungsvariante; Wandstärke, TV-Verstärkung, Deckenanschlüsse und Kürzung der Treppenwand sind mit EG Holzhaus statisch zu bestätigen.'; else if(floor.walls.some(w=>w.id==='eg_mediawall_trial')) room.note = 'Raumhohe 190 cm Medienwand mit flach gerahmter Sitznische (166 × 218 cm), gepolsterter 165 × 51 cm Bank, Essplatz 180 × 80 cm und Original-Tesoro. Das vorhandene Tylko-Regal 216 × 40 × 213 cm steht vor der Treppenwand; das kompaktere 270 × 165 cm Sofa bietet vier Plätze und lässt 65 cm vor dem Regal frei (E3.1 behält das 304-cm-Sofa). Durchgänge ≥90 cm nördlich und 115 cm südlich der Trennwand, 124 cm hinter den eingeschobenen Essstühlen. Süd: zwei getrennte Elemente mit 55-cm-Pfeiler im Ausgangsentwurf, '+info('e06w-living-south')+' und '+info('e06-terrace')+'. Nichttragende Trockenbauidee; Anschlüsse an die Fichtendecke und Fensterstürze in der Werkplanung klären.'; else room.note = 'Offene Küche mit Halbinsel, Spülenzeile am Ostfenster ('+info('e04-kitchen')+'). Essplatz vor der Festverglasung ('+info('e05-living-fixed')+'). Terrassenfront '+cm(byId('e06w-living-south').width+byId('e06-terrace').width)+' cm breit.'; break
      case 'entry': room.note = 'Garderobe mit 145 cm Schrankbreite, Schuhbank, Tylko-Kommode und Putzschrank. Nordfenster '+info('e03-hall-fixed')+'.'; break
      case 'wc': room.note = 'Gäste-WC mit 18 cm tiefer Vorwand, Kompakt-WC, Handwaschplatz, Spiegelschrank und Handtuchheizung. Nordfenster '+info('e02-wc')+'.'; break
      case 'tech': if(floor.id==='EG') room.note = 'Haustechnik unter dem Treppenlauf mit Wärmepumpe, Trinkwasserspeicher, Wasserzähler, Elektroverteilung und PV-Speicher.'; else if(floor.id==='OG') room.note = 'Rund 7 m² für Wäsche und Lüftung im OG, Waschmaschine und Trockner nebeneinander. Nordfenster '+info('o01-hwr')+'.'; break
      case 'bath': if (!modern) room.note='Waschtisch 168 × 45 cm, Wanne 178 × 79 cm und Dusche 109 × 104 cm mit abgetrenntem WC.'; room.note += ' Nordfenster '+info('o02-bath')+'.'; break
      case 'hall': if(floor.id==='DG') room.note='Beide Kinderzimmer sind direkt vom Treppenaustritt erreichbar. Zusätzliches Dachflächenfenster 55 × 98 cm über dem nördlichen Treppenlauf (D05), elektrische Bedienung wegen der hohen Einbaulage vorgesehen; Dachwechsel, Brandschutz und Einbaudetails mit EG Holzhaus abstimmen.'; else if(floor.id==='OG') room.note = 'Galerie mit 150 cm offener Verbindung zur Treppe und 90 cm zwischen den Einbauten. '+(floor.galleryPlan === 'flurnische' ? 'Bürozugang über die Galerie; 86 × 40 cm Kommode in der Flurnische mit 123 cm Durchgang vor dem Schrank. ' : '')+(floor.furniture.some(f=>f.id==='gallery-window-seat') ? (modern ? 43 : 48)+' cm hohe Bank mit 5,5 cm Sitzauflage. Absturzsichernde Verglasung ab Sitzbank nachweisen. ' : 'Freier Zugang zum bodentiefen Ostfenster; Absturzsicherung nachweisen. ')+'Ostfenster '+info('o03a-gallery-east')+'.'; break
      case 'bedroom': room.note = (modern ? (floor.galleryPlan === 'flurnische' ? 'Schrankwand 373 × 60 cm, 96 cm frei am Bettende. ' : 'Schrankwand 393 × 60 cm, 111 cm frei am Bettende. ') : 'Doppelbett und Schrankwand im Südwesten. ')+'Südfenster '+info('o04-sleep-south')+'.'; break
      case 'office': room.note = (floor.galleryPlan === 'flurnische' ? 'Zugang von der Galerie, gerade 15,5 cm Trennwand. ' : '')+'Schreibtisch '+(modern ? 142 : 133)+' × 79 cm '+(modern ? 'vor dem' : 'südlich des')+' Ostfensters ('+info('o03-study-east')+'). Südfenster '+info('o05-study-south')+(modern ? '. Gästesofa als Längsschläfer für eine Person.' : '.'); break
      case 'child-north': case 'child-south': room.note = (modern && room.id === 'child-north' ? 'Zwei nebeneinander liegende Dachflächenfenster je 94 × 140 cm mit 12 cm Zwischenraum im Nordwesten, Schreibtisch 206 × 80 cm darunter. Blend- und Wärmeschutz, Dachwechsel und Absturzsicherung abstimmen. ' : 'Dachflächenfenster und ') + 'Giebelfenster ('+info(room.id==='child-north'?'d01-child1-east':'d02-child2-east')+'). Absturzsicherung und Rettungsweg in der Werkplanung klären.'; break
    }
  }
  return floor
}

import type { Floor, Furniture, Opening, Rect, Wall } from './model'
import { subtract } from './suedostStudy'
const R=(x:number,z:number,X:number,Z:number):Rect=>({x,z,width:X-x,depth:Z-z})
const f=(id:string,kind:Furniture['kind'],x:number,z:number,X:number,Z:number,height:number,p:Partial<Furniture>={}):Furniture=>({id,kind,...R(x,z,X,Z),height,...p})
const w=(id:string,x:number,z:number,X:number,Z:number,axis:Wall['axis'],openings:Opening[]=[],height?:number):Wall=>({id,...R(x,z,X,Z),axis,openings,height})
const door=(id:string,x:number,span:number,glazed=false):Opening=>({id,start:x,width:span,kind:'door',height:2.11,sill:0,frame:.03,hinge:'end',swing:'reverse',glazed})
export function kitchenIslandStudy(base:Floor,v:'B1'|'B2'):Floor{
  const side=v==='B2'
  const hall=side?R(5.24,7.555,6.85,10.239):R(5.24,6.61,6.85,10.239)
  const cutEntry=side?R(5.11,7.555,5.24,8.44):R(5.36,6.46,6.49,6.61)
  const entry=base.rooms.find(r=>r.id==='entry')!, living=base.rooms.find(r=>r.id==='living')!
  const oldScreen=base.walls.find(r=>r.id==='study-hall-screen')!
  const wc=base.rooms.find(r=>r.id==='wc')!
  const wcRoom=R(5.24,6.30,6.85,7.425)
  const wcB2={...wc,parts:[R(5.24,6.12,6.85,7.425)],tileParts:[R(5.24,6.12,6.85,7.425)],spawn:[6.05,7.1] as [number,number],note:'Gäste-WC direkt an der Diele, mit ostseitigem Sichtschutzfenster. Leitungsführung, Vorwand und Gefälle sind offen.'}
  const formerWc={...wc,id:'pantry',name:'Vorrat',parts:[R(.348,.347,1.799,1.897)],spawn:[1.28,1.42] as [number,number],note:'Alter WC-Raum wird Speisekammer; Tür und Fenster bleiben, die Vorwand entfällt.'}
  const screen=w('study-hall-screen',5.11,side?8.44:6.46,5.24,10.239,'z')
  const near=side?[
    w('study-wc-n',5.11,5.99,6.85,6.12,'x'),
    w('study-wc-w',5.11,6.12,5.24,7.555,'z'),
    w('study-wc-s',5.24,7.425,6.85,7.555,'x',[door('wc',.69,.84)]),
    w('study-wc-ledge',5.24,6.12,6.85,6.30,'x',[],1.12),
  ]:[w('study-entry-closure',5.24,6.46,6.85,6.61,'x',[door('study-glass-entry',.12,1.13,true)])]
  const walls=base.walls.filter(r=>r.id!==oldScreen.id&&(!side||r.id!=='eg_wc_ledge')).map(r=>{
    if(side&&r.id==='eg_wc_e')return {...r,openings:r.openings.map(o=>({...o,id:'pantry'}))}
    if(side&&r.id==='east')return {...r,openings:[...r.openings,{id:'study-wc-privacy',kind:'window' as const,start:6.38,width:.67,sill:1.55,height:.65,windowLayout:{columns:1 as const,fields:[{fixed:false,hinge:'start' as const}]}}]}
    return r
  }).concat(screen,...near)
  // Reclaim the part of B's wardrobe recess that now belongs to the living room.
  const source=[...living.parts,...entry.parts,...(side?[R(5.11,7.62,5.24,8.44)]:[])]
  const livingParts=source.flatMap(r=>subtract(r,[hall,screen,...near,...(side?[wcRoom]:[])]))
  const rooms=base.rooms.map(r=>r.id==='entry'?{...r,name:'Diele',parts:[hall],tileParts:[hall,cutEntry],spawn:[5.93,9.24] as [number,number],note:side?'Kurze Diele mit WC gegenüber dem Zugang zum Wohnen.':'Gerade Diele mit Glastür zum Wohnen.'}:r.id==='living'?{...r,parts:livingParts,note:'Nordküche mit Kochinsel, Essplatz und 3,95 m Südfront.'}:side&&r.id==='wc'?wcB2:r)
  if(side)rooms.push(formerWc)
  const furniture=base.furniture.filter(r=>!(/^(study-slat-|study-chair-|study-wardrobe-|study-bench$|study-hob$|dining$)/.test(r.id))&&(!side||!r.id.startsWith('guest-')))
    .map(r=>side&&(r.id==='tv'||r.id==='tv-lowboard')?{...r,z:r.z+.277}:r)
  const T=side?4.81:4.43, Z=side?4.53:4.58
  const island=side?R(3.90,1.99,4.88,3.83):R(3.55,2.14,5.75,3.09)
  const cx=island.x+island.width/2,cz=island.z+island.depth/2
  furniture.push(
    f('study-island-body','cabinet',island.x+.02,island.z+.02,island.x+island.width-.02,island.z+island.depth-.02,.874,{front:side?'west':'north',color:'#9fa99a'}),
    f('study-island-worktop','counter',island.x,island.z,island.x+island.width,island.z+island.depth,.036,{bottom:.874}),
    f('study-island-hob','hob',cx-.29,cz-.225,cx+.29,cz+.225,.018,{bottom:.910}),
    f('dining','table',T,Z,T+1.80,Z+.90,.75),
  )
  for(const a of [.13,.71,1.29]) for(const dir of [-1,1]){
    if(side&&dir===1)continue
    const z=dir<0?Z-.57:Z+1.04
    furniture.push(f('study-chair-'+a+'-'+dir,'chair',T+a,z,T+a+.43,z+.43,.8,{angle:dir===1?Math.PI:0}))
  }
  furniture.push(...(side?[
    f('study-dining-bench','bench',4.73,5.36,6.60,5.982,.87,{angle:Math.PI/2,color:'#afa594'}),
    f('study-wardrobe','cabinet',5.24,9.22,5.72,10.16,2.40,{front:'east',color:'#b9b29f'}),
    f('study-bench','bench',5.24,8.48,5.63,9.20,.46,{front:'east'}),
    f('pantry-shelving-north','bookcase',.37,.37,1.76,.70,2.35,{color:'#e4ddcd'}),
    f('pantry-shelving-west','bookcase',.37,.72,.69,1.84,2.35,{color:'#e4ddcd'}),
    ...base.furniture.filter(r=>['guest-wc','guest-sink','guest-mirror-cabinet'].includes(r.id)).map(r=>({...r,x:r.x+4.892,z:r.z+5.773})),
  ]:[
    f('study-wardrobe','cabinet',6.25,7.73,6.85,8.85,2.40,{front:'west',color:'#b9b29f'}),
    f('study-bench','bench',5.24,9.15,5.61,10.02,.46,{front:'east'}),
  ]))
  return {...base,rooms,walls,furniture}
}

export function familyHallStudy(corner:Floor,v:'B3'|'B4'):Floor {
  const close=v==='B4', base=kitchenIslandStudy(corner,'B1')
  const X=close?4.07:4.57, sideX=5.11, WCend=7.535
  const hall=close?[R(X,6.61,sideX,WCend),R(X,WCend,6.85,10.239)]:[R(X,6.61,6.85,10.239)]
  const wcFloor=R(5.24,6.24,6.85,7.405), wcAll=R(5.24,6.06,6.85,7.405)
  const screen=w('study-hall-screen',X-.13,6.46,X,10.239,'z')
  const divider=w('study-entry-closure',X,6.46,close?sideX:6.85,6.61,'x',[door('study-glass-entry',close?.035:.25,close?.96:1.13,true)])
  const near=close?[
    w('study-wc-n',sideX,5.93,6.85,6.06,'x'),
    w('study-wc-w',sideX,6.06,5.24,WCend,'z'),
    w('study-wc-s',5.24,7.405,6.85,WCend,'x',[door('wc',.74,.81)]),
    w('study-wc-ledge',5.24,6.06,6.85,6.24,'x',[],1.12),
  ]:[]
  const walls=base.walls.filter(r=>!['study-hall-screen','study-entry-closure'].includes(r.id)&&(!close||r.id!=='eg_wc_ledge')).map(r=>{
    if(r.id==='eg_stair_s')return {...r,width:2.534-r.x}
    if(close&&r.id==='eg_wc_e')return {...r,openings:[]}
    if(close&&r.id==='eg_wc_s')return {...r,openings:[{id:'study-tech-north',kind:'passage' as const,start:.47,width:.88,sill:0,height:2.11}]}
    if(close&&r.id==='east')return {...r,openings:[...r.openings,{id:'study-wc-privacy',kind:'window' as const,start:6.31,width:.67,sill:1.64,height:.49,windowLayout:{columns:1 as const,fixed:true}}]}
    return r
  }).concat(screen,divider,...near)
  const holes=[...hall,screen,divider,...near,...(close?[wcAll]:[])]
  const rooms=corner.rooms.map(r=>{
    if(r.id==='entry')return {...r,name:'Diele',parts:hall,tileParts:hall,spawn:[5.84,9.20] as [number,number],note:close?'Winkelgarderobe mit direktem Zugang zum WC; Glastür trennt vom Essbereich.':'Breite Diele mit Stellwand für Garderobe; Glastür zur Wohnzone.'}
    if(r.id==='living'){
      const mask=R(.348,.347,6.85,10.239)
      const carve=[R(.348,.347,1.954,1.897),R(.348,1.897,2.554,2.112),R(.348,2.112,2.399,4.861),R(.348,4.861,2.534,6.29),...holes,...walls.filter(w=>w.id.startsWith('eg_wc')||w.id.startsWith('eg_cleaning')||w.id==='eg_tech_e'||w.id.startsWith('eg_coffee_niche_'))]
      return {...r,parts:subtract(mask,carve),note:'B1-Querinsel. Essplatz in der Mitte, südwestliches Wohnen mit durchgehender Südverglasung.'}
    }
    if(close&&r.id==='wc')return {...r,parts:[wcFloor],tileParts:[wcAll],spawn:[6.05,7.11] as [number,number],note:'Gäste-WC direkt von der Diele; Ostfenster hoch, Sichtschutz im Entwurf. Neue Abwasserführung prüfen.'}
    if(close&&r.id==='tech')return {...r,parts:[...r.parts,R(.348,.347,1.799,1.897)],tileParts:[...r.parts,R(.348,.347,1.799,1.897)],note:'Bestehende Technik unter der Treppe bleibt. Ehemaliges WC als zugeschaltete Technik- und Lagerreserve; Geräte und Wartungswege noch abzustimmen.'}
    return r
  })
  const dz=close?-.05:0
  const furniture=base.furniture.filter(r=>!['study-wardrobe','study-bench'].includes(r.id)&&(!close||(!r.id.startsWith('guest-')&&!(r.id.startsWith('study-chair-')&&!r.id.endsWith('--1')))))
    .map(r=>{
      if(r.id==='tv'||r.id==='tv-lowboard') return {...r,x:X-.13-r.width-(r.id==='tv'?.006:.014),z:r.z+.11}
      if(close&&r.id==='meter-cabinet')return {...r,x:1.715}
      if(r.id==='dining'||r.id.startsWith('study-chair-'))return {...r,x:r.x+(close?.16:0),z:r.z+dz}
      return r
    })
  furniture.push(
    f('study-wardrobe','cabinet',X,6.74,X+.60,8.64,2.40,{front:'east',color:'#b9b29f'}),
    f('study-bench','bench',X,8.74,X+.40,9.85,.45,{front:'east',color:'#b8a684'}),
    f('study-hook-panel','coat-rack',X,8.74,X+.075,9.85,1.21,{front:'east',bottom:.57,color:'#b8a684'}),
  )
  if(close){
    const closet=furniture.find(f=>f.id==='study-wardrobe')!
    closet.z=7.63;closet.depth=2.22
    const bench=furniture.find(f=>f.id==='study-bench')!
    bench.x=5.12;bench.z=9.83;bench.width=1.18;bench.depth=.40;bench.front='north'
    const panel=furniture.find(f=>f.id==='study-hook-panel')!
    panel.x=5.12;panel.z=10.16;panel.width=1.18;panel.depth=.075;panel.front='north'
    furniture.push(
      ...corner.furniture.filter(r=>['guest-wc','guest-sink','guest-mirror-cabinet'].includes(r.id)).map(r=>({...r,x:r.x+4.892,z:r.z+(r.id==='guest-mirror-cabinet'?5.72:5.713)})),
      f('study-dining-bench','bench',4.56,5.34,6.51,5.916,.87,{angle:Math.PI/2,color:'#afa594'}),
      f('study-tech-shelving','bookcase',.37,.38,1.76,.70,2.17,{front:'south',color:'#ddd5c5'}),
      f('study-tech-side-shelf','bookcase',.37,.76,.66,1.63,1.94,{front:'east',color:'#ddd5c5'}),
    )
  }
  return {...base,rooms,walls,furniture}
}

// Furnish the Southeast B plan as drawn on the attached site study:
 // northern dining bench, longitudinal island and east-side kitchen.
export function doubleSiteFloor(corner:Floor):Floor {
  const b=familyHallStudy(corner,'B3')
  b.rooms=b.rooms.map(r=>r.id==='living'?{...r,note:'Variante B mit Essbank im Norden, Ostküche, 2,20 m Längsinsel und Wohnen zum Garten.'}:r)
  b.walls=b.walls.map(q=>{
    if(q.id==='east') return {...q,openings:q.openings.map(o=>o.id==='study-kitchen-east'?{...o,start:3.47,width:2.12}:o)}
    if(q.id==='north') return {...q,openings:q.openings.map(o=>o.id==='study-kitchen-north'?{...o,id:'study-dining-window',sill:.80,height:1.41}:o)}
    return q
  })
  b.furniture=b.furniture.filter(i=>!(/^study-(tall|north-worktop|kitchen|toaster|island|chair)|^dining$/.test(i.id)))
  for(let n=0;n<5;n++)b.furniture.push(f('double-counter-'+n,'cabinet',6.25,3.04+n*.61,6.85,3.65+n*.61,.90,{front:'west',color:'#a7aea0'}))
  b.furniture.push(
    f('double-cold','cabinet',6.23,2.38,6.85,3.04,2.30,{front:'west',color:'#e4ded0'}),
    f('double-worktop','counter',6.23,3.04,6.85,6.09,.037,{bottom:.899}),
    f('double-sink','sink',6.39,4.11,6.74,4.65,.08,{bottom:.93}),
    f('study-island-body','cabinet',4.15,3.23,5.06,5.39,.874,{front:'east',color:'#9fa99a'}),
    f('study-island-worktop','counter',4.13,3.21,5.08,5.41,.036,{bottom:.874}),
    f('study-island-hob','hob',4.38,4.01,4.83,4.59,.018,{bottom:.910}),
    f('dining','table',4.64,.94,6.44,1.84,.75),
    f('study-dining-bench','bench',4.55,.37,6.54,.99,.87,{angle:-Math.PI/2,color:'#afa594'}),
  )
  for(const off of [.13,.71,1.29])b.furniture.push(f('double-chair-'+off,'chair',4.64+off,1.98,5.07+off,2.41,.8,{angle:Math.PI}))
  return b
}

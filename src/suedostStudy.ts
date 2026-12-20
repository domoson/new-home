import type { Floor, Furniture, Opening, Rect, Wall } from './model'

export const study = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('studie')
export const isCornerStudy = study === 'A' || study === 'B' || study === 'B1' || study === 'B2' || study === 'B3' || study === 'B4'
const bounds = (x:number,z:number,X:number,Z:number):Rect => ({x,z,width:X-x,depth:Z-z})
const item = (id:string,kind:Furniture['kind'], x:number,z:number,w:number,d:number,height:number, props:Partial<Furniture>={}):Furniture=>({id,kind,x,z,width:w,depth:d,height,...props})
const windowAt = (id:string,start:number,width:number,sill:number,height:number):Opening=>({id,start,width,sill,height,kind:'window',windowLayout:{columns:1,fixed:true}})
const overlap = (a:Rect,x:number,z:number)=>x>a.x-1e-7&&x<a.x+a.width+1e-7&&z>a.z-1e-7&&z<a.z+a.depth+1e-7
// Tile + wall geometry defines the remaining contiguous oak floor; only merge
// adjoining rectangles of equal width so the floor area stays disjoint.
export const subtract = (a:Rect,holes:Rect[])=>{
  const xs=[...new Set([a.x,a.x+a.width,...holes.flatMap(r=>[r.x,r.x+r.width])])].sort((a,b)=>a-b)
  const zs=[...new Set([a.z,a.z+a.depth,...holes.flatMap(r=>[r.z,r.z+r.depth])])].sort((a,b)=>a-b)
  const out:Rect[]=[]
  for(let j=1;j<zs.length;j++){
    const z=zs[j-1],Z=zs[j];if(Z-z<1.e-6)continue
    for(let i=1;i<xs.length;i++){
      const x=xs[i-1],X=xs[i];if(X-x<1.e-6)continue
      const cx=(x+X)/2,cz=(z+Z)/2
      if(!overlap(a,cx,cz)||holes.some(h=>overlap(h,cx,cz)))continue
      const last=out.at(-1)
      if(last && Math.abs(last.x+last.width-x)<1.e-6 && last.z===z)last.width=X-last.x
      else out.push(bounds(x,z,X,Z))
    }
  }
  const compact:Rect[]=[]
  for(const p of out){
    const same=compact.find(q=>Math.abs(p.x-q.x)<1.e-6 && Math.abs(p.width-q.width)<1.e-6 && Math.abs(q.z+q.depth-p.z)<1.e-6)
    if(same)same.depth=p.z+p.depth-same.z
    else compact.push({...p})
  }
  return compact
}
export function cornerStudy(floor:Floor,variant:'A'|'B'):Floor {
  const B=variant==='B', hallX=B?5.24:5.06, hallStart=B?7.62:6.45, screen=B?5.11:4.93
  const hall=[bounds(hallX,hallStart,6.85,10.239),...(B?[bounds(4.71,6.15,6.85,7.62)]:[])]
  // A includes the open strip upstream of the actual 13 cm screen.
  if(!B) {hall[0]=bounds(5.06,7.70,6.85,10.239);hall.push(bounds(4.93,6.45,6.85,7.70))}
  const sourceExt=(id:string)=>floor.walls.find(w=>w.id===id)!
  const origin=sourceExt('south').x
  const door=sourceExt('east').openings.find(o=>o.id==='entrance')!
  const northWC=sourceExt('north').openings.find(o=>o.id.includes('wc')) ?? windowAt('e02-wc',.30,.62,1.19,1.02)
  const n=windowAt('study-kitchen-north',4.05-origin,1.98,1.19,1.02)
  n.windowLayout={columns:2,fields:[{fixed:false,hinge:'start'},{fixed:true,hinge:'end'}]}
  const eastKitchen=windowAt('study-kitchen-east',1.25,1.73,1.19,1.02)
  const southHall=windowAt('study-entry-high',5.44-origin,1.04,1.62,.60)
  const south:Opening[]=B?[
    {id:'terrace',kind:'door',glazed:true,start:3.135-origin,width:1.975,sill:0,height:2.22,frame:.045},
    windowAt('study-south-fixed',1.16-origin,1.975,0,2.22),southHall,
  ]:[
    sourceExt('south').openings[0],
    {...sourceExt('south').openings[1],width:1.26,windowLayout:{columns:1,fields:[{fixed:false,hinge:'start'}]}},
    southHall,
  ]
  const screenStart=B?7.62:7.70
  const lamella=B?.36:.71
  const screenWall:Wall={id:'study-hall-screen',axis:'z',...bounds(screen,screenStart+lamella,screen+.13,10.239),openings:[]}
  const slatFurn=Array.from({length:Math.round(lamella/.09)},(_,i)=>item('study-slat-'+i,'cabinet',screen+.022,screenStart+i*.09,.086,.041,2.60,{color:'#bf9b75'}))
  const walls=floor.walls.filter(w=>w.id!=='eg_hall_kitchen').map(w=>{
    if(w.id==='east')return {...w,openings:[eastKitchen,{...door,start:8.95,hinge:undefined}]}
    if(w.id==='north')return {...w,openings:[northWC,n]}
    if(w.id==='south')return {...w,openings:south}
    return w
  }).concat(screenWall)
  const wc=floor.rooms.find(r=>r.id==='wc')!,tech=floor.rooms.find(r=>r.id==='tech')!
  const entry=floor.rooms.find(r=>r.id==='entry')!,living=floor.rooms.find(r=>r.id==='living')!
  const parts=subtract(bounds(.348,.347,6.85,10.239),[
    ...hall,bounds(screen,screenStart,screen+.13,10.239),bounds(.348,.347,1.954,1.897),
    bounds(.348,1.897,2.554,2.112),bounds(.348,2.112,2.399,4.861),
    bounds(.348,4.861,3.346,6.29),...walls.filter(w=>w.id.startsWith('eg_wc')||w.id.startsWith('eg_cleaning')),
  ])
  const rooms=[
    wc,tech,{...entry,name:'Längsdiele Südost',parts:hall,tileParts:hall,spawn:[5.87,9.52] as [number,number],
      note:B?'Tiefe Garderobe in der Aufweitung; flache Bank im Längsstreifen.':'Garderobe im Längsstreifen; tiefe Schränke an der Ostwand.'},
    {...living,parts,spawn:[3.28,7.05] as [number,number],note:B?'Nordküche mit Essplatz in der Mitte und 3,95 m Südfront.':'Küche und Essplatz im Norden, 2,35 m Südfront zum Wohnen.'},
  ]
  const furniture=floor.furniture.filter(f=>!(/^(entry-|fridge|kitchen|dishwasher|pantry|peninsula|dining|cookit|bosch|hob|induction|toaster|sodastream|living-plant)/.test(f.id))||f.id==='entry-cleaning-niche')
    .filter(f=>!B||!(/^(sofa|coffee$|tv$|tv-lowboard|tylko-living)/.test(f.id)))
  if(B) {
    for(const f of floor.furniture.filter(f=>['sofa','sofa-east-wing','coffee','tv','tv-lowboard'].includes(f.id))){
      if(f.id==='sofa'||f.id==='sofa-east-wing')furniture.push({...f,x:.46,z:6.52+f.x-.46,width:f.depth,depth:f.width,angle:-Math.PI/2})
      if(f.id==='coffee')furniture.push({...f,x:2.25,z:7.53,width:.61,depth:.80})
      if(f.id==='tv-lowboard')furniture.push({...f,x:4.65,z:8.17,width:f.depth,depth:f.width,front:'west'})
      if(f.id==='tv')furniture.push({...f,x:5.075,z:8.17+(1.786-f.width)/2,width:f.depth,depth:f.width,front:'west'})
    }
  }
  const tX=B?3.74:4.33,tZ=B?3.91:2.20
  furniture.push(...slatFurn)
  furniture.push(item('dining','table',tX,tZ,B?1.8:.9,B?.9:1.8,.75))
  for(let i=0;i<3;i++){
    const along=.13+i*.58
    furniture.push(B?item('study-chair-n'+i,'chair',tX+along,3.34,.43,.43,.80)
      :item('study-chair-w'+i,'chair',3.76,tZ+along,.43,.43,.80,{angle:-Math.PI/2}))
    furniture.push(B?item('study-chair-s'+i,'chair',tX+along,4.95,.43,.43,.80,{angle:Math.PI})
      :item('study-chair-e'+i,'chair',5.37,tZ+along,.43,.43,.80,{angle:Math.PI/2}))
  }
  for(let i=1;i<6;i++)furniture.push(item('study-kitchen-counter-'+i,'cabinet',3.26+i*.595,.347,.595,.60,.90,{front:'south',color:'#a7aea0'}))
  furniture.push(
    item('study-north-worktop','counter',3.855,.347,2.99,.615,.037,{bottom:.899}),
    item('study-toaster','machine',6.42,.51,.28,.20,.21,{bottom:.936}),
    item('study-kitchen-sink','sink',4.90,.47,.54,.35,.08,{bottom:.929}),
    item('study-hob','hob',3.92,.454,.57,.45,.014,{bottom:.936}),
    item('study-tall-north','cabinet',3.26,.347,.595,.60,2.30,{front:'south',color:'#e4ded0'}),
    ...[0,1].map(i=>item('study-tall-'+i,'cabinet',6.24,.963+i*.60,.61,.60,2.30,{front:'west',color:'#e4ded0'})),
    ...[0,1].map(i=>item('study-wardrobe-'+i,'cabinet',B?6.25:6.24,(B?6.22:6.58)+i*(B?.675:.95),B?.60:.61,B?.675:.95,2.38,{front:'west',color:'#b9b29f'})),
    item('study-bench','bench',B?6.49:5.06,B?8.16:9.095,B?.36:.38,B?.61:.84,.46,{front:B?'west':'east'}),
  )
  return {...floor,rooms,walls,furniture}
}

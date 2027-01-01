import {boundaryZ,siteHouseEnvelope,siteHouseRect,siteParcels,polygonArea} from './context'
import {gardenObstacles,type GardenPoint} from './gardenAreas'
import {rectCorners} from './parking'
import {terraceParts,terracePlantBed,terraceStep,outdoorHeatPump} from './terrace'
import type { Rect } from './model'

export type GardenPolygon=GardenPoint[]
export type BedKind='south'|'north'|'herbs'|'berries'|'terrace'
export type GardenBed={id:string;kind:BedKind;points:GardenPolygon;existing?:boolean}
export type GardenPlantKind='grass'|'flower'|'shrub'|'berry'|'herb'
export type GardenPlant={id:string;bed:string;kind:GardenPlantKind;x:number;z:number;width:number;depth:number;height:number;tone:number}
export type GardenElement={id:string;kind:'sandbox'|'tree'|'bench'|'log';rect:Rect;height:number}
export type FamilyGardenPlan={beds:GardenBed[];plants:GardenPlant[];elements:GardenElement[];lawn:Rect|undefined;lawnArea:number}

const signed=(a:GardenPoint,b:GardenPoint,p:GardenPoint)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0])
const edges=(p:GardenPolygon)=>p.map((a,i)=>[a,p[(i+1)%p.length]] as [GardenPoint,GardenPoint])
function pointSegment(p:GardenPoint,a:GardenPoint,b:GardenPoint){
  const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/Math.max(1e-12,dx*dx+dz*dz)))
  return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dz)
}
export function insideGardenPolygon(p:GardenPoint,poly:GardenPolygon){
  if(edges(poly).some(([a,b])=>pointSegment(p,a,b)<1e-8))return true
  let inside=false
  for(const [a,b] of edges(poly))if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])inside=!inside
  return inside
}
function segmentDistance(a:GardenPoint,b:GardenPoint,c:GardenPoint,d:GardenPoint){
  if(signed(a,b,c)*signed(a,b,d)<0&&signed(c,d,a)*signed(c,d,b)<0)return 0
  return Math.min(pointSegment(a,c,d),pointSegment(b,c,d),pointSegment(c,a,b),pointSegment(d,a,b))
}
export function gardenPolygonDistance(a:GardenPolygon,b:GardenPolygon){
  if(!a.length||!b.length)return Infinity
  if(a.some(p=>insideGardenPolygon(p,b))||b.some(p=>insideGardenPolygon(p,a)))return 0
  return Math.min(...edges(a).flatMap(([p,q])=>edges(b).map(([r,s])=>segmentDistance(p,q,r,s))))
}
export function gardenFootprintInside(poly:GardenPolygon,container:GardenPolygon,margin=0){
  // Both our parcel and actual planted bed shapes are simple polygons. Sample
  // each edge, too, so no concave bed/path notch can be bridged by a rectangle.
  if(poly.length<3||container.length<3)return false
  return edges(poly).every(([a,b])=>[a,b,[.5*(a[0]+b[0]),.5*(a[1]+b[1])] as GardenPoint].every(p=>
    insideGardenPolygon(p,container)&&edges(container).every(([c,d])=>pointSegment(p,c,d)>=margin-1e-7)))
}
const rect=(x:number,z:number,width:number,depth:number):Rect=>({x,z,width,depth})
const footprint=(p:GardenPlant)=>rect(p.x-p.width/2,p.z-p.depth/2,p.width,p.depth)
export const plantFootprint=footprint
const bounds=(poly:GardenPolygon)=>({minX:Math.min(...poly.map(p=>p[0])),maxX:Math.max(...poly.map(p=>p[0])),minZ:Math.min(...poly.map(p=>p[1])),maxZ:Math.max(...poly.map(p=>p[1]))})

export function designFamilyGarden():FamilyGardenPlan {
  const plot=siteParcels.east,house=siteHouseEnvelope()
  const obstacles=[...gardenObstacles,rectCorners(house)]
  const clear=(poly:GardenPolygon,d=.14)=>gardenFootprintInside(poly,plot,d)&&obstacles.every(o=>gardenPolygonDistance(poly,o)>=d-1e-7)
  const terraceSouth=Math.max(...terraceParts.map(t=>{const r=siteHouseRect(t);return r.z+r.depth}))
  const fieldNorth=terraceSouth+.17,fieldLeft=.43
  // Maximise an uninterrupted rectangular play surface behind the terrace,
  // west of the existing parking, leaving only a shallow street border.
  // Search against current surveyed parcel, paths, carport and utility pad;
  // never infer from the former house/site plan.
  let lawn:Rect|undefined
  const southernLimit=1.08
  for(let right=fieldLeft+2;right<Math.min(10,bounds(plot).maxX-.3);right+=.10){
    const south=Math.min(boundaryZ(right,2),boundaryZ(fieldLeft,2))-southernLimit
    for(let end=south;end>fieldNorth+2;end-=.10){
      const candidate=rect(fieldLeft,fieldNorth,right-fieldLeft,end-fieldNorth)
      if(!clear(rectCorners(candidate),.14))continue
      if(!lawn||candidate.width*candidate.depth>lawn.width*lawn.depth)lawn=candidate
      break
    }
  }
  const play=lawn?rectCorners(lawn):[]
  const outsidePlay=(p:GardenPolygon,margin=.04)=>!play.length||gardenPolygonDistance(p,play)>=margin
  const beds:GardenBed[]=[],elements:GardenElement[]=[]
  const addBed=(id:string,kind:BedKind,points:GardenPolygon,existing=false)=>{
    if(clear(points,.12)&&outsidePlay(points,.04)){beds.push({id,kind,points,existing});return true}
    return false
  }
  const strip=(xs:number[],side:0|2,outer:number,inner:number[])=>{
    const sign=side===0?1:-1
    return [...xs.map(x=>[x,boundaryZ(x,side)+sign*outer] as GardenPoint),
      ...xs.map((x,i)=>[x,boundaryZ(x,side)+sign*inner[i]] as GardenPoint).reverse()]
  }
  // Low and varied street planting, not a screening hedge: preserve car
  // entry visibility and the largest open play area.
  addBed('south-perennials','south',strip([.48,1.35,2.4,3.8,5.0,6.1,7.05],2,.24,[.72,.82,.87,.79,.80,.72,.69]))
  // Northern refuge behind the house, away from service clearances.
  addBed('north-nature','north',strip([3.10,4.05,5.2,6.4,7.75,8.8,9.45],0,.25,[1.22,1.40,1.48,1.30,1.37,1.12,.88]))
  // Plant OUTSIDE the entrance stepping route. The strip next to the house
  // is the splash zone; do not make a fictitiously wider access path.
  const pathOuter=8.60
  for(const [id,kind,z,depth,width] of [['east-herbs','herbs',3.05,3.05,.72],['east-berries','berries',6.82,3.06,.92]] as const){
    for(let x=pathOuter+.38;x<10.25;x+=.18){
      const cut=.16,pts:GardenPolygon=[[x,z+cut],[x+cut,z],[x+width-cut,z],[x+width,z+cut],[x+width,z+depth-cut],[x+width-cut,z+depth],[x+cut,z+depth],[x,z+depth-cut]]
      if(addBed(id,kind,pts))break
    }
  }
  // Use only the already existing terrace soil band, set in from the splash
  // strip. The real deck/step and their area are not changed.
  const oldBed=siteHouseRect(terracePlantBed)
  const nativeBed=rect(oldBed.x+.37,oldBed.z+.45,oldBed.width-.52,oldBed.depth-.52)
  if(nativeBed.width>.3&&nativeBed.depth>.3)addBed('terrace-perennials','terrace',rectCorners(nativeBed),true)

  const addElement=(id:string,kind:GardenElement['kind'],r:Rect,height:number,margin=.14)=>{
    const p=rectCorners(r)
    if(!clear(p,margin)||!outsidePlay(p,.10)||elements.some(e=>gardenPolygonDistance(p,rectCorners(e.rect))<.12))return false
    elements.push({id,kind,rect:r,height});return true
  }
  // Small seating and tree are north, with a service clearance around the
  // existing heat pump. Nothing tall is allowed in the main play lawn.
  const hp=siteHouseRect(outdoorHeatPump.pad),hpBuffer=rect(hp.x-.65,hp.z-.65,hp.width+1.3,hp.depth+1.3)
  for(const x of [5.45,5.85,4.95]){
    const radius=.92,cZ=boundaryZ(x,0)+1.27,r=rect(x-radius,cZ-radius,radius*2,radius*2)
    if(gardenPolygonDistance(rectCorners(r),rectCorners(hpBuffer))>.10&&addElement('north-tree','tree',r,2.65,.18))break
  }
  for(const x of [6.8,7.45,6.4]){
    const r=rect(x,boundaryZ(x+.65,0)+2.02,1.30,.42)
    if(addElement('north-bench','bench',r,.43,.16))break
  }
  const bench=elements.find(e=>e.kind==='bench')
  if(bench)for(const [dx,dz,size] of [[1.53,.1,.33],[1.68,.64,.27]] as const)addElement('north-log-'+dx,'log',rect(bench.rect.x+dx,bench.rect.z+dz,size,size),.30,.12)
  // Prefer the actual unpaved wedge behind the carport: no fixed object in
  // the lawn, entrance passage, bins or driveway. Omit if the current
  // carport variant lacks the necessary physical clearance.
  const step=siteHouseRect(terraceStep)
  const sandboxX=Math.max(step.x+step.width+.25,house.x+house.width+.3)
  for(const dx of [0,.16,.32])for(const dz of [0,.15,-.15]){
    if(elements.some(e=>e.kind==='sandbox'))break
    addElement('children-sandbox','sandbox',rect(sandboxX+dx,terraceSouth+.04+dz,1.48,1.12),.19,.13)
  }

  // Coherent swathes of drought-tolerant grasses/perennials, herbs and
  // berries. Every mature footprint stays within its own bed; only low
  // plants are used along the street. Seeded jitter for natural variation.
  let seed=90321
  const r=()=>{seed=seed*16807%2147483647;return seed/2147483647}
  const plants:GardenPlant[]=[]
  const style=(kind:BedKind,n:number):GardenPlantKind=>kind==='berries'?(n%3===0?'herb':'berry'):kind==='herbs'?(n%4===0?'flower':'herb'):kind==='north'?(n%3===0?'shrub':n%4===0?'grass':'flower'):kind==='terrace'?(n%4===0?'shrub':n%2===0?'grass':'flower'):n%3===0?'grass':'flower'
  for(const bed of beds){
    const b=bounds(bed.points),stepX=bed.kind==='berries'?.65:.39,stepZ=bed.kind==='berries'?.60:.38
    let n=0
    const columns=Math.max(1,Math.floor((b.maxX-b.minX)/stepX))
    // Sample the actual cross-section of a sloped bed rather than a global
    // rectangular scatter; a narrow herb/berry row remains centred.
    for(let col=0;col<columns;col++){
      const x=b.minX+(col+.5)*(b.maxX-b.minX)/columns
      const cuts=edges(bed.points).flatMap(([a,c])=>(a[0]>x)!==(c[0]>x)?[a[1]+(c[1]-a[1])*(x-a[0])/(c[0]-a[0])]:[]).sort((a,c)=>a-c)
      for(let span=0;span+1<cuts.length;span+=2){
        const low=cuts[span],high=cuts[span+1],rows=Math.max(1,Math.floor((high-low)/stepZ))
        for(let row=0;row<rows;row++){
          const z=low+(row+.5)*(high-low)/rows,kind=style(bed.kind,n++),px=x+(r()-.5)*.045,pz=z+(r()-.5)*.055
          const w=kind==='berry'?.56+r()*.12:kind==='shrub'?.48+r()*.12:.34+r()*.10
          const d=w*(.83+r()*.15),h=kind==='berry'?.62+r()*.19:kind==='shrub'?.46+r()*.23:kind==='grass'?.38+r()*.14:kind==='flower'?.34+r()*.18:.27+r()*.14
          const plant:GardenPlant={id:bed.id+'-'+n,bed:bed.id,kind,x:px,z:pz,width:w,depth:d,height:bed.kind==='south'?Math.min(.52,h):h,tone:Math.floor(r()*5)}
          const poly=rectCorners(footprint(plant))
          if(!gardenFootprintInside(poly,bed.points,.012)||!outsidePlay(poly,.02)||!clear(poly,.12))continue
          if(elements.some(e=>e.kind!=='tree'&&gardenPolygonDistance(poly,rectCorners(e.rect))<.10))continue
          if(plants.some(p=>p.bed===bed.id&&Math.hypot(p.x-px,p.z-pz)<.72*(p.width+w)/2))continue
          plants.push(plant)
        }
      }
    }
  }
  return {beds,plants:plants.slice(0,72),elements,lawn,lawnArea:lawn?polygonArea(rectCorners(lawn)):0}
}

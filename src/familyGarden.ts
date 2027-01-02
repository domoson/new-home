import {boundaryZ,siteHouseEnvelope,siteHouseRect,siteParcels,polygonArea} from './context'
import {gardenObstacles,type GardenPoint} from './gardenAreas'
import {rectCorners,streetPoint,e3DrivewayPolygon} from './parking'
import {terraceParts,terracePlantBed,terraceStep,outdoorHeatPump} from './terrace'
import type { Rect } from './model'
import {umbrella,supportsTerraceShade} from './terraceShade'
import {footballGoalPlacement,type FootballGoalPlacement} from './footballGoal'

export type GardenPolygon=GardenPoint[]
export type BedKind='south'|'north'|'herbs'|'berries'|'terrace'|'border'
export type GardenBed={id:string;kind:BedKind;points:GardenPolygon;existing?:boolean}
export type GardenPlantKind='grass'|'flower'|'shrub'|'berry'|'herb'|'groundcover'|'spike'
export type GardenPlant={id:string;bed:string;kind:GardenPlantKind;x:number;z:number;width:number;depth:number;height:number;tone:number;canopy?:'upright'|'multi-stem'|'loose'}
export type GardenElement={id:string;kind:'sandbox'|'tree'|'bench'|'log';rect:Rect;height:number}
export type GardenScreen={id:string;start:GardenPoint;end:GardenPoint;width:number;height:number;form:'broad'|'upright'|'mound';tone:number;points:GardenPolygon}
export type FamilyGardenPlan={beds:GardenBed[];plants:GardenPlant[];elements:GardenElement[];screens:GardenScreen[];lawn:Rect|undefined;lawnArea:number;footballGoal?:FootballGoalPlacement}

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
  const beds:GardenBed[]=[],elements:GardenElement[]=[],screens:GardenScreen[]=[]
  const addBed=(id:string,kind:BedKind,points:GardenPolygon,existing=false)=>{
    if(clear(points,.12)&&outsidePlay(points,.04)&&beds.every(b=>gardenPolygonDistance(b.points,points)>.03)){beds.push({id,kind,points,existing});return true}
    return false
  }
  const strip=(xs:number[],side:0|2,outer:number,inner:number[])=>{
    const sign=side===0?1:-1
    return [...xs.map(x=>[x,boundaryZ(x,side)+sign*outer] as GardenPoint),
      ...xs.map((x,i)=>[x,boundaryZ(x,side)+sign*inner[i]] as GardenPoint).reverse()]
  }
  // The street side has mixed, broken privacy planting. The bed follows the
  // real preserved lawn, and outer edge the surveyed diagonal frontage.
  // Keep the final metre near the carport clear of tall screening; exact
  // traffic/planting permissions need separate local assessment.
  const southXs=[.25,.60,1.35,2.4,3.8,5.0,6.1,7.05]
  const lawnEnd=lawn?lawn.z+lawn.depth:fieldNorth+2
  const streetBed=strip(southXs,2,.15,southXs.map(x=>Math.max(.60,Math.min(1.70,boundaryZ(x,2)-lawnEnd-.10))))
  if(!addBed('south-perennials','south',streetBed)){
    const fallback=[.48,1.35,2.4,3.8,5.0,6.1,7.05]
    addBed('south-perennials','south',strip(fallback,2,.16,[.91,.96,.96,.93,.95,.94,.88]))
  }
  const southBed=beds.find(b=>b.kind==='south')
  if(southBed){
    // Three deliberately distinct mixed shrub groups, separated by open
    // visual gaps. Do not model a continuous hedge or opaque wall.
    // The highest specimen is central; the driveway shoulder remains open.
    const groups=[
      {id:'south-privacy-west',start:.43,end:1.91,width:.93,height:1.43,form:'broad' as const,tone:0},
      {id:'south-privacy-centre',start:2.30,end:3.77,width:.86,height:1.65,form:'upright' as const,tone:1},
      {id:'south-privacy-east',start:4.20,end:5.91,width:.79,height:1.27,form:'mound' as const,tone:2},
    ]
    for(const g of groups)for(const scale of [1,.90,.80,.70]){
      const width=g.width*scale,n=.17+width*.5
      const points:GardenPolygon=[streetPoint(g.start,n-width*.5),streetPoint(g.end,n-width*.5),streetPoint(g.end,n+width*.5),streetPoint(g.start,n+width*.5)]
      if(!clear(points,.13)||!outsidePlay(points,.05)||gardenPolygonDistance(points,e3DrivewayPolygon)<.80)continue
      if(!gardenFootprintInside(points,southBed.points,0)||screens.some(s=>gardenPolygonDistance(s.points,points)<.25))continue
      screens.push({id:g.id,start:streetPoint(g.start,n),end:streetPoint(g.end,n),width,height:g.height,form:g.form,tone:g.tone,points})
      break
    }
  }
  // Northern refuge behind the house, away from service clearances.
  const northXs=[3.10,4.05,5.2,6.4,7.75,8.8,9.45]
  if(!addBed('north-nature','north',strip(northXs,0,.17,[1.22,1.60,1.85,1.95,1.75,1.46,1.08])))
    addBed('north-nature','north',strip(northXs,0,.17,[1.22,1.40,1.48,1.30,1.37,1.12,.88]))
  // One generous planting band along the eastern boundary, not a row of
  // island beds separated from the border by unusable narrow lawn strips.
  // The actual path/plot clearance limits the variable bed depth; taller
  // shrubs stay near the boundary and herbs/currants form the inner layer.
  const eastX=(z:number)=>{const a=plot[1],b=plot[2];return a[0]+(b[0]-a[0])*(z-a[1])/(b[1]-a[1])}
  for(const [id,lo,hi,widths] of [
    ['east-north-border',-.9,2.77,[1.15,1.42,1.55,1.45]],
    ['east-mid-border',2.93,6.70,[1.85,2.00,1.95,1.85]],
    ['east-south-border',6.86,10.48,[2.10,2.08,1.90,1.70]],
    ['east-sandbox-border',10.64,12.42,[1.05,1.08,.94,.82]],
  ] as const){
    const cuts=[lo,lo+(hi-lo)*.28,lo+(hi-lo)*.62,hi]
    for(const scale of [1,.90,.80,.70,.60,.50]){
      const points:GardenPolygon=[...cuts.map(z=>[eastX(z)-.20,z] as GardenPoint),
        ...cuts.map((z,i)=>[eastX(z)-.20-widths[i]*scale,z] as GardenPoint).reverse()]
      if(addBed(id,'border',points))break
    }
  }
  const oldBed=siteHouseRect(terracePlantBed)
  const nativeBed=rect(oldBed.x+.26,oldBed.z+.30,oldBed.width-.40,oldBed.depth-.37)
  if(nativeBed.width>.3&&nativeBed.depth>.3&&!addBed('terrace-perennials','terrace',rectCorners(nativeBed),true)){
    const fallback=rect(oldBed.x+.37,oldBed.z+.45,oldBed.width-.52,oldBed.depth-.52)
    if(fallback.width>.3&&fallback.depth>.3)addBed('terrace-perennials','terrace',rectCorners(fallback),true)
  }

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
  // berries. Mature footprints stay within the beds; the street screen
  // is the dominant layer, with lower foliage only underneath and at the driveway shoulder.
  let seed=90321
  const r=()=>{seed=seed*16807%2147483647;return seed/2147483647}
  const plants:GardenPlant[]=[]
  const parasolReserve=supportsTerraceShade?rectCorners(siteHouseRect(umbrella.foundation)):[]
  // The border is designed in connected drifts, not one plant every
  // half metre. Larger specimen foliage first, then smaller groundcover
  // fills the gaps. Adjacent mature leaves can overlap within the bed,
  // but roots, circulation and the protected play rectangle remain clear.
  const choose=(kind:BedKind,n:number,row:number):GardenPlantKind=>{
    if(kind==='berries')return n%3===0?'herb':'berry'
    if(kind==='herbs')return n%4===0?'spike':'herb'
    if(kind==='border')return row%2===0?(n%3===0?'grass':'flower'):(n%3===0?'spike':'groundcover')
    if(kind==='north')return row%2===0
      ? (n%4===0?'grass':n%4===1?'shrub':'flower')
      : (n%3===0?'spike':'groundcover')
    if(kind==='terrace')return n%4===0?'shrub':n%4===1?'grass':'flower'
    return n%4===0?'grass':n%4===1?'shrub':'groundcover'
  }
  for(const bed of beds){
    const b=bounds(bed.points)
    const rowPlants:GardenPlant[]=[]
    let n=0
    const put=(x:number,z:number,kind:GardenPlantKind,w:number,h:number,tone:number)=>{
      for(const size of [1,.85,.67]){
        const width=w*size,depth=width*(.87+r()*.12)
        const plant:GardenPlant={id:bed.id+'-'+n,bed:bed.id,kind,x,z,width,depth,height:bed.kind==='south'?Math.min(x>5.95?.58:1.05,h):h,tone}
        const poly=rectCorners(footprint(plant))
        if(parasolReserve.length&&gardenPolygonDistance(poly,parasolReserve)<.02)continue
        if(!gardenFootprintInside(poly,bed.points,.006)||!outsidePlay(poly,.02)||!clear(poly,.12))continue
        if(screens.some(screen=>gardenPolygonDistance(poly,screen.points)<.01))continue
        if(elements.some(e=>e.kind!=='tree'&&gardenPolygonDistance(poly,rectCorners(e.rect))<.10))continue
        const tree=elements.find(e=>e.kind==='tree')
        if(tree&&Math.hypot(x-tree.rect.x-tree.rect.width*.5,z-tree.rect.z-tree.rect.depth*.5)<.22+width*.3)continue
        if(rowPlants.some(p=>Math.hypot(p.x-x,p.z-z)<.64*(p.width+width)/2))continue
        rowPlants.push(plant);plants.push(plant);return true
      }
      return false
    }
    // Mature specimen shrubs close the taller north/east canopy before
    // the lower perennials fill in underneath.
    if(bed.kind==='north'||bed.kind==='border'){
      const north=bed.kind==='north',axis=north?0:1,other=north?1:0
      const start=north?b.minX:b.minZ,end=north?b.maxX:b.maxZ
      const specimenSpacing=north?1.40:bed.id==='east-mid-border'?1.17:1.02
      for(let pos=start+(north?.65:.42);pos<end-.3;pos+=specimenSpacing){
        const cuts=edges(bed.points).flatMap(([a,c])=>(a[axis]>pos)!==(c[axis]>pos)?[a[other]+(c[other]-a[other])*(pos-a[axis])/(c[axis]-a[axis])]:[]).sort((a,c)=>a-c)
        for(let i=0;i+1<cuts.length;i+=2){
          const lo=cuts[i],hi=cuts[i+1],mid=north?lo+(hi-lo)*.46:hi-Math.min(.53,(hi-lo)*.5)
          // The three existing mature specimens opposite the kitchen window
          // hide the adjacent boundary-garage wall from normal standing eye
          // height. Keep the bed, play area and lower herbs exactly as before;
          // vary canopy height, leaf colour and broad crowns, not a hedge.
          const garageSpecimens = [{height:1.88,tone:2,canopy:'loose',depth:.78},{height:2.48,tone:1,canopy:'upright',depth:1.02},{height:2.12,tone:4,canopy:'multi-stem',depth:.90}] as const
          const specimen=bed.id==='east-mid-border'?garageSpecimens[Math.round((pos-start-.42)/specimenSpacing)]:undefined
          const defaultHeight=north?.93+r()*.24:.86+r()*.20,defaultTone=Math.floor(r()*5)
          n++;if(put(north?pos:mid,north?mid:pos,'shrub',Math.min(north?1.10:.87,(hi-lo)*.87),specimen?.height??defaultHeight,specimen?.tone??defaultTone)&&specimen){
            const plant=rowPlants.at(-1)!
            plant.canopy=specimen.canopy
            // Broader crowns follow the garage wall, never the walkway. The
            // tiny increase is contained inside the existing planted bed.
            for(let d=specimen.depth;d>plant.depth;d-=.04){
              const candidate=rectCorners(footprint({...plant,depth:d}))
              if(gardenFootprintInside(candidate,bed.points,.006)&&clear(candidate,.12)&&outsidePlay(candidate,.02)&&
                rowPlants.every(other=>other===plant||gardenPolygonDistance(candidate,rectCorners(footprint(other)))>.035)){
                plant.depth=d;break
              }
            }
          }
        }
      }
    }
    if(bed.kind==='south'){
      // Softer companion shrubs on the inner edge of the hedge, where the
      // sloping lot provides depth. They must not invade the play rectangle.
      for(let x=.80;x<5.7;x+=1.17){
        const z=lawnEnd+.34
        n++;put(x,z,'shrub',.43+r()*.10,.53+r()*.19,Math.floor(r()*5))
      }
    }
    const stepX=bed.kind==='border'?.36:bed.kind==='berries'?.47:.29,stepZ=bed.kind==='border'?.34:bed.kind==='berries'?.46:.28
    const columns=Math.max(1,Math.floor((b.maxX-b.minX)/stepX))
    // Scan the actual polygon cross sections to retain exact sloped borders.
    for(let col=0;col<columns;col++){
      const x=b.minX+(col+.5)*(b.maxX-b.minX)/columns
      const cuts=edges(bed.points).flatMap(([a,c])=>(a[0]>x)!==(c[0]>x)?[a[1]+(c[1]-a[1])*(x-a[0])/(c[0]-a[0])]:[]).sort((a,c)=>a-c)
      for(let span=0;span+1<cuts.length;span+=2){
        const low=cuts[span],high=cuts[span+1],rows=Math.max(1,Math.floor((high-low)/stepZ))
        for(let row=0;row<rows;row++){
          const z=low+(row+.5)*(high-low)/rows,kind=bed.id==='east-south-border'&&x<eastX(z)-.85?(n++%3===0?'herb':'berry'):bed.id==='east-mid-border'&&x<eastX(z)-.90?(n++%3===0?'spike':'herb'):choose(bed.kind,n++,row)
          const w=kind==='berry'?.66+r()*.12:kind==='shrub'?.55+r()*.16:kind==='groundcover'?.37+r()*.08:.40+r()*.13
          const h=kind==='berry'?.73+r()*.25:kind==='shrub'?.56+r()*.30:kind==='grass'?.43+r()*.25:kind==='spike'?.42+r()*.24:kind==='flower'?.35+r()*.21:kind==='groundcover'?.16+r()*.09:.34+r()*.15
          put(x+(r()-.5)*.045,z+(r()-.5)*.045,kind,w,h,bed.kind==='border'?(Math.floor(r()*3)+1):Math.floor(r()*5))
        }
      }
    }
    // Groundcover remains distinctly subordinate to the specimen plants.
    // Fill bare holes with low leaf mats rather than exposing broad soil.
    for(let x=b.minX+.12;x<b.maxX-.08;x+=.21)for(let z=b.minZ+.12;z<b.maxZ-.08;z+=.22){
      if(rowPlants.length>=(bed.kind==='border'?36:55))break
      if(rowPlants.some(p=>Math.hypot(p.x-x,p.z-z)<p.width*.48+.045))continue
      n++;put(x+(r()-.5)*.035,z+(r()-.5)*.035,'groundcover',.27+r()*.04,.12+r()*.07,Math.floor(r()*5))
    }
  }

  const proposedGoal=lawn?footballGoalPlacement(lawn):undefined
  const footballGoal=proposedGoal&&clear(rectCorners(proposedGoal.rect),.12)&&beds.every(b=>gardenPolygonDistance(b.points,rectCorners(proposedGoal.rect))>.04)&&elements.every(e=>gardenPolygonDistance(rectCorners(e.rect),rectCorners(proposedGoal.rect))>.12)?proposedGoal:undefined
  return {footballGoal,beds,plants:plants.length<=275?plants:beds.flatMap(b=>plants.filter(p=>p.bed===b.id).slice(0,Math.ceil(275/beds.length))),elements,screens,lawn,lawnArea:lawn?polygonArea(rectCorners(lawn)):0}
}

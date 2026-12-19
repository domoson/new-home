import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import type { Furniture } from './model'

// Confirmed order dimensions, October 2023. Configuration image: two columns,
// four rows of handled fronts, and one open bottom row. Colour is approximate.
export const entryTylkoId = 'entry-chest'
export const entryTylkoLabel = 'Tylko-Kommode · Dunkelgrau'
export const entryTylkoSize = { width:.86, height:1.23, depth:.40 } as const
export const entryTylkoDetails = '86 × 123 × 40 cm (B × H × T) · 8 Fronten, 2 offene Fächer unten'
export const entryTylkoColor = '#535456'
export const entryTylko: Furniture = { id:entryTylkoId, kind:'cabinet', front:'south',
  x:2.72, z:.355, ...entryTylkoSize }

export function buildEntryTylko(item: Furniture, y: number, materials: T.Material[]) {
  const root = new T.Group()
  root.name = 'Tylko-Kommode-Dunkelgrau'
  root.position.set(item.x,y,item.z)
  const {width:w,depth:d,height:h}=item
  const p=.018, foot=.012, plinth=foot+p
  const paint = (name:string, color:string, roughness:number,metalness=0) => {
    const m=new T.MeshStandardMaterial({name,color,roughness,metalness})
    materials.push(m)
    return m
  }
  const grey=paint('Tylko · dunkelgrau matt',entryTylkoColor,.70)
  const front=paint('Tylko · Fronten', '#5b5c5e',.70)
  const edge=paint('Tylko · abgeglichene graue Kanten','#67686a',.67)
  const interior=paint('Tylko · Innenflächen','#4a4b4d',.82)
  const handle=paint('Tylko · schmale Griffleiste','#424346',.53,.20)
  const black=paint('Tylko · Stellfüße','#28292a',.82)
  const box=(name:string,m:T.Material,x:number,yy:number,z:number,a:number,b:number,c:number,r=0)=>{
    const g=r ? new RoundedBoxGeometry(a,b,c,2,Math.min(r,a/2,b/2,c/2)) : new T.BoxGeometry(a,b,c)
    const o=new T.Mesh(g,m);o.name=name;o.position.set(x+a/2,yy+b/2,z+c/2)
    o.castShadow=true;o.receiveShadow=true;o.userData.furniture=item.id;root.add(o)
    return o
  }
  for(const x of [.009,w/2-.012,w-.033])for(const z of [.018,d-.057])
    box('Tylko Stellfuß',black,x,0,z,.024,foot,.022,.002)
  box('Tylko Bodenplatte',grey,0,foot,0,w,p,d,.0013)
  box('Tylko Deckplatte',grey,0,h-p,0,w,p,d,.002)
  box('Tylko Rückwand',interior,p,plinth,0,w-2*p,h-plinth-p,.014)
  const interiors=h-plinth-p-4*p
  const heights=[.164,.25,.25,.168,.168].map(f=>f*interiors)
  let bottom=plinth
  heights.forEach((head,row)=>{
    for(const x of [0,(w-p)/2,w-p]){
      box('Tylko Wange',grey,x,bottom,0,p,head,d-.004,.001)
      box('Tylko Wangenkante',edge,x,bottom,d-.004,p,head,.004,.001)
    }
    const bay=(w-3*p)/2
    for(const x of [p,2*p+bay]){
      if(!row){
        box('Tylko offenes Fach',interior,x,bottom,.013,bay,head,.003)
        continue
      }
      const inset=.0032
      box('Tylko geschlossene Front',front,x+inset,bottom+inset,d-.024,bay-2*inset,head-2*inset,.019,.0012)
      box('Tylko Griffleiste',handle,x+inset+.012,bottom+head-.018,d-.008,.119,.009,.008,.0018)
    }
    if(row<4){
      box('Tylko Zwischenboden',grey,0,bottom+head,0,w,p,d-.003,.001)
      box('Tylko horizontale Kante',edge,0,bottom+head,d-.003,w,p,.003,.001)
    }
    bottom+=head+p
  })
  return root
}

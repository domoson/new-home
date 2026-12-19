import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import type { Furniture } from './model'

// Bosch MCC9555DWC spec sheet, closed lid: 34.1 × 45.7 × 31.1 cm (W × D × H).
// The catalogue page rounds to 345 × 460 × 310 mm. Open lid: 53.7 cm high.
// https://media3.bosch-home.com/Documents/specsheet/de-AT/MCC9555DWC.pdf
export const cookitSize = { width: .341, depth: .457, height: .311 } as const
export const cookitLabel = 'Bosch Cookit · MCC9555DWC'
export const cookitDetails = '34,1 × 45,7 × 31,1 cm (B × T × H) bei geschlossenem Deckel; offen 53,7 cm hoch'
export const isBoschCookit = (item: Furniture) => item.id === 'bosch-cookit'

export function boschCookit(east: number, north: number, bottom = .92): Furniture {
  return { id: 'bosch-cookit', kind: 'machine', x: east - .07 - cookitSize.depth, z: north,
    width: cookitSize.depth, depth: cookitSize.width, height: cookitSize.height, bottom }
}

export function buildBoschCookit(item: Furniture, y: number, materials: T.Material[]) {
  const root = new T.Group()
  root.name = 'Bosch Cookit MCC9555DWC'
  // Display points west into the kitchen; model +Z points toward the operator.
  root.position.set(item.x + item.width, y, item.z)
  root.rotation.y = -Math.PI / 2
  const mat = (name: string, color: string, roughness: number, metalness = 0) => {
    const m = new T.MeshStandardMaterial({name,color,roughness,metalness})
    materials.push(m)
    return m
  }
  const porcelain = mat('Cookit · weißer Gerätekörper', '#eeeae4', .36)
  const graphite = mat('Cookit · Graphit', '#232528', .56)
  const rubber = mat('Cookit · Gummi', '#171719', .83)
  const steel = mat('Cookit · Edelstahl gebürstet', '#b9bec2', .27, .61)
  const rim = mat('Cookit · Edelstahl poliert', '#d2d7d9', .21, .53)
  const glass = mat('Cookit · Deckel und Display', '#303338', .22, .20)
  const dim = mat('Cookit · Displayfläche', '#11191f', .40)
  const mark = mat('Cookit · weiße Bedienelemente', '#e1e2db', .59)
  const red = mat('Cookit · rote Kontrollleuchte', '#aa211e', .62)
  const mesh = (name: string, g: T.BufferGeometry, m: T.Material, x = 0, yy = 0, z = 0) => {
    const o = new T.Mesh(g,m)
    o.position.set(x,yy,z);o.name = name;o.castShadow = true;o.receiveShadow = true
    o.userData.furniture = item.id;root.add(o);return o
  }
  const box = (name: string, m: T.Material, x: number, yy: number, z: number, w: number, h: number, d: number, r: number) =>
    mesh(name,new RoundedBoxGeometry(w,h,d,3,r),m,x,yy,z)
  const disk = (name: string, m: T.Material, x: number, yy: number, z: number, r: number, h: number) =>
    mesh(name,new T.CylinderGeometry(r,r,h,40),m,x,yy,z)

  // Rounded electronics base, rising toward the top-facing bowl cradle.
  const contour = (xHalf: number, rear: number, front: number, radius: number) =>
    [[.172+xHalf-radius,front-radius,0],[.172-xHalf+radius,front-radius,90],[.172-xHalf+radius,rear+radius,180],[.172+xHalf-radius,rear+radius,270]].flatMap(([x,z,a]) =>
      Array.from({length:9},(_,i) => {
        const angle=(a+i*90/8)*Math.PI/180
        return [x+radius*Math.cos(angle),z+radius*Math.sin(angle)]
      }))
  const loft = (name: string, m:T.Material, lower: number[], upper: number[], yLo: number, frontY: number, rearY: number) => {
    const a=contour(...lower as [number,number,number,number]), b=contour(...upper as [number,number,number,number])
    const positions=[...a.flatMap(([x,z])=>[x,yLo,z]),...b.flatMap(([x,z])=>[x,frontY+(rearY-frontY)*(1-z/cookitSize.depth),z])]
    const n=a.length, idx:number[]=[]
    for (let i=0;i<n;i++){const j=(i+1)%n;idx.push(i,i+n,j,j,i+n,j+n)}
    for(let i=1;i<n-1;i++)idx.push(0,i,i+1,n,n+i+1,n+i)
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setIndex(idx);g.computeVertexNormals()
    return mesh(name,g,m)
  }
  for(const x of [.076,.267])for(const z of [.075,.373])disk('Saugfuß',rubber,x,.010,z,.019,.020)
  loft('Dunkler Gehäusesockel',graphite,[.145,.010,.436,.059],[.168,0,.457,.069],.016,.054,.083)
  loft('Weiße Gehäuseschale',porcelain,[.168,0,.455,.068],[.148,.008,.453,.064],.049,.064,.125)
  const c=.172, z=.170
  disk('Topfaufnahme',graphite,c,.116,z,.127,.039)
  disk('Edelstahlring',rim,c,.135,z,.123,.012)
  const profile=[[0,.141],[.100,.141],[.111,.146],[.118,.164],[.120,.182],[.120,.266],[.122,.275],[.122,.283],[0,.283]]
  mesh('Edelstahltopf · Ø 24 cm',new T.LatheGeometry(profile.map(([r,yy])=>new T.Vector2(r,yy)),64),steel,c,0,z)
  disk('Schwarzer Deckelrand',graphite,c,.276,z,.131,.021)
  disk('Getöntes Sichtfenster',glass,c,.288,z,.113,.008)
  disk('Messbecher · Einfüllöffnung',glass,c,.297,z,.035,.020)
  disk('Messbecher · Rand',graphite,c,.308,z,.039,.006)
  for(const x of [.0275,.3135]){
    box('Topfgriff',graphite,x,.244,z+.008,.055,.022,.091,.010)
    box('Griffansatz',graphite,x<c?.056:.287,.244,z+.008,.025,.018,.052,.006)
  }
  box('Deckelscharnier',graphite,c,.268,.044,.086,.036,.049,.008)
  const panel=box('Angewinkelte schwarze Bedienblende',glass,c,.078,.387,.229,.010,.112,.004)
  panel.rotation.x=.137
  const screen=box('TFT-Touchscreen',dim,c,.083,.383,.119,.003,.067,.0012);screen.rotation.x=.137
  for(const x of [.078,.262]){
    const button=disk('Touchsymbol',mark,x,.084,.377,.006,.0016);button.rotation.x=.137
  }
  disk('Kontrollpunkt',red,.262,.081,.405,.002,.0015)
  return root
}

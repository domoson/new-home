import * as THREE from 'three'
import type {Rect} from './model'

// Nominal VELUX GGU cross-section dimensions, in metres (PK08 and CK04):
// https://contenthub.velux.com/api/public/content/2f7ca-64854-5249f_downloadOriginal?v=6826a3ed
// 942 × 1398 mm outside frame → 763 × 1204 mm sash aperture.
// The nominal clear aperture deductions are 179 mm / 194 mm. These are
// visual model dimensions, not a workshop or structural cut sheet.
export const roofWindowProfile = {
  clearWidthDeduction: .179, clearLengthDeduction: .194,
  liningWidthDeduction: .055, liningLengthDeduction: .059,
  fixedWidthInset: .043, fixedLengthInset: .048,
  sashWidthInset: .047, sashLengthInset: .052,
  bodyBack: .10, bodyFront: -.019,
  sashBack: .05, sashFront: -.019,
  flashingSide: .025, flashingEnd: .035,
  normalOpening: 35 * Math.PI / 180,
} as const

export type RoofWindowMaterials = {
  interior: THREE.Material
  exterior: THREE.Material
  seal: THREE.Material
  glass: THREE.Material
}

function ring(name:string, width:number,length:number, outerX:number,outerY:number,innerX:number,innerY:number,z1:number,z2:number,material:THREE.Material) {
  const shape = new THREE.Shape()
  const corners=(x0:number,y0:number,x1:number,y1:number)=>[new THREE.Vector2(x0,y0),new THREE.Vector2(x1,y0),new THREE.Vector2(x1,y1),new THREE.Vector2(x0,y1)]
  const o=corners(outerX,-length/2+outerY,width-outerX,length/2-outerY)
  shape.moveTo(o[0].x,o[0].y);for(const v of o.slice(1))shape.lineTo(v.x,v.y);shape.closePath()
  const hole=new THREE.Path()
  const i=corners(innerX,-length/2+innerY,width-innerX,length/2-innerY).reverse()
  hole.moveTo(i[0].x,i[0].y);for(const v of i.slice(1))hole.lineTo(v.x,v.y);hole.closePath()
  shape.holes.push(hole)
  const geometry=new THREE.ExtrudeGeometry(shape,{depth:z2-z1,bevelEnabled:false,steps:1})
  geometry.translate(0,0,z1)
  const mesh=new THREE.Mesh(geometry,material)
  mesh.name=name;mesh.castShadow=true;mesh.receiveShadow=true
  return mesh
}

function box(name:string,x:number,y:number,z:number,width:number,length:number,depth:number,material:THREE.Material) {
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(width,length,depth),material)
  mesh.name=name;mesh.position.set(x,y,z);mesh.castShadow=true;mesh.receiveShadow=true
  return mesh
}

/** Independent fixed Blendrahmen and centre-pivot glazed Flügel.
 * Local +z faces the room, local y lies along the pitch. The head (= ridge
 * side) swings inwards, foot swings outwards; glazing and grip move together.
 */
export function createRoofWindowAssembly(id:string,width:number,length:number,southSlope:boolean,materials:RoofWindowMaterials) {
  const p=roofWindowProfile, {interior,exterior,seal,glass}=materials
  const fixed=new THREE.Group(),pivot=new THREE.Group()
  fixed.name=id+'-fixed-frame';pivot.name=id
  const glassWidth=width-p.clearWidthDeduction,glassLength=length-p.clearLengthDeduction
  // Fixed inner polyurethane face; the narrow aluminum cap and underlapping
  // EPDM seal are separate planes. No unfilled light slit at the sash joint.
  fixed.add(
    ring(id+'-fixed-polyurethane',width,length,0,0,p.fixedWidthInset,p.fixedLengthInset,p.bodyFront,p.bodyBack,interior),
    ring(id+'-fixed-aluminium',width,length,0,0,p.fixedWidthInset,p.fixedLengthInset,-.032,p.bodyFront,exterior),
    ring(id+'-flashing',width,length,-p.flashingSide,-p.flashingEnd,.006,.006,-.012,-.004,exterior),
    ring(id+'-compression-seal',width,length,p.fixedWidthInset-.002,p.fixedLengthInset-.002,p.sashWidthInset+.001,p.sashLengthInset+.001,.026,.032,seal),
  )
  // Sash aperture is the effective daylight aperture per manufacturer,
  // rather than the old fictitious 5 cm border. Cap and glass seat interlock.
  pivot.add(
    ring(id+'-sash-polyurethane',width,length,p.sashWidthInset,p.sashLengthInset,p.clearWidthDeduction/2,p.clearLengthDeduction/2,p.sashFront,p.sashBack,interior),
    ring(id+'-sash-aluminium',width,length,p.sashWidthInset,p.sashLengthInset,p.clearWidthDeduction/2,p.clearLengthDeduction/2,-.032,p.sashFront,exterior),
  )
  const pane=box(id+'-glass',width/2,0,-.004,glassWidth,glassLength,.028,glass)
  pane.castShadow=false;pane.receiveShadow=false;pane.userData.glazing=true
  pivot.add(pane)
  const upper=southSlope?-1:1
  // Upper grip/ventilation flap, inside only; follows the moving sash.
  pivot.add(
    box(id+'-vent-seam',width/2,upper*(length/2-.077),.0505,Math.max(.15,glassWidth*.91),.010,.001,seal),
    box(id+'-upper-grip',width/2,upper*(length/2-.079),.068,Math.max(.15,glassWidth*.90),.025,.032,interior),
  )
  const size=new THREE.Vector3(width-2*p.sashWidthInset,length-2*p.sashLengthInset,.115)
  return {fixed,pivot,pane,size,center:new THREE.Vector3(width/2,0,.020),direction:southSlope?1:-1}
}

// Separate the outer skin opening and inside lining cross-section. The head
// reveal is splayed toward the ridge (near horizontal); the bottom remains
// vertical. That permits the inward-swinging upper sash to clear the core
// instead of cutting through the thick insulated roof. The roof skin and PV
// footprints stay exactly the same.
export type CoreSlice={x:number,width:number,outerNorth:number,outerSouth:number,innerNorth:number,innerSouth:number}
export function roofCoreSlices(outline:Rect,windows:readonly Rect[],ridge:number,splay:number):CoreSlice[] {
  const xEnd=outline.x+outline.width,zEnd=outline.z+outline.depth
  const xCuts=[...new Set([outline.x,xEnd,...windows.flatMap(w=>[Math.max(outline.x,w.x),Math.min(xEnd,w.x+w.width)])])].sort((a,b)=>a-b)
  const slices:CoreSlice[]=[]
  for(let i=0;i<xCuts.length-1;i++){
    const x=xCuts[i],width=xCuts[i+1]-x,center=x+width/2
    if(width<=1e-8)continue
    for(const north of [true,false]){
      const lo=north?outline.z:ridge,hi=north?ridge:zEnd
      const holes=windows.filter(w=>center>w.x&&center<w.x+w.width&&w.z>=lo-1e-8&&w.z+w.depth<=hi+1e-8).sort((a,b)=>a.z-b.z)
      const inner=holes.map((w,index)=>{
        const start=w.z,end=w.z+w.depth
        // Never eat the ridge/another reveal; leave a real continuous header.
        const space=north?(holes[index+1]?.z??hi)-end:start-(index?holes[index-1].z+holes[index-1].depth:lo)
        const extra=Math.max(0,Math.min(splay,space-.10))
        return {start:north?start:start-extra,end:north?end+extra:end}
      })
      let a=lo,ia=lo
      for(let j=0;j<=holes.length;j++){
        const b=holes[j]?.z??hi,ib=inner[j]?.start??hi
        if(b>a+1e-8&&ib>ia+1e-8)slices.push({x,width,outerNorth:a,outerSouth:b,innerNorth:ia,innerSouth:ib})
        if(j<holes.length){a=holes[j].z+holes[j].depth;ia=inner[j].end}
      }
    }
  }
  return slices
}


// Slice caps are useful for collision prisms, but a cap wholly buried
// inside its neighbour is not a visible roof surface. The two opposing
// coplanar caps created around the DFF stripes and at the ridge can flash
// at a shared raster edge even though the solid roof has no actual gap.
// Only remove a whole face when the adjacent solid contains it; partially
// exposed DFF side reveals must stay. The cross-section has straight
// bounds in slope-normal thickness, so containment at both (inner/outer)
// ends proves containment throughout the span.
export function buriedRoofCoreFaces(part:CoreSlice,slices:readonly CoreSlice[],ridge:number):number[] {
  const close=(a:number,b:number)=>Math.abs(a-b)<1e-8
  const contains=(a:CoreSlice,b:CoreSlice)=>a.outerNorth<=b.outerNorth+1e-8
    &&a.outerSouth>=b.outerSouth-1e-8&&a.innerNorth<=b.innerNorth+1e-8&&a.innerSouth>=b.innerSouth-1e-8
  const sameSpan=(a:CoreSlice)=>close(a.x,part.x)&&close(a.width,part.width)
  const neighbours=slices.filter(other=>other!==part)
  const faces:number[]=[]
  if(close(part.outerNorth,ridge)&&close(part.innerNorth,ridge)&&neighbours.some(other=>sameSpan(other)&&close(other.outerSouth,ridge)&&close(other.innerSouth,ridge)))faces.push(2)
  if(close(part.outerSouth,ridge)&&close(part.innerSouth,ridge)&&neighbours.some(other=>sameSpan(other)&&close(other.outerNorth,ridge)&&close(other.innerNorth,ridge)))faces.push(3)
  if(neighbours.some(other=>close(other.x+other.width,part.x)&&contains(other,part)))faces.push(4)
  if(neighbours.some(other=>close(other.x,part.x+part.width)&&contains(other,part)))faces.push(5)
  return faces
}

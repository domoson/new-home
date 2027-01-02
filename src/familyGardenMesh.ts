import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { construction } from './model'
import {siteParcels,siteHouseEnvelope} from './context'
import { createContextTree } from './contextTree'
import { createShrub, createLeafLobe, seededRandom, foliageFinish } from './outdoorFoliage'
import { metricUV } from './outdoorSurfaces'
import { designFamilyGarden, type FamilyGardenPlan, type GardenPlant } from './familyGarden'

type MaterialFactory=(color:string,map?:THREE.Texture)=>THREE.MeshStandardMaterial
const v=(x:number,y:number,z:number)=>new THREE.Vector3(x,y,z)
let cached:FamilyGardenPlan|undefined
export const currentFamilyGardenPlan=()=>cached??=designFamilyGarden()

// Small real 3D leaves and tapering blades; no alpha cards/billboards. Use
// one reusable low-polygon clump per variety, bounded per-instance colour,
// scale and yaw. All clumps stay inside their actual planning envelopes.
class GardenGeometry {
  positions:number[]=[];colors:number[]=[]
  tri(a:THREE.Vector3,b:THREE.Vector3,c:THREE.Vector3,color:THREE.Color,shade=1){
    this.positions.push(...a.toArray(),...b.toArray(),...c.toArray())
    const tint=color.clone().multiplyScalar(shade)
    for(let i=0;i<3;i++)this.colors.push(tint.r,tint.g,tint.b)
  }
  finish(){
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(this.positions,3));g.setAttribute('color',new THREE.Float32BufferAttribute(this.colors,3))
    g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();return g
  }
}
function blade(g:GardenGeometry,angle:number,h:number,reach:number,width:number,color:THREE.Color,baseX=0,baseZ=0){
  const dir=v(Math.cos(angle),0,Math.sin(angle)),cross=v(-dir.z,0,dir.x),points:THREE.Vector3[][]=[]
  for(let i=0;i<4;i++){const t=i/3,p=v(baseX,0,baseZ).addScaledVector(dir,reach*t*t);p.y=h*t
    const w=width*(1-t)*(.7+.3*Math.sin(Math.PI*t));points.push([p.clone().addScaledVector(cross,-w/2),p.clone().addScaledVector(cross,w/2)])}
  for(let i=0;i<3;i++){const [a,b]=points[i],[c,d]=points[i+1];g.tri(a,b,c,color,.76+.07*i);g.tri(b,d,c,color,.94+.04*i)}
}
function leaflet(g:GardenGeometry,center:THREE.Vector3,angle:number,length:number,width:number,color:THREE.Color){
  const axis=v(Math.cos(angle),.28,Math.sin(angle)).normalize(),across=v(-Math.sin(angle),0,Math.cos(angle))
  const a=center.clone().addScaledVector(axis,-length*.5),b=center.clone().addScaledVector(axis,length*.5)
  const point=(along:number,side:number)=>center.clone().addScaledVector(axis,length*along).addScaledVector(across,width*side)
  const rim=[a,point(-.19,.46),point(.17,.48),b,point(.19,-.45),point(-.18,-.46)]
  const ridge=center.clone().add(v(0,width*.16,0))
  for(let i=0;i<rim.length;i++)g.tri(rim[i],rim[(i+1)%rim.length],ridge,color,[.84,.93,1,.93,.87,.79][i])
}
function blossom(g:GardenGeometry,center:THREE.Vector3,radius:number,color:THREE.Color,r:()=>number){
  // Tiny irregular flower clusters in muted cream, lilac and brick-red,
  // with a raised heart that reads as actual form instead of a colour dot.
  const heart=center.clone().add(v(0,radius*.14,0)),petals=5
  for(let i=0;i<petals;i++){const angle=i*Math.PI*2/petals+r()*.12,a=v(Math.cos(angle),0,Math.sin(angle)),b=v(-a.z,0,a.x)
    const tip=center.clone().addScaledVector(a,radius).add(v(0,radius*.24,0))
    const left=center.clone().addScaledVector(a,radius*.57).addScaledVector(b,radius*.32),right=center.clone().addScaledVector(a,radius*.57).addScaledVector(b,-radius*.32)
    g.tri(heart,left,tip,color,.86+r()*.14);g.tri(heart,tip,right,color,.96+r()*.08)
  }
}
const leaves=['#516e37','#47623d','#7d9255','#627945','#668a53']
const flowers=['#eeeed1','#8a78b4','#ae86bb','#dfcc98','#c58474']
function plantGeometry(kind:GardenPlant['kind'],tone:number){
  const g=new GardenGeometry(),r=seededRandom(21677+tone*853+kind.length),leaf=new THREE.Color(leaves[tone%leaves.length])
  if(kind==='groundcover'){
    // Five dense leaf rosettes overlap as a mat, distinct low silhouette.
    for(let i=0;i<38;i++){
      const a=i*2.399963+r()*.4,rad=.08+.32*Math.sqrt(r()),h=.16+.62*r()
      leaflet(g,v(Math.cos(a)*rad,h,Math.sin(a)*rad),a,.28+r()*.12,.16+r()*.09,leaf.clone().lerp(new THREE.Color('#a1b77a'),r()*.22))
    }
    for(let i=0;i<10;i++){
      const a=i*2.399963,rad=.15+.25*r()
      leaflet(g,v(Math.cos(a)*rad,.18,Math.sin(a)*rad),a,.36,.25,leaf.clone().multiplyScalar(.62))
    }
  }else if(kind==='grass'){
    for(let i=0;i<45;i++){const angle=i*2.399963+r()*.23,h=.30+r()*.66,reach=.20+r()*.28
      const base=.03+r()*.07
      blade(g,angle,h,reach,.045+r()*.035,leaf.clone().lerp(new THREE.Color('#a9a77c'),r()*.24),Math.cos(angle)*base,Math.sin(angle)*base)}
    // A few restrained straw seedheads, not giant opaque spheres.
    for(let i=0;i<8;i++){const angle=i*2.4+r()*.18,reach=.16+r()*.17,h=.82+r()*.15
      blade(g,angle,h,reach,.014,new THREE.Color('#8a9665'))
      const p=v(Math.cos(angle)*reach,h,Math.sin(angle)*reach)
      for(let j=0;j<4;j++)leaflet(g,p.clone().add(v(0,-j*.028,0)),angle+j*.8,.065,.028,new THREE.Color('#c1ae83'))
    }
  }else{
    // Shadowed foliage core beneath the folded leaves; its irregular
    // envelope prevents see-through stick plants at normal walking distance.
    const rings=[.14,.28,.37,.45],levels=[.22,.34,.30,.15]
    for(let i=0;i<rings.length-1;i++)for(let j=0;j<12;j++){
      const point=(k:number,t:number)=>{const a=t*Math.PI/6,rad=rings[k]*(.94+.08*Math.sin(t*2.7+k));return v(Math.cos(a)*rad,levels[k]+.025*Math.cos(t*1.7+k),Math.sin(a)*rad)}
      const a=point(i,j),b=point(i,j+1),c=point(i+1,j),d=point(i+1,j+1)
      const core=leaf.clone().lerp(new THREE.Color('#3f553b'),.29)
      g.tri(a,b,c,core,.75+r()*.24);g.tri(b,d,c,core,.8+r()*.20)
    }
    for(let j=0;j<12;j++){
      const a=j*Math.PI/6,b=(j+1)*Math.PI/6
      g.tri(v(0,.35,0),v(Math.cos(a)*.14,.22,Math.sin(a)*.14),v(Math.cos(b)*.14,.22,Math.sin(b)*.14),leaf,.84)
    }
    const leafCount=kind==='herb'?75:64
    for(let i=0;i<leafCount;i++){
      const a=i*2.399963+r()*.6,layer=r(),radius=.08+(.35-.15*layer)*Math.sqrt(r())
      const y=.10+layer*(kind==='herb'?.58:.42)
      const tint=leaf.clone().lerp(new THREE.Color(layer>.6?'#9ca775':'#425d3e'),r()*.20)
      leaflet(g,v(Math.cos(a)*radius,y,Math.sin(a)*radius),a,.24+r()*.10,.11+r()*.075,tint)
    }
    const stems=kind==='herb'?7:kind==='spike'?11:10
    for(let i=0;i<stems;i++){
      const a=i*2.399963+r()*.4,reach=.12+r()*.24,h=kind==='herb'?.53+r()*.40:.65+r()*.30
      blade(g,a,h,reach,.012,new THREE.Color('#718556'))
      const bloom=v(Math.cos(a)*reach,h,Math.sin(a)*reach)
      if(kind==='spike'){
        // Fine vertical lavender/salvia-like floral whorls on stems.
        const color=new THREE.Color(flowers[(tone%2)+1])
        for(let j=0;j<5;j++){
          const p=bloom.clone().add(v(0,-j*.047,0))
          for(let k=0;k<3;k++){
            const angle=k*2.094+j*.55
            leaflet(g,p.clone().add(v(Math.cos(angle)*.025,0,Math.sin(angle)*.025)),angle,.09*(1-j*.07),.045,color)
          }
        }
      }else if(kind==='flower'||i%2===0){
        const color=new THREE.Color(flowers[(tone+i%2)%flowers.length])
        for(let j=0;j<2;j++){const theta=j*2.399963
          blossom(g,bloom.clone().add(v(Math.cos(theta)*.035,-j*.012,Math.sin(theta)*.035)),.060+r()*.027,color,r)}
      }else leaflet(g,bloom,a,.10,.045,leaf)
    }
  }
  const geo=g.finish(),p=geo.attributes.position
  // Normalized tight planting envelope, prevent modeled leaves/flower heads
  // from protruding into the walkway or protected lawn at mature size.
  for(let i=0;i<p.count;i++)p.setXYZ(i,THREE.MathUtils.clamp(p.getX(i),-.49,.49),THREE.MathUtils.clamp(p.getY(i),0,1),THREE.MathUtils.clamp(p.getZ(i),-.49,.49))
  geo.computeVertexNormals();geo.computeBoundingBox();geo.computeBoundingSphere();return geo
}
function organicTexture(name:string,sand=false){
  const size=256,canvas=document.createElement('canvas');canvas.width=canvas.height=size
  const ctx=canvas.getContext('2d')!,data=ctx.createImageData(size,size),r=seededRandom(sand?899:8781)
  for(let i=0;i<size*size;i++){const v=(r()-.5)*(sand?27:37),warm=r()*6,k=i*4
    data.data[k]=(sand?181:101)+v+warm;data.data[k+1]=(sand?162:84)+v;data.data[k+2]=(sand?125:65)+v;data.data[k+3]=255}
  ctx.putImageData(data,0,0)
  if(!sand)for(let i=0;i<1250;i++){
    const x=r()*size,z=r()*size,len=2+r()*12,w=1+r()*3
    ctx.fillStyle=['#7b664d','#8c7557','#695642','#8e7d61','#574733'][Math.floor(r()*5)]
    ctx.beginPath();ctx.ellipse(x,z,len,w,r()*Math.PI,0,Math.PI*2);ctx.fill()
  }
  const t=new THREE.CanvasTexture(canvas);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=4;t.name=name;return t
}

function familyTurfTexture(){
  // Entirely original seamless procedural albedo: 0.9 m square, 1.76 mm/px.
  // Layer overlapping grass blades instead of blurry metre-scale blotches.
  // Each blade is 2–5 mm wide and ~15–46 mm long in the projected texture.
  const size=512,canvas=document.createElement('canvas');canvas.width=canvas.height=size
  const ctx=canvas.getContext('2d')!,data=ctx.createImageData(size,size),r=seededRandom(91451)
  for(let z=0;z<size;z++)for(let x=0;x<size;x++){
    const a=2*Math.PI*x/size,b=2*Math.PI*z/size
    const dry=(Math.sin(a*2+b)+Math.sin(a-b*3)*.65+Math.cos(a*4+b*2)*.3+2)/4
    const noise=(r()-.5)*18,k=(z*size+x)*4
    data.data[k]=50+dry*14+noise;data.data[k+1]=70+dry*16+noise;data.data[k+2]=32+dry*9+noise;data.data[k+3]=255
  }
  ctx.putImageData(data,0,0)
  const palette=['#506d2d','#66843e','#789343','#688743','#90a552','#3c5a2c','#57753c','#adc17a','#7f925a','#98a45d','#526a36','#7d8a43','#b3ad68']
  for(let i=0;i<21000;i++){
    const x=r()*size,z=r()*size,angle=r()*Math.PI*2,len=8+r()*18,width=.65+r()*1.25
    const dx=Math.cos(angle)*len,dz=Math.sin(angle)*len
    const curve=(r()-.5)*len*.6,px=-Math.sin(angle)*curve,pz=Math.cos(angle)*curve
    // Tiny dark base followed by an opaque taper, variation in blade colour
    // and highlight; seamless wrapping at all four edges.
    const color=palette[Math.floor(r()*palette.length)]
    const xs=[0],zs=[0];if(x+dx+px<0||x<3)xs.push(size);if(x+dx+px>size||x>size-3)xs.push(-size)
    if(z+dz+pz<0||z<3)zs.push(size);if(z+dz+pz>size||z>size-3)zs.push(-size)
    for(const ox of xs)for(const oz of zs){
      const bx=x+ox,bz=z+oz,nx=-Math.sin(angle)*width,nz=Math.cos(angle)*width
      ctx.fillStyle=color;ctx.beginPath()
      ctx.moveTo(bx+nx,bz+nz);ctx.quadraticCurveTo(bx+dx*.53+px+nx*.65,bz+dz*.53+pz+nz*.65,bx+dx,bz+dz)
      ctx.quadraticCurveTo(bx+dx*.45+px-nx*.62,bz+dz*.45+pz-nz*.62,bx-nx,bz-nz);ctx.closePath();ctx.fill()
      if(i%4===0){
        ctx.strokeStyle='#c2cf8440';ctx.lineWidth=.55;ctx.beginPath();ctx.moveTo(bx,bz);ctx.quadraticCurveTo(bx+dx*.5+px,bz+dz*.5+pz,bx+dx,bz+dz);ctx.stroke()
      }
    }
  }
  const t=new THREE.CanvasTexture(canvas);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;t.name='family-garden-turf';return t
}

function turfMeshGeometry(shape:THREE.Shape,y:number){
  const source=new THREE.ShapeGeometry(shape);source.rotateX(Math.PI/2);source.translate(0,y,0)
  const p=source.attributes.position,index=source.index,triangles:number[]=[],colors:number[]=[]
  const colorAt=(x:number,z:number)=>{
    const shade=.90+.076*Math.sin(x*1.72+z*.91)+.035*Math.sin(x*3.4-z*2.7)+.022*Math.cos(x*.74-z*1.05)
    const dryness=.5+.3*Math.sin(x*.71+z*1.19)+.2*Math.cos(x*1.88-z*.95)
    return [shade*(.94+.07*dryness),shade*(.98-.015*dryness),shade*(.93+.055*dryness)]
  }
  const split=(a:THREE.Vector3,b:THREE.Vector3,c:THREE.Vector3,depth=0)=>{
    const ab=a.distanceToSquared(b),bc=b.distanceToSquared(c),ca=c.distanceToSquared(a)
    if(Math.max(ab,bc,ca)<1.9||depth>=14){
      for(const q of [a,b,c]){triangles.push(q.x,q.y,q.z);colors.push(...colorAt(q.x,q.z))}return
    }
    if(ab>=bc&&ab>=ca){const m=a.clone().lerp(b,.5);split(a,m,c,depth+1);split(m,b,c,depth+1)}
    else if(bc>=ca){const m=b.clone().lerp(c,.5);split(a,b,m,depth+1);split(a,m,c,depth+1)}
    else{const m=c.clone().lerp(a,.5);split(a,b,m,depth+1);split(m,b,c,depth+1)}
  }
  for(let i=0;i<(index?.count??p.count);i+=3){
    const read=(k:number)=>new THREE.Vector3().fromBufferAttribute(p,index?.getX(i+k)??i+k)
    split(read(0),read(1),read(2))
  }
  source.dispose();const g=new THREE.BufferGeometry()
  g.setAttribute('position',new THREE.Float32BufferAttribute(triangles,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.computeVertexNormals();return g
}

// Small rounded subcanopies with real folded leaves replace the old
// exposed, faceted shrub cores. The unit growing envelope is still exact.
function matureShrubGeometry(seed:number,form:'broad'|'upright'|'mound'='mound',detail=8){
  const r=seededRandom(seed),parts:THREE.BufferGeometry[]=[]
  for(let i=0;i<detail;i++){
    const a=i*2.399963,high=i===0||i===8||i===9
    const reach=high?.025+r()*.10:form==='upright'?.11+r()*.12:.19+r()*.10
    const y=high?(i===0?.78:.62+r()*.17):form==='broad'?.33+r()*.24:.32+r()*.25
    const lobe=createLeafLobe(seed+i*77,detail>8?44:38)
    const sx=(form==='upright'?.18:.22)+r()*.07,sy=(form==='upright'?.24:.21)+r()*.08,sz=.22+r()*.07
    lobe.scale(sx,sy,sz);lobe.translate(Math.cos(a)*reach,y,Math.sin(a)*reach)
    const p=lobe.attributes.position
    for(let n=0;n<p.count;n++)p.setXYZ(n,THREE.MathUtils.clamp(p.getX(n),-.49,.49),THREE.MathUtils.clamp(p.getY(n),0,1),THREE.MathUtils.clamp(p.getZ(n),-.49,.49))
    parts.push(lobe)
  }
  const result=mergeGeometries(parts)!;parts.forEach(p=>p.dispose());result.computeBoundingBox();result.computeBoundingSphere();return result
}

// Mature screen specimen: overlapping rounded inner leaf canopies
// rather than sparse vertical tufts. The large central leaf mass is organic
// and rounded (not a box), while smaller offset crowns distinguish forms.
function densePrivacyShrubGeometry(seed:number,form:'broad'|'upright'|'mound'){
  const r=seededRandom(seed),parts:THREE.BufferGeometry[]=[]
  const upright=form==='upright',broad=form==='broad'
  const add=(cx:number,y:number,cz:number,sx:number,sy:number,sz:number,i:number)=>{
    const lobe=createLeafLobe(seed+i*533,52)
    lobe.scale(sx,sy,sz);lobe.translate(cx,y,cz)
    const p=lobe.attributes.position
    for(let n=0;n<p.count;n++)p.setXYZ(n,THREE.MathUtils.clamp(p.getX(n),-.49,.49),THREE.MathUtils.clamp(p.getY(n),0,1),THREE.MathUtils.clamp(p.getZ(n),-.49,.49))
    parts.push(lobe)
  }
  add(0,.47,0,.39,.39,.43,0)
  add(.015,upright?.78:.72,-.03,upright?.27:.38,.28,upright?.28:.37,1)
  for(let i=0;i<8;i++){
    const a=i*2.399963,reach=.16+r()*.09,y=(i%2===0?.34:.53)+r()*.12
    add(Math.cos(a)*reach,y,Math.sin(a)*reach,.24+r()*.08,.22+r()*.09,(broad?.28:.23)+r()*.09,i+2)
  }
  const result=mergeGeometries(parts)!;parts.forEach(p=>p.dispose());result.computeBoundingBox();result.computeBoundingSphere();return result
}

// Taller garage-side specimens have an actual multilobed upright canopy.
// Build foliage in metres, not by stretching the ordinary mounded shrub:
// individual leaf dimensions stay the same as the low companions.
function garageSpecimenGeometry(p:GardenPlant){
  const r=seededRandom(44201+p.tone*853),parts:THREE.BufferGeometry[]=[]
  const w=p.width,d=p.depth,h=p.height,seed=p.tone*477+42144
  const start=p.canopy==='loose'?.29:.20,levels=Math.ceil((h-start-.18)/.29)
  const add=(x:number,y:number,z:number,sx:number,sy:number,sz:number,i:number)=>{
    const lobe=createLeafLobe(seed+i*443,48)
    lobe.scale(sx,sy,sz);lobe.translate(x,y,z)
    const a=lobe.attributes.position
    for(let n=0;n<a.count;n++)a.setXYZ(n,THREE.MathUtils.clamp(a.getX(n),-w*.49,w*.49),THREE.MathUtils.clamp(a.getY(n),0,h),THREE.MathUtils.clamp(a.getZ(n),-d*.49,d*.49))
    parts.push(lobe)
  }
  for(let i=0;i<levels;i++){
    const t=i/Math.max(1,levels-1),y=THREE.MathUtils.lerp(start,h-.20,t)
    const taper=1-.32*Math.pow(t,3),angle=i*2.399963+r()*.4
    const radius=p.canopy==='upright'?.06:p.canopy==='loose'?.17:.12
    const a=Math.sin(angle)*radius*w,b=Math.cos(angle)*radius*d
    add(a,y,b,w*(.45+.04*r())*taper,.26+.035*r(),Math.min(.33,d*.47)*taper,i*3)
    if(i>0&&i<levels-1){
      // Alternating side crowns take advantage of the elongated footprint,
      // as the branching of naturally tall shrubs does, rather than
      // stretching leaves or producing a single rigid column.
      const offset=d*(p.canopy==='upright'?.20:.23)*(i%2===0?1:-1)*taper
      add(-a*.5,y-.03,offset,w*.43,.24,Math.min(.30,d*.30)*taper,i*3+1)
      if(i%2===0||p.canopy!=='loose')
        add(a*.5,y+.08,-offset*.9,w*.38,.21,Math.min(.27,d*.29)*taper,i*3+2)
    }
  }
  const geo=mergeGeometries(parts)!;parts.forEach(g=>g.dispose());geo.computeBoundingBox();geo.computeBoundingSphere();return geo
}

export function createFamilyGarden(material:MaterialFactory,textures:THREE.Texture[],woodMap:THREE.Texture,plan=currentFamilyGardenPlan()){
  const root=new THREE.Group();root.name='family-garden';root.userData.gardenLayer='family';root.visible=false
  const ground=construction.terrain,soilMap=organicTexture('family-garden-mulch'),sandMap=organicTexture('family-garden-sand',true)
  const turfMap=familyTurfTexture(),turfRelief=turfMap.clone();turfRelief.colorSpace=THREE.NoColorSpace;turfRelief.name='family-garden-turf-relief';textures.push(soilMap,sandMap,turfMap,turfRelief)
  const soil=material('#ffffff',soilMap),sand=material('#ffffff',sandMap)
  const timber=material('#b5a286',woodMap),bark=material('#806750'),logTop=material('#c5ad8a',woodMap)
  const leafMaterial=foliageFinish(material('#ffffff')),treeFoliage=material('#78885d'),trunk=material('#766b55')
  const berryMaterial=material('#88524d'),greens=leaves.map(c=>material(c))
  const box=(parent:THREE.Group,x:number,y:number,z:number,w:number,h:number,d:number,m:THREE.Material,name:string)=>{
    const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);mesh.position.set(x+w/2,y+h/2,z+d/2);mesh.name=name;mesh.castShadow=mesh.receiveShadow=true;parent.add(mesh);return mesh
  }
  const mergeTimber=(parent:THREE.Group,name:string)=>{
    const parts=parent.children.filter((o):o is THREE.Mesh=>o instanceof THREE.Mesh&&o.material===timber)
    if(parts.length<2)return
    const clones=parts.map(p=>{p.updateMatrix();return p.geometry.clone().applyMatrix4(p.matrix)})
    const merged=mergeGeometries(clones);clones.forEach(g=>g.dispose())
    if(!merged)return
    for(const p of parts){parent.remove(p);p.geometry.dispose()}
    const m=new THREE.Mesh(merged,timber);m.name=name;m.castShadow=m.receiveShadow=true;parent.add(m)
  }
  const horizontal=(points:[number,number][],y:number,m:THREE.Material,name:string,parent=root)=>{
    const geometry=new THREE.ShapeGeometry(new THREE.Shape(points.map(([x,z])=>new THREE.Vector2(x,z))))
    geometry.rotateX(Math.PI/2);geometry.translate(0,y,0)
    const mesh=new THREE.Mesh(geometry,m);mesh.name=name;mesh.receiveShadow=true;mesh.material.side=THREE.DoubleSide;metricUV(mesh,.65,.65);parent.add(mesh);return mesh
  }
  // An appearance-only, east-parcel grass skin sits below the original
  // hardscape; terrain, collision mesh and area calculations remain untouched.
  const turfShape=new THREE.Shape(siteParcels.east.map(([x,z])=>new THREE.Vector2(x,z)))
  const h=siteHouseEnvelope()
  turfShape.holes.push(new THREE.Path([[h.x,h.z],[h.x+h.width,h.z],[h.x+h.width,h.z+h.depth],[h.x,h.z+h.depth]].map(([x,z])=>new THREE.Vector2(x,z))))
  const turfGeo=turfMeshGeometry(turfShape,ground+.002)
  const turfMat=material('#d4ecc5',turfMap);turfMat.side=THREE.DoubleSide;turfMat.vertexColors=true;turfMat.bumpMap=turfRelief;turfMat.bumpScale=.009
  const turf=new THREE.Mesh(turfGeo,turfMat);turf.name='family-garden-turf';turf.receiveShadow=true;metricUV(turf,.90,.90);root.add(turf)
  for(const bed of plan.beds)if(!bed.existing)horizontal(bed.points,ground+.007,soil,'family-garden-bed-'+bed.id)
  if(plan.screens.length){
    // Tufts of real leafy canopy geometry, not a continuous textured core.
    // Distinct silhouettes: spreading broadleaf, upright multi-stem form,
    // and rounded loose mound. The spaces between groups remain genuine.
    const screenFinishes=['#64804a','#506f3e','#879c60','#698951','#526d46'].map(c=>foliageFinish(material(c)))
    for(const screen of plan.screens){
      const dx=screen.end[0]-screen.start[0],dz=screen.end[1]-screen.start[1],length=Math.hypot(dx,dz)
      const group=new THREE.Group();group.name='family-garden-'+screen.id
      group.position.set((screen.start[0]+screen.end[0])/2,ground,(screen.start[1]+screen.end[1])/2)
      group.rotation.y=Math.atan2(dx,dz)
      const upright=screen.form==='upright',broad=screen.form==='broad'
      const pieces=[
        {z:-.21,x:.018,w:.91,d:.57,h:upright?.73:broad?.89:.81,form:'mound' as const},
        {z:0,x:-.008,w:upright?.88:.98,d:upright?.73:.86,h:1,form:screen.form},
        {z:.25,x:.022,w:.91,d:.48,h:upright?.82:broad?.75:.90,form:'broad' as const},
      ]
      for(let i=0;i<pieces.length;i++){
        const o=pieces[i],g=densePrivacyShrubGeometry(63001+screen.tone*229+i*813,o.form)
        const m=new THREE.Mesh(g,screenFinishes[(screen.tone+i)%screenFinishes.length])
        m.name='mixed-privacy-shrub-'+i
        m.position.set(screen.width*o.x,0,length*o.z)
        m.scale.set(screen.width*o.w,screen.height*o.h,length*o.d)
        m.castShadow=m.receiveShadow=true;m.userData.vegetation=true
        group.add(m)
      }
      root.add(group)
    }
  }
  const instanced=new Map<string,GardenPlant[]>()
  const berries: GardenPlant[]=[]
  for(const p of plan.plants){
    if(p.canopy){
      const specimen=new THREE.Mesh(garageSpecimenGeometry(p),foliageFinish(greens[p.tone]))
      specimen.name='family-garden-garage-specimen-'+p.id
      specimen.position.set(p.x,ground+.008,p.z)
      specimen.castShadow=specimen.receiveShadow=true;specimen.userData.vegetation=true
      root.add(specimen);continue
    }
    const k=p.kind+':'+p.tone,list=instanced.get(k)??[];list.push(p);instanced.set(k,list)
    if(p.kind==='berry')berries.push(p)
  }
  const transform=new THREE.Object3D(),r=seededRandom(25537)
  for(const [key,plants] of instanced){
    const type=plants[0].kind,tone=plants[0].tone
    const shrub=type==='shrub'||type==='berry'
    const geometry=type==='shrub'?matureShrubGeometry(45001+tone*853):shrub?createShrub({x:-.5,y:0,z:-.5,width:1,height:1,depth:1},greens[tone],45001+tone*853,false).geometry:plantGeometry(type,tone)
    const mesh=new THREE.InstancedMesh(geometry,shrub?foliageFinish(greens[tone]):leafMaterial,plants.length)
    mesh.name='family-garden-clumps-'+key;mesh.castShadow=mesh.receiveShadow=true
    // Coarse GI vegetation proxies use one mesh bounding box; a batch across
    // the whole plot would invent a huge blocking hedge. Low individual
    // perennials cast real direct shadows but intentionally no coarse GI box.
    for(let i=0;i<plants.length;i++){
      const p=plants[i],angle=(r()-.5)*.24
      transform.position.set(p.x,ground+.008,p.z);transform.rotation.set(0,angle,0)
      // Stay inside the declared rectangular mature footprint after yaw.
      const fit=Math.min(p.width,p.depth)/(Math.abs(Math.cos(angle))+Math.abs(Math.sin(angle)))
      transform.scale.set(fit,p.height,fit);transform.updateMatrix();mesh.setMatrixAt(i,transform.matrix)
      mesh.setColorAt(i,new THREE.Color().setRGB(.83+r()*.16,.85+r()*.14,.83+r()*.16))
    }
    mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingBox();mesh.computeBoundingSphere();root.add(mesh)
  }
  if(berries.length){
    const fruits=new THREE.InstancedMesh(new THREE.SphereGeometry(.014,6,4),berryMaterial,berries.length*15)
    berries.forEach((p,index)=>{for(let j=0;j<15;j++){
      const theta=j*2.399963+r()*.15,rr=.48+r()*.20
      transform.position.set(p.x+Math.cos(theta)*p.width*.42*rr,ground+p.height*(.38+r()*.36),p.z+Math.sin(theta)*p.depth*.42*rr)
      transform.rotation.set(0,0,0);transform.scale.setScalar(.8+r()*.35);transform.updateMatrix();fruits.setMatrixAt(index*15+j,transform.matrix)
      fruits.setColorAt(index*15+j,new THREE.Color().setRGB(.78+r()*.22,.57+r()*.28,.63+r()*.23))
    }})
    fruits.name='family-garden-currants';fruits.receiveShadow=true;fruits.computeBoundingSphere();root.add(fruits)
  }
  for(const element of plan.elements){
    const {rect:r,height:h,kind,id}=element,model=new THREE.Group();model.name='family-garden-'+id
    const cx=r.x+r.width/2,cz=r.z+r.depth/2
    if(kind==='sandbox'){
      const w=.055,y=ground+.025
      box(model,r.x,y,r.z,r.width,h-.025,w,timber,'sandbox-larch-frame')
      box(model,r.x,y,r.z+r.depth-w,r.width,h-.025,w,timber,'sandbox-larch-frame')
      box(model,r.x,y,r.z+w,w,h-.025,r.depth-w*2,timber,'sandbox-larch-frame')
      box(model,r.x+r.width-w,y,r.z+w,w,h-.025,r.depth-w*2,timber,'sandbox-larch-frame')
      const inner=box(model,r.x+w,ground+.015,r.z+w,r.width-w*2,h-.065,r.depth-w*2,sand,'sandbox-sand');inner.castShadow=false;metricUV(inner,.5,.5);mergeTimber(model,'sandbox-larch-frame')
    }else if(kind==='tree'){
      const tree=createContextTree(h,Math.min(r.width,r.depth)/2,trunk,treeFoliage,83217)
      tree.name='family-garden-serviceberry';tree.position.set(cx,ground,cz);tree.rotation.y=.27;model.add(tree)
    }else if(kind==='bench'){
      // Simple oiled/larch bench, no separate hardstanding.
      for(const x of [r.x+.115,r.x+r.width-.19])for(const z of [r.z+.055,r.z+r.depth-.12])box(model,x,ground,z,.075,h-.048,.065,timber,'garden-bench-leg')
      for(let i=0;i<3;i++)box(model,r.x,ground+h-.046,r.z+i*r.depth/3+.008,r.width,.043,r.depth/3-.016,timber,'garden-bench-seat')
      mergeTimber(model,'garden-bench-timber')
    }else{
      const radius=Math.min(r.width,r.depth)/2,log=new THREE.Mesh(new THREE.CylinderGeometry(radius*.94,radius,h,12),[bark,logTop,bark])
      log.position.set(cx,ground+h/2,cz);log.castShadow=log.receiveShadow=true;log.name='north-log-seat';model.add(log)
      const top=new THREE.Mesh(new THREE.CircleGeometry(radius*.76,20).rotateX(-Math.PI/2),logTop)
      top.position.set(cx,ground+h+.001,cz);top.receiveShadow=true;model.add(top)
    }
    root.add(model)
  }
  return root
}

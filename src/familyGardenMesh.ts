import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { construction } from './model'
import {siteParcels,siteHouseEnvelope} from './context'
import { createContextTree } from './contextTree'
import { createShrub, seededRandom, foliageFinish } from './outdoorFoliage'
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
  const l=center.clone().addScaledVector(across,width*.5),r=center.clone().addScaledVector(across,-width*.5),ridge=center.clone().add(v(0,width*.18,0))
  g.tri(a,l,ridge,color,.83);g.tri(l,b,ridge,color,1);g.tri(b,r,ridge,color,.91);g.tri(r,a,ridge,color,.77)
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
const leaves=['#778d55','#61744e','#89966b','#829063','#697f58']
const flowers=['#d9d4b8','#a094b4','#b6a4ce','#d3c3a0','#ae8166']
function plantGeometry(kind:GardenPlant['kind'],tone:number){
  const g=new GardenGeometry(),r=seededRandom(21677+tone*853+kind.length),leaf=new THREE.Color(leaves[tone%leaves.length])
  if(kind==='grass'){
    for(let i=0;i<54;i++){const angle=i*2.399963+r()*.23,h=.30+r()*.66,reach=.20+r()*.28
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
    const leafCount=kind==='herb'?90:76
    for(let i=0;i<leafCount;i++){
      const a=i*2.399963+r()*.6,layer=r(),radius=.08+(.35-.15*layer)*Math.sqrt(r())
      const y=.10+layer*(kind==='herb'?.58:.42)
      const tint=leaf.clone().lerp(new THREE.Color(layer>.6?'#9ca775':'#425d3e'),r()*.20)
      leaflet(g,v(Math.cos(a)*radius,y,Math.sin(a)*radius),a,.24+r()*.10,.11+r()*.075,tint)
    }
    const stems=kind==='herb'?12:15
    for(let i=0;i<stems;i++){
      const a=i*2.399963+r()*.4,reach=.12+r()*.24,h=kind==='herb'?.53+r()*.40:.65+r()*.30
      blade(g,a,h,reach,.012,new THREE.Color('#718556'))
      const bloom=v(Math.cos(a)*reach,h,Math.sin(a)*reach)
      if(kind==='flower'||i%2===0){
        const color=new THREE.Color(flowers[(tone+i%2)%flowers.length])
        for(let j=0;j<3;j++){const theta=j*2.399963
          blossom(g,bloom.clone().add(v(Math.cos(theta)*.035,-j*.012,Math.sin(theta)*.035)),.045+r()*.025,color,r)}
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
  const size=256,canvas=document.createElement('canvas');canvas.width=canvas.height=size
  const ctx=canvas.getContext('2d')!,data=ctx.createImageData(size,size),r=seededRandom(91451)
  for(let z=0;z<size;z++)for(let x=0;x<size;x++){
    const a=2*Math.PI*x/size,b=2*Math.PI*z/size
    const dry=(Math.sin(a*2+b)+Math.sin(a-b*3)*.65+Math.cos(a*4+b*2)*.3+2)/4
    const noise=(r()-.5)*17,k=(z*size+x)*4
    data.data[k]=76+dry*33+noise;data.data[k+1]=101+dry*22+noise;data.data[k+2]=minTurfBlue(dry)+noise;data.data[k+3]=255
  }
  ctx.putImageData(data,0,0)
  for(let i=0;i<3300;i++){
    const x=r()*size,z=r()*size
    ctx.strokeStyle=['#7b925a88','#526c4266','#b0aa7766','#3e593c55'][Math.floor(r()*4)]
    ctx.lineWidth=.6+r()*.3;ctx.beginPath();ctx.moveTo(x,z);ctx.lineTo(x+(r()-.5)*2,z+(r()-.5)*3);ctx.stroke()
  }
  const t=new THREE.CanvasTexture(canvas);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=4;t.name='family-garden-turf';return t
}
const minTurfBlue=(dry:number)=>48+dry*16

export function createFamilyGarden(material:MaterialFactory,textures:THREE.Texture[],woodMap:THREE.Texture,plan=currentFamilyGardenPlan()){
  const root=new THREE.Group();root.name='family-garden';root.userData.gardenLayer='family';root.visible=false
  const ground=construction.terrain,soilMap=organicTexture('family-garden-mulch'),sandMap=organicTexture('family-garden-sand',true)
  const turfMap=familyTurfTexture();textures.push(soilMap,sandMap,turfMap)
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
  const turfGeo=new THREE.ShapeGeometry(turfShape);turfGeo.rotateX(Math.PI/2);turfGeo.translate(0,ground+.002,0)
  const turfMat=material('#ffffff',turfMap);turfMat.side=THREE.DoubleSide
  const turf=new THREE.Mesh(turfGeo,turfMat);turf.name='family-garden-turf';turf.receiveShadow=true;metricUV(turf,5.5,5.5);root.add(turf)
  for(const bed of plan.beds)if(!bed.existing)horizontal(bed.points,ground+.007,soil,'family-garden-bed-'+bed.id)
  const instanced=new Map<string,GardenPlant[]>()
  const berries: GardenPlant[]=[]
  for(const p of plan.plants){
    if(p.kind==='shrub'||p.kind==='berry'){
      const model=createShrub({x:p.x-p.width/2,y:ground,z:p.z-p.depth/2,width:p.width,height:p.height,depth:p.depth},greens[p.tone],45001+p.id.split('').reduce((n,c)=>n+c.charCodeAt(0)*17,0),false)
      model.name='family-garden-'+p.kind+'-'+p.id;root.add(model);if(p.kind==='berry')berries.push(p)
    }else{
      const k=p.kind+':'+p.tone,list=instanced.get(k)??[];list.push(p);instanced.set(k,list)
    }
  }
  const transform=new THREE.Object3D(),r=seededRandom(25537)
  for(const [key,plants] of instanced){
    const type=plants[0].kind,tone=plants[0].tone
    const mesh=new THREE.InstancedMesh(plantGeometry(type,tone),leafMaterial,plants.length)
    mesh.name='family-garden-clumps-'+key;mesh.castShadow=mesh.receiveShadow=true
    // Coarse GI vegetation proxies use one mesh bounding box; a batch across
    // the whole plot would invent a huge blocking hedge. Low individual
    // perennials cast real direct shadows but intentionally no coarse GI box.
    for(let i=0;i<plants.length;i++){
      const p=plants[i],angle=(r()-.5)*.46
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

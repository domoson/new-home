import * as THREE from 'three'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'

// A deterministic tiny-mesh canopy. All foliage is opaque geometry: it casts
// the same silhouette into a standard shadow map and into triangle-based
// light transport. No transparent cards, billboard orientation or texture
// downloads. The folded leaves break up the silhouette at walking distance.
export function seededRandom(seed: number) {
  let value = Math.max(1, Math.abs(Math.floor(seed)) % 2147483647)
  return () => { value = value * 16807 % 2147483647; return value / 2147483647 }
}

type Vec = THREE.Vector3
const V = (x=0,y=0,z=0)=>new THREE.Vector3(x,y,z)
type RGB = [number,number,number]
class SurfaceBuilder {
  positions:number[]=[]; colors:number[]=[]
  triangle(a:Vec,b:Vec,c:Vec, colorA:RGB,colorB=colorA,colorC=colorA) {
    this.positions.push(...a.toArray(),...b.toArray(),...c.toArray())
    this.colors.push(...colorA,...colorB,...colorC)
  }
  geometry() {
    const result = new THREE.BufferGeometry()
    result.setAttribute('position',new THREE.Float32BufferAttribute(this.positions,3))
    result.setAttribute('color',new THREE.Float32BufferAttribute(this.colors,3))
    result.computeVertexNormals(); result.computeBoundingBox(); result.computeBoundingSphere()
    return result
  }
}
const shade=(c:RGB,s:number):RGB=>[c[0]*s,c[1]*s,c[2]*s]
const direction = (random:()=>number) => {const y=random()*2-1, a=random()*Math.PI*2,r=Math.sqrt(1-y*y);return V(Math.cos(a)*r,y,Math.sin(a)*r)}

// A broadleaf in four slightly folded triangles, an opaque lanceolate
// silhouette; the central vein lifts a tiny amount and catches sunlight.
function leaf(builder:SurfaceBuilder, center:Vec, tangent:Vec, across:Vec, normal:Vec,length:number,width:number, color:RGB, clip?:(v:Vec)=>Vec) {
  const at=(u:number,v:number,n:number)=>{const p=center.clone().addScaledVector(tangent,u*length).addScaledVector(across,v*width).addScaledVector(normal,n*width);return clip?clip(p):p}
  const base=at(-.52,0,0), tip=at(.52,0,.03), a=at(-.07,-.5,-.05), b=at(-.07,.5,-.05), ridge=at(-.02,0,.13)
  builder.triangle(base,a,ridge,shade(color,.78),color,shade(color,1.08))
  builder.triangle(a,tip,ridge,color,shade(color,.94),shade(color,1.08))
  builder.triangle(base,ridge,b,shade(color,.78),shade(color,1.08),shade(color,.88))
  builder.triangle(b,ridge,tip,shade(color,.88),shade(color,1.08),shade(color,.94))
}

// A single instanced cluster: darker compact core + ~38 broad leaves with
// stable three-dimensional placement. It replaces 180-triangle bare lobes,
// rather than adding geometry to each of the 56 previous lobes.
export function createLeafLobe(seed:number, leafCount=38) {
  const r=seededRandom(seed), builder=new SurfaceBuilder()
  const core = new THREE.IcosahedronGeometry(.66,0), pos=core.getAttribute('position')
  for(let i=0;i<pos.count;i+=3) {
    const p=(n:number)=>V().fromBufferAttribute(pos,i+n)
    const a=p(0), b=p(1), c=p(2), dark=.50+r()*.13
    builder.triangle(a,b,c,[dark*.94,dark,dark*.89])
  }
  core.dispose()
  for(let i=0;i<leafCount;i++) {
    const radial=direction(r), center=radial.clone().multiplyScalar(.48+r()*.30)
    // Mostly outward, but each leaf bends/twists and tends to lift slightly.
    const normal=radial.clone().multiplyScalar(.77).addScaledVector(direction(r),.65).add(V(0,.19,0)).normalize()
    const up=Math.abs(normal.y)>.94?V(1,0,0):V(0,1,0)
    const a=V().crossVectors(normal,up).normalize().applyAxisAngle(normal,r()*Math.PI*2), b=V().crossVectors(normal,a).normalize()
    const tint=.69+r()*.33
    leaf(builder,center,a,b,normal,.38+r()*.22,.21+r()*.14,[tint*(.98+r()*.13),tint,tint*(.88+r()*.09)])
  }
  const geometry=builder.geometry()
  // Fit the unit sphere: the context tree transform retains the expected
  // crown radius and a leaf cannot enlarge the aerial-registered crown.
  const positions=geometry.getAttribute('position')
  for(let j=0;j<positions.count;j++) {const p=V().fromBufferAttribute(positions,j);if(p.length()>1)p.setLength(1);positions.setXYZ(j,p.x,p.y,p.z)}
  // Weld duplicate leaf corners before instancing. Each folded leaf now
  // transforms five unique vertices instead of twelve, while preserving
  // its four triangles and colour gradient. A smooth normal across the
  // central fold avoids the hard low-poly look during sun movement.
  geometry.deleteAttribute('normal')
  const indexed=mergeVertices(geometry,1e-6)
  geometry.dispose();indexed.computeVertexNormals();indexed.computeBoundingBox();indexed.computeBoundingSphere()
  return indexed
}

export function foliageFinish(material:THREE.MeshStandardMaterial) {
  material.vertexColors=true; material.side=THREE.DoubleSide; material.roughness=.92
  // A double-sided leaf remains an opaque, light-blocking surface.
  material.shadowSide=THREE.DoubleSide
  return material
}

type Block={x:number;y:number;z:number;width:number;height:number;depth:number}

// A continuous planted hedge still occupies precisely its previous rectangular
// planning envelope. Its narrow, rounded profile is softly irregular and
// individual leaves only project within that same footprint. One draw call.
export function createHedge(block:Block, material:THREE.MeshStandardMaterial, seed:number) {
  const r=seededRandom(seed), builder=new SurfaceBuilder()
  const {width:w,height:h,depth:d}=block, half=w/2
  const rows=Math.max(2,Math.ceil(d/.14)), sides=12, rings:Vec[][]=[]
  // Superellipse cross-section, straight sides with softly rounded shoulders.
  for(let row=0; row<=rows; row++) {
    const z=-d/2+d*row/rows, profile=Array.from({length:sides},(_,j)=>{
      const a=j*2*Math.PI/sides, x=Math.cos(a), y=Math.sin(a), noise=.95+r()*.05
      const px=Math.sign(x)*Math.abs(x)**.48*half*noise
      const py=Math.sign(y)*Math.abs(y)**.52*h/2*noise
      return V(px,py,z)
    });rings.push(profile)
  }
  for(let row=0; row<rows; row++) for(let side=0;side<sides;side++) {
    const j=(side+1)%sides,a=rings[row][side],b=rings[row+1][side],c=rings[row][j],d=rings[row+1][j],s=.89+r()*.11
    const tint:RGB=[s*.97,s,s*.94]
    // Traverse the cross-section counterclockwise from the front: order
    // side faces outward so the double-sided renderer never inverts our
    // explicitly smoothed exterior normals.
    builder.triangle(a,c,b,tint);builder.triangle(b,c,d,tint)
  }
  for(const idx of [0,rows])for(let side=0;side<sides;side++) {const a=rings[idx][side],b=rings[idx][(side+1)%sides];builder.triangle(V(0,0,a.z),idx===0?b:a,idx===0?a:b,[.77,.84,.72])}
  const clip=(p:Vec)=>V(THREE.MathUtils.clamp(p.x,-w/2,w/2),THREE.MathUtils.clamp(p.y,-h/2,h/2),THREE.MathUtils.clamp(p.z,-d/2,d/2))
  // Uniform small foliage, not a few basketball-shaped polygons. Cap the
  // number to keep the hedge near 900 triangles per metre even at close range.
  const n=Math.max(28,Math.min(1200,Math.ceil(d*105)))
  for(let i=0;i<n;i++) {
    const a=i*2.3999632297, y=Math.sin(a),x=Math.cos(a), axial=(i+r())/n
    const center=V(Math.sign(x)*Math.abs(x)**.48*w*.473,Math.sign(y)*Math.abs(y)**.52*h*.479,-d/2+axial*d)
    const normal=V(x,.67*y,(r()-.5)*.24).normalize(), along=V().crossVectors(normal,V(0,0,1)).normalize().applyAxisAngle(normal,r()*Math.PI*2), across=V().crossVectors(normal,along)
    const tint=.9+r()*.22
    leaf(builder,center,along,across,normal,.072+r()*.045,.033+r()*.03,[tint*1.03,tint,tint*.88],clip)
  }
  const geometry=builder.geometry()
  // The clipped core is smooth under changing sunlight, not a series of
  // flat triangular green facets. Preserve the individually folded leaves.
  const normals=geometry.getAttribute('normal'),positions=geometry.getAttribute('position')
  for(let i=0;i<rows*sides*6;i++) {
    const x=positions.getX(i)/(w*.5),y=positions.getY(i)/(h*.5)
    const n=V(Math.sign(x)*Math.abs(x)**3,Math.sign(y)*Math.abs(y)**3,0).normalize()
    normals.setXYZ(i,n.x,n.y,n.z)
  }
  normals.needsUpdate=true
  const mesh=new THREE.Mesh(geometry,foliageFinish(material));mesh.name='division-hedge';mesh.position.set(block.x+w/2,block.y+h/2,block.z+d/2)
  mesh.castShadow=mesh.receiveShadow=true; mesh.userData.vegetation=true
  return mesh
}

// A compact shrub within its original block (no new tree or planting area).
// Three-dimensional leaves surround an irregular dark core, the colour ramp
// introduces soft pale new growth rather than saturated green cubes.
export function createShrub(block:Block, material:THREE.MeshStandardMaterial, seed:number, flowering=false) {
  const r=seededRandom(seed), builder=new SurfaceBuilder()
  const w=block.width,h=block.height,d=block.depth
  const clip=(p:Vec)=>V(THREE.MathUtils.clamp(p.x,-w/2,w/2),THREE.MathUtils.clamp(p.y,0,h),THREE.MathUtils.clamp(p.z,-d/2,d/2))
  const lobes=flowering?9:7
  for(let j=0;j<lobes;j++) {
    const a=j*2.3999632297, toward=j===0?0:.19+r()*.11
    const center=V(Math.cos(a)*w*toward,h*(j===0?.68:.39+r()*.18),Math.sin(a)*d*toward)
    const sx=w*(.24+r()*.05), sy=h*(.25+r()*.07), sz=d*(.25+r()*.05)
    const core=new THREE.IcosahedronGeometry(1,0), pos=core.getAttribute('position')
    for(let i=0;i<pos.count;i+=3) {const p=(k:number)=>clip(V().fromBufferAttribute(pos,i+k).multiply(V(sx,sy,sz)).add(center)),t=.48+r()*.2;builder.triangle(p(0),p(1),p(2),[t,t*.99,t*.85])}
    core.dispose()
    for(let i=0;i<26;i++) {
      const normal=direction(r), p=normal.clone().multiply(V(sx,sy,sz)).multiplyScalar(.78+r()*.22).add(center)
      const t=V().crossVectors(normal,Math.abs(normal.y)>.95?V(1,0,0):V(0,1,0)).normalize().applyAxisAngle(normal,r()*Math.PI*2), b=V().crossVectors(normal,t).normalize()
      const tint=.67+r()*.38
      const color:RGB=flowering && normal.y>.3 && i%5===0?[tint*2.2,tint*1.8,tint*1.45]:[tint*1.05,tint,tint*.90]
      leaf(builder,p,t,b,normal,Math.min(w,h,d)*(.13+r()*.10),Math.min(w,h,d)*(.07+r()*.05),color,clip)
    }
  }
  const mesh=new THREE.Mesh(builder.geometry(),foliageFinish(material));mesh.position.set(block.x+w/2,block.y,block.z+d/2);mesh.castShadow=mesh.receiveShadow=true;mesh.userData.vegetation=true
  return mesh
}

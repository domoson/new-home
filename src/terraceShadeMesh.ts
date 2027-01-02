import * as THREE from 'three'
import { awning, pergola, sail, shadeDeckY, terraceShadeLayout, umbrella } from './terraceShade'
import type { ShadePoint, TerraceShade } from './terraceShade'
import type { ColliderShape } from './scene'

type Vec = THREE.Vector3
const v = (p:ShadePoint) => new THREE.Vector3(...p)
const vector = (x:number,y:number,z:number)=>new THREE.Vector3(x,y,z)

// Small, self-contained outdoor objects. Allocate only the active study and
// release its mesh buffers on change, not the house or path-tracing resources.
export function createTerraceShade(kind: TerraceShade) {
  const layout=terraceShadeLayout(kind)
  if(!layout)return null
  const group=new THREE.Group()
  group.name='terrace-shade';group.userData.kind=kind
  const materials:THREE.Material[]=[]
  const mat=(color:string,roughness=.8,metalness=0,side:THREE.Side=THREE.FrontSide)=>{
    const material=new THREE.MeshStandardMaterial({color,roughness,metalness,side})
    materials.push(material);return material
  }
  const cloth=mat(kind==='pergola'?'#ddd1bb':'#eae1cf',.96,0,THREE.DoubleSide)
  const seam=mat('#d1c5ae',.94)
  const metal=mat('#898980',.6,.38)
  const dark=mat('#666b62',.62,.35)
  const wood=mat('#b4a18c',.88)
  const stone=mat('#a29d91',.94)
  const add=(name:string,geometry:THREE.BufferGeometry,material:THREE.Material)=>{
    const mesh=new THREE.Mesh(geometry,material)
    mesh.name='terrace-shade-'+name;mesh.castShadow=true;mesh.receiveShadow=true
    group.add(mesh);return mesh
  }
  const box=(name:string,x:number,y:number,z:number,w:number,h:number,d:number,material:THREE.Material)=>{
    const mesh=add(name,new THREE.BoxGeometry(w,h,d),material);mesh.position.set(x+w/2,y+h/2,z+d/2);return mesh
  }
  const cylinder=(name:string,from:Vec,to:Vec,radius:number,material:THREE.Material)=>{
    const mesh=add(name,new THREE.CylinderGeometry(radius,radius,from.distanceTo(to),10),material)
    mesh.position.copy(from).add(to).multiplyScalar(.5)
    mesh.quaternion.setFromUnitVectors(vector(0,1,0),to.clone().sub(from).normalize())
    return mesh
  }
  const rail=(name:string,from:Vec,to:Vec,w:number,d:number,material:THREE.Material)=>{
    const mesh=add(name,new THREE.BoxGeometry(w,from.distanceTo(to),d),material)
    mesh.position.copy(from).add(to).multiplyScalar(.5)
    mesh.quaternion.setFromUnitVectors(vector(0,1,0),to.clone().sub(from).normalize())
    return mesh
  }
  const surface=(name:string,nx:number,ny:number,point:(u:number,t:number)=>Vec)=>{
    const positions:number[]=[],indices:number[]=[]
    for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++)positions.push(...point(i/nx,j/ny).toArray())
    for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
      const a=j*(nx+1)+i,b=a+1,c=a+nx+1,d=c+1
      indices.push(a,c,b,b,c,d)
    }
    const geometry=new THREE.BufferGeometry()
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setIndex(indices);geometry.computeVertexNormals()
    return add(name,geometry,cloth)
  }
  const sphere=(name:string,p:Vec,r:number,material:THREE.Material)=>{
    const mesh=add(name,new THREE.SphereGeometry(r,8,6),material);mesh.position.copy(p);return mesh
  }
  const plate=(x:number,z:number,w:number,d:number)=>box('shoe',x-w/2,shadeDeckY,z-d/2,w,.035,d,dark)
  const mountingPlate=(x:number,y:number)=>{
    box('wall-plate',x-.065,y-.07,10.63,.13,.14,.045,dark)
    for(const dy of [-.043,.043]) cylinder('fixing',vector(x,y+dy,10.674),vector(x,y+dy,10.684),.008,metal)
  }
  if(kind==='umbrella'){
    const {bounds,pole,base,foundation,ground,mastTop,eaves,peak}=umbrella
    const [px,pz]=pole,cx=bounds.x+bounds.width/2,cz=bounds.z+bounds.depth/2
    // Fixed flush ground socket in the planting bed, not a weighted stand
    // obstructing the decking. The buried block is a planning placeholder,
    // not a structural specification for this cantilever/wind exposure.
    box('buried-foundation',foundation.x,ground-.54,foundation.z,foundation.width,.50,foundation.depth,stone)
    cylinder('socket-flange',vector(px,ground,pz),vector(px,ground+.016,pz),base.width/2,dark)
    cylinder('socket-sleeve',vector(px,ground+.016,pz),vector(px,base.top,pz),.063,metal)
    for(const angle of [0,Math.PI/2,Math.PI,3*Math.PI/2]){
      const x=px+.077*Math.cos(angle),z=pz+.077*Math.sin(angle)
      cylinder('socket-fixing',vector(x,ground+.016,z),vector(x,ground+.022,z),.008,metal)
    }
    cylinder('cantilever-mast',vector(px,base.top,pz),vector(px,mastTop,pz),.046,metal)
    rail('cantilever-arm',vector(px,mastTop-.022,pz),vector(cx,peak+.045,cz),.074,.095,metal)
    rail('mast-brace',vector(px,2.10,pz),vector(px+(cx-px)*.44,2.67,pz),.035,.045,metal)
    sphere('brace-joint',vector(px+(cx-px)*.44,2.67,pz),.029,dark)
    cylinder('suspension',vector(cx,peak+.075,cz),vector(cx,peak-.22,cz),.018,dark)
    sphere('mast-cap',vector(px,mastTop,pz),.047,metal)
    const ring=[[-1,-1],[0,-1],[1,-1],[1,0],[1,1],[0,1],[-1,1],[-1,0]]
      .map(([dx,dz])=>vector(cx+dx*bounds.width/2,eaves,cz+dz*bounds.depth/2))
    // Eight taut panels, small peak and a shallow pitch. Narrow edge binding.
    for(let i=0;i<ring.length;i++){
      const a=ring[i],b=ring[(i+1)%ring.length],top=vector(cx,peak,cz)
      const geometry=new THREE.BufferGeometry()
      geometry.setAttribute('position',new THREE.Float32BufferAttribute([...top.toArray(),...a.toArray(),...b.toArray()],3))
      geometry.computeVertexNormals();add('umbrella-cloth',geometry,cloth)
      cylinder('umbrella-hem',a,b,.005,seam)
      const lower=a.clone();lower.y-=.020
      cylinder('rib',vector(cx,peak-.13,cz),lower,.009,metal)
      const hinge=vector(cx,peak-.22,cz)
      cylinder('spreader',hinge,lower.clone().lerp(vector(cx,peak-.13,cz),.60),.006,metal)
    }
  } else if(kind==='awning'){
    const {x,width,backZ,frontZ,backY,frontY}=awning
    // Cassette and brackets above the head of the 2.22 m terrace openings.
    for(const bx of [x+.2,x+width/2,x+width-.2])mountingPlate(bx,2.50)
    box('cassette',x,2.445,10.67,width,.13,.15,metal)
    box('front-profile',x,frontY-.044,frontZ-.025,width,.082,.057,metal)
    surface('awning-cloth',12,4,(u,t)=>vector(x+u*width,backY+(frontY-backY)*t+.012-.016*Math.sin(Math.PI*t)*Math.sin(Math.PI*u*3)**2,backZ+(frontZ-backZ)*t))
    for(const bx of [x+.78,x+width-.78]){
      // Articulated arm: rear mounting bracket, elbow, front rail.
      const rear=vector(bx,2.455,10.81),joint=vector(bx+(bx<x+width/2?.42:-.42),2.30,11.86),front=vector(bx+.03,frontY-.022,frontZ-.07)
      rail('folding-arm',rear,joint,.035,.045,metal);rail('folding-arm',joint,front,.035,.045,metal)
      sphere('hinge',joint,.026,dark)
    }
    for(let i=0;i<=4;i++){
      const sx=x+i*width/4
      cylinder('sewn-seam',vector(sx,backY+.013,backZ),vector(sx,frontY+.013,frontZ),.002,seam)
    }
  } else if(kind==='sail'){
    const anchors=sail.anchors.map(v)
    for(const b of sail.supports){
      const x=b.x+b.width/2,z=b.z+b.depth/2
      plate(x,z,b.width,b.depth)
      cylinder('sail-post',vector(x,shadeDeckY+.035,z),vector(x,b.top,z),.035,metal)
      sphere('post-cap',vector(x,b.top,z),.035,metal)
    }
    for(const p of anchors.slice(0,2))mountingPlate(p.x,p.y)
    const center=anchors.reduce((sum,p)=>sum.add(p),vector(0,0,0)).multiplyScalar(.25)
    const points=anchors.map(p=>p.clone().lerp(center,.065))
    anchors.forEach((p,i)=>{
      cylinder('tensioner',p,points[i],.006,dark)
      sphere('sail-attachment',points[i],.012,metal)
    })
    // Bilinear twisted surface with inward-curved edges and slight cloth sag.
    const sailPoint=(u:number,t:number)=>{
      let p=points[0].clone().lerp(points[1],u).lerp(points[3].clone().lerp(points[2],u),t)
      const pull=.045*(Math.sin(Math.PI*u)*(1-Math.sin(Math.PI*t))+Math.sin(Math.PI*t)*(1-Math.sin(Math.PI*u)))
      p=p.lerp(center,pull);p.y-=.065*Math.sin(Math.PI*u)*Math.sin(Math.PI*t)
      return p
    }
    surface('sail-cloth',12,9,sailPoint)
    // Short, stitched perimeter segments follow the catenary curves.
    for(const [a,b] of [[[0,0],[1,0]],[[1,0],[1,1]],[[1,1],[0,1]],[[0,1],[0,0]]]){
      const at=(t:number)=>sailPoint(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t)
      for(let i=0;i<10;i++)cylinder('sail-hem',at(i/10),at((i+1)/10),.004,seam)
    }
  } else if(kind==='pergola'){
    const {x,width,backZ,frontZ,backY,frontY}=pergola
    for(const p of pergola.supports){
      const cx=p.x+p.width/2,cz=p.z+p.depth/2
      plate(cx,cz,p.width,p.depth)
      box('timber-post',cx-.048,shadeDeckY+.035,cz-.048,.096,p.top-shadeDeckY-.035,.096,wood)
    }
    for(const bx of [x+.18,x+width/2,x+width-.18])mountingPlate(bx,2.49)
    box('wall-ledger',x,backY-.15,backZ-.021,width,.15,.095,wood)
    box('front-beam',x,frontY-.16,frontZ-.055,width,.16,.11,wood)
    for(const rx of [x+.055,x+width/2,x+width-.055]){
      rail('roof-rail',vector(rx,backY-.06,backZ+.06),vector(rx,frontY-.06,frontZ),.07,.10,wood)
    }
    // Removable, folded canvas, not a closed solid roof. Two narrow panels
    // run under the slim timber guides and leave a continuous open fringe.
    for(let i=0;i<2;i++){
      const left=x+.13+i*(width/2),wide=width/2-.25
      const pos=(u:number,t:number)=>vector(left+wide*u,backY-.13+(frontY-backY)*t-.045*Math.sin(Math.PI*t*5)**2,backZ+.13+(frontZ-backZ-.27)*t)
      surface('pergola-folded-textile',5,25,pos)
      for(let j=0;j<=5;j++){
        const a=pos(0,j/5),b=pos(1,j/5)
        cylinder('fabric-crossbar',a,b,.013,metal)
      }
    }
  }
  const shape=(cx:number,bottom:number,cz:number,width:number,top:number,depth:number):ColliderShape=>({
    position:vector(cx,(bottom+top)/2,cz),size:vector(width,top-bottom,depth),rotation:new THREE.Quaternion()
  })
  const colliders=layout.supports.flatMap(r=>{
    const cx=r.x+r.width/2,cz=r.z+r.depth/2
    if(kind==='umbrella')return [shape(cx,umbrella.ground,cz,r.width,r.top,r.depth)]
    const post=kind==='sail'?.070:.096
    return [shape(cx,shadeDeckY,cz,r.width,shadeDeckY+.035,r.depth),shape(cx,shadeDeckY+.035,cz,post,r.top,post)]
  })
  if(kind==='umbrella')colliders.push({
    position:vector(umbrella.pole[0],(umbrella.base.top+umbrella.mastTop)/2,umbrella.pole[1]),
    size:vector(.092,umbrella.mastTop-umbrella.base.top,.092),rotation:new THREE.Quaternion(),
  })
  return {group,colliders,dispose(){group.removeFromParent();group.traverse(o=>{if(o instanceof THREE.Mesh)o.geometry.dispose()});for(const material of materials)material.dispose()}}
}

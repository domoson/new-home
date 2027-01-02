import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {classic500,goalOutside,type FootballGoalPlacement} from './footballGoal'

type MaterialFactory=(color:string)=>T.MeshStandardMaterial
const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)

// Physical, thin cord geometry, open square netting with irregular arc/sag.
// Three-sided tubes (no caps at continuous knots) cost only six triangles
// per cord segment; one merged draw call rather than a mesh per knot.
class CordMesh{
  points:number[]=[];normals:number[]=[]
  add(a:T.Vector3,b:T.Vector3,r=.0016){
    const axis=b.clone().sub(a).normalize()
    const basis=new T.Vector3().crossVectors(axis,Math.abs(axis.y)>.9?v(1,0,0):v(0,1,0)).normalize()
    const side=new T.Vector3().crossVectors(axis,basis)
    const ring=[0,1,2].map(i=>basis.clone().multiplyScalar(Math.cos(i*Math.PI*2/3)).addScaledVector(side,Math.sin(i*Math.PI*2/3)))
    const tri=(p:T.Vector3,i:number,q:T.Vector3,j:number,s:T.Vector3,k:number)=>{
      for(const [x,n] of [[p,ring[i]],[q,ring[j]],[s,ring[k]]]){this.points.push(x.x+n.x*r,x.y+n.y*r,x.z+n.z*r);this.normals.push(n.x,n.y,n.z)}
    }
    for(let i=0;i<3;i++){const j=(i+1)%3;tri(a,i,b,j,b,i);tri(a,i,a,j,b,j)}
  }
  finish(){
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(this.points,3));g.setAttribute('normal',new T.Float32BufferAttribute(this.normals,3));g.computeBoundingBox();g.computeBoundingSphere();return g
  }
}

export function createFootballGoal(placement:FootballGoalPlacement,ground:number,material:MaterialFactory){
  const root=new T.Group();root.name='family-garden-football-goal'
  // Local mouth at z=0, rear along +z; the opening faces north, not the house
  // as a target. World footprint includes both tube radii on either side.
  const R=classic500.tubeDiameter/2,A=classic500.clearWidth/2+R,H=classic500.clearHeight+R,D=classic500.clearDepth+2*R,L=.23
  root.position.set(placement.rect.x+placement.rect.width/2,ground,placement.rect.z+R)
  root.userData.productId=classic500.id;root.userData.goalMouth='north'
  const grey=material('#d4d7d5'),blue=material('#2846ac'),black=material('#282b2d')
  grey.roughness=.60;grey.metalness=.22;blue.roughness=.65;blue.metalness=.18;black.roughness=1
  const tubes:T.BufferGeometry[]=[]
  const pipe=(a:T.Vector3,b:T.Vector3,r=R)=>{
    const g=new T.CylinderGeometry(r,r,a.distanceTo(b),12,1,true)
    g.rotateX(Math.PI/2);g.applyQuaternion(new T.Quaternion().setFromUnitVectors(v(0,0,1),b.clone().sub(a).normalize()))
    g.translate((a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2);return g
  }
  const curve=(a:T.Vector3,c:T.Vector3,b:T.Vector3,r=R)=>new T.TubeGeometry(new T.QuadraticBezierCurve3(a,c,b),6,r,12,false)
  const addPipes=(parts:T.BufferGeometry[],m:T.Material,name:string)=>{
    const g=mergeGeometries(parts)!;parts.forEach(p=>p.dispose())
    const mesh=new T.Mesh(g,m);mesh.name=name;mesh.castShadow=mesh.receiveShadow=true
    // Do not register an opaque 1.8 × 1.2 m GI blocker for open tubing.
    mesh.userData.rasterFixture=true;root.add(mesh);return mesh
  }
  const upper=.24,span=.30,elbow=.029
  tubes.push(pipe(v(-A,R,0),v(-A,H-upper,0)),pipe(v(A,R,0),v(A,H-upper,0)),
    pipe(v(-A+span,H,0),v(A-span,H,0)),
    pipe(v(-A,R,0),v(-A,R,D-elbow)),pipe(v(A,R,0),v(A,R,D-elbow)),
    pipe(v(-A+elbow,R,D),v(A-elbow,R,D)),
    curve(v(-A,R,D-elbow),v(-A,R,D),v(-A+elbow,R,D)),
    curve(v(A,R,D-elbow),v(A,R,D),v(A-elbow,R,D)))
  addPipes(tubes,grey,'classic-500-moon-grey-steel-frame')
  const corners:T.BufferGeometry[]=[]
  for(const s of [-1,1]){
    corners.push(pipe(v(s*A,H-upper,0),v(s*A,H-elbow,0)),
      curve(v(s*A,H-elbow,0),v(s*A,H,0),v(s*(A-elbow),H,0)),
      pipe(v(s*(A-elbow),H,0),v(s*(A-span),H,0)))
  }
  addPipes(corners,blue,'classic-500-indigo-corner-pieces')
  const cord=new CordMesh(),rows=13,cols=19,sideCols=8,roofRows=3
  const back=(u:number,t:number)=>{
    const x=(u-.5)*2*A
    const z=L+(D-L)*Math.pow(1-t,1.52)+.07*Math.sin(u*Math.PI)*Math.sin(t*Math.PI)
    return v(x,R+(H-R)*t,z)
  }
  const front=(s:number,t:number)=>v(s*A,R+(H-R)*t,0)
  const netGrid=(n:number,m:number,sample:(u:number,t:number)=>T.Vector3)=>{
    const p=(i:number,j:number)=>sample(i/n,j/m)
    const nodes=Array.from({length:m+1},(_,j)=>Array.from({length:n+1},(_,i)=>{
      const p0=p(i,j)
      // Fine handcrafted irregularity without torn cells or gaps at seams.
      if(i>0&&i<n&&j>0&&j<m){
        p0.x+=.006*Math.sin(i*2.7+j*3.1)
        p0.y+=.005*Math.sin(i*1.6+j*2.9)
        p0.z+=.006*Math.cos(i*2.1+j*1.8)
      }
      return p0
    }))
    for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
      if(i<n)cord.add(nodes[j][i],nodes[j][i+1])
      if(j<m)cord.add(nodes[j][i],nodes[j+1][i])
    }
  }
  netGrid(cols,rows,back)
  for(const s of [-1,1]){
    // Side net follows the true sloping rear profile; the front remains open.
    netGrid(sideCols,rows,(u,t)=>front(s,t).lerp(back(s<0?0:1,t),u))
    // Thin rear top net support rod as visible in the reference image.
    cord.add(v(s*A,H,0),v(s*A,H,L),.004)
    cord.add(v(s*A,H,L),v(s*A,H-.085,L+.085),.0032)
  }
  netGrid(cols,roofRows,(u,t)=>v((u-.5)*2*A,H,0).lerp(back(u,1),t))
  // Low black net retention straps on the bottom frame. Merge with
  // the polyester net into the same lightweight draw call.
  const straps:T.BufferGeometry[]=[]
  for(const x of [-.65,-.22,.22,.65])straps.push(pipe(v(x-.015,R,D),v(x+.015,R,D),R+.0015))
  for(const s of [-1,1])for(const z of [.21,.66])straps.push(pipe(v(s*A,R,z-.014),v(s*A,R,z+.014),R+.0015))
  const blackParts=[cord.finish(),...straps.map(g=>{const out=g.toNonIndexed();out.deleteAttribute('uv');g.dispose();return out})]
  const netGeometry=mergeGeometries(blackParts)!;blackParts.forEach(g=>g.dispose())
  const net=new T.Mesh(netGeometry,black);net.name='classic-500-open-polyester-net'
  net.castShadow=false;net.receiveShadow=true;net.userData.rasterFixture=true
  root.add(net)
  // Frame geometry is within the specified overall footprint (strap bulges
  // are < 2 mm); the lawn underneath has no new paved area.
  root.userData.nominalBounds=[goalOutside.width,goalOutside.height,goalOutside.depth]
  return root
}

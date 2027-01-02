import * as THREE from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import type {Furniture} from './model'

// A light, folding reclining deckchair. Continuous textile sling, timber
// A-frame with hinge pins and adjustable leg-rest rather than a bulky daybed.
export function createTerraceLounger(item:Furniture,elevation:number,wood:THREE.Material,cloth:THREE.Material,metal:THREE.Material){
  const root=new THREE.Group();root.name=item.id;root.position.set(item.x,elevation,item.z)
  const {width:w,depth:d,height:h}=item
  const p=(x:number,y:number,z:number)=>new THREE.Vector3(x,y,z*d)
  const add=(name:string,geometry:THREE.BufferGeometry,material:THREE.Material)=>{
    const mesh=new THREE.Mesh(geometry,material)
    mesh.name='terrace-lounger-'+name;mesh.userData.furniture=item.id;mesh.castShadow=mesh.receiveShadow=true;root.add(mesh);return mesh
  }
  const rail=(name:string,a:THREE.Vector3,b:THREE.Vector3,thickness=.038,finish=wood)=>{
    const delta=b.clone().sub(a)
    const mesh=add(name,new RoundedBoxGeometry(thickness,delta.length(),thickness,1,.005),finish)
    mesh.position.copy(a).lerp(b,.5);mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());return mesh
  }
  const bar=(name:string,a:THREE.Vector3,b:THREE.Vector3,r=.015,finish=wood)=>{
    const delta=b.clone().sub(a),mesh=add(name,new THREE.CylinderGeometry(r,r,delta.length(),10),finish)
    mesh.position.copy(a).lerp(b,.5);mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());return mesh
  }
  const left=.048,right=w-.048
  const spine=[
    [.035,h-.025],[.39,.33],[.56,.285],[.73,.34],[.965,.40]
  ] as const
  for(const x of [left,right]){
    for(let i=1;i<spine.length;i++){
      const [za,ya]=spine[i-1],[zb,yb]=spine[i]
      rail('reclining-frame',p(x,ya,za),p(x,yb,zb),.035)
    }
    // Grounded X-frame. Visible hinge and short recline linkage show how
    // the chair tips back without introducing a simulated movable mechanism.
    rail('folding-leg',p(x,.025,.13),p(x,.47,.69),.043)
    rail('folding-leg',p(x,.025,.81),p(x,.56,.27),.043)
    rail('adjustment-link',p(x,.34,.40),p(x,.56,.27),.025)
    rail('armrest',p(x,.52,.30),p(x,.50,.61),.043)
    rail('armrest-brace',p(x,.51,.59),p(x,.31,.52),.026)
    const sign=x===left?-1:1
    for(const [z,y] of [[.49,.31],[.27,.55],[.62,.42]]){
      const center=p(x,y,z)
      bar('recline-pivot',center.clone().add(new THREE.Vector3(-.018,0,0)),center.clone().add(new THREE.Vector3(.018+sign*.003,0,0)),.011,metal)
    }
  }
  for(const [z,y] of [spine[0],spine[4],[.13,.027],[.81,.027]] as const)bar('crossbar',p(left,y,z),p(right,y,z),.015)
  // Smooth fabric follows the same supporting rails and dips gently into the
  // seat. Model only one small two-sided surface (no layered alpha cards).
  const pos:number[]=[],uv:number[]=[],indices:number[]=[],rows=30,cols=8
  const profile=(z:number)=>{
    for(let i=1;i<spine.length;i++){
      const [za,ya]=spine[i-1],[zb,yb]=spine[i]
      if(z<=zb)return THREE.MathUtils.lerp(ya,yb,(z-za)/(zb-za))
    }
    return spine.at(-1)![1]
  }
  const start=spine[0][0],end=spine[4][0]
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const u=i/cols,t=j/rows,z=start+(end-start)*t
    const x=THREE.MathUtils.lerp(left,right,u)
    const sag=.041*Math.sin(Math.PI*u)*Math.sin(Math.PI*t)
    pos.push(x,profile(z)+.017-sag,z*d);uv.push(u,t)
    if(i<cols&&j<rows){const k=j*(cols+1)+i;indices.push(k,k+cols+1,k+1,k+1,k+cols+1,k+cols+2)}
  }
  const geometry=new THREE.BufferGeometry()
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geometry.setIndex(indices);geometry.computeVertexNormals()
  add('sling',geometry,cloth)
  // Bound hem strips and two light straps on the underside.
  for(const x of [left+.009,right-.009])for(let i=1;i<spine.length;i++){
    const [za,ya]=spine[i-1],[zb,yb]=spine[i]
    bar('bound-edge',p(x,ya+.018,za),p(x,yb+.018,zb),.005,cloth)
  }
  return root
}

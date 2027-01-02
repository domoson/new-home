import * as THREE from 'three'
import {siteBoundary} from './siteSurvey'
import {neighbor8,neighbor8GaragePoint} from './neighbor8'

// Both the rear masonry and the attached garage terminate the need for a
// separate fence. The garage canopy is not a wall and is deliberately excluded.
export const eastFenceStart=neighbor8GaragePoint(neighbor8.garage.x,neighbor8.garageFront)
export const northFenceHeight=1
export const northFencePostHeight=1.12
export const northFenceMeshPitch=.055
export const northFenceWireDiameter=.0028
export const northFenceColor='#909b99'

export function fenceEdge(side:number):[[number,number],[number,number]]{
  return [side===1?eastFenceStart:siteBoundary[side],siteBoundary[(side+1)%siteBoundary.length]]
}

/** Simple existing galvanized chain-link. Continuous thin steel wires
 * form a true open diamond grid rather than a transparent wall/painted plane.
 * Shared instanced cylinder geometry keeps one draw call and realistic shadows. */
export function createNorthChainLink(ground:number,material:THREE.Material){
  const [a,b]=fenceEdge(0),length=Math.hypot(b[0]-a[0],b[1]-a[1])
  const base=.055,h=northFenceHeight-base,items:{from:THREE.Vector3;to:THREE.Vector3;diameter:number}[]=[]
  const point=(s:number,y:number)=>new THREE.Vector3(a[0]+(b[0]-a[0])*s/length,ground+y,a[1]+(b[1]-a[1])*s/length)
  const add=(x0:number,y0:number,x1:number,y1:number,diameter:number)=>{const from=point(x0,y0),to=point(x1,y1);if(from.distanceToSquared(to)>1e-10)items.push({from,to,diameter})}
  const pitch=northFenceMeshPitch
  for(let intercept=-Math.ceil(length/pitch)*pitch;intercept<=h+1e-8;intercept+=pitch){
    const x0=Math.max(0,-intercept),x1=Math.min(length,h-intercept)
    if(x1>x0)add(x0,base+x0+intercept,x1,base+x1+intercept,northFenceWireDiameter)
  }
  for(let intercept=0;intercept<=length+h+1e-8;intercept+=pitch){
    const x0=Math.max(0,intercept-h),x1=Math.min(length,intercept)
    if(x1>x0)add(x0,base+intercept-x0,x1,base+intercept-x1,northFenceWireDiameter)
  }
  // Slim tubular galvanized posts and simple top/bottom tension wires.
  const posts=Math.ceil(length/2.4)
  for(let i=0;i<=posts;i++)add(length*i/posts,0,length*i/posts,northFencePostHeight,.045)
  for(const height of [base,northFenceHeight])add(0,height,length,height,.004)
  const mesh=new THREE.InstancedMesh(new THREE.CylinderGeometry(.5,.5,1,6,1,true),material,items.length)
  const vertical=new THREE.Vector3(0,1,0),dir=new THREE.Vector3(),center=new THREE.Vector3(),quat=new THREE.Quaternion(),scale=new THREE.Vector3(),matrix=new THREE.Matrix4()
  for(const [i,{from,to,diameter}] of items.entries()){
    dir.copy(to).sub(from);center.copy(from).add(to).multiplyScalar(.5)
    scale.set(diameter,dir.length(),diameter);quat.setFromUnitVectors(vertical,dir.normalize())
    mesh.setMatrixAt(i,matrix.compose(center,quat,scale))
  }
  mesh.name='north-chain-link-fence';mesh.userData.gardenLayer='boundary'
  mesh.castShadow=true;mesh.receiveShadow=true;mesh.computeBoundingBox();mesh.computeBoundingSphere()
  return mesh
}

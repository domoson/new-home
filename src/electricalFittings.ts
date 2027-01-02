import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { electricalPlan, electricalPlate } from './electricalPlan'
import type { Floor } from './model'

function roundedRect(w:number,h:number,r:number){
  const s=new THREE.Shape(),a=-w/2,b=-h/2,c=w/2,d=h/2
  s.moveTo(a+r,b);s.lineTo(c-r,b);s.quadraticCurveTo(c,b,c,b+r);s.lineTo(c,d-r);s.quadraticCurveTo(c,d,c-r,d)
  s.lineTo(a+r,d);s.quadraticCurveTo(a,d,a,d-r);s.lineTo(a,b+r);s.quadraticCurveTo(a,b,a+r,b)
  return s
}

/** A restrained warm-white European flush fitting. Rounded 80 mm frame,
 * thin rocker shadow gap, recessed Schuko well (contacts and two pin holes)
 * at metric scale. Templates share materials/geometries across floors;
 * at most four draw submissions per fitting, no new shadow/light pass. */
export function createElectricalFittings(materials:THREE.Material[]){
  const group=new THREE.Group();group.name='interior-electrical-fittings'
  const finishes=['#f1f0eb','#c9cbc5','#686b65','#a7aaa3'].map((color,index)=>{
    const m=new THREE.MeshStandardMaterial({color,roughness:index===3?.38:.63,metalness:index===3?.65:0})
    materials.push(m);return m
  })
  function template(kind:'switch'|'socket',count:1|2){
    const parts:THREE.BufferGeometry[][]=[[],[],[],[]]
    const add=(g:THREE.BufferGeometry,m:number)=>{const copy=g.index?g.toNonIndexed():g; if(copy!==g)g.dispose();parts[m].push(copy)}
    const box=(w:number,h:number,d:number,x:number,y:number,z:number,m:number)=>add(new THREE.BoxGeometry(w,h,d).translate(x,y,z),m)
    const disk=(r:number,thickness:number,x:number,y:number,z:number,m:number)=>add(new THREE.CylinderGeometry(r,r,thickness,20).rotateX(Math.PI/2).translate(x,y,z),m)
    const width=count===2?electricalPlate.double:electricalPlate.single,plate=roundedRect(width,electricalPlate.height,.0035)
    const centers=count===2?[-.0355,.0355]:[0]
    if(kind==='socket')for(const x of centers){
      const hole=new THREE.Path();hole.absarc(x,0,.025,0,Math.PI*2,true);plate.holes.push(hole)
    }
    add(new THREE.ExtrudeGeometry(plate,{depth:.006,bevelEnabled:false,curveSegments:8}).translate(0,0,.0003),0)
    if(kind==='switch'){
      box(.055,.055,.001,0,0,.0065,1)
      add(new THREE.ExtrudeGeometry(roundedRect(.052,.052,.0015),{depth:.0025,bevelEnabled:false,curveSegments:3}).translate(0,0,.0065),0)
    }else for(const x of centers){
      // The well is physically behind the cover face; not a black decal.
      disk(.0245,.002,x,0,.0020,1)
      disk(.0205,.002,x,0,.0036,0)
      for(const pin of [-.0095,.0095])disk(.0028,.0006,x+pin,0,.0048,2)
      for(const edge of [-.018,.018])box(.008,.003,.0019,x,edge,.0052,3)
    }
    return parts.flatMap((list,index)=>{
      if(!list.length)return []
      const geometry=mergeGeometries(list,false)!
      for(const g of list)g.dispose()
      return [{geometry,material:finishes[index]}]
    })
  }
  const templates:Partial<Record<'switch'|'single'|'double',ReturnType<typeof template>>>={}
  function addFloor(floor:Floor,cut:boolean){
    const placed=new THREE.Group();placed.name=`${floor.id}-electrical-fittings`;group.add(placed)
    for(const point of electricalPlan(floor)){
      if(cut&&point.height+electricalPlate.height/2>1.05)continue
      const wall=floor.walls.find(w=>w.id===point.wallId)!
      const fixture=new THREE.Group();fixture.name=`electrical-${point.id}`
      fixture.userData.electricalPoint=point
      if(point.kind==='switch')fixture.userData.wallSwitch=point.circuit
      fixture.position.set(point.x,floor.elevation+point.height,point.z)
      fixture.rotation.y=wall.axis==='x'?(point.face===1?0:Math.PI):(point.face===1?Math.PI/2:-Math.PI/2)
      const key=point.kind==='switch'?'switch':point.sockets===2?'double':'single'
      const meshes=templates[key]??(templates[key]=template(point.kind,point.sockets??1))
      for(const [index,{geometry,material}] of meshes.entries()){
        const mesh=new THREE.Mesh(geometry,material);mesh.name=`${fixture.name}-part-${index}`
        mesh.receiveShadow=true;mesh.castShadow=false;fixture.add(mesh)
      }
      placed.add(fixture)
    }
  }
  return {group,addFloor}
}

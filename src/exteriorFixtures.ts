import * as THREE from 'three'
import { sunPosition, type SceneSettings } from './context'
import type { Floor, Rect, Wall } from './model'
import { fixtureLightFactor } from './lampSwitches'

/**
 * A small coordinated outdoor set: matte graphite shielded downlights on the
 * entrance and terrace, and a single slim trestle/joist-mounted carport bar.
 * The sources are real, finite, shadowed Three lights. In contrast with the
 * indoor irradiance cache they need no room label or selected camera slot.
 */
export const exteriorCircuit = 'EG-exterior'
export const exteriorFixtureIds = {
  entry:'EG-outdoor-entry',
  terrace:'EG-outdoor-terrace',
  carport:'EG-outdoor-carport',
} as const

type FixtureSpec = {
  id:string; floor:'EG'; room:'exterior'; exterior:true; lumens:number;
  kelvin:number; evening:number; beam:number; type:'sconce'|'linear';
  width:number; depth:number; direction:number[]
}
type Options = {
  id:string; position:THREE.Vector3; normal?:THREE.Vector3; width:number;
  height:number; depth:number; lumens:number; kelvin:number; beam:number;
  distance:number; outwardAim:number; bodyName?:string;
}

/** All exterior fixtures are group-mounted in their host coordinates. The
 * diffuser sits visibly outside the housing; source origin is below it, so
 * neither the diffuser nor its own body can cast a bogus self-shadow. */
function createExteriorFixture(options:Options,materials:THREE.Material[]) {
  const {id,position,normal,width,height,depth,lumens,kelvin,beam,distance,outwardAim}=options
  const fixture=new THREE.Group()
  fixture.name=id+'-physical'
  fixture.position.copy(position)
  if(normal)fixture.userData.facadeMount={origin:position.clone(),normal:normal.clone(),width,height}
  if(normal)fixture.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),normal)
  const isWall=normal!==undefined
  const graphite=new THREE.MeshStandardMaterial({color:'#3e4341',roughness:.72,metalness:.18})
  const glowColor=kelvin===2700?'#ffe1b6':'#ffe6c4'
  const diffuserMaterial=new THREE.MeshStandardMaterial({color:'#f2eee6',roughness:.55,emissive:glowColor,emissiveIntensity:0})
  materials.push(graphite,diffuserMaterial)

  const body=new THREE.Mesh(new THREE.BoxGeometry(width,height,depth),graphite)
  body.name=options.bodyName??id+'-housing'
  body.position.set(0,isWall?0:-height/2,isWall?depth/2:0)
  body.castShadow=true;body.receiveShadow=true
  // Small physical fittings are not diffuse GI probes/occluders; dedicated
  // light shadow maps still use the real surrounding building and furniture.
  body.userData.rasterFixture=true

  const diffuserHeight=.0035, diffuserWidth=width-(isWall?.018:.035), diffuserDepth=depth-.012
  const shade=new THREE.Mesh(new THREE.BoxGeometry(diffuserWidth,diffuserHeight,diffuserDepth),diffuserMaterial)
  shade.name=id+'-diffuser'
  shade.position.set(0,isWall?-height/2-diffuserHeight/2:-height-diffuserHeight/2,isWall?depth/2:0)
  shade.castShadow=false;shade.receiveShadow=true;shade.userData.rasterFixture=true

  const aim=new THREE.Vector3(0,-1,outwardAim).normalize()
  const spec:FixtureSpec={id,floor:'EG',room:'exterior',exterior:true,lumens,kelvin,evening:1,beam,type:isWall?'sconce':'linear',width,depth,direction:aim.toArray()}
  shade.userData.giFixture=spec

  // Calibrated to the same scene exposure as our existing indoor fixture
  // photometry, not raw photometric candela for a differently exposed scene.
  const intensity=lumens*.010
  const light=new THREE.SpotLight(glowColor,0,distance,THREE.MathUtils.degToRad(beam/2),.60,2)
  light.name=id+'-source'
  light.position.copy(shade.position).addScaledVector(aim,.025)
  light.target.name=id+'-target'
  light.target.position.copy(light.position).add(aim)
  light.castShadow=true
  light.shadow.mapSize.set(512,512)
  light.shadow.camera.near=.04
  light.shadow.camera.far=distance
  light.shadow.bias=-.00015
  light.shadow.normalBias=.007
  light.shadow.radius=2
  // Initially dark; the controller only enables the beam when the automatic
  // or manual circuit says so, avoiding shadow passes in daylight.
  light.visible=false
  light.userData.exteriorIntensity=intensity
  light.userData.exteriorFixture=id
  fixture.add(body,shade,light,light.target)
  return fixture
}

function nearestSupportedPoint(wall:Wall,target:number,height:number,margin=.075,verticalMargin=.065){
  const length=wall.axis==='x'?wall.width:wall.depth
  const start=wall.axis==='x'?wall.x:wall.z
  const blocked=wall.openings.filter(o=>height+verticalMargin>o.sill && height-verticalMargin<o.sill+o.height)
    .map(o=>[start+o.start-margin,start+o.start+o.width+margin] as [number,number]).sort((a,b)=>a[0]-b[0])
  const ranges:[number,number][]=[]
  let left=start+margin
  const right=start+length-margin
  for(const [a,b] of blocked){
    if(a>left)ranges.push([left,Math.min(a,right)])
    left=Math.max(left,b)
  }
  if(left<=right)ranges.push([left,right])
  const choices=ranges.filter(([a,b])=>b>=a).map(([a,b])=>THREE.MathUtils.clamp(target,a,b))
  return choices.sort((a,b)=>Math.abs(a-target)-Math.abs(b-target))[0]
}

function wallPose(wall:Wall,along:number,height:number){
  switch(wall.id){
    case 'south':return {position:new THREE.Vector3(along,height,wall.z+wall.depth-.002),normal:new THREE.Vector3(0,0,1)}
    case 'north':return {position:new THREE.Vector3(along,height,wall.z+.002),normal:new THREE.Vector3(0,0,-1)}
    case 'west':return {position:new THREE.Vector3(wall.x+.002,height,along),normal:new THREE.Vector3(-1,0,0)}
    default:return {position:new THREE.Vector3(wall.x+wall.width-.002,height,along),normal:new THREE.Vector3(1,0,0)}
  }
}
export function createEntranceFixture(floor:Floor,materials:THREE.Material[]) {
  if(floor.id!=='EG')return
  const common={id:exteriorFixtureIds.entry,width:.102,height:.108,depth:.088,lumens:330,kelvin:2700,beam:106,distance:4.7,outwardAim:.27}
  if(floor.entryRecess){
    const r=floor.entryRecess
    // Same south return of the north-open recess as the originally modelled
    // (but non-emitting) fitting. Above the storage bench / beside the door.
    return createExteriorFixture({...common,bodyName:'entry-recess-wall-light',
      position:new THREE.Vector3(r.x+.20,floor.elevation+1.958,r.z+r.depth+.002),normal:new THREE.Vector3(0,0,-1)},materials)
  }
  const wall=floor.walls.find(w=>['east','south','north','west'].includes(w.id)&&w.openings.some(o=>o.id==='entrance'))
  if(!wall)return
  const door=wall.openings.find(o=>o.id==='entrance')!
  const start=wall.axis==='x'?wall.x:wall.z
  const y=1.96, along=nearestSupportedPoint(wall,start+door.start+door.width+.28,y)
  if(along===undefined)return
  return createExteriorFixture({...common,...wallPose(wall,along,floor.elevation+y)},materials)
}

export function createTerraceFixture(floor:Floor,terrace:Rect,materials:THREE.Material[]) {
  if(floor.id!=='EG')return
  const wall=floor.walls.find(w=>w.id==='south')
  if(!wall)return
  // Above the glazing, centred over the compact dining terrace. Window edits
  // that consume the lintel instead move it to the nearest solid facade pier.
  const height=Math.min(2.35,floor.height-.12)
  const along=nearestSupportedPoint(wall,terrace.x+terrace.width*.54,height,.085,.075)
  if(along===undefined)return
  return createExteriorFixture({id:exteriorFixtureIds.terrace,...wallPose(wall,along,floor.elevation+height),
    width:.128,height:.112,depth:.095,lumens:485,kelvin:2700,beam:112,distance:5.7,outwardAim:.47},materials)
}

export function createCarportFixture(canopy:Rect,carport:Rect,groundY:number,headroom:number,materials:THREE.Material[]) {
  // The actual carport joists run transversely every 42 cm, beginning at
  // canopy.z + .40, with 64 mm thickness on the double layout (43 mm single).
  // Fix the lamp to the underside of an existing joist, not the roof skin.
  const double=carport.width>=4,joistDepth=double?.064:.043
  const first=canopy.z+.40, centre=carport.z+carport.depth*.48
  const joist=first+THREE.MathUtils.clamp(Math.round((centre-first)/.42),0,Math.floor((canopy.z+canopy.depth-.26-first)/.42))*.42
  return createExteriorFixture({id:exteriorFixtureIds.carport,position:new THREE.Vector3(carport.x+carport.width*(double?.58:.5),groundY+headroom+.102,joist+joistDepth/2),
    width:double?1.18:.86,height:.037,depth:double?.052:.036,lumens:double?950:690,kelvin:3000,beam:132,distance:6.5,outwardAim:0},materials)
}

/** Seat the solid wall-mounted housing on the actual outer board face.
 * A 62–82mm ventilated cladding build-up otherwise swallows the diffuser and
 * its raycast point. Sample the contact footprint, including custom coverage,
 * and move the fitting, emitter and target together. The original structural
 * mounting point is never mutated. */
export function seatExteriorWallFixture(fixture:THREE.Object3D,cladding:THREE.Object3D) {
  const mount=fixture.userData.facadeMount as {origin:THREE.Vector3;normal:THREE.Vector3;width:number;height:number;last?:THREE.Object3D|null}|undefined
  if(!mount || !fixture.parent)return
  const mesh=cladding.children[0]??null
  if(mount.last===mesh)return
  mount.last=mesh
  const parent=fixture.parent
  parent.updateWorldMatrix(true,false);cladding.updateWorldMatrix(true,true)
  const base=parent.localToWorld(mount.origin.clone())
  const normal=mount.normal.clone().transformDirection(parent.matrixWorld)
  const tangent=new THREE.Vector3(normal.z,0,-normal.x)
  const up=new THREE.Vector3(0,1,0)
  let projection=0
  for(const a of [-.42,0,.42])for(const b of [-.42,0,.42]){
    const center=base.clone().addScaledVector(tangent,mount.width*a).addScaledVector(up,mount.height*b)
    const start=center.clone().addScaledVector(normal,.12)
    const ray=new THREE.Raycaster(start,normal.clone().negate(),0,.12)
    const hit=ray.intersectObjects(cladding.children,true)[0]
    if(hit)projection=Math.max(projection,hit.point.clone().sub(center).dot(normal)-.001)
  }
  fixture.position.copy(mount.origin).addScaledVector(mount.normal,projection)
  fixture.updateWorldMatrix(false,true)
  fixture.traverse(o=>{if(o instanceof THREE.SpotLight)o.shadow.needsUpdate=true})
}

/** The actual outdoor light and opal share the same manual/automatic fixture
 * switch. This controller is updated with scene settings, not every frame or
 * camera direction. It does not own model geometry or shadow-map resources. */
export function createExteriorFixtureLighting(group:THREE.Object3D) {
  const fixtures: {shade:THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>; spec:FixtureSpec; light:THREE.SpotLight}[]=[]
  group.traverse(object=>{
    if(!(object instanceof THREE.Mesh)||!(object.material instanceof THREE.MeshStandardMaterial))return
    const spec=object.userData.giFixture as FixtureSpec|undefined
    if(!spec?.exterior)return
    const light=object.parent?.children.find(child=>child instanceof THREE.SpotLight&&child.userData.exteriorFixture===spec.id)
    if(light instanceof THREE.SpotLight)fixtures.push({shade:object,spec,light})
  })
  return {update(settings:SceneSettings){
    const altitude=sunPosition(settings.hour,settings.season).altitude
    for(const {shade,spec,light} of fixtures){
      const factor=fixtureLightFactor(settings,exteriorCircuit,spec.id,spec.evening,altitude)
      const wasVisible=light.visible, enabled=factor>.001
      shade.material.emissiveIntensity=factor*2.6
      light.intensity=enabled?factor*light.userData.exteriorIntensity:0
      light.visible=enabled
      if(enabled&&!wasVisible)light.shadow.needsUpdate=true
    }
  }}
}

import { seatNicheStudy } from './seatNicheStudy'
import { architectStudy, architectV2 } from './architectStair'
import * as THREE from 'three'
import fixtures from './photoFixtures.json'
import { floorSlabs, house, makeFloor, roofInnerElevation, roofWindowsFor } from './model'
import type { Floor, FloorId, Rect } from './model'
import { atticRafters, ceilingBeams, ceilingForFloor, exposedMountRise, isTimberCeiling, timberCeilingLevels } from './interiorCeiling'
import type { CeilingFinish } from './interiorCeiling'

type Fixture = Omit<typeof fixtures[number], 'ceilingY'> & { ceilingY?: number }
// Existing fixture types, photometry and mounting heights on the revised plan.
// Omit the old niche, wall lights and bedside lamps where their support moved.
const studyMounts: Record<string, [number,number,string]> = {
  'EG-kitchen-worktop':[6.18,4.26,'living'], 'EG-kitchen-peninsula':[6.07,5.82,'living'],
  'EG-pendant-1':[4.85,8.405,'living'],
  'EG-hall-west':[1.91,8.58,'living'], 'EG-hall-east':[5.32,1.51,'entry'],
  'EG-passage':[2.61,4.57,'pantry'], 'EG-wc':[3.05,1.54,'wc'], 'EG-utility':[1.35,1.61,'tech'],
  'EG-stair':[.402,4.88,'stairs'], 'OG-stair':[.402,4.88,'stairs'],
  'OG-bath-opal':[2.07,1.56,'bath'], 'OG-store':[5.36,2.50,'guest'],
  'OG-bedroom':[5.63,7.61,'bedroom'], 'OG-office':[2.29,8.50,'office'],
  'OG-hall-0':[2.61,3.54,'hall'], 'OG-hall-1':[2.61,5.89,'hall'],
  'DG-north':[5.05,4.6,'child-north'], 'DG-south':[3.76,7.05,'child-south'], 'DG-hall':[2.65,4.1,'hall'],
}
const feedbackMounts: Record<string,[number,number,string]> = {
  ...studyMounts,
  'EG-kitchen-worktop':[6.18,4.7,'living'], 'EG-kitchen-peninsula':[4.515,5.22,'living'],
  'EG-pendant-1':[4.775,8.46,'living'],
  'EG-hall-west':[1.96,8.65,'living'], 'EG-hall-east':[5.36,1.55,'entry'],
  'EG-passage':[3.18,4.50,'living'], 'OG-laundry':[5.53,1.55,'hwr'],
  'OG-store':[5.15,3.98,'gallery'], 'OG-bath-opal':[2.05,1.56,'bath'],
}
const lamps = architectStudy ? fixtures.flatMap(light => {
  const mount = (architectV2 ? feedbackMounts : studyMounts)[light.id]
  if (!mount) return ['DG-north-desk','DG-south-desk'].includes(light.id) ? [light] : []
  const [x,z,room] = mount
  return [{...light, ...(architectV2 && light.id==='EG-kitchen-peninsula' ? {width:.16,depth:1.04}:{}), room, position:[x,light.position[1],z], target:[x+light.target[0]-light.position[0],light.target[1],z+light.target[2]-light.position[2]]}]
}) : seatNicheStudy ? fixtures.map(light=>{
  const mount:Record<string,[number,number]> = {
    'EG-pendant-1':[4.64,8.11],
    'EG-sofa-lamp':[2.42,9.95],
  }
  const point=mount[light.id]
  if (!point) return light
  const [x,z]=point
  return {...light,position:[x,light.position[1],z],target:[x+light.target[0]-light.position[0],light.target[1],z+light.target[2]-light.position[2]]}
}) : fixtures

// Keep ceiling canopies away from the beam flank, not just its underside.
// Search around the intended fitting axis in millimetre steps; the nearest
// free bay preserves the dining/peninsula alignment and the room arrangement.
function nearestBoardZ(beams: ReturnType<typeof ceilingBeams>, x: number, z: number, halfWidth: number, halfDepth: number, min = z - .63, max = z + .63) {
  const levels = timberCeilingLevels('EG')!
  const clearance = .012
  for (let i = 0; i <= 630; i++) {
    for (const candidate of i ? [z - i / 1000, z + i / 1000] : [z]) {
      if (candidate < min || candidate > max) continue
      if (Math.abs(exposedMountRise('EG', beams, x, candidate, halfWidth + clearance, halfDepth + clearance) - (levels.bay - levels.plaster)) < 1e-8) return candidate
    }
  }
  return z
}

export type FixtureGeometry = { plans?: Floor[]; ceilingVisible?: boolean }
const furnitureSupport: Record<string,string> = {
  'DG-north-desk':'child1-desk', 'DG-south-desk':'child2-desk',
  'DG-north-bed':'child1-nightstand', 'DG-south-bed':'child2-nightstand',
  'OG-study':'study-desk', 'OG-bed-n':'nightstand-n', 'OG-bed-s':'nightstand-s',
}
const inside = (r:Rect,x:number,z:number,margin=0)=>x>=r.x+margin && x<=r.x+r.width-margin && z>=r.z+margin && z<=r.z+r.depth-margin
const intersects = (r:Rect,x:number,z:number,rx:number,rz:number)=>x+rx>r.x && x-rx<r.x+r.width && z+rz>r.z && z-rz<r.z+r.depth
const ceilingType = (type:string)=>['flush','pendant','linear-pendant','linear'].includes(type)

// Lamps are tied to the furniture that actually exists in this plan. A desk
// can move across the room between variants; a copied world position cannot.
function supportedFixture(spec:Fixture,plan:Floor):Fixture|undefined {
  if(spec.id==='EG-pendant-1'){
    // One quiet opal pendant, centered over the actual table's long axis.
    const table=plan.furniture.find(f=>f.id==='dining')
    if(table){
      const x=table.x+table.width/2,z=table.z+table.depth/2
      return {...spec,width:.075,depth:Math.min(1.42,table.depth-.4),position:[x,spec.position[1],z],target:[x,plan.elevation+table.height,z]}
    }
  }
  if(spec.id==='OG-bath-shower'){
    const shower=plan.furniture.find(f=>f.id==='bath-shower')
    if(!shower)return
    const x=shower.x+shower.width/2,z=shower.z+shower.depth/2
    return {...spec,position:[x,spec.position[1],z],target:[x,plan.elevation,z]}
  }
  const supportId=furnitureSupport[spec.id]
  if(supportId) {
    const item=plan.furniture.find(f=>f.id===supportId)
    if(!item) return
    const baseY=plan.elevation+(item.bottom??0)+item.height
    const [oldX,oldY,oldZ]=spec.position
    const radius=spec.width*.36+.012
    let x=oldX,z=oldZ
    const task=spec.type==='task'
    if(!inside(item,x,z,radius)) {
      // Keep task lamps out of the main working area and head space.
      x=item.x+Math.min(.20,item.width*.25)
      z=item.z+Math.min(.20,item.depth*.25)
    }
    if(spec.id==='OG-study'&&item.depth===1.42){x=item.x+.19;z=item.z+item.depth-.15}
    const y=baseY+oldY-spec.baseY!
    let target=task ? [item.x+item.width/2,baseY,item.z+item.depth/2] : [x,plan.elevation,z]
    // Aim the little children's bedside hood towards the book/pillow, not
    // unhelpfully straight down the cabinet front. Keep its actual base.
    if(spec.id==='DG-north-bed'||spec.id==='DG-south-bed'){
      const bed=plan.furniture.find(f=>f.id===(spec.id==='DG-north-bed'?'child1-bed':'child2-bed'))
      if(bed)target=[Math.min(bed.x+bed.width-.2,x),plan.elevation+bed.height+.1,bed.z+bed.depth/2]
    }
    return {...spec,baseY,position:[x,y,z],target}
  }
  if(spec.id==='EG-coffee-niche' || spec.id==='EG-coat-bench') {
    const coffee=spec.id==='EG-coffee-niche'
    const item=plan.furniture.find(f=>f.id===(coffee?'string-pocket-coffee':'entry-overhead'))
    if(!item || item.bottom==null) return
    const x=item.x+item.width/2,z=item.z+item.depth/2,bottom=plan.elevation+item.bottom
    // Coffee shelf faces east; the bar runs along its long north/south axis.
    return {...spec,width:coffee ? .017 : Math.min(.73,item.width-.04),depth:coffee ? Math.min(.495,item.depth-.04) : .02,
      ceilingY:bottom,position:[x,bottom-.014,z],target:[x,plan.elevation,z]}
  }
  if(spec.id==='OG-vanity') {
    const item=plan.furniture.find(f=>f.id==='bath-vanity')
    if(!item) return
    const wallZ=item.z-.01,x=item.x+item.width/2,y=plan.elevation+2.095,z=wallZ+.035
    return {...spec,wallZ,width:Math.min(spec.width,item.width-.1),position:[x,y,z],target:[x,plan.elevation+item.height,item.z+item.depth/2]}
  }
  return spec
}

// The sloped roof has true openings at its roof windows and a crease at the
// ridge. Select the nearest solid patch over the room and actual walkable
// slab, rather than hanging a lamp over a stair opening or glazing.
function dgCeilingAnchor(spec:Fixture,plan:Floor, beams:ReturnType<typeof atticRafters>=[], sameSlope?:number):[number,number]|undefined {
  const [x,,z]=spec.position, radius=Math.max(spec.width,spec.depth)/2+.035
  const room=plan.rooms.find(r=>r.id===spec.room)
  if(!room) return
  const slabs=floorSlabs('DG'),windows=roofWindowsFor(plan.bathPlan)
  const acceptable=(px:number,pz:number)=>{
    const points=[[px,pz],...[1,-1].flatMap(a=>[1,-1].map(b=>[px+a*radius,pz+b*radius]))]
    return (sameSlope===undefined||(pz-house.depth/2)*(sameSlope-house.depth/2)>0) && !beams.some(b=>intersects(b,px,pz,radius,radius)) && Math.abs(pz-house.depth/2)>radius && points.every(([u,v])=>room.parts.some(p=>inside(p,u,v)) && slabs.some(p=>inside(p,u,v)))
      && !windows.some(w=>intersects(w,px,pz,radius,radius))
      && Math.min(roofInnerElevation(pz-radius),roofInnerElevation(pz+radius))-plan.elevation>2.20
  }
  if(acceptable(x,z))return [x,z]
  // The roof grid has narrow free bays; look continuously across the intended
  // anchor before trying more distant points. No beam recess for a lamp.
  if(beams.length)for(let i=1;i<=180;i++)for(const px of [x-i*.005,x+i*.005])if(acceptable(px,z))return [px,z]
  const candidates: [number,number][]=[]
  const rowCenters=[...new Set(beams.map(b=>b.x+b.width/2))].sort((a,b)=>a-b)
  const bayCenters=rowCenters.slice(1).map((right,i)=>(right+rowCenters[i])/2)
  for(const px of bayCenters)for(const part of room.parts)for(let v=part.z;v<=part.z+part.depth;v+=.05)if(acceptable(px,v))candidates.push([px,v])
  for(const part of room.parts) for(let u=part.x;u<=part.x+part.width;u+=.05) for(let v=part.z;v<=part.z+part.depth;v+=.05)
    if(acceptable(u,v)) candidates.push([u,v])
  return candidates.sort((a,b)=>(a[0]-x)**2+(a[1]-z)**2-(b[0]-x)**2-(b[1]-z)**2)[0]
}

export const fixtureModelGroupName = 'house-east-physical-lamps'
export function createFixtureModels(floors: FloorId[] | null, furnished: boolean, offsetX = 0, offsetZ = 0, geometry:FixtureGeometry={}) {
  const group = new THREE.Group()
  group.name = fixtureModelGroupName
  const brass = new THREE.MeshStandardMaterial({ color: '#8b7157', metalness: .56, roughness: .38 })
  const cable = new THREE.MeshStandardMaterial({ color: '#38362e' })
  const trim = new THREE.MeshStandardMaterial({ color: '#f2eee5', roughness: .43 })
  // Painted powder-coated metal rather than shiny decorative brass. Keep
  // a restrained palette: warm chalk for architecture, sage/slate and one
  // earthy clay accent for small reading/task lamps.
  const chalk = new THREE.MeshStandardMaterial({color:'#dddcd2',roughness:.72,metalness:.10})
  const sage = new THREE.MeshStandardMaterial({color:'#788674',roughness:.70,metalness:.10})
  const slate = new THREE.MeshStandardMaterial({color:'#67767d',roughness:.70,metalness:.10})
  const clay = new THREE.MeshStandardMaterial({color:'#a76a58',roughness:.72,metalness:.08})
  const neutralFixture=(id:string)=>id.startsWith('EG-kitchen-')||id==='EG-pendant-1'||id==='EG-lounge-uplight'||id==='EG-living-opal'||id==='EG-utility-service'||id.includes('-stair')||id.startsWith('DG-hall')||id.endsWith('-corner')
  const finishFor=(id:string)=>id==='EG-sofa-lamp'||id==='DG-south-desk'||id==='OG-study'?slate:id==='DG-north-desk'?sage:id==='DG-south-bed'?clay:id==='DG-north-bed'||neutralFixture(id)?chalk:brass
  const cylinder = new THREE.CylinderGeometry(1, 1, 1, 24)
  const sphere = new THREE.SphereGeometry(1, 24, 16)
  const taskHood = new THREE.CylinderGeometry(.5,.32,1,24)
  const disk = new THREE.CircleGeometry(.5, 28)
  const stripFace = new THREE.PlaneGeometry(1,1)
  const box = new THREE.BoxGeometry(1, 1, 1)
  const models: { spec: Fixture; fixture: THREE.Group; beamRise: number; dgTimberOffset?:THREE.Vector3; diffuser: THREE.MeshStandardMaterial; position: THREE.Vector3; rotation: THREE.Quaternion; color: THREE.Color; globe: boolean; strip: boolean }[] = []
  const beams = { EG: ceilingBeams('EG'), OG: ceilingBeams('OG') }
  const adjustCables: {floor:FloorId; adjust:(exposed:boolean)=>void}[] = []
  let groundFinish: CeilingFinish = 'plaster', upperFinish: CeilingFinish = 'plaster', atticFinish: CeilingFinish = 'plaster'
  const plans=new Map((geometry.plans??(floors??['EG','OG','DG']).map(f=>makeFloor(f as FloorId))).map(f=>[f.id,f]))
  for (const source of lamps) {
    const id = source.id,floor=source.floor as FloorId,plan=plans.get(floor)
    if(!plan || (floors && !floors.includes(floor))) continue
    const original=supportedFixture(source,plan)
    if(!original)continue
    if(geometry.ceilingVisible===false && ceilingType(original.type))continue
    const openDg = id === 'DG-north' || id === 'DG-south' || id === 'DG-hall'
    const anchor=openDg?dgCeilingAnchor(original,plan):undefined
    if(openDg&&!anchor)continue
    const south=anchor?.[1]??original.position[2]
    const roofMount = anchor ? roofInnerElevation(south) : undefined
    const timberAnchor=anchor?dgCeilingAnchor({...original,position:[anchor[0],original.position[1],anchor[1]]},plan,atticRafters(roofWindowsFor(plan.bathPlan)),anchor[1]):undefined
    const dgTimberOffset=anchor&&timberAnchor?new THREE.Vector3(timberAnchor[0]-anchor[0],roofInnerElevation(timberAnchor[1])-roofInnerElevation(anchor[1]),timberAnchor[1]-anchor[1]):undefined
    const roofPoint=anchor&&new THREE.Vector3(anchor[0]+offsetX,roofMount!,south+offsetZ)
    // The local upward axis must be the actual roof normal. A +z rising
    // plane has a north-facing normal, not a +z normal.
    const slope=anchor?(roofInnerElevation(south+.001)-roofInnerElevation(south-.001))/.002:0
    const roofNormal=new THREE.Vector3(0,1,-slope).normalize()
    const flushPoint=roofPoint?.clone().addScaledVector(roofNormal,-.070)
    let spec: Fixture = roofMount === undefined ? original : {
      ...original, type:'flush',
      ceilingY: roofMount, position:[flushPoint!.x-offsetX,flushPoint!.y,flushPoint!.z-offsetZ],
      target:[flushPoint!.x-offsetX-roofNormal.x,flushPoint!.y-roofNormal.y,flushPoint!.z-offsetZ-roofNormal.z],
    }
    // Current E3.1 and Sitznische: fixtures attach to the boards at the top
    // of the bays. Keep suspended lamp bodies at their authored task height;
    // only the cable is extended to the higher board.
    const boardMount = spec.floor === 'EG' && !architectStudy && ['flush','pendant','linear-pendant','linear'].includes(spec.type)
    if (boardMount && spec.type !== 'linear' && !(spec.type==='linear-pendant'&&spec.depth>spec.width)) {
      const [x,y,z] = spec.position
      const halfWidth = spec.type === 'flush' ? spec.width / 2 : spec.type === 'linear-pendant' ? spec.width * .34 + .024 : .048
      const halfDepth = spec.type === 'flush' ? spec.depth / 2 : spec.type === 'linear-pendant' ? .024 : .048
      // The two entry lights read as one row along the hall.
      const hallPair = id === 'EG-hall-west' || id === 'EG-hall-east'
      const adjustedZ = nearestBoardZ(beams.EG,x,hallPair ? 1.255 : z,hallPair ? .1725 : halfWidth,hallPair ? .1725 : halfDepth)
      spec = {...spec, position:[x,y,adjustedZ], target:[spec.target[0],spec.target[1],spec.target[2]+adjustedZ-z]}
    }
    const { type, position: [localX,y,localZ], width, depth, ceilingY, baseY } = spec
    if (floors && !floors.includes(spec.floor as FloorId)) continue
    if (!furnished && (baseY != null || type === 'strip' || (type === 'pendant' && !openDg))) continue
    const x = localX + offsetX, z = localZ + offsetZ
    const finish=finishFor(id), paintedCable=neutralFixture(id)?chalk:cable
    const readingFloor=id==='EG-sofa-lamp'
    const linear = type === 'linear' || type === 'linear-pendant'
    const ceilingMounted = type === 'flush' || type === 'pendant' || linear
    const groupBeams = spec.floor === 'EG' || spec.floor === 'OG' ? beams[spec.floor] : []
    const riseAt = (px: number, pz: number, w: number, d: number) =>
      exposedMountRise(spec.floor as FloorId, groupBeams, px, pz, w, d)
    const beamRise = boardMount && type !== 'flush' ? 0 : ceilingMounted ? riseAt(localX, localZ, width / 2, depth / 2) : 0
    const cableMounts: { wire: THREE.Mesh; canopy: THREE.Mesh; reach: number }[] = []
    const fixture = new THREE.Group()
    fixture.name = `${id}-physical`
    group.add(fixture)
    const stem = (bottom: number, top: number, radius: number, material: THREE.Material, dx = 0, dz = 0) => {
      if (top <= bottom) return
      const part = new THREE.Mesh(cylinder, material)
      part.scale.set(radius, top - bottom, radius)
      part.position.set(x + dx, (top + bottom) / 2, z + dz)
      fixture.add(part)
      return part
    }
    const rod=(a:THREE.Vector3,b:THREE.Vector3,radius:number,material:THREE.Material)=>{
      const direction=b.clone().sub(a)
      const length=direction.length()
      if(length<.001)return
      const part=new THREE.Mesh(cylinder,material)
      part.position.copy(a).lerp(b,.5)
      part.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),direction.normalize())
      part.scale.set(radius,length,radius)
      fixture.add(part)
    }
    const color = new THREE.Color('#ffbf80').lerp(new THREE.Color('#ffdfbf'), (spec.kelvin - 2600) / 900)
    // Photometry and shape are separate: even a broad diffuse opal bar or
    // disc remains that physical fixture, not an oversized sphere.
    const globe=spec.beam>200&&['pendant','floor','bedside'].includes(type)
    const strip = type === 'strip' || type === 'sconce' || type === 'uplight' || linear
    const aim = new THREE.Object3D()
    aim.position.set(x,y,z)
    if(readingFloor){
      // A tiny articulated reading arm; base stays at the planned free-floor
      // position while the hood moves toward the sofa, not over glazing.
      const towards=new THREE.Vector3(spec.target[0]-localX,0,spec.target[2]-localZ).normalize()
      aim.position.addScaledVector(towards,.27)
    }
    const diffuser = new THREE.MeshStandardMaterial({ color: '#f3e7d8', emissive: color, emissiveIntensity: 0 })
    // The analytical light supplies the flux. Place the visible diffuser
    // behind it and don't let opal covers occlude their own sources.
    const opal = type === 'flush'
    const shade = new THREE.Mesh(linear?box:globe || opal ? sphere : strip ? stripFace : disk, diffuser)
    shade.name = id + '-diffuser'
    shade.position.copy(aim.position)
    fixture.add(shade)
    if (opal && openDg && roofPoint) {
      // Flush versions seat directly against the sloped lining, not at a
      // guessed horizontal height below it. The analytical emitter remains
      // just below the physical diffuser.
      aim.lookAt(aim.position.clone().sub(roofNormal))
      shade.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),roofNormal)
      shade.scale.set(width/2,.016,depth/2)
      shade.position.copy(roofPoint).addScaledVector(roofNormal,-.052)
      const mount=new THREE.Mesh(cylinder,chalk)
      mount.scale.set(width*.495,.05,depth*.495)
      mount.quaternion.copy(shade.quaternion)
      mount.position.copy(roofPoint).addScaledVector(roofNormal,-.025)
      mount.name=id+'-ceiling-mount'
      fixture.add(mount)
    } else if (!globe) {
      if(type==='strip'&&spec.floor==='EG'&&spec.ceilingY!==undefined) aim.rotation.set(Math.PI/2,0,0)
      else aim.lookAt(new THREE.Vector3(spec.target[0] + offsetX, spec.target[1], spec.target[2] + offsetZ))
      shade.quaternion.copy(aim.quaternion)
      shade.rotateY(Math.PI)
      shade.scale.set(width,depth,1)
      if (opal) {
        const rise = ceilingY === undefined ? .06 : ceilingY - y
        const localCeiling = openDg ? Math.min(roofInnerElevation(south - depth / 2), roofInnerElevation(south + depth / 2)) : ceilingY ?? y + rise
        const lensDepth = .022
        shade.scale.set(width / 2, depth / 2, lensDepth)
        shade.position.y += lensDepth * .75
        stem(y + .022, Math.max(y + .026, localCeiling - .01), width * .495, chalk)
        const mount = stem(y + .029, ceilingY ?? y + rise, width * (openDg ? .12 : .33), trim)
        if (mount) mount.name = id + '-ceiling-mount'
      }
      const housing = (w: number, h: number, thickness: number, behind: number, material = finish) => {
        const mesh = new THREE.Mesh(box, material)
        mesh.position.copy(aim.position).add(new THREE.Vector3(0, 0, -behind).applyQuaternion(aim.quaternion))
        mesh.quaternion.copy(aim.quaternion)
        mesh.scale.set(w,h,thickness)
        fixture.add(mesh)
      }
      if (linear) {
        // A continuous, recessed opal diffuser inside a freestanding bar,
        // not individual emitters in the room ceiling.
        // Real opal volume (not just a glowing plane), so the linear lens
        // reads as an elegant slim bar also viewed from eye level.
        shade.scale.set(width,depth,.012)
        shade.position.copy(aim.position).add(new THREE.Vector3(0,0,-.006).applyQuaternion(aim.quaternion))
        housing(width + .018, depth + .018, .035, .028)
        if (type === 'linear' && ceilingY) {
          if (boardMount) {
            // The long worktop strip crosses several joists, so its body
            // stays below them. Two short hangers extend to clear bays above.
            const span = depth / 2 - .075
            for (const side of [-1,1]) {
              const point = nearestBoardZ(beams.EG,localX,localZ+side*depth/4,.024,.024,localZ-span,localZ+span)
              const dz = point-localZ
              const wire = stem(y+.046,ceilingY,.004,paintedCable,0,dz)
              const canopy = stem(ceilingY-.012,ceilingY,.024,finish,0,dz)
              if (wire && canopy) {
                canopy.name = id + '-ceiling-mount'
                cableMounts.push({wire,canopy,reach:riseAt(localX,point,.024,.024)})
              }
            }
          } else {
            // Historical layout: use clips directly under crossing joists.
            const crossings = groupBeams.map(beam => beam.z + beam.depth / 2)
              .filter(bz => Math.abs(bz - localZ) < depth / 2 - .075 && Math.abs(riseAt(localX,bz,.033,.025) - beamRise) < 1e-8)
            for (const clip of crossings.length ? crossings : [localZ - depth / 4, localZ + depth / 4]) {
              const bracket = new THREE.Mesh(box, finish)
              bracket.position.set(x, (y + .046 + ceilingY) / 2, clip + offsetZ)
              bracket.scale.set(.068, Math.max(.003, ceilingY - y - .046), .05)
              fixture.add(bracket)
            }
          }
        }
      } else if (type === 'strip' && spec.ceilingY !== undefined && spec.floor==='EG') {
        // Thin fixed housing meets its own shelf/overhead cupboard underside.
        housing(width+.005,depth+.005,.012,.008,trim)
      } else if (type === 'strip' && spec.wallZ !== undefined) {
        housing(width+.025,depth+.022,.025,.02,trim)
        const mount=new THREE.Mesh(box,trim)
        const gap=z-(spec.wallZ+offsetZ)
        mount.scale.set(width+.025,.045,gap)
        mount.position.set(x,y,z-gap/2)
        fixture.add(mount)
      } else if (type === 'task' || readingFloor || type==='bedside') {
        const hood = new THREE.Mesh(taskHood, finish)
        hood.position.copy(aim.position).add(new THREE.Vector3(0,0,-.045).applyQuaternion(aim.quaternion))
        hood.quaternion.copy(aim.quaternion)
        hood.rotateX(Math.PI / 2)
        hood.scale.set(width + .008,.085,depth + .008)
        fixture.add(hood)
      } else if (type === 'sconce' || type === 'uplight') {
        housing(width + .025, depth + .022, .067, .036)
        if (spec.wallX !== undefined) {
          const mount = new THREE.Mesh(box, finish)
          const gap = localX - spec.wallX
          mount.scale.set(Math.abs(gap), .057, type === 'uplight' ? Math.min(.35,depth+.025) : .085)
          mount.position.set(spec.wallX + offsetX + gap / 2, y - .038, z)
          mount.name=id+'-wall-mount'
          fixture.add(mount)
        }
      }
      aim.translateZ(.003)
    } else shade.scale.setScalar(width / 2)
    if (type === 'pendant' && ceilingY) {
      stem(y + width * .47, y + width * .6, .031, finish)
      const wire = stem(y + width * .6, openDg ? ceilingY-.025/roofNormal.y : ceilingY, .004, paintedCable)
      const canopy = new THREE.Mesh(cylinder, finish)
      canopy.scale.set(.048,.025,.048)
      canopy.name = id + '-ceiling-mount'
      if(openDg&&roofPoint) {
        canopy.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),roofNormal)
        canopy.position.copy(roofPoint).addScaledVector(roofNormal,-.0125)
      } else canopy.position.set(x, ceilingY - (boardMount ? .0125 : .012), z)
      fixture.add(canopy)
      if (wire && !openDg) cableMounts.push({ wire, canopy, reach: riseAt(localX,localZ,.048,.048) - beamRise })
    }
    if (type === 'linear-pendant' && ceilingY) {
      const alongZ=depth>width
      for (const side of [-1,1]) {
        const dx=alongZ?0:side*width*.34
        const preferredZ=localZ+(alongZ?side*depth*.34:0)
        // Each cable can independently meet a free timber-board bay, while
        // the opal bar stays centered over the dining table.
        const supportZ=alongZ&&boardMount?nearestBoardZ(beams.EG,localX+dx,preferredZ,.024,.024,localZ-depth/2+.065,localZ+depth/2-.065):preferredZ
        const dz=supportZ-localZ
        const wire=stem(y+.045,ceilingY,.0025,paintedCable,dx,dz)
        const canopy=stem(ceilingY-.02,ceilingY,.024,finish,dx,dz)
        if(wire&&canopy){
          canopy.name=id+'-ceiling-mount'
          cableMounts.push({wire,canopy,reach:riseAt(localX+dx,supportZ,.024,.024)-beamRise})
        }
      }
    }
    if (baseY != null) {
      stem(baseY, baseY + .018, readingFloor ? .14 : width*.36, finish)
      if(readingFloor){
        const elbow=new THREE.Vector3(x,y-.25,z)
        // aim was moved a few mm down the emitted direction; the rod ends
        // at the back of the hood instead of crossing its opal aperture.
        const hoodBack=aim.position.clone().add(new THREE.Vector3(0,0,-.085).applyQuaternion(aim.quaternion))
        rod(new THREE.Vector3(x,baseY+.018,z),elbow,.009,finish)
        rod(elbow,hoodBack,.007,finish)
      }else stem(baseY, y - (globe ? width * .46 : .02), .009, finish)
    }
    adjustCables.push({floor:spec.floor as FloorId,adjust:(exposed) => {
      // Only local transforms, no new geometry or lighting resources.
      for (const { wire, canopy, reach } of cableMounts) {
        const step = exposed ? reach : -reach
        wire.position.y += step / 2
        wire.scale.y += step
        canopy.position.y += step
      }
    }})
    // Photometry follows the actual supported fixture (including shifted
    // cupboard, roof and seat-niche mounts). The renderer samples this mesh
    // after its current world transform rather than inventing a second lamp.
    shade.userData.giFixture = { id:spec.id,floor:spec.floor,room:spec.room,lumens:spec.lumens,kelvin:spec.kelvin,evening:spec.evening,day:spec.day,
      beam:spec.beam,type:spec.type,width:spec.width,depth:spec.depth,direction:new THREE.Vector3(0,0,1).applyQuaternion(aim.quaternion).toArray() }
    // Physical fixtures are opaque receivers inside the house. Leaving
    // receiveShadow false draws bright sunlit cables, bases and housings
    // even behind closed shutters and opaque roofs. Do not make their tiny
    // analytical emitters self-occlude: retain the existing no-cast policy.
    fixture.traverse(part=>{if(part instanceof THREE.Mesh){part.receiveShadow=true;part.castShadow=false}})
    models.push({ spec, fixture, diffuser, beamRise, dgTimberOffset, position: aim.position, rotation: aim.quaternion, color, globe, strip })
  }
  return {
    group, models,
    setCeiling(ground: CeilingFinish, upper: CeilingFinish = ground, attic: CeilingFinish = 'plaster') {
      if (ground === groundFinish && upper === upperFinish && attic === atticFinish) return false
      for (const model of models) {
        const exposed = isTimberCeiling(ceilingForFloor(model.spec.floor as FloorId,ground,upper,attic))
        if(model.dgTimberOffset)model.fixture.position.copy(exposed?model.dgTimberOffset:new THREE.Vector3())
        else model.fixture.position.y = exposed ? model.beamRise : 0
      }
      for (const cable of adjustCables) {
        const exposed=isTimberCeiling(ceilingForFloor(cable.floor,ground,upper))
        const before=isTimberCeiling(ceilingForFloor(cable.floor,groundFinish,upperFinish))
        if (exposed!==before) cable.adjust(exposed)
      }
      groundFinish=ground; upperFinish=upper;atticFinish=attic
      return true
    },
    dispose() {
      group.removeFromParent()
      for (const resource of [cylinder, sphere, taskHood, disk, stripFace, box, brass, cable, trim, chalk, sage, slate, clay, ...models.map(model => model.diffuser)]) resource.dispose()
    },
  }
}

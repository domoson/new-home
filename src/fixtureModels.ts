import { seatNicheStudy } from './seatNicheStudy'
import { architectStudy, architectV2 } from './architectStair'
import * as THREE from 'three'
import fixtures from './photoFixtures.json'
import { roofInnerElevation } from './model'
import type { FloorId } from './model'
import { ceilingBeams, ceilingForFloor, exposedMountRise, isTimberCeiling, timberCeilingLevels } from './interiorCeiling'
import type { CeilingFinish } from './interiorCeiling'

type Fixture = Omit<typeof fixtures[number], 'ceilingY'> & { ceilingY?: number }
// Existing fixture types, photometry and mounting heights on the revised plan.
// Omit the old niche, wall lights and bedside lamps where their support moved.
const studyMounts: Record<string, [number,number,string]> = {
  'EG-kitchen-worktop':[6.18,4.26,'living'], 'EG-kitchen-peninsula':[6.07,5.82,'living'],
  'EG-pendant-1':[4.85,8.0,'living'], 'EG-pendant-2':[4.85,8.81,'living'],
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
  'EG-pendant-1':[4.775,8.0,'living'], 'EG-pendant-2':[4.775,8.92,'living'],
  'EG-hall-west':[1.96,8.65,'living'], 'EG-hall-east':[5.36,1.55,'entry'],
  'EG-passage':[3.18,4.50,'living'], 'OG-laundry':[5.53,1.55,'hwr'],
  'OG-store':[5.15,3.98,'gallery'], 'OG-bath-opal':[2.05,1.56,'bath'],
}
const lamps = architectStudy ? fixtures.flatMap(light => {
  const mount = (architectV2 ? feedbackMounts : studyMounts)[light.id]
  if (!mount) return []
  const [x,z,room] = mount
  return [{...light, ...(architectV2 && light.id==='EG-kitchen-peninsula' ? {width:.16,depth:1.04}:{}), room, position:[x,light.position[1],z], target:[x+light.target[0]-light.position[0],light.target[1],z+light.target[2]-light.position[2]]}]
}) : seatNicheStudy ? fixtures.map(light=>{
  const mount:Record<string,[number,number]> = {
    'EG-pendant-1':[4.64,7.785],'EG-pendant-2':[4.64,8.595],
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

export const fixtureModelGroupName = 'house-east-physical-lamps'
export function createFixtureModels(floors: FloorId[] | null, furnished: boolean, offsetX = 0, offsetZ = 0) {
  const group = new THREE.Group()
  group.name = fixtureModelGroupName
  const brass = new THREE.MeshStandardMaterial({ color: '#8b7157', metalness: .56, roughness: .38 })
  const cable = new THREE.MeshStandardMaterial({ color: '#38362e' })
  const trim = new THREE.MeshStandardMaterial({ color: '#f2eee5', roughness: .43 })
  const cylinder = new THREE.CylinderGeometry(1, 1, 1, 24)
  const sphere = new THREE.SphereGeometry(1, 24, 16)
  const taskHood = new THREE.CylinderGeometry(.5,.32,1,24)
  const disk = new THREE.CircleGeometry(.5, 28)
  const stripFace = new THREE.PlaneGeometry(1,1)
  const box = new THREE.BoxGeometry(1, 1, 1)
  const models: { spec: Fixture; fixture: THREE.Group; beamRise: number; diffuser: THREE.MeshStandardMaterial; position: THREE.Vector3; rotation: THREE.Quaternion; color: THREE.Color; globe: boolean; strip: boolean }[] = []
  const beams = { EG: ceilingBeams('EG'), OG: ceilingBeams('OG') }
  const adjustCables: {floor:FloorId; adjust:(exposed:boolean)=>void}[] = []
  let groundFinish: CeilingFinish = 'plaster', upperFinish: CeilingFinish = 'plaster'
  for (const original of lamps) {
    const id = original.id, south = original.position[2]
    const openDg = id === 'DG-north' || id === 'DG-south' || id === 'DG-hall'
    const dgPendant = openDg && (id === 'DG-hall' || furnished)
    const drop = id === 'DG-hall' ? .34 : .49
    const roofMount = openDg ? roofInnerElevation(south) : undefined
    let spec: Fixture = roofMount === undefined ? original : {
      ...original, type: dgPendant ? 'pendant' : 'flush',
      beam: dgPendant ? 285 : original.beam,
      ceilingY: roofMount, position: [original.position[0], roofMount - (dgPendant ? drop : .14), south],
    }
    // Current E3.1 and Sitznische: fixtures attach to the boards at the top
    // of the bays. Keep suspended lamp bodies at their authored task height;
    // only the cable is extended to the higher board.
    const boardMount = spec.floor === 'EG' && !architectStudy && ['flush','pendant','linear-pendant','linear'].includes(spec.type)
    if (boardMount && spec.type !== 'linear') {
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
    const color = new THREE.Color('#ffbf80').lerp(new THREE.Color('#ffdfbf'), (spec.kelvin - 2600) / 900)
    const globe = spec.beam > 200
    const strip = type === 'strip' || type === 'sconce' || type === 'uplight' || linear
    const aim = new THREE.Object3D()
    aim.position.set(x,y,z)
    const diffuser = new THREE.MeshStandardMaterial({ color: '#f3e7d8', emissive: color, emissiveIntensity: 0 })
    // The analytical light supplies the flux. Place the visible diffuser
    // behind it and don't let opal covers occlude their own sources.
    Object.assign(diffuser, { castShadow: false })
    const opal = type === 'flush'
    const shade = new THREE.Mesh(globe || opal ? sphere : strip ? stripFace : disk, diffuser)
    shade.name = id + '-diffuser'
    shade.position.copy(aim.position)
    fixture.add(shade)
    if (!globe) {
      aim.lookAt(new THREE.Vector3(spec.target[0] + offsetX, spec.target[1], spec.target[2] + offsetZ))
      shade.quaternion.copy(aim.quaternion)
      shade.rotateY(Math.PI)
      shade.scale.set(width,depth,1)
      if (opal) {
        const rise = ceilingY === undefined ? .06 : ceilingY - y
        const localCeiling = openDg ? Math.min(roofInnerElevation(south - depth / 2), roofInnerElevation(south + depth / 2)) : ceilingY ?? y + rise
        const lensDepth = .022
        shade.scale.set(width / 2, depth / 2, lensDepth)
        shade.position.y += lensDepth * .75
        stem(y + .022, Math.max(y + .026, localCeiling - .01), width * .495, brass)
        const mount = stem(y + .029, ceilingY ?? y + rise, width * (openDg ? .12 : .33), trim)
        if (mount) mount.name = id + '-ceiling-mount'
      }
      const housing = (w: number, h: number, thickness: number, behind: number, material = brass) => {
        const mesh = new THREE.Mesh(box, material)
        mesh.position.copy(aim.position).add(new THREE.Vector3(0, 0, -behind).applyQuaternion(aim.quaternion))
        mesh.quaternion.copy(aim.quaternion)
        mesh.scale.set(w,h,thickness)
        fixture.add(mesh)
      }
      if (linear) {
        // A continuous, recessed opal diffuser inside a freestanding bar,
        // not individual emitters in the room ceiling.
        housing(width + .025, depth + .018, .043, .0245)
        if (type === 'linear' && ceilingY) {
          if (boardMount) {
            // The long worktop strip crosses several joists, so its body
            // stays below them. Two short hangers extend to clear bays above.
            const span = depth / 2 - .075
            for (const side of [-1,1]) {
              const point = nearestBoardZ(beams.EG,localX,localZ+side*depth/4,.024,.024,localZ-span,localZ+span)
              const dz = point-localZ
              const wire = stem(y+.046,ceilingY,.004,cable,0,dz)
              const canopy = stem(ceilingY-.012,ceilingY,.024,brass,0,dz)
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
              const bracket = new THREE.Mesh(box, brass)
              bracket.position.set(x, (y + .046 + ceilingY) / 2, clip + offsetZ)
              bracket.scale.set(.068, Math.max(.003, ceilingY - y - .046), .05)
              fixture.add(bracket)
            }
          }
        }
      } else if (type === 'task') {
        const hood = new THREE.Mesh(taskHood, brass)
        hood.position.copy(aim.position).add(new THREE.Vector3(0,0,-.045).applyQuaternion(aim.quaternion))
        hood.quaternion.copy(aim.quaternion)
        hood.rotateX(Math.PI / 2)
        hood.scale.set(width + .008,.085,depth + .008)
        fixture.add(hood)
      } else if (type === 'sconce' || type === 'uplight') {
        housing(width + .025, depth + .022, .067, .036)
        if (spec.wallX !== undefined) {
          const mount = new THREE.Mesh(box, brass)
          const gap = localX - spec.wallX
          mount.scale.set(gap, .057, type === 'uplight' ? .35 : .085)
          mount.position.set(spec.wallX + offsetX + gap / 2, y - .038, z)
          fixture.add(mount)
        }
      }
      aim.translateZ(.003)
    } else shade.scale.setScalar(width / 2)
    if (type === 'pendant' && ceilingY) {
      stem(y + width * .47, y + width * .6, .031, brass)
      const wire = stem(y + width * .6, ceilingY, .004, cable)
      const canopy = new THREE.Mesh(cylinder, brass)
      canopy.scale.set(.048,.025,.048)
      if (openDg) {
        const slope = (roofInnerElevation(south + .01) - roofInnerElevation(south - .01)) / .02
        canopy.rotation.x = Math.atan(slope)
      }
      canopy.name = id + '-ceiling-mount'
      canopy.position.set(x, ceilingY - (boardMount ? .0125 : .012), z)
      fixture.add(canopy)
      if (wire && !openDg) cableMounts.push({ wire, canopy, reach: riseAt(localX,localZ,.048,.048) - beamRise })
    }
    if (type === 'linear-pendant' && ceilingY) {
      for (const dx of [-width * .34, width * .34]) {
        const wire = stem(y + .045, ceilingY, .0025, cable, dx)
        const canopy = stem(ceilingY - .02, ceilingY, .024, brass, dx)
        if (wire && canopy) {
          canopy.name = id + '-ceiling-mount'
          cableMounts.push({ wire, canopy, reach: riseAt(localX + dx,localZ,.024,.024) - beamRise })
        }
      }
    }
    if (baseY != null) {
      stem(baseY, baseY + .018, width * .36, brass)
      stem(baseY, y - (globe ? width * .46 : .02), .009, brass)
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
    models.push({ spec, fixture, diffuser, beamRise, position: aim.position, rotation: aim.quaternion, color, globe, strip })
  }
  return {
    group, models,
    setCeiling(ground: CeilingFinish, upper: CeilingFinish = ground) {
      if (ground === groundFinish && upper === upperFinish) return false
      for (const model of models) {
        const exposed = isTimberCeiling(ceilingForFloor(model.spec.floor as FloorId,ground,upper))
        model.fixture.position.y = exposed ? model.beamRise : 0
      }
      for (const cable of adjustCables) {
        const exposed=isTimberCeiling(ceilingForFloor(cable.floor,ground,upper))
        const before=isTimberCeiling(ceilingForFloor(cable.floor,groundFinish,upperFinish))
        if (exposed!==before) cable.adjust(exposed)
      }
      groundFinish=ground; upperFinish=upper
      return true
    },
    dispose() {
      group.removeFromParent()
      for (const resource of [cylinder, sphere, taskHood, disk, stripFace, box, brass, cable, trim, ...models.map(model => model.diffuser)]) resource.dispose()
    },
  }
}

import * as THREE from 'three'
import fixtures from './photoFixtures.json'
import { roofInnerElevation } from './model'
import type { FloorId } from './model'
import { ceilingBeams, exposedMountRise, isTimberCeiling } from './interiorCeiling'
import type { CeilingFinish } from './interiorCeiling'

type Fixture = Omit<typeof fixtures[number], 'ceilingY'> & { ceilingY?: number }
export const fixtureModelGroupName = 'house-east-physical-lamps'
export function createFixtureModels(floors: FloorId[] | null, furnished: boolean, offsetX = 0, offsetZ = 0) {
  const group = new THREE.Group()
  group.name = fixtureModelGroupName
  const brass = new THREE.MeshStandardMaterial({ color: '#b59a72', metalness: .8, roughness: .28 })
  const cable = new THREE.MeshStandardMaterial({ color: '#38362e' })
  const trim = new THREE.MeshStandardMaterial({ color: '#f2eee5', roughness: .43 })
  const cylinder = new THREE.CylinderGeometry(1, 1, 1, 24)
  const sphere = new THREE.SphereGeometry(1, 24, 16)
  const disk = new THREE.CircleGeometry(.5, 28)
  const stripFace = new THREE.PlaneGeometry(1,1)
  const models: { spec: Fixture; fixture: THREE.Group; beamRise: number; diffuser: THREE.MeshStandardMaterial; position: THREE.Vector3; rotation: THREE.Quaternion; color: THREE.Color; globe: boolean; strip: boolean }[] = []
  const beams = { EG: ceilingBeams('EG'), OG: ceilingBeams('OG') }
  let ceilingFinish: CeilingFinish = 'plaster'
  for (const original of fixtures) {
    const id = original.id, south = original.position[2]
    const openDg = id === 'DG-north' || id === 'DG-south' || id === 'DG-hall'
    const dgPendant = openDg && id !== 'DG-hall' && furnished
    const roofMount = openDg ? roofInnerElevation(south) : undefined
    const spec: Fixture = roofMount === undefined ? original : {
      ...original, type: dgPendant ? 'pendant' : 'flush',
      beam: dgPendant ? 285 : original.beam,
      ceilingY: roofMount, position: [original.position[0], roofMount - (dgPendant ? .49 : .11), south],
    }
    const { type, position: [localX,y,localZ], width, depth, ceilingY, baseY } = spec
    if (floors && !floors.includes(spec.floor as FloorId)) continue
    if (!furnished && (baseY != null || type === 'strip' || type === 'pendant')) continue
    const x = localX + offsetX, z = localZ + offsetZ
    const fixture = new THREE.Group()
    fixture.name = `${id}-physical`
    group.add(fixture)
    const stem = (bottom: number, top: number, radius: number, material: THREE.Material) => {
      const part = new THREE.Mesh(cylinder, material)
      part.scale.set(radius, top - bottom, radius)
      part.position.set(x, (top + bottom) / 2, z)
      fixture.add(part)
    }
    const color = new THREE.Color('#ffbf80').lerp(new THREE.Color('#ffdfbf'), (spec.kelvin - 2600) / 900)
    const globe = spec.beam > 200
    const strip = type === 'strip' || type === 'sconce'
    const aim = new THREE.Object3D()
    aim.position.set(x,y,z)
    const diffuser = new THREE.MeshStandardMaterial({ color: '#f3e7d8', emissive: color, emissiveIntensity: 0 })
    // The analytical light supplies the flux. Place the visible diffuser
    // behind it and don't let opal covers occlude their own sources.
    Object.assign(diffuser, { castShadow: false })
    const shade = new THREE.Mesh(globe ? sphere : strip ? stripFace : disk, diffuser)
    shade.name = id + '-diffuser'
    shade.position.copy(aim.position)
    fixture.add(shade)
    if (!globe) {
      aim.lookAt(new THREE.Vector3(spec.target[0] + offsetX, spec.target[1], spec.target[2] + offsetZ))
      shade.quaternion.copy(aim.quaternion)
      shade.rotateY(Math.PI)
      shade.scale.set(width,depth,1)
      aim.translateZ(-.002)
      if (type === 'downlight' || type === 'flush') stem(y + .003, ceilingY ?? y + .02, width * .54, trim)
    } else shade.scale.setScalar(width / 2)
    if (type === 'pendant' && ceilingY) {
      stem(y + width * .47, y + width * .6, .031, brass)
      stem(y + width * .6, ceilingY, .004, cable)
      stem(ceilingY - .025, ceilingY, .046, cable)
    }
    if (baseY != null) {
      stem(baseY, baseY + .018, width * .36, brass)
      stem(baseY, y - (globe ? width * .46 : .02), .009, brass)
    }
    const ceilingMounted = type === 'flush' || type === 'pendant' || type === 'downlight'
    const groupBeams = spec.floor === 'EG' || spec.floor === 'OG' ? beams[spec.floor] : []
    const beamRise = ceilingMounted ? exposedMountRise(spec.floor as FloorId, groupBeams, localX, localZ, width / 2, depth / 2) : 0
    models.push({ spec, fixture, diffuser, beamRise, position: aim.position, rotation: aim.quaternion, color, globe, strip })
  }
  return {
    group, models,
    setCeiling(next: CeilingFinish) {
      if (next === ceilingFinish) return false
      ceilingFinish = next
      for (const model of models) model.fixture.position.y = isTimberCeiling(next) ? model.beamRise : 0
      return true
    },
    dispose() {
      group.removeFromParent()
      for (const resource of [cylinder, sphere, disk, stripFace, brass, cable, trim, ...models.map(model => model.diffuser)]) resource.dispose()
    },
  }
}

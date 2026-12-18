import * as THREE from 'three'
import { ProceduralEquirectTexture, ShapedAreaLight } from 'three-gpu-pathtracer'
import fixtures from './photoFixtures.json'
import { housePlacement, roofInnerElevation } from './model'
import type { FloorId } from './model'
import { ceilingBeams, exposedMountRise, isTimberCeiling } from './interiorCeiling'
import type { CeilingFinish } from './interiorCeiling'

// E3 proposal, fixtures authored in house-local metres. Photometric values are
// scaled together for the viewer's working exposure, not for lux measurements.
export function photoRig(floor: FloorId | null, furnished: boolean) {
  const group = new THREE.Group()
  const brass = new THREE.MeshStandardMaterial({ color: '#b59a72', metalness: .8, roughness: .28 })
  const cable = new THREE.MeshStandardMaterial({ color: '#38362e' })
  const trim = new THREE.MeshStandardMaterial({ color: '#f2eee5', roughness: .43 })
  const cylinder = new THREE.CylinderGeometry(1, 1, 1, 24)
  const sphere = new THREE.SphereGeometry(1, 24, 16)
  const disk = new THREE.CircleGeometry(.5, 28)
  const stripFace = new THREE.PlaneGeometry(1,1)
  type Fixture = Omit<typeof fixtures[number], 'ceilingY'> & { ceilingY?: number }
  const lamps: { spec: Fixture; light: THREE.PointLight | ShapedAreaLight; diffuser: THREE.MeshStandardMaterial; power: number; fixture: THREE.Group; beamRise: number; nominalY: number }[] = []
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
    if (floor && floor !== spec.floor) continue
    if (!furnished && (baseY != null || type === 'strip' || type === 'pendant')) continue
    const x = localX + housePlacement.x, z = localZ + housePlacement.z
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
    const light = globe ? new THREE.PointLight(color) : new ShapedAreaLight(color, 1, width, depth)
    light.name = id
    light.position.set(x,y,z)
    const diffuser = new THREE.MeshStandardMaterial({ color: '#f3e7d8', emissive: color, emissiveIntensity: 0 })
    // The analytical light supplies the flux. Place the visible diffuser
    // behind it and don't let opal covers occlude their own sources.
    Object.assign(diffuser, { castShadow: false })
    const shade = new THREE.Mesh(globe ? sphere : strip ? stripFace : disk, diffuser)
    shade.name = id + '-diffuser'
    shade.position.copy(light.position)
    fixture.add(shade)
    if (light instanceof ShapedAreaLight) {
      light.isCircular = !strip
      light.lookAt(new THREE.Vector3(spec.target[0] + housePlacement.x, spec.target[1], spec.target[2] + housePlacement.z))
      shade.quaternion.copy(light.quaternion)
      shade.rotateY(Math.PI)
      shade.scale.set(width,depth,1)
      light.translateZ(-.002)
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
    const area = width * depth * (strip ? 1 : Math.PI / 4)
    const ceilingMounted = type === 'flush' || type === 'pendant' || type === 'downlight'
    const groupBeams = spec.floor === 'EG' || spec.floor === 'OG' ? beams[spec.floor] : []
    const beamRise = ceilingMounted ? exposedMountRise(spec.floor as FloorId, groupBeams, localX, localZ, width / 2, depth / 2) : 0
    lamps.push({ spec, light, fixture, diffuser, nominalY: light.position.y, beamRise, power: spec.lumens / (160 * Math.PI * (globe ? 4 : area)) })
  }
  // Keep the interactive preview cheap: fixed light count, short reach, no
  // extra shadow maps. The traced view never includes these approximations.
  const preview = new THREE.Group()
  preview.add(group)
  const pool = Array.from({ length: 4 }, () => new THREE.PointLight(0xffffff,0,3.8,2))
  preview.add(...pool)
  return {
    preview, group, lamps,
    setCeiling(next: CeilingFinish) {
      if (next === ceilingFinish) return false
      ceilingFinish = next
      for (const lamp of lamps) {
        lamp.fixture.position.y = isTimberCeiling(next) ? lamp.beamRise : 0
        lamp.light.position.y = lamp.nominalY + lamp.fixture.position.y
      }
      return true
    },
    update(up: number, mode: 'auto' | 'off' | 'on', camera: THREE.Camera, level: FloorId | null) {
      const evening = 1 - THREE.MathUtils.smoothstep(up, -.065, .12)
      for (const { spec, light, diffuser, power } of lamps) {
        const factor = mode === 'on' ? 1 : mode === 'off' ? 0 : evening * spec.evening
        light.visible = factor > .001 && (!level || spec.floor === level || spec.type === 'sconce')
        light.intensity = power * factor
        diffuser.emissiveIntensity = 3 * factor
      }
      const near = lamps.filter(lamp => lamp.light.visible)
      near.sort((a,b) => a.light.position.distanceToSquared(camera.position) - b.light.position.distanceToSquared(camera.position))
      pool.forEach((source, i) => {
        const lamp = near[i]
        source.intensity = lamp ? lamp.diffuser.emissiveIntensity * lamp.spec.lumens / 780 : 0
        if (!lamp) return
        source.position.copy(lamp.light.position)
        source.color.copy(lamp.light.color)
      })
    },
    dispose() {
      preview.removeFromParent()
      for (const resource of [cylinder, sphere, disk, stripFace, brass, cable, trim, ...pool]) resource.dispose()
      for (const { diffuser, light } of lamps) { diffuser.dispose(); light.dispose() }
    },
  }
}

// The editor retains ownership of source geometry and textures. Never clone
// whole objects: opening targets hold cyclic references and mirrors use a
// raster-only shader. Flatten only visible geometry, including instancing.
export function photoScene(roots: THREE.Group[], rig: ReturnType<typeof photoRig>) {
  const scene = new THREE.Scene()
  const mirror = new THREE.MeshStandardMaterial({ color: '#ebeded', roughness: .025, metalness: 1 })
  const glass = new THREE.MeshPhysicalMaterial({
    color: '#f4faf9', transmission: 1, ior: 1.48, roughness: .015, thickness: 0, side: THREE.DoubleSide,
  })
  Object.assign(glass, { castShadow: false })
  for (const root of roots) {
    root.updateWorldMatrix(true, true)
    root.traverseVisible(object => {
      if (!(object instanceof THREE.Mesh) || object.name === 'opening-target' || !object.geometry.attributes.position?.count) return
      const convert = (m: THREE.Material) => {
        if (m.name === 'PlanarMirror') return mirror
        if (object.userData.glazing || (m.transparent && m.opacity < .4 && m.side === THREE.DoubleSide)) return glass
        return m
      }
      const add = (geometry: THREE.BufferGeometry, material: THREE.Material) => {
        if (!material.visible || !material.colorWrite || !('color' in material) || material.opacity === 0) return
        const instanced = object instanceof THREE.InstancedMesh
        for (let i = 0; i < (instanced ? object.count : 1); ++i) {
          const mesh = new THREE.Mesh(geometry, material)
          mesh.matrixAutoUpdate = false
          if (instanced) object.getMatrixAt(i, mesh.matrix)
          mesh.matrix.premultiply(object.matrixWorld)
          scene.add(mesh)
        }
      }
      const geometry: THREE.BufferGeometry = object.geometry
      if (!Array.isArray(object.material)) {
        add(geometry, convert(object.material))
        return
      }
      // The tracer assigns one material per mesh. Split grouped slabs, window
      // frames and roof panels without changing the app's original indices.
      for (const { start, count, materialIndex } of geometry.groups) {
        const part = new THREE.BufferGeometry()
        part.attributes = geometry.attributes
        const indices = geometry.index
        part.setIndex(Array.from({ length: count }, (_, n) => indices ? indices.getX(start + n) : start + n))
        add(part, convert(object.material[materialIndex ?? 0]))
      }
    })
  }
  const sun = new THREE.DirectionalLight()
  scene.add(sun, sun.target)
  scene.add(rig.group.clone(), ...rig.lamps.map(lamp => lamp.light))
  return {
    scene,
    light(source: THREE.DirectionalLight) {
      const up = source.position.y / 45
      const day = THREE.MathUtils.smoothstep(up, -.105, .27)
      const evening = 1 - THREE.MathUtils.smoothstep(up, -.065, .12)
      sun.position.copy(source.position)
      sun.target.position.copy(source.target.position)
      sun.color.copy(source.color)
      sun.intensity = source.intensity * 1.75
      sun.visible = sun.intensity > 0
      const env = new ProceduralEquirectTexture(256,128)
      const zenith = new THREE.Color('#739fe1').multiplyScalar(1.05 * day + .016)
      const horizon = new THREE.Color('#ede9dd').lerp(new THREE.Color('#809fd8'), evening).multiplyScalar(day + .036)
      const ground = new THREE.Color('#8a8b76').multiplyScalar(.45 * day + .014)
      env.generationCallback = (polar, _uv, _coord, color) => {
        const height = Math.cos(polar.phi)
        color.copy(horizon).lerp(height > 0 ? zenith : ground, Math.sqrt(Math.abs(height)))
      }
      env.update()
      scene.environment?.dispose()
      scene.environment = scene.background = env
      scene.updateMatrixWorld()
      return day
    },
    dispose() {
      scene.environment?.dispose()
      scene.clear()
    },
  }
}

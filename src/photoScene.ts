import * as THREE from 'three'
import { ProceduralEquirectTexture, ShapedAreaLight } from 'three-gpu-pathtracer'
import { housePlacement } from './model'
import type { FloorId } from './model'
import { createFixtureModels } from './fixtureModels'
import type { FixtureGeometry } from './fixtureModels'
import type { CeilingFinish } from './interiorCeiling'

export function halfFloatPixels(pixels: ArrayLike<number>) {
  const result = new Uint16Array(pixels.length)
  for(let i=0;i<pixels.length;i++) result[i] = THREE.DataUtils.toHalfFloat(pixels[i])
  return result
}

// E3 proposal, fixtures authored in house-local metres. Photometric values are
// scaled together for the viewer's working exposure, not for lux measurements.
export function photoRig(floor: FloorId | null, furnished: boolean, geometry:FixtureGeometry={}) {
  const models = createFixtureModels(floor ? [floor] : null, furnished, housePlacement.x, housePlacement.z,geometry)
  const { group } = models
  const lamps = models.models.map(model => {
    const { spec, globe, strip } = model
    const light = globe ? new THREE.PointLight(model.color) : new ShapedAreaLight(model.color, 1, spec.width, spec.depth)
    light.name = spec.id
    light.position.copy(model.position)
    light.quaternion.copy(model.rotation)
    if (light instanceof ShapedAreaLight) light.isCircular = !strip
    const area = spec.width * spec.depth * (strip ? 1 : Math.PI / 4)
    return { ...model, light, nominalY: model.position.y, power: spec.lumens / (160 * Math.PI * (globe ? 4 : area)) }
  })
  // Keep the interactive preview cheap: fixed light count, short reach, no
  // extra shadow maps. The traced view never includes these approximations.
  const preview = new THREE.Group()
  preview.add(group)
  const pool = Array.from({ length: 4 }, () => new THREE.PointLight(0xffffff,0,3.8,2))
  preview.add(...pool)
  return {
    preview, group, lamps,
    setCeiling(next: CeilingFinish, upper?: CeilingFinish) {
      if (!models.setCeiling(next,upper)) return false
      for (const lamp of lamps) lamp.light.position.y = lamp.nominalY + lamp.fixture.position.y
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
      models.dispose()
      for (const resource of pool) resource.dispose()
      for (const { light } of lamps) light.dispose()
    },
  }
}

// The editor retains ownership of source geometry and textures. Never clone
// whole objects: opening targets hold cyclic references and mirrors use a
// raster-only shader. Flatten only visible geometry, including instancing.
export function photoScene(roots: THREE.Group[], rig: ReturnType<typeof photoRig>, halfFloatSky = false) {
  const scene = new THREE.Scene()
  const mirror = new THREE.MeshStandardMaterial({ color: '#ebeded', roughness: .025, metalness: 1 })
  const glass = new THREE.MeshPhysicalMaterial({
    color: '#f4faf9', transmission: 1, ior: 1.48, roughness: .015, thickness: 0, side: THREE.DoubleSide,
  })
  Object.assign(glass, { castShadow: false })
  for (const root of roots) {
    root.updateWorldMatrix(true, true)
    root.traverseVisible(object => {
      if (!(object instanceof THREE.Mesh) || object.userData.rasterFixture || object.name === 'opening-target' || !object.geometry.attributes.position?.count) return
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
      // WebGL2 always supports linear sampling of RGBA16F. Keep the same
      // linear HDR values (not an 8-bit/LDR sky) when 32-bit filtering is absent.
      if (halfFloatSky) {
        if (!env.image.data) throw new Error('HDR-Umgebung konnte nicht erzeugt werden')
        env.image.data = halfFloatPixels(env.image.data)
        env.type = THREE.HalfFloatType
        env.needsUpdate = true
      }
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

import * as THREE from 'three'
import { createFixtureModels, fixtureModelGroupName } from './fixtureModels'
import { house, housePlacement } from './model'
import type { FloorId } from './model'
import type { PhotoOptions, PhotoStudio } from './photo'

// Basic WebGL 2 rendering works on more devices than the floating-point
// textures and large accumulation buffers used by the path tracer.
export function supportsPhotoPathtracing(renderer: Pick<THREE.WebGLRenderer, 'extensions' | 'getContext'>) {
  return !renderer.getContext().isContextLost() && renderer.extensions.has('EXT_color_buffer_float') && renderer.extensions.has('OES_texture_float_linear')
}

// Keep the canvas aspect/layout unchanged and cap framebuffer memory on phones.
// High quality stills have more pixels; moving views use the normal canvas size.
export function rasterPhotoPixelRatio(width: number, height: number, base: number, high: boolean, mobile: boolean) {
  const limit = mobile ? (high ? 3_000_000 : 1_800_000) : (high ? 4_000_000 : 2_500_000)
  const desired = high ? Math.min(3, base * 1.5) : base
  return Math.max(.25, Math.min(desired, Math.sqrt(limit / Math.max(1, width * height))))
}

// This is an honest raster photo, not simulated path-tracing samples. It reads
// the existing scene directly and therefore keeps every edited dimension and
// material, family figure, solar shadow and the user's actual camera.
export function createRasterStudio(
  renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, roots: THREE.Group[],
  sun: THREE.DirectionalLight, floor: FloorId | null, furnished: boolean,
  mobile: boolean, report: (message: string) => void,
): PhotoStudio {
  const models = createFixtureModels(floor ? [floor] : null, furnished, housePlacement.x, housePlacement.z)
  const originalFixtures = roots.map(root => root.getObjectByName(fixtureModelGroupName)).filter(o => o != null)
  const priorVisibility = originalFixtures.map(o => o.visible)
  originalFixtures.forEach(o => { o.visible = false })
  const lights = Array.from({ length: 4 }, () => new THREE.PointLight(0xffffff,0,3.8,2))
  const rig = new THREE.Group(); rig.name = 'compatible-photo-lighting'; rig.add(models.group, ...lights); scene.add(rig)
  const baseRatio = renderer.getPixelRatio(), size = new THREE.Vector2()
  const world = new THREE.Matrix4(), projection = new THREE.Matrix4()
  let dirty = true, shown = false, disposed = false, changedAt = 0, key = '', lastMessage = ''
  let currentOptions: PhotoOptions | undefined, currentLevel: FloorId = floor ?? 'EG'
  const status = (message: string) => { if (message !== lastMessage) { report(message); lastMessage = message } }
  const restoreSize = () => { if (renderer.getPixelRatio() !== baseRatio) renderer.setPixelRatio(baseRatio) }
  function updateLights(options: PhotoOptions, level: FloorId) {
    const up = sun.position.y / 45
    const evening = 1 - THREE.MathUtils.smoothstep(up, -.065, .12)
    const x = camera.position.x - housePlacement.x, z = camera.position.z - housePlacement.z
    const inside = x > 0 && x < house.width && z > 0 && z < house.depth && camera.position.y < 9
    const enabled = models.models.map(model => {
      const factor = options.lamps === 'on' ? 1 : options.lamps === 'off' ? 0 : evening * model.spec.evening
      model.diffuser.emissiveIntensity = 3 * factor
      const pos = model.position.clone(); pos.y += model.fixture.position.y
      return { model, factor, pos }
    }).filter(({ model, factor }) => factor > .001 && (!inside || model.spec.floor === level || model.spec.type === 'sconce'))
      .sort((a,b) => a.pos.distanceToSquared(camera.position) - b.pos.distanceToSquared(camera.position))
    lights.forEach((source, i) => {
      const entry = enabled[i]
      source.intensity = entry ? 3 * entry.factor * entry.model.spec.lumens / 780 : 0
      if (!entry) return
      source.position.copy(entry.pos); source.color.copy(entry.model.color)
    })
  }
  function draw(options: PhotoOptions, level: FloorId, fine: boolean) {
    if (disposed || renderer.getContext().isContextLost()) return false
    if (!rig.visible) { rig.visible = true; originalFixtures.forEach(o => { o.visible = false }) }
    renderer.getSize(size)
    const ratio = rasterPhotoPixelRatio(size.x,size.y,baseRatio,fine,mobile)
    if (Math.abs(renderer.getPixelRatio()-ratio) > .0001) renderer.setPixelRatio(ratio)
    updateLights(options,level)
    const originalTone = renderer.toneMapping, originalEV = renderer.toneMappingExposure
    try {
      renderer.toneMapping = THREE.AgXToneMapping
      renderer.toneMappingExposure = originalEV * 2 ** options.ev
      renderer.render(scene,camera)
    } finally { renderer.toneMapping = originalTone; renderer.toneMappingExposure = originalEV }
    return true
  }
  return {
    kind: 'raster',
    setCeiling(ground, upper) { if (models.setCeiling(ground,upper)) dirty = true },
    invalidate() { dirty = true },
    display() { return !!currentOptions && draw(currentOptions,currentLevel,currentOptions.high) },
    frame(now, options, blocked, level, redraw = false) {
      if (renderer.getContext().isContextLost()) { dirty = true; status('Kompatibel · Grafik wird wiederhergestellt …'); return false }
      if ((typeof document !== 'undefined' && document.hidden) || blocked || renderer.domElement.width < 8 || renderer.domElement.height < 8) {
        dirty = true; shown = false; restoreSize(); rig.visible = false
        originalFixtures.forEach((o,i) => { o.visible = priorVisibility[i] })
        status('Kompatibel · Vorschau'); return false
      }
      if (!rig.visible) { rig.visible = true; originalFixtures.forEach(o => { o.visible = false }); dirty = true }
      currentOptions = options; currentLevel = level
      camera.updateMatrixWorld(); renderer.getSize(size)
      const next = [size.x,size.y,options.high,options.ev,options.lamps,level,sun.position.toArray(),sun.intensity,renderer.toneMappingExposure].join()
      const moved = !projection.equals(camera.projectionMatrix) || world.elements.some((n,i)=>Math.abs(n-camera.matrixWorld.elements[i]) > (i>=12?.002:.00005))
      if (moved || next !== key || dirty || !shown) {
        key = next; world.copy(camera.matrixWorld); projection.copy(camera.projectionMatrix)
        changedAt = now; dirty = false
        shown = draw(options,level,false)
        status('Kompatibel · Bild wird aktualisiert')
      } else if (now - changedAt >= 180) {
        const done = 'Kompatibel · Fertig (WebGL)'
        if (lastMessage !== done || redraw) { shown = draw(options,level,options.high); status(done) }
      } else if (redraw) shown = draw(options,level,false)
      return shown
    },
    dispose() {
      disposed = true; restoreSize(); rig.removeFromParent(); models.dispose()
      for(const light of lights) light.dispose()
      originalFixtures.forEach((o,i)=>{o.visible = priorVisibility[i]})
    },
  }
}

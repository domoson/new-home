import * as THREE from 'three'
import { createFixtureModels, fixtureModelGroupName } from './fixtureModels'
import { housePlacement } from './model'
import type { Floor, FloorId } from './model'
import { createBeautyContacts, withBeautyLighting } from './beautyLighting'
import type { BeautyLighting } from './beautyLighting'
import type { PhotoLamp } from './indirectLighting'
import type { PhotoBackend, PhotoOptions, PhotoStudio } from './photo'

// RGBA32F renderability is required by the tracer's accumulation and Sobol
// buffers. Linear RGBA32F filtering is not: geometry/material tables and
// accumulation use nearest sampling, and filtered HDR maps can use RGBA16F.
type PhotoGpu = Pick<THREE.WebGLRenderer, 'extensions' | 'getContext'>
export function photoGpuSupport(renderer: PhotoGpu) {
  const lost = renderer.getContext().isContextLost()
  const floatTarget = renderer.extensions.has('EXT_color_buffer_float')
  const halfTarget = floatTarget || renderer.extensions.has('EXT_color_buffer_half_float')
  const floatLinear = renderer.extensions.has('OES_texture_float_linear')
  const floatBlend = renderer.extensions.has('EXT_float_blend')
  return { lost, floatTarget, halfTarget, floatLinear, floatBlend, pathtracing: !lost && floatTarget }
}
export function supportsPhotoPathtracing(renderer: PhotoGpu) {
  return photoGpuSupport(renderer).pathtracing
}
export function photoGpuDescription(renderer: PhotoGpu) {
  const caps = photoGpuSupport(renderer), yn = (v:boolean) => v ? 'ja' : 'nein'
  return `EXT_color_buffer_float: ${yn(caps.floatTarget)} · OES_texture_float_linear: ${yn(caps.floatLinear)} · EXT_float_blend: ${yn(caps.floatBlend)} · 16-Bit-Ziele: ${yn(caps.halfTarget)}`
}
export function photoGpuBlocker(renderer: PhotoGpu) {
  const caps = photoGpuSupport(renderer)
  return caps.lost ? 'WebGL-Kontext verloren' : caps.floatTarget ? '' : 'EXT_color_buffer_float fehlt (32-Bit-Renderziele)'
}

// Probe the actual FBO before allocating all scene data. Some Android drivers
// advertise an extension but cannot create the corresponding target reliably.
export function assertPhotoFloatTarget(renderer: THREE.WebGLRenderer) {
  const gl = renderer.getContext(), previous = renderer.getRenderTarget()
  const probe = new THREE.WebGLRenderTarget(2,2,{ type:THREE.FloatType, minFilter:THREE.NearestFilter, magFilter:THREE.NearestFilter, depthBuffer:false, stencilBuffer:false })
  try {
    renderer.setRenderTarget(probe)
    const result = gl.checkFramebufferStatus(gl.FRAMEBUFFER)
    if (result !== gl.FRAMEBUFFER_COMPLETE) throw new Error(`RGBA32F-Framebuffer nicht vollständig (0x${result.toString(16)})`)
  } finally { renderer.setRenderTarget(previous); probe.dispose() }
}

export const defaultPhotoBackend = (mobile:boolean):PhotoBackend => mobile ? 'beauty' : 'pathtracing'
export function beautyPixelRatio(width:number,height:number,base:number,high:boolean,mobile:boolean) {
  const limit=mobile ? (high?1_800_000:1_150_000) : (high?3_000_000:1_800_000)
  return Math.max(.25,Math.min(high?Math.min(2.5,base*1.25):base,Math.sqrt(limit/Math.max(1,width*height))))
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
  beauty?: { kind:'beauty'|'raster'; lighting:BeautyLighting; floors:Floor[] },
): PhotoStudio {
  const models = createFixtureModels(floor ? [floor] : null, furnished, housePlacement.x, housePlacement.z,{plans:beauty?.floors,ceilingVisible:floor===null})
  const originalFixtures = roots.map(root => root.getObjectByName(fixtureModelGroupName)).filter(o => o != null)
  const priorVisibility = originalFixtures.map(o => o.visible)
  originalFixtures.forEach(o => { o.visible = false })
  const roomLamps=beauty?.lighting.beginPhotoLamps
  const lights = Array.from({ length: roomLamps ? 0 : beauty && mobile ? 2 : 4 }, () => new THREE.PointLight(0xffffff,0,3.8,2))
  const rig = new THREE.Group(); rig.name = 'compatible-photo-lighting'; rig.add(models.group, ...lights); scene.add(rig)
  const contacts = beauty && furnished ? createBeautyContacts(beauty.floors) : undefined
  if(contacts) rig.add(contacts.mesh)
  const label=beauty?.kind === 'beauty' ? 'Schönrender' : 'Kompatibel'
  const baseRatio = renderer.getPixelRatio(), size = new THREE.Vector2()
  const world = new THREE.Matrix4(), projection = new THREE.Matrix4()
  let dirty = true, shown = false, disposed = false, changedAt = 0, key = '', lastMessage = ''
  let currentOptions: PhotoOptions | undefined, currentLevel: FloorId = floor ?? 'EG'
  const status = (message: string) => { if (message !== lastMessage) { report(message); lastMessage = message } }
  const restoreSize = () => { if (renderer.getPixelRatio() !== baseRatio) renderer.setPixelRatio(baseRatio) }
  function updateLights(options: PhotoOptions, level: FloorId):readonly PhotoLamp[] {
    const up = sun.position.y / 45
    const evening = 1 - THREE.MathUtils.smoothstep(up, -.065, .12)
    const enabled = models.models.map(model => {
      const factor = options.lamps === 'on' ? 1 : options.lamps === 'off' ? 0 : evening * model.spec.evening
      model.diffuser.emissiveIntensity = 3 * factor
      const pos = model.position.clone(); pos.y += model.fixture.position.y
      return { model, factor, pos }
    })
    const active=enabled.filter(({model,factor})=>factor>.001 && (model.spec.floor===level||model.spec.type==='sconce'))
    // Compatibility callers without the installed room shader use fixed lights,
    // never a camera-dependent nearest-neighbour allocation.
    active.sort((a,b)=>b.factor*b.model.spec.lumens-a.factor*a.model.spec.lumens || a.model.spec.id.localeCompare(b.model.spec.id))
    lights.forEach((source, i) => {
      const entry = active[i]
      source.intensity = entry ? 3 * entry.factor * entry.model.spec.lumens / 780 : 0
      if (!entry) return
      source.position.copy(entry.pos); source.color.copy(entry.model.color)
    })
    return enabled.map(({model,factor,pos})=>({floor:model.spec.floor as FloorId,room:model.spec.room,x:pos.x-housePlacement.x,y:pos.y,z:pos.z-housePlacement.z,lumens:model.spec.lumens*factor}))
  }
  function draw(options: PhotoOptions, level: FloorId, fine: boolean) {
    if (disposed || renderer.getContext().isContextLost()) return false
    if (!rig.visible) { rig.visible = true; originalFixtures.forEach(o => { o.visible = false }) }
    renderer.getSize(size)
    const ratio = beauty ? beautyPixelRatio(size.x,size.y,baseRatio,fine,mobile) : rasterPhotoPixelRatio(size.x,size.y,baseRatio,fine,mobile)
    if (Math.abs(renderer.getPixelRatio()-ratio) > .0001) renderer.setPixelRatio(ratio)
    const lamps=updateLights(options,level)
    const restoreLamps=roomLamps?.(lamps)
    const originalTone = renderer.toneMapping, originalEV = renderer.toneMappingExposure
    try {
      renderer.toneMapping = THREE.AgXToneMapping
      if(beauty) withBeautyLighting(beauty.lighting,camera,levels=>{
        renderer.toneMappingExposure = levels.exposure * 2 ** options.ev
        renderer.render(scene,camera)
      })
      else { renderer.toneMappingExposure = originalEV * 2 ** options.ev; renderer.render(scene,camera) }
    } finally { restoreLamps?.(); renderer.toneMapping = originalTone; renderer.toneMappingExposure = originalEV }
    return true
  }
  return {
    kind: beauty?.kind ?? 'raster',
    setCeiling(ground, upper) { if (models.setCeiling(ground,upper)) dirty = true },
    invalidate() { dirty = true },
    display() { return !!currentOptions && draw(currentOptions,currentLevel,currentOptions.high) },
    frame(now, options, blocked, level, redraw = false) {
      if (renderer.getContext().isContextLost()) { dirty = true; status(label+' · Grafik wird wiederhergestellt …'); return false }
      if ((typeof document !== 'undefined' && document.hidden) || blocked || renderer.domElement.width < 8 || renderer.domElement.height < 8) {
        if (beauty && rig.visible) renderer.shadowMap.needsUpdate=true
        dirty = true; shown = false; restoreSize(); rig.visible = false
        originalFixtures.forEach((o,i) => { o.visible = priorVisibility[i] })
        status(label+' · Vorschau'); return false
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
        status(label+' · Bild wird aktualisiert')
      } else if (now - changedAt >= 180) {
        const done = label+' · Fertig (WebGL)'
        if (lastMessage !== done || redraw) { if (!beauty || options.high || redraw) shown = draw(options,level,options.high); status(done) }
      } else if (redraw) shown = draw(options,level,false)
      return shown
    },
    dispose() {
      disposed = true; restoreSize(); contacts?.dispose(); rig.removeFromParent(); models.dispose()
      if(beauty) renderer.shadowMap.needsUpdate=true
      for(const light of lights) light.dispose()
      originalFixtures.forEach((o,i)=>{o.visible = priorVisibility[i]})
    },
  }
}

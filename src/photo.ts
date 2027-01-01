import { fixtureModelGroupName } from './fixtureModels'
import type { FixtureGeometry } from './fixtureModels'
import type { CeilingFinish } from './interiorCeiling'
import * as THREE from 'three'
import { DenoiseMaterial, WebGLPathTracer } from 'three-gpu-pathtracer'
import { GenerateMeshBVHWorker } from 'three-mesh-bvh/worker'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'
import { photoScene, photoRig, halfFloatPixels } from './photoScene'
import type { FloorId } from './model'
import { house } from './model'
import type { makePhotoDenoiser } from './photoDenoise'
import { assertPhotoFloatTarget, photoGpuBlocker, photoGpuSupport } from './rasterPhoto'
import { isMobileMirrorDevice } from './planarMirror'

export type PhotoBackend = 'beauty' | 'pathtracing'
export type PhotoOptions = { enabled: boolean; backend?: PhotoBackend; lamps: 'auto' | 'on' | 'off'; high: boolean; denoise: boolean; ev: number }
export type PhotoStudio = {
  kind: 'pathtracing' | 'raster' | 'beauty'
  setCeiling(value: CeilingFinish, upper?: CeilingFinish): void
  display(): boolean
  invalidate(): void
  frame(now: number, options: PhotoOptions, blocked: boolean, level: FloorId, redraw?: boolean): boolean
  dispose(): void
}

export function createStudio(
  renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, roots: THREE.Group[],
  sun: THREE.DirectionalLight, floor: FloorId | null, furnished: boolean,
  report: (message: string) => void, fail: (reason: unknown) => void, geometry:FixtureGeometry={},
): PhotoStudio {
  const caps = photoGpuSupport(renderer)
  if (!caps.pathtracing) throw new Error(photoGpuBlocker(renderer))
  assertPhotoFloatTarget(renderer)
  const halfFloatSky = !caps.floatLinear
  const mobile = isMobileMirrorDevice()
  const worker = new GenerateMeshBVHWorker()
  let tracer: WebGLPathTracer
  try { tracer = new WebGLPathTracer(renderer) }
  catch (reason) { if ('dispose' in worker && typeof worker.dispose === 'function') worker.dispose(); throw reason }
  tracer.setBVHWorker({
    generate(geometry, options) {
      // Material IDs have already been baked into attributes. Give the worker
      // one contiguous index range, not thousands of independent groups.
      geometry.clearGroups()
      return worker.generate(geometry, { ...options, maxLeafTris: undefined, maxLeafSize: 4 })
    },
  })
  tracer.textureSize.setScalar(mobile ? 256 : 512)
  tracer.renderToCanvas = false
  tracer.renderDelay = 0
  tracer.bounces = mobile ? 4 : 5
  tracer.transmissiveBounces = mobile ? 5 : 8
  tracer.filterGlossyFactor = .45
  const rig = photoRig(floor, furnished,geometry)
  scene.add(rig.preview)
  const rasterFixtures = roots.map(root => root.getObjectByName(fixtureModelGroupName)).filter(o => o != null)
  const priorVisibility = rasterFixtures.map(o => o.visible)
  rasterFixtures.forEach(o => { o.visible = false })
  const filter = new DenoiseMaterial()
  const quad = new FullScreenQuad(filter)
  const world = new THREE.Matrix4(), projection = new THREE.Matrix4()
  let snapshot: ReturnType<typeof photoScene> | undefined
  let dirty = true, busy = false, disposed = false, shown = false
  let lightKey = '', viewKey = '', lastMessage = '', previousEV = NaN, previousFilter = false
  let readyAt = 0, exposure = 1
  const lifetime = new AbortController()
  let cleaner: Awaited<ReturnType<typeof makePhotoDenoiser>>
  let cleanerState: 'idle' | 'loading' | 'ready' | 'fallback' = mobile ? 'fallback' : 'idle'
  let preparationStarted = 0, compileStarted = 0, shaderFailed = ''
  const previousShaderError = renderer.debug.onShaderError
  renderer.debug.onShaderError = (gl,program,vertex,fragment) => {
    shaderFailed = (gl.getShaderInfoLog(fragment) || gl.getShaderInfoLog(vertex) || gl.getProgramInfoLog(program) || 'unbekannt').trim().replace(/\s+/g,' ').slice(0,160)
    previousShaderError?.(gl,program,vertex,fragment)
  }
  let operation: AbortController | undefined
  let cleaned: THREE.DataTexture | undefined
  function cancelDenoise() {
    operation?.abort()
    cleaned?.dispose()
    cleaned = undefined
  }
  function loadCleaner() {
    if (cleanerState !== 'idle') return
    cleanerState = 'loading'
    void import('./photoDenoise').then(m => m.makePhotoDenoiser(lifetime.signal)).then(result => {
      if (disposed) { result?.dispose(); return }
      cleaner = result
      cleanerState = cleaner ? 'ready' : 'fallback'
    }).catch(error => {
      if (!disposed) { console.warn('OIDN nicht verfügbar:', error); cleanerState = 'fallback' }
    })
  }
  async function denoise() {
    if (!cleaner || operation || cleaned) return
    const job = operation = new AbortController()
    try {
      const target = tracer.target
      const { width, height } = target
      const noisy = new Float32Array(width * height * 4)
      await renderer.readRenderTargetPixelsAsync(target, 0, 0, width, height, noisy)
      job.signal.throwIfAborted()
      const pixels = await cleaner.run({ data: noisy, width, height }, job.signal)
      job.signal.throwIfAborted()
      cleaned = new THREE.DataTexture(halfFloatSky ? halfFloatPixels(pixels) : pixels, width, height, THREE.RGBAFormat, halfFloatSky ? THREE.HalfFloatType : THREE.FloatType)
      cleaned.magFilter = cleaned.minFilter = THREE.LinearFilter
      cleaned.needsUpdate = true
    } catch (error) {
      if (!job.signal.aborted) {
        console.warn('OIDN fehlgeschlagen:', error)
        cleanerState = 'fallback'
      }
    } finally { operation = undefined }
  }
  const status = (message: string) => {
    if (message !== lastMessage) { report('Pathtracing · '+message); lastMessage = message }
  }
  const reset = () => {
    shown = false
    cancelDenoise()
    readyAt = performance.now() + 320
    tracer.reset()
  }
  function display() {
    if (!shown) return false
    const original = renderer.toneMappingExposure, originalTone = renderer.toneMapping
    try {
      renderer.toneMappingExposure = exposure * 2 ** previousEV
      renderer.toneMapping = THREE.AgXToneMapping
      filter.map = (previousFilter && cleaned) || tracer.target.texture
      filter.sigma = tracer.samples < 32 ? 3 : 2
      filter.threshold = (tracer.samples < 32 ? .27 : .12) / exposure
      filter.kSigma = previousFilter && !cleaned ? 1 : 0
      quad.render(renderer)
    } finally { renderer.toneMappingExposure = original; renderer.toneMapping = originalTone }
    return true
  }
  return {
    kind: 'pathtracing',
    setCeiling(value: CeilingFinish, upper?: CeilingFinish) {
      if (rig.setCeiling(value,upper)) { dirty = true; readyAt = performance.now() + 220; cancelDenoise() }
    },
    display,
    invalidate() { dirty = true; reset() },
    frame(now: number, options: PhotoOptions, blocked: boolean, level: FloorId) {
      if (renderer.getContext().isContextLost()) throw new Error('WebGL-Kontext verloren')
      if (shaderFailed) throw new Error('Pathtracing-Shader: '+shaderFailed)
      if (busy && preparationStarted && now - preparationStarted > (mobile ? 30000 : 90000)) throw new Error('Pathtracing-Vorbereitung dauerte zu lange')
      if (document.hidden || blocked || renderer.domElement.width < 8 || renderer.domElement.height < 8) {
        if (shown) reset()
        status('Vorschau')
        return false
      }
      if (options.denoise) loadCleaner()
      camera.updateMatrixWorld()
      const { width, height } = renderer.domElement
      const view = [width,height,options.high].join()
      // Ignore sub-millimetre jitter from the walk controller, not slow motion.
      if (view !== viewKey || !projection.equals(camera.projectionMatrix) ||
        world.elements.some((n,i) => Math.abs(n - camera.matrixWorld.elements[i]) > (i >= 12 ? .002 : .00005))) {
        world.copy(camera.matrixWorld)
        projection.copy(camera.projectionMatrix)
        viewKey = view
        tracer.renderScale = Math.min(1, Math.sqrt((mobile ? options.high ? 650000 : 300000 : options.high ? 1200000 : 550000) / (width * height)))
        tracer.tiles.setScalar(mobile ? options.high ? 4 : 3 : options.high ? 3 : 2)
        tracer.bounces = mobile && !options.high ? 4 : 5
        tracer.transmissiveBounces = mobile && !options.high ? 5 : 8
        tracer.updateCamera()
        reset()
      }
      const { x,y,z } = camera.position
      const inside = x > 0 && x < house.width && z > 0 && z < house.depth && y < 9
      const light = [sun.position.toArray(), sun.intensity, options.lamps, inside ? level : 'outside'].join()
      if (!shown || light !== lightKey) rig.update(sun.position.y / 45, options.lamps, camera, inside ? level : null)
      if (busy) return false
      if (now < readyAt) { status('Vorschau'); return false }
      if (!snapshot || dirty || light !== lightKey) {
        const rebuild = dirty || !snapshot
        if (rebuild) {
          snapshot?.dispose()
          snapshot = photoScene(roots, rig, halfFloatSky)
          dirty = false
        }
        const day = snapshot!.light(sun)
        exposure = THREE.MathUtils.lerp(inside ? 4.8 : 3.2, inside ? 3.1 : 1, day)
        shown = false
        cancelDenoise()
        lightKey = light
        if (rebuild) {
          busy = true
          preparationStarted = now
          status('Szene wird vorbereitet …')
          tracer.setSceneAsync(snapshot!.scene, camera).then(() => {
            if (!disposed) { tracer.updateCamera(); busy = false; preparationStarted = 0 }
          }).catch(reason => { if (!disposed) fail(reason) })
          return false
        }
        tracer.updateEnvironment()
        tracer.updateLights()
        tracer.updateMaterials()
      }
      const advanced = options.denoise && cleanerState !== 'fallback'
      const limit = options.high ? (advanced ? 128 : 256) : (advanced ? 48 : 128)
      const changed = previousEV !== options.ev || previousFilter !== options.denoise
      if (previousFilter && !options.denoise) cancelDenoise()
      previousEV = options.ev; previousFilter = options.denoise
      if (tracer.samples < limit) {
        tracer.renderSample()
        if (shaderFailed) throw new Error('Pathtracing-Shader: '+shaderFailed)
        if ('isCompiling' in tracer && tracer.isCompiling === true && tracer.samples < 1) {
          if (!compileStarted) compileStarted = now
          if (now-compileStarted > (mobile ? 45000 : 90000)) throw new Error('Pathtracing-Shader-Kompilierung dauerte zu lange')
        } else compileStarted = 0
        if (mobile && tracer.samples <= 1) {
          const gl = renderer.getContext(), error = gl.getError()
          if (gl.isContextLost() || error === gl.OUT_OF_MEMORY || error === gl.INVALID_FRAMEBUFFER_OPERATION) throw new Error('Pathtracing-Speicher oder Float-Framebuffer nicht verfügbar')
        }
        const n = Math.floor(tracer.samples)
        status(n ? n + ' / ' + limit : 'Licht wird berechnet …')
        shown = n >= 1
        if (Number.isInteger(tracer.samples)) display()
      } else if (advanced && !cleaned) {
        status(cleanerState === 'loading' ? 'OIDN wird geladen …' : 'OIDN entrauscht …')
        if (cleanerState === 'ready') void denoise()
        if (changed) display()
      } else {
        const done = cleaned ? 'Fertig · OIDN' : options.denoise ? 'Fertig · Basisfilter' : 'Fertig · ungefiltert'
        if (lastMessage !== done || changed) display()
        status(done)
      }
      return shown
    },
    dispose() {
      disposed = true
      renderer.debug.onShaderError = previousShaderError
      lifetime.abort()
      cancelDenoise()
      cleaner?.dispose()
      // three-mesh-bvh 0.9.9 omits the inherited dispose() in its types.
      if ('dispose' in worker && typeof worker.dispose === 'function') worker.dispose()
      snapshot?.dispose()
      rig.dispose()
      rasterFixtures.forEach((o, i) => { o.visible = priorVisibility[i] })
      quad.dispose(); filter.dispose(); tracer.dispose()
    },
  }
}

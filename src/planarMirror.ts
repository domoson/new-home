import * as THREE from 'three'

// Planar mirrors after three's Reflector, with three changes for interiors:
// the reflection is rendered only for the mirror's screen rectangle at native
// resolution (MSAA), mirrors hidden behind walls or closed doors are skipped,
// and desktop mirrors share a render target. Mobile and desktop mirrors now
// use one reflection sample per physical canvas pixel in their projected
// rectangle; both follow the current renderer DPR and every displayed frame.

export type MirrorSet = { create: (geometry: THREE.BufferGeometry) => THREE.Mesh; setEnabled: (enabled: boolean) => void; dispose: () => void }
type Options = { range?: number; samples?: number; tint?: THREE.ColorRepresentation; mobile?: boolean; enabled?: boolean }
export const mobileMirrorQuality = { range: 8, samples: 4, scale: 1 } as const

export const isMobileMirrorDevice = () => typeof window !== 'undefined' && (
  window.matchMedia?.('(pointer: coarse)').matches ||
  /Android|iPhone|iPad|iPod/i.test(window.navigator.userAgent) ||
  (window.navigator.maxTouchPoints > 1 && window.matchMedia?.('(hover: none)').matches)
)

const preferenceKey = 'new-home.realtime-mirrors'

export function readMirrorPreference() {
  try {
    const saved = window.localStorage.getItem(preferenceKey)
    if (saved === 'on' || saved === 'off') return saved === 'on'
  } catch { /* private browsing or no browser */ }
  return !isMobileMirrorDevice()
}

export function saveMirrorPreference(enabled: boolean) {
  try { window.localStorage.setItem(preferenceKey, enabled ? 'on' : 'off') } catch { /* still active for this view */ }
}

const vertexShader = /* glsl */`
  uniform mat4 textureMatrix;
  varying vec4 vUv;
  #include <common>
  #include <logdepthbuf_pars_vertex>
  void main() {
    vUv = textureMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    #include <logdepthbuf_vertex>
  }`
const fragmentShader = /* glsl */`
  uniform sampler2D tDiffuse;
  uniform vec3 tint;
  uniform vec3 fallback;
  uniform float live;
  varying vec4 vUv;
  #include <logdepthbuf_pars_fragment>
  void main() {
    #include <logdepthbuf_fragment>
    gl_FragColor = vec4(live > .5 ? texture2DProj(tDiffuse, vUv).rgb * tint : fallback, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`

// Mirrors seen inside another mirror show the fallback instead of recursing.
let reflecting = false
const mirrorPosition = new THREE.Vector3(), cameraPosition = new THREE.Vector3(), normal = new THREE.Vector3(), view = new THREE.Vector3()
const lookAt = new THREE.Vector3(), aim = new THREE.Vector3(), corner = new THREE.Vector3(), direction = new THREE.Vector3(), point = new THREE.Vector3()
const rotation = new THREE.Matrix4(), crop = new THREE.Matrix4(), plane = new THREE.Plane(), clipPlane = new THREE.Vector4(), q = new THREE.Vector4()
const drawingBuffer = new THREE.Vector2(), raycaster = new THREE.Raycaster(), hits: THREE.Intersection[] = []

const shown = (object: THREE.Object3D | null) => { for (; object; object = object.parent) if (!object.visible) return false; return true }

export function createMirrorSet({ mobile = isMobileMirrorDevice(), enabled = !mobile, range = mobile ? mobileMirrorQuality.range : 12, samples, tint = '#f2f6f3' }: Options = {}): MirrorSet {
  const targets: THREE.WebGLRenderTarget[] = []
  const makeTarget = (renderer: THREE.WebGLRenderer) => {
    // Match the AA of the actual default framebuffer when available, querying
    // once per target instead of a synchronous GPU read for every frame.
    const gl = renderer.getContext?.()
    const sampleCount = samples ?? (gl ? gl.getParameter(gl.SAMPLES) as number : 4)
    const target = new THREE.WebGLRenderTarget(1, 1, {
      samples: Math.min(sampleCount, renderer.capabilities?.maxSamples ?? sampleCount),
      type: THREE.HalfFloatType,
    })
    targets.push(target)
    return target
  }
  let desktopTarget: THREE.WebGLRenderTarget | undefined
  const configure: ((enabled: boolean) => void)[] = []
  // Keep the photo renderer's physical glass material mapping, without running a planar pass.
  const staticGlass = new THREE.MeshBasicMaterial({ name: 'PlanarMirror', color: '#9eaeae' })
  const releaseTargets = () => {
    for (const target of targets.splice(0)) target.dispose()
    desktopTarget = undefined
  }
  const camera = new THREE.PerspectiveCamera(), materials: THREE.ShaderMaterial[] = []
  const occluders = new WeakMap<THREE.Object3D, THREE.Mesh[]>()
  const fit = (current: number, needed: number, limit: number) => needed > current || needed < current * .5 || current > limit ? Math.min(limit, Math.ceil(needed / 64) * 64) : current
  const blockers = (scene: THREE.Object3D) => {
    let list = occluders.get(scene)
    if (!list) { list = []; scene.traverse(object => { if (object.userData.mirrorOccluder && object instanceof THREE.Mesh) list!.push(object) }); occluders.set(scene, list) }
    return list.filter(shown)
  }
  const sightline = (from: THREE.Vector3, to: THREE.Vector3, list: THREE.Mesh[]) => {
    const distance = from.distanceTo(to)
    raycaster.set(from, direction.subVectors(to, from).divideScalar(distance)); raycaster.near = 0; raycaster.far = distance - .03
    for (const blocker of list) { hits.length = 0; blocker.raycast(raycaster, hits); if (hits.length) return false }
    return true
  }

  const create = (geometry: THREE.BufferGeometry) => {
    const material = new THREE.ShaderMaterial({
      name: 'PlanarMirror', vertexShader, fragmentShader,
      uniforms: { tDiffuse: { value: null }, textureMatrix: { value: new THREE.Matrix4() }, tint: { value: new THREE.Color(tint) }, fallback: { value: new THREE.Color('#9eaeae') }, live: { value: 0 } },
    })
    materials.push(material)
    const mesh = new THREE.Mesh<THREE.BufferGeometry, THREE.Material>(geometry, material), uniforms = material.uniforms
    let mobileTarget: THREE.WebGLRenderTarget | undefined
    geometry.computeBoundingBox()
    const { min, max } = geometry.boundingBox!
    const corners = [[min.x, min.y], [max.x, min.y], [max.x, max.y], [min.x, max.y]].map(([x, y]) => new THREE.Vector3(x, y, 0))
    const probes = [.15, .5, .85].flatMap(u => [.15, .5, .85].map(v => new THREE.Vector3(THREE.MathUtils.lerp(min.x, max.x, u), THREE.MathUtils.lerp(min.y, max.y, v), 0)))

    const reflect: THREE.Mesh['onBeforeRender'] = (renderer, scene, active) => {
      uniforms.live.value = 0; uniforms.tDiffuse.value = null
      if (reflecting || !(active instanceof THREE.PerspectiveCamera)) return
      mirrorPosition.setFromMatrixPosition(mesh.matrixWorld); cameraPosition.setFromMatrixPosition(active.matrixWorld)
      normal.set(0, 0, 1).transformDirection(mesh.matrixWorld)
      view.subVectors(mirrorPosition, cameraPosition)
      if (view.dot(normal) > 0 || view.lengthSq() > range * range) return
      const list = blockers(scene)
      if (!probes.some(probe => sightline(cameraPosition, point.copy(probe).applyMatrix4(mesh.matrixWorld), list))) return

      view.reflect(normal).negate().add(mirrorPosition)
      rotation.extractRotation(active.matrixWorld)
      lookAt.set(0, 0, -1).applyMatrix4(rotation).add(cameraPosition)
      aim.subVectors(mirrorPosition, lookAt).reflect(normal).negate().add(mirrorPosition)
      camera.position.copy(view)
      camera.up.set(0, 1, 0).applyMatrix4(rotation).reflect(normal)
      camera.lookAt(aim)
      camera.near = active.near; camera.far = active.far; camera.layers.mask = active.layers.mask
      camera.updateMatrixWorld()

      // Screen rectangle of the mirror; the mirrored camera sees it where the viewer does.
      let x0 = 1, y0 = 1, x1 = -1, y1 = -1
      for (const local of corners) {
        corner.copy(local).applyMatrix4(mesh.matrixWorld).applyMatrix4(camera.matrixWorldInverse)
        if (corner.z > -active.near) { x0 = y0 = -1; x1 = y1 = 1; break }
        corner.applyMatrix4(active.projectionMatrix)
        x0 = Math.min(x0, corner.x); x1 = Math.max(x1, corner.x); y0 = Math.min(y0, corner.y); y1 = Math.max(y1, corner.y)
      }
      renderer.getDrawingBufferSize(drawingBuffer)
      x0 = Math.max(-1, x0 - 4 / drawingBuffer.x); x1 = Math.min(1, x1 + 4 / drawingBuffer.x)
      y0 = Math.max(-1, y0 - 4 / drawingBuffer.y); y1 = Math.min(1, y1 + 4 / drawingBuffer.y)
      if (x1 <= x0 || y1 <= y0) return
      let width = (x1 - x0) / 2 * drawingBuffer.x, height = (y1 - y0) / 2 * drawingBuffer.y
      // Only a real device texture-size limit may reduce resolution. The
      // main renderer has already selected a bounded framebuffer size during
      // movement/rest, so imposing a second mobile scale would blur mirrors.
      const limit = renderer.capabilities?.maxTextureSize ?? Math.max(drawingBuffer.x, drawingBuffer.y)
      const scale = Math.min(1, limit / Math.max(width, height))
      width = Math.max(1, Math.min(limit, Math.ceil(width * scale))); height = Math.max(1, Math.min(limit, Math.ceil(height * scale)))
      const target = mobile ? (mobileTarget ??= makeTarget(renderer)) : (desktopTarget ??= makeTarget(renderer))
      const targetWidth = fit(target.width, width, limit), targetHeight = fit(target.height, height, limit)
      if (targetWidth !== target.width || targetHeight !== target.height) target.setSize(targetWidth, targetHeight)
      target.viewport.set(0, 0, width, height); target.scissor.set(0, 0, width, height); target.scissorTest = true

      const hx = (x1 - x0) / 2, hy = (y1 - y0) / 2
      crop.set(1 / hx, 0, 0, -(x0 + x1) / 2 / hx, 0, 1 / hy, 0, -(y0 + y1) / 2 / hy, 0, 0, 1, 0, 0, 0, 0, 1)
      const projection = camera.projectionMatrix.multiplyMatrices(crop, active.projectionMatrix)
      const u = width / target.width, v = height / target.height
      uniforms.textureMatrix.value.set(.5 * u, 0, 0, .5 * u, 0, .5 * v, 0, .5 * v, 0, 0, .5, .5, 0, 0, 0, 1)
        .multiply(projection).multiply(camera.matrixWorldInverse).multiply(mesh.matrixWorld)

      // Oblique near plane on the mirror (Lengyel), so nothing behind the glass is drawn.
      plane.setFromNormalAndCoplanarPoint(normal, mirrorPosition).applyMatrix4(camera.matrixWorldInverse)
      clipPlane.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant)
      const e = projection.elements
      q.set((Math.sign(clipPlane.x) + e[8]) / e[0], (Math.sign(clipPlane.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14])
      clipPlane.multiplyScalar(2 / clipPlane.dot(q))
      e[2] = clipPlane.x; e[6] = clipPlane.y; e[10] = clipPlane.z + 1 - .003; e[14] = clipPlane.w
      camera.projectionMatrixInverse.copy(projection).invert()

      const previous = renderer.getRenderTarget(), xr = renderer.xr.enabled, shadows = renderer.shadowMap.autoUpdate
      const windowGlazing:THREE.Object3D[]=[]
      scene.traverse(o=>{if(o.visible&&o.userData.terraceReflection){windowGlazing.push(o);o.visible=false}})
      mesh.visible = false; reflecting = true
      renderer.xr.enabled = false; renderer.shadowMap.autoUpdate = false
      try {
        renderer.setRenderTarget(target)
        renderer.state.buffers.depth.setMask(true)
        if (!renderer.autoClear) renderer.clear()
        renderer.render(scene, camera)
      } finally {
        renderer.setRenderTarget(previous)
        renderer.xr.enabled = xr; renderer.shadowMap.autoUpdate = shadows
        for(const o of windowGlazing)o.visible=true
        mesh.visible = true; reflecting = false
      }
      uniforms.live.value = 1; uniforms.tDiffuse.value = target.texture
    }
    const setMeshMode = (live: boolean) => {
      mesh.material = live ? material : staticGlass
      mesh.onBeforeRender = live ? reflect : THREE.Object3D.prototype.onBeforeRender
      if (!live) {
        mobileTarget = undefined
        uniforms.live.value = 0; uniforms.tDiffuse.value = null
      }
    }
    configure.push(setMeshMode)
    setMeshMode(enabled)
    return mesh
  }
  return {
    create,
    setEnabled(live) {
      if (live === enabled) return
      enabled = live
      for (const setMeshMode of configure) setMeshMode(enabled)
      if (!enabled) releaseTargets()
    },
    dispose() {
      releaseTargets()
      for (const material of materials) material.dispose()
      staticGlass.dispose()
    },
  }
}

import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { createMirrorSet } from './planarMirror'

function mirrorFixture(mobile: boolean, enabled?: boolean) {
  let active: THREE.WebGLRenderTarget | null = null
  const buffer = new THREE.Vector2(1500, 1500)
  const passes: THREE.WebGLRenderTarget[] = []
  const mirrors = createMirrorSet({ mobile, enabled })
  const a = mirrors.create(new THREE.PlaneGeometry(3, 3))
  const b = mirrors.create(new THREE.PlaneGeometry(3, 3))
  a.position.x = -.35; b.position.x = .35
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(54, 1, .05, 100)
  camera.position.z = 3; camera.updateMatrixWorld()
  scene.add(a, b); scene.updateMatrixWorld(true)
  const renderer = {
    xr: { enabled: false }, shadowMap: { autoUpdate: false }, autoClear: true,
    state: { buffers: { depth: { setMask: () => {} } } },
    getDrawingBufferSize: (target: THREE.Vector2) => target.copy(buffer),
    capabilities: { maxTextureSize: 4096, maxSamples: 4 },
    getContext: () => ({ SAMPLES: 32937, getParameter: () => 4 }),
    getRenderTarget: () => active, setRenderTarget: (target: THREE.WebGLRenderTarget | null) => { active = target },
    render: () => { if (active) passes.push(active) },
  } as unknown as THREE.WebGLRenderer
  const render = (mesh: THREE.Mesh) => {
    mesh.onBeforeRender(renderer, scene, camera, mesh.geometry, mesh.material as THREE.Material, new THREE.Group())
    return (mesh.material as THREE.ShaderMaterial).uniforms
  }
  const expectedSize = (mesh: THREE.Mesh) => {
    const box = mesh.geometry.boundingBox!
    const corners = [[box.min.x, box.min.y], [box.min.x, box.max.y], [box.max.x, box.min.y], [box.max.x, box.max.y]]
      .map(([x,y])=>new THREE.Vector3(x,y,0).applyMatrix4(mesh.matrixWorld).project(camera))
    const extent=(axis:'x'|'y',size:number)=>{
      const lo=Math.max(-1, Math.min(...corners.map(p=>p[axis])) - 4/size)
      const hi=Math.min(1, Math.max(...corners.map(p=>p[axis])) + 4/size)
      return Math.ceil((hi-lo)*size/2)
    }
    return [extent('x',buffer.x),extent('y',buffer.y)]
  }
  return { a, b, camera, passes, render, buffer, expectedSize, setEnabled: mirrors.setEnabled, dispose: mirrors.dispose }
}

describe('planar mirror performance', () => {
  it('updates both visible mobile mirrors every rendered frame at native framebuffer resolution', () => {
    const m = mirrorFixture(true, true)
    try {
      const firstPass = m.render(m.a)
      const first = firstPass.tDiffuse.value, oldMatrix = firstPass.textureMatrix.value.clone()
      expect(first).not.toBeNull()
      const second = m.render(m.b).tDiffuse.value
      expect(second).not.toBeNull()
      expect(second).not.toBe(first)
      expect(m.passes).toHaveLength(2)
      m.camera.position.x = .08; m.camera.updateMatrixWorld()
      const newPass = m.render(m.a)
      expect(newPass.tDiffuse.value).toBe(first)
      expect(newPass.textureMatrix.value.equals(oldMatrix)).toBe(false)
      expect(m.render(m.b).tDiffuse.value).toBe(second)
      expect(m.passes).toHaveLength(4)
      m.render(m.a); m.render(m.b)
      expect(m.passes).toHaveLength(6)
      for (const [mesh, target] of [[m.a,m.passes[0]],[m.b,m.passes[1]]] as const) {
        const [width,height]=m.expectedSize(mesh)
        expect(target.viewport.z).toBeCloseTo(width,0)
        expect(target.viewport.w).toBeCloseTo(height,0)
        expect(target.width).toBeGreaterThanOrEqual(width)
        expect(target.height).toBeGreaterThanOrEqual(height)
        expect(target.samples).toBe(4)
      }
      m.camera.position.z = 9; m.camera.updateMatrixWorld()
      expect(m.render(m.a).live.value).toBe(0)
      expect(m.passes).toHaveLength(6)
    } finally { m.dispose() }
  })

  it('follows physical pixel changes during walking/rest and preserves portrait aspect', () => {
    const m=mirrorFixture(true,true)
    try{
      m.camera.position.set(0,0,4)
      m.camera.aspect=.55; m.camera.updateProjectionMatrix(); m.camera.updateMatrixWorld()
      for(const size of [[594,1080],[440,800],[792,1440]]){
        m.buffer.set(size[0],size[1])
        m.render(m.a)
        const target=m.passes.at(-1)!
        const [width,height]=m.expectedSize(m.a)
        expect(target.viewport.z).toBeCloseTo(width,0)
        expect(target.viewport.w).toBeCloseTo(height,0)
        expect(target.viewport.z/target.viewport.w).toBeCloseTo(width/height,3)
      }
    }finally{m.dispose()}
  })

  it('uses static glass by default on mobile and releases active targets when switched off', () => {
    const m = mirrorFixture(true)
    try {
      expect(m.a.visible).toBe(true)
      expect(m.a.material).toBeInstanceOf(THREE.MeshBasicMaterial)
      m.render(m.a); m.render(m.b)
      expect(m.passes).toHaveLength(0)
      m.setEnabled(true)
      const first = m.render(m.a).tDiffuse.value
      expect(m.passes).toHaveLength(1)
      let disposed = false
      m.passes[0].addEventListener('dispose', () => { disposed = true })
      m.setEnabled(false)
      expect(disposed).toBe(true)
      expect(m.a.material).toBeInstanceOf(THREE.MeshBasicMaterial)
      m.render(m.a); m.render(m.b)
      expect(m.passes).toHaveLength(1)
      m.setEnabled(true)
      expect(m.render(m.a).tDiffuse.value).not.toBe(first)
      expect(m.passes).toHaveLength(2)
    } finally { m.dispose() }
  })

  it('preserves the shared full-resolution and anti-aliased desktop mirror pass', () => {
    const m = mirrorFixture(false)
    try {
      m.render(m.a); m.render(m.b); m.render(m.a)
      expect(m.passes).toHaveLength(3)
      expect(new Set(m.passes).size).toBe(1)
      expect(m.passes[0].samples).toBe(4)
      expect(m.passes[0].viewport.z).toBeCloseTo(m.expectedSize(m.a)[0],0)
    } finally { m.dispose() }
  })
})

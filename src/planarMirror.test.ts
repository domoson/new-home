import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { createMirrorSet, mobileMirrorQuality } from './planarMirror'

function mirrorFixture(mobile: boolean, enabled?: boolean) {
  let active: THREE.WebGLRenderTarget | null = null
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
    getDrawingBufferSize: (target: THREE.Vector2) => target.set(1500, 1500),
    getRenderTarget: () => active, setRenderTarget: (target: THREE.WebGLRenderTarget | null) => { active = target },
    render: () => { if (active) passes.push(active) },
  } as unknown as THREE.WebGLRenderer
  const render = (mesh: THREE.Mesh) => {
    mesh.onBeforeRender(renderer, scene, camera, mesh.geometry, mesh.material as THREE.Material, new THREE.Group())
    return (mesh.material as THREE.ShaderMaterial).uniforms
  }
  return { a, b, camera, passes, render, setEnabled: mirrors.setEnabled, dispose: mirrors.dispose }
}

describe('planar mirror performance', () => {
  it('updates both visible mobile mirrors on every rendered frame, retaining small textures', () => {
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
      for (const target of m.passes) {
        expect(Math.max(target.width, target.height)).toBeLessThanOrEqual(mobileMirrorQuality.maxSize)
        expect(target.samples).toBe(0)
      }
      m.camera.position.z = 9; m.camera.updateMatrixWorld()
      expect(m.render(m.a).live.value).toBe(0)
      expect(m.passes).toHaveLength(6)
    } finally { m.dispose() }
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
      expect(Math.max(m.passes[0].width, m.passes[0].height)).toBeGreaterThan(mobileMirrorQuality.maxSize)
    } finally { m.dispose() }
  })
})

import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { createMirrorSet, mobileMirrorQuality } from './planarMirror'

function mirrorFixture(mobile: boolean, enabled?: boolean) {
  let time = 0, active: THREE.WebGLRenderTarget | null = null
  const passes: THREE.WebGLRenderTarget[] = []
  const mirrors = createMirrorSet({ mobile, enabled, now: () => time })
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
  const render = (mesh: THREE.Mesh, at: number) => {
    time = at
    mesh.onBeforeRender(renderer, scene, camera, mesh.geometry, mesh.material as THREE.Material, new THREE.Group())
    return (mesh.material as THREE.ShaderMaterial).uniforms
  }
  return { a, b, camera, passes, render, setEnabled: mirrors.setEnabled, dispose: mirrors.dispose }
}

describe('planar mirror performance', () => {
  it('uses small cached textures and staggers two visible mirrors on mobile', () => {
    const m = mirrorFixture(true, true)
    try {
      const first = m.render(m.a, 0).tDiffuse.value
      expect(first).not.toBeNull()
      expect(m.render(m.a, 16).tDiffuse.value).toBe(first)
      expect(m.render(m.b, 16).live.value).toBe(0)
      const second = m.render(m.b, 40).tDiffuse.value
      expect(second).not.toBeNull()
      expect(second).not.toBe(first)
      expect(m.render(m.a, 60).tDiffuse.value).toBe(first)
      expect(m.render(m.b, 60).tDiffuse.value).toBe(second)
      expect(m.passes).toHaveLength(2)
      for (const target of m.passes) {
        expect(Math.max(target.width, target.height)).toBeLessThanOrEqual(mobileMirrorQuality.maxSize)
        expect(target.samples).toBe(0)
      }
      m.render(m.a, 90)
      expect(m.passes).toHaveLength(3)
      m.camera.position.z = 9; m.camera.updateMatrixWorld()
      expect(m.render(m.a, 91).live.value).toBe(0)
    } finally { m.dispose() }
  })

  it('uses static glass by default on mobile and releases active targets when switched off', () => {
    const m = mirrorFixture(true)
    try {
      expect(m.a.visible).toBe(true)
      expect(m.a.material).toBeInstanceOf(THREE.MeshBasicMaterial)
      m.render(m.a, 0); m.render(m.b, 40)
      expect(m.passes).toHaveLength(0)
      m.setEnabled(true)
      const first = m.render(m.a, 50).tDiffuse.value
      expect(m.passes).toHaveLength(1)
      let disposed = false
      m.passes[0].addEventListener('dispose', () => { disposed = true })
      m.setEnabled(false)
      expect(disposed).toBe(true)
      expect(m.a.material).toBeInstanceOf(THREE.MeshBasicMaterial)
      m.render(m.a, 51); m.render(m.b, 52)
      expect(m.passes).toHaveLength(1)
      m.setEnabled(true)
      expect(m.render(m.a, 53).tDiffuse.value).not.toBe(first)
      expect(m.passes).toHaveLength(2)
    } finally { m.dispose() }
  })

  it('preserves the shared full-resolution and anti-aliased desktop mirror pass', () => {
    const m = mirrorFixture(false)
    try {
      m.render(m.a, 0); m.render(m.b, 0); m.render(m.a, 16)
      expect(m.passes).toHaveLength(3)
      expect(new Set(m.passes).size).toBe(1)
      expect(m.passes[0].samples).toBe(4)
      expect(Math.max(m.passes[0].width, m.passes[0].height)).toBeGreaterThan(mobileMirrorQuality.maxSize)
    } finally { m.dispose() }
  })
})

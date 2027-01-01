import { describe, expect, it } from 'vitest'
import { PerspectiveCamera, Vector3 } from 'three'
import { anchorWalkZoom, createWalkGesture, walkDefaultFov, zoomFov } from './walkGestures'
import type { WalkView } from './walkGestures'

const viewport = { left: 20, top: 100, width: 390, height: 650 }
const initial = { yaw: 2.7, pitch: .12, fov: 65 }
const middle = { x: 215, y: 425 }
const camera = (view: WalkView) => {
  const camera = new PerspectiveCamera(view.fov, viewport.width / viewport.height)
  camera.rotation.set(view.pitch, view.yaw, 0, 'YXZ'); camera.updateMatrixWorld(true)
  return camera
}

describe('mobile first-person gestures', () => {
  it('uses lens magnification without changing the walking position', () => {
    const view = anchorWalkZoom(initial, middle, middle, 1.6, viewport)
    expect(view.fov).toBeLessThan(initial.fov)
    expect(view.yaw).toBeCloseTo(initial.yaw)
    expect(view.pitch).toBeCloseTo(initial.pitch)
    expect(zoomFov(view.fov, 1 / 1.6)).toBeCloseTo(initial.fov)
    expect(zoomFov(initial.fov, 100)).toBe(30)
    expect(zoomFov(initial.fov, .01)).toBe(85)
    expect(walkDefaultFov(.52, false)).toBeGreaterThan(55)
    expect(walkDefaultFov(1.5, false)).toBe(55)
  })
  it('keeps the viewed detail under a moving pinch midpoint, without camera roll', () => {
    const before = { x: 287, y: 342 }, after = { x: 248, y: 386 }
    const world = new Vector3((before.x - viewport.left) / viewport.width * 2 - 1, 1 - (before.y - viewport.top) / viewport.height * 2, .5).unproject(camera(initial))
    const view = anchorWalkZoom(initial, before, after, 1.7, viewport)
    const c = camera(view)
    expect(c.rotation.z).toBe(0)
    const projected = world.project(c)
    expect((projected.x + 1) * viewport.width / 2 + viewport.left).toBeCloseTo(after.x, 6)
    expect((1 - projected.y) * viewport.height / 2 + viewport.top).toBeCloseTo(after.y, 6)
  })
  it('separates taps, look drags and pinches and rebases after finger changes', () => {
    const g = createWalkGesture()
    g.start(1, middle)
    expect(g.move(1, { x: middle.x + 2, y: middle.y }, initial, viewport)).toBeNull()
    expect(g.end(1, middle)).toBe(true)
    g.start(1, { x: 170, y: 400 })
    const drag = g.move(1, { x: 190, y: 410 }, initial, viewport)!
    expect(drag.yaw).toBeLessThan(initial.yaw)
    expect(drag.pitch).toBeLessThan(initial.pitch)
    g.start(2, { x: 250, y: 410 })
    const zoom = g.move(2, { x: 290, y: 410 }, drag, viewport)!
    expect(zoom.fov).toBeLessThan(drag.fov)
    expect(g.end(2, { x: 290, y: 410 })).toBe(false)
    const resumed = g.move(1, { x: 191, y: 410 }, zoom, viewport)!
    expect(Math.abs(resumed.yaw - zoom.yaw)).toBeLessThan(.005)
    expect(resumed.fov).toBe(zoom.fov)
    expect(g.end(1, { x: 191, y: 410 })).toBe(false)
    g.start(3, middle)
    expect(g.end(3, middle)).toBe(true)
  })
  it('never triggers a click after multitouch, cancellation, or losing capture', () => {
    const g = createWalkGesture()
    g.start(1, middle); g.start(2, { x: 260, y: 420 })
    expect(g.end(2, { x: 260, y: 420 })).toBe(false)
    expect(g.end(1, middle)).toBe(false)
    g.start(3, middle)
    expect(g.end(3, middle, true)).toBe(false)
    g.start(4, middle); g.clear()
    expect(g.end(4, middle)).toBe(false)
  })
})

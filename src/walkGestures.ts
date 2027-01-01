import { Euler, Vector3 } from 'three'

export type WalkPoint = { x: number; y: number }
export type WalkViewport = { left: number; top: number; width: number; height: number }
export type WalkView = { yaw: number; pitch: number; fov: number }

const radians = Math.PI / 180
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))
const limitPitch = (pitch: number) => clamp(pitch, -1.35, 1.35)
const distance = (a: WalkPoint, b: WalkPoint) => Math.hypot(a.x - b.x, a.y - b.y)
const midpoint = (a: WalkPoint, b: WalkPoint) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })
export const walkDefaultFov = (aspect: number, architect: boolean) => architect
  ? clamp(2 * Math.atan(.50 / aspect) / radians, 55, 80)
  : aspect < .75 ? clamp(2 * Math.atan(.35 / aspect) / radians, 55, 75) : 55

export function zoomFov(fov: number, scale: number) {
  return clamp(2 * Math.atan(Math.tan(fov * radians / 2) / Math.max(scale, .001)) / radians, 30, 85)
}

// A pinch changes the lens, not the walking capsule's position. Keep the
// direction originally between the fingers under their new midpoint. The
// yaw/pitch solve avoids camera roll, unlike directly aligning quaternions.
function localRay(point: WalkPoint, view: WalkView, bounds: WalkViewport) {
  const t = Math.tan(view.fov * radians / 2)
  return new Vector3((2 * (point.x - bounds.left) / bounds.width - 1) * bounds.width / bounds.height * t, (1 - 2 * (point.y - bounds.top) / bounds.height) * t, -1).normalize()
}
export function anchorWalkZoom(view: WalkView, before: WalkPoint, after: WalkPoint, scale: number, bounds: WalkViewport): WalkView {
  if (bounds.width <= 0 || bounds.height <= 0) return view
  const anchor = localRay(before, view, bounds).applyEuler(new Euler(view.pitch, view.yaw, 0, 'YXZ'))
  const fov = zoomFov(view.fov, scale)
  const ray = localRay(after, { ...view, fov }, bounds)
  const pitch = limitPitch(Math.asin(clamp(anchor.y / Math.hypot(ray.y, ray.z), -1, 1)) - Math.atan2(ray.y, -ray.z))
  const rayZ = ray.y * Math.sin(pitch) + ray.z * Math.cos(pitch)
  const yaw = Math.atan2(anchor.x, anchor.z) - Math.atan2(ray.x, rayZ)
  // Stay near the current yaw instead of jumping by a full revolution.
  const delta = ((yaw - view.yaw + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI
  return { yaw: view.yaw + delta, pitch, fov }
}

export function createWalkGesture() {
  const pointers = new Map<number, WalkPoint>()
  let tapStart: WalkPoint | null = null, suppressTap = false
  return {
    active: () => pointers.size > 0,
    start(id: number, point: WalkPoint) {
      if (!pointers.size) { tapStart = point; suppressTap = false }
      else suppressTap = true
      pointers.set(id, point)
    },
    move(id: number, point: WalkPoint, view: WalkView, bounds: WalkViewport): WalkView | null {
      let previous = pointers.get(id)
      if (!previous) return null
      const before = [...pointers.values()]
      if (pointers.size === 1 && !suppressTap) {
        if (tapStart && distance(tapStart, point) < 5) { pointers.set(id, point); return null }
        previous = tapStart ?? previous
        suppressTap = true
      }
      pointers.set(id, point)
      if (before.length === 1) {
        const sensitivity = .004 * Math.tan(view.fov * radians / 2) / Math.tan(55 * radians / 2)
        return { yaw: view.yaw - (point.x - previous.x) * sensitivity, pitch: limitPitch(view.pitch - (point.y - previous.y) * sensitivity), fov: view.fov }
      }
      const after = [...pointers.values()]
      const oldDistance = distance(before[0], before[1]), newDistance = distance(after[0], after[1])
      if (oldDistance < 8 || newDistance < 8) return null
      const oldMidpoint = midpoint(before[0], before[1]), newMidpoint = midpoint(after[0], after[1])
      if (oldDistance === newDistance && distance(oldMidpoint, newMidpoint) === 0) return null
      return anchorWalkZoom(view, oldMidpoint, newMidpoint, newDistance / oldDistance, bounds)
    },
    end(id: number, point: WalkPoint, cancelled = false) {
      if (!pointers.has(id)) return false
      const tap = pointers.size === 1 && !suppressTap && !cancelled && !!tapStart && distance(tapStart, point) < 5
      pointers.delete(id)
      if (!pointers.size) { tapStart = null; suppressTap = false }
      else suppressTap = true
      return tap
    },
    clear() { pointers.clear(); tapStart = null; suppressTap = false },
  }
}

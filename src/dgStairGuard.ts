import * as THREE from 'three'
import type { Rect } from './model'
import { winderCore, winderSteps } from './winderStair'

export const dgStairGuardId = 'dg_stair_mid'
export type GuardTopPoint = [east: number, height: number]

/** The DG landing keeps its full 1 m guard height; westwards the top follows
 * the pitch of the upper straight treads rather than the DG floor. Extending
 * that straight slope through the winding section leaves more than 1 m above
 * the lower treads there, not less. Wall footprint and landing return stay. */
export function dgStairGuardTop(bounds: Rect, rise: number, landingHeight = 1): GuardTopPoint[] {
  const last = winderSteps(rise, 'OG').at(-1)!
  const arrival = last.inner[1][0]
  const pitch = (rise / winderCore.risers) / (arrival - last.inner[0][0])
  const heightAt = (x: number) => landingHeight - Math.max(0, arrival - x) * pitch
  const end = bounds.x + bounds.width
  const xs = [bounds.x, ...(bounds.x < arrival && arrival < end ? [arrival] : []), end]
  return xs.map(x => [x, heightAt(x)])
}

export function dgStairGuardHeightAt(profile: GuardTopPoint[], x: number) {
  for (let i = 1; i < profile.length; i++) {
    const [xa, ya] = profile[i - 1], [xb, yb] = profile[i]
    if (x <= xb) return ya + Math.max(0, (x - xa) / (xb - xa)) * (yb - ya)
  }
  return profile.at(-1)![1]
}

/** Closed, single extruded wall with no internal coincident faces at the
 * change of pitch. Exactly the same triangles serve rendering and collision. */
export function dgStairGuardPrism(bounds: Rect, base: number, profile: GuardTopPoint[]) {
  const outline: GuardTopPoint[] = [[bounds.x, 0], [bounds.x + bounds.width, 0], ...[...profile].reverse()]
  const n = outline.length
  const vertices = new Float32Array([bounds.z, bounds.z + bounds.depth].flatMap(z => outline.flatMap(([x, y]) => [x, base + y, z])))
  const faces: number[] = []
  for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(outline.map(([x, y]) => new THREE.Vector2(x, y)), [])) {
    // Triangulation order is not guaranteed by ShapeUtils. Orient the end
    // faces against the north/south outward normals explicitly.
    const [ax, ay] = outline[a], [bx, by] = outline[b], [cx, cy] = outline[c]
    if ((bx - ax) * (cy - ay) - (by - ay) * (cx - ax) > 0) faces.push(a, c, b, n + a, n + b, n + c)
    else faces.push(a, b, c, n + a, n + c, n + b)
  }
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n
    faces.push(i, j, n + j, i, n + j, n + i)
  }
  return { vertices, indices: new Uint32Array(faces) }
}

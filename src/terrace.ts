import type { Furniture, Rect } from './model'
import { outdoorVitocal } from './utilityPlan'

export const terraceMain: Rect = { x: 2.2, z: 10.59, width: 5, depth: 3 }
export const terraceStep: Rect = { x: 7.2, z: 12.385, width: .34, depth: 1.205 }
export const terracePlantBed: Rect = { x: .2, z: 10.7, width: 2, depth: 2.89 }
export const terraceReturn: Rect = { x: 2.2, z: 10.59, width: 0, depth: 0 }
export const terraceParts: Rect[] = [terraceMain]
export const terraceArea = terraceParts.reduce((total, part) => total + part.width * part.depth, 0)
export const terraceOutline: [number, number][] = [
  [2.2, 10.59],
  [7.2, 10.59],
  [7.2, 13.59],
  [2.2, 13.59],
]

export const outdoorHeatPump = {
  pad: { x: .898, z: -2.563, width: .85, depth: 1.25 },
  unit: { x: 1.023, z: -2.51, width: outdoorVitocal.depth, depth: outdoorVitocal.width, height: outdoorVitocal.height },
}

export const westTerraceFurniture: Furniture[] = []
export const terraceFurniture: Furniture[] = [
  { id: 'terrace-table', kind: 'table', x: 4.2, z: 11.6, width: 1.6, depth: .8, height: .74 },
  { id: 'terrace-chair-n1', kind: 'chair', x: 4.37, z: 11.03, width: .46, depth: .46, height: .8 },
  { id: 'terrace-chair-n2', kind: 'chair', x: 5.17, z: 11.03, width: .46, depth: .46, height: .8 },
  { id: 'terrace-chair-s1', kind: 'chair', x: 4.37, z: 12.53, width: .46, depth: .46, height: .8, angle: Math.PI },
  { id: 'terrace-chair-s2', kind: 'chair', x: 5.17, z: 12.53, width: .46, depth: .46, height: .8, angle: Math.PI },
]
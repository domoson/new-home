import type { Furniture, Rect } from './model'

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
  unit: { x: 1.023, z: -2.51, width: .599, depth: 1.144, height: 1 },
}

export const westTerraceFurniture: Furniture[] = []
export const terraceFurniture: Furniture[] = [
  { id: 'terrace-table', kind: 'table', x: 4.1, z: 11.55, width: 1.8, depth: .9, height: .74 },
  { id: 'terrace-chair-n1', kind: 'chair', x: 4.35, z: 10.98, width: .46, depth: .46, height: .8 },
  { id: 'terrace-chair-n2', kind: 'chair', x: 5.15, z: 10.98, width: .46, depth: .46, height: .8 },
  { id: 'terrace-chair-s1', kind: 'chair', x: 4.35, z: 12.58, width: .46, depth: .46, height: .8, angle: Math.PI },
  { id: 'terrace-chair-s2', kind: 'chair', x: 5.15, z: 12.58, width: .46, depth: .46, height: .8, angle: Math.PI },
]
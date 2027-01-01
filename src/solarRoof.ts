import { architectStudy } from './architectStair'
import { house, roofEnvelope, roofWindows, roofWindowsFor } from './model'

// IBC Module Transparent 460 LS-TZ1, article no. 2006300046. Dimensions are measured in the roof plane.
export const solarModule = { width: 1.134, length: 1.762, thickness: .030, power: 460 } as const
export type SolarSide = 'north' | 'south'
export type RoofArea = { x: number; t: number; width: number; length: number }
export type SolarPanel = RoofArea & { id: string; side: SolarSide; portrait: boolean }
export const ridgeZ = house.depth / 2
export const pitchRad = house.pitch * Math.PI / 180
export const roofCos = Math.cos(pitchRad)
export const roofZ = (side: SolarSide, t: number) => ridgeZ + (side === 'north' ? -1 : 1) * t * roofCos
export const roofSlopeLength = (side: SolarSide) => {
  const edge = roofEnvelope()
  return Math.abs((side === 'north' ? edge.z : edge.z + edge.depth) - ridgeZ) / roofCos
}
export const solarRoofWindowsFor = (bathPlan?: import('./familyWindows').BathPlan) => roofWindowsFor(bathPlan).map(w => {
  const edge = w.z + w.depth
  const side: SolarSide = edge < ridgeZ ? 'north' : 'south'
  return { id: w.id, side, x: w.x, t: Math.abs((side === 'north' ? edge : w.z) - ridgeZ) / roofCos, width: w.width, length: w.depth / roofCos }
})
export const solarRoofWindows = solarRoofWindowsFor()
export const roofAreaGap = (a: RoofArea,b: RoofArea) => Math.hypot(
  Math.max(0, a.x - (b.x + b.width), b.x - (a.x + a.width)),
  Math.max(0, a.t - (b.t + b.length), b.t - (a.t + a.length)),
)

function layout(side: SolarSide, portrait: boolean, columns: number, rows: number, x0: number | readonly number[], t0: number, omit: (row: number,col: number) => boolean, columnSeam = .020, rowSeam = .020): SolarPanel[] {
  const width = portrait ? solarModule.width : solarModule.length
  const length = portrait ? solarModule.length : solarModule.width
  return Array.from({length:rows},(_,row)=>Array.from({length:columns},(_,col)=>{
    if (omit(row,col)) return []
    return [{id:`PV-${side}-${row+1}-${col+1}`,side,portrait,width,length,x:typeof x0 === 'number' ? x0+col*(width+columnSeam) : x0[col],t:t0+row*(length+rowSeam)}]
  }).flat()).flat()
}

// Historical E3.1 layouts keep their original openings and panel positions.
const proposed = [
  ...layout('south', false, 3, 5, .70, .62, (row,col) => col === 1 && row > 0 && row < 4),
  ...layout('north', true, 5, 3, .70, .50, (row,col) => row > 0 && (col === 2 || col === 3)),
]
// The study has four roof windows. Suppress conflicting modules in its optional overlay.
export const solarPanels = architectStudy
  ? proposed.filter(panel => solarRoofWindows.every(w => w.side !== panel.side || roofAreaGap(panel,w) >= .15))
  : proposed
// Five portrait columns, with the second centred on D04. Keep 210 mm
// beside the opening and 40 mm between rows (221 mm above/below D04).
function familySouth(window: RoofArea) {
  const centre = window.x + window.width / 2
  const rowSeam = .040
  const top = window.t + window.length / 2 - 1.5 * solarModule.length - rowSeam
  const columns = [
    window.x - .210 - solarModule.width,
    centre - solarModule.width / 2,
    ...[0,1,2].map(i => window.x + window.width + .210 + i * (solarModule.width + .020)),
  ]
  return layout('south', true, 5, 3, columns, top, (row,col) => row === 1 && col === 1, .020, rowSeam)
}

// The two west columns are omitted in the lower two north rows. A 56 mm
// column seam aligns the five upper modules with the three eastern columns.
export function solarPanelsFor(bathPlan?: import('./familyWindows').BathPlan): SolarPanel[] {
  if (!bathPlan || architectStudy || roofWindowsFor(bathPlan) === roofWindows) return solarPanels
  const windows = solarRoofWindowsFor(bathPlan)
  return [
    ...familySouth(windows.find(w => w.side === 'south')!),
    ...layout('north', true, 5, 3, .70, .50, (row,col) => row > 0 && col < 2, .056),
  ].filter(panel => windows.every(w => w.side !== panel.side || roofAreaGap(panel,w) >= .20))
}
export const solarCount = (side: SolarSide, bathPlan?: import('./familyWindows').BathPlan) => solarPanelsFor(bathPlan).filter(p=>p.side===side).length
export const solarKwFor = (bathPlan?: import('./familyWindows').BathPlan) => solarPanelsFor(bathPlan).length * solarModule.power / 1000
export const solarKw = solarKwFor()

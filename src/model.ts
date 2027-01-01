import { applySeatNiche, seatNicheStudy, seatNicheWindowDefaults } from './seatNicheStudy'
import { describeFamilyRooms, furnishFamilyFloor, fitFamilyTerraceFurniture, fitFamilyGalleryFurniture } from './familyPlan'
import type { BathPlan } from './familyWindows'
import { applyGalleryNiche } from './galleryLayout'
import type { GalleryPlan } from './galleryLayout'
import { architectFloor, architectSkylights } from './architectFloor'
import { architectStudy, longOpening } from './architectStair'
import {doubleStudy} from './doubleStudy'
import {cornerStudy, subtract} from './suedostStudy'
import {doubleSiteFloor} from './islandStudy'
import { winderCore, winderSteps } from './winderStair'
import type { StairPoint } from './winderStair'
import { buildProviderFloor } from './providerPlan'
import { buildEgHolzhausE3Floor } from './egHolzhausE3'
import { kitchenModules } from './kitchenStorage'
import { applyWindowEdits } from './windowEdits'
import { withEntryRecess } from './entryRecess'
import { siteDivision } from './siteSurvey'

export type FloorId = 'KG' | 'EG' | 'OG' | 'DG'
export type Rect = { x: number; z: number; width: number; depth: number; footprint?: StairPoint[] }
export type Room = { id: string; name: string; parts: Rect[]; color: string; note: string; spawn: [number, number]; tileParts?: Rect[] }
export type WindowField = { fixed: boolean; hinge: 'start' | 'end' }
export type WindowEdit = Pick<Opening, 'start' | 'width' | 'height' | 'sill'> & { windowLayout: NonNullable<Opening['windowLayout']> }
export type WindowEdits = Record<string, WindowEdit>
export type Opening = { start: number; width: number; sill: number; height: number; kind: 'door' | 'window' | 'passage'; id: string; hinge?: 'end'; swing?: 'reverse'; frame?: number; glazed?: boolean; infill?: 'aluminium'; cornerGlazing?: boolean; windowLayout?: { columns: 1 | 2 | 3; fixed?: boolean; lowerFixed?: number; frenchBalcony?: number; ventilationWidth?: number; ventilationSide?: 'start' | 'end'; fields?: WindowField[]; split?: number; split3?: [number, number] } }
export type Wall = Rect & { id: string; axis: 'x' | 'z'; openings: Opening[]; height?: number; recesses?: (Rect & { bottom: number; height: number })[] }
export type Furniture = Rect & { id: string; kind: 'bed' | 'sofa' | 'chaise' | 'bookcase' | 'table' | 'chair' | 'bench' | 'cabinet' | 'coat-rack' | 'mirror' | 'counter' | 'sink' | 'wc' | 'shower' | 'bath' | 'desk' | 'tv' | 'plant' | 'machine' | 'hob' | 'espresso'; height: number; bottom?: number; angle?: number; color?: string; shape?: 'round' | 'oval'; openArm?: 'left' | 'right' | 'both'; sofaLayout?: { seats: number; armWidth: number }; concealedFittings?: boolean; showerLayout?: 'cross-seat'; seatHeight?: number; legHeight?: number; front?: 'north' | 'south' | 'east' | 'west'; frontBottom?: number; niche?: { bottom: number; height: number }; tvModel?: 'samsung-frame-55-2025'; cabinetModel?: 'tesoro-6-oak'; baseInset?: { west: number; south: number }; tableLegInsetWest?: number }
export type DrempelSide = 'north' | 'south'
export type DrempelVisibility = Record<DrempelSide, boolean>
export const drempelSides = ['north', 'south'] as const
export const defaultDrempel: DrempelVisibility = { north: true, south: true }
export const drempelSide = (wallId: string): DrempelSide | undefined =>
  wallId === 'knee-north' ? 'north' : wallId === 'knee-south' ? 'south' : undefined
export const showDrempelWall = (wallId: string, setting: DrempelVisibility) => {
  const side = drempelSide(wallId)
  return side === undefined || setting[side]
}
export type Floor = { id: FloorId; name: string; elevation: number; height: number; rooms: Room[]; walls: Wall[]; furniture: Furniture[]; bathPlan?: BathPlan; galleryPlan?: GalleryPlan; entryRecess?: Rect }

// E3 Bezugshöhen relativ zu OK FFB EG = 0.00 m (entspricht z_E3 - 0.16 m; RFB EG = -0.16 m, Gelände Ost = -0.31 m)
export const e3DatumOffset = .16
export const construction = { exteriorWall: .35, southWallEG: .351, partyWall: .348, basementWall: .3, basementInset: .03, clearHeight: 2.6, upperClearHeight: 2.6, atticClearHeight: 2.6, basementClearHeight: 2.53, timberFloor: .43, atticFloor: .4, basementCeiling: .41, foundationPackage: .41, roofNormal: .4489, ridgeCapAllowance: .0024, terrain: -.31 }
export const facadeGrid = .3
// E3.1 DG (sheet 4): RFB +6.00, FFB +6.19 and 0.50 m from RFB to
// underside of rafters at the inside face of the exterior wall.
// The existing 25 mm vertical allowance reproduces the modelled lining below
// the rafters; its final composition is not dimensioned in E3.1.
const rafterKnee = .50, dgFloorBuildUp = .19, roofLiningVertical = .025
export const dgSectionLevels = {
  floorBuildUp: dgFloorBuildUp,
  rafterKneeFromRoughFloor: rafterKnee,
  rafterKneeFromFinishedFloor: rafterKnee - dgFloorBuildUp,
  roofLiningVertical,
} as const
export const house = { width: 7.2, depth: 10.59, west: .348, east: 6.85, north: .347, south: 10.239, pitch: 35, knee: dgSectionLevels.rafterKneeFromFinishedFloor - dgSectionLevels.roofLiningVertical }
export const basementEastSetback = 0
export const basement = { west: .33, east: 6.87, north: .33, south: 10.26 }
export const houseEnvelope = (_id: FloorId = 'EG') => ({ x: 0, z: 0, width: house.width, depth: house.depth })
export const basementEnvelope = () => rect(0, 0, house.width, house.depth)
export const frostSkirtDepth = .8
export function frostSkirts(): Rect[] {
  return []
}
// Keep the E3.1 distance measured along the new party-wall axis to the north boundary.
export const housePlacement = { x: 0, z: Number((siteDivision[0][1] + 3.35).toFixed(6)) }
export const stair = winderCore
export const interiorWallThickness = .155
export const standardDoor = { width: .885, height: 2.11, frame: .03 }
export const stairFor = () => stair
export const floorIds: FloorId[] = ['EG', 'OG', 'DG']
export const elevations: Record<FloorId, number> = { KG: -2.89, EG: 0, OG: 3.03, DG: 6.03 }
export const timberSplitElevation = 2.84 // historical upper/entry split, OK RFB OG
// EG-only cladding stops at the EG wall / underside of the timber floor,
// not at the higher rough-floor datum within the OG façade band.
export const timberGroundFloorTop = elevations.OG - construction.timberFloor
export const slabThickness = (id: FloorId) => id === 'KG' ? construction.foundationPackage : id === 'EG' ? construction.basementCeiling : id === 'OG' ? construction.timberFloor : construction.atticFloor
export const storeyRise = (id: FloorId) => id === 'KG' ? elevations.EG - elevations.KG : id === 'EG' ? elevations.OG - elevations.EG : elevations.DG - elevations.OG
export const rect = (x: number, z: number, width: number, depth: number): Rect => ({ x, z, width, depth })
export function entryCanopy(_floor: Floor) {
  if (architectStudy && _floor.walls.some(w => w.id === 'hall-kitchen')) return { ...rect(house.width,.84,1,1.93), bottom: 2.51, height: .27, sideThickness: .12 }
  if(doubleStudy && _floor.walls.some(w=>w.id==='study-hall-screen')) return {...rect(house.width,8.65,1.30,1.70),bottom:2.51,height:.26,sideThickness:.12}
  return { ...rect(house.width, .06, 1, 2.21), bottom: 2.51, height: .33, sideThickness: .23 }
}
export function furnitureVolumes(item: Furniture): (Rect & { bottom: number; height: number })[] {
  const { x, z, width, depth, height } = item
  if (item.kind === 'table' && item.tableLegInsetWest != null) return [{ ...rect(x,z,width,depth), bottom: height-.038, height:.038 }, ...tableLegs(item)]
  const modules = kitchenModules(item)
  if (modules.length) return [...modules.map(module => ({ ...module, bottom: 0, height: height - .03 })), { ...rect(x, z, width, depth), bottom: height - .03, height: .03 }]
  if (item.niche) {
    const { bottom, height: nicheHeight } = item.niche
    return [
      { ...rect(x, z, width, depth), bottom: 0, height: bottom },
      { ...rect(x, z, width, depth), bottom: bottom + nicheHeight, height: height - bottom - nicheHeight },
      { ...rect(x, z, width, .025), bottom, height: nicheHeight },
      { ...rect(x + width - .025, z, .025, depth), bottom, height: nicheHeight },
    ]
  }
  if (item.baseInset) return [
    { ...rect(x + item.baseInset.west, z, width - item.baseInset.west, depth - item.baseInset.south), bottom: 0, height: height - .03 },
    { ...rect(x, z, width, depth), bottom: height - .03, height: .03 },
  ]
  return [{ ...rect(x, z, width, depth), bottom: 0, height }]
}
// Physical table supports shared by the collision model and rendered meshes.
export function tableLegs(item: Furniture) {
  const {x,z,width,depth,height}=item
  return [x+(item.tableLegInsetWest??.08),x+width-.14].flatMap(east=>[z+.08,z+depth-.14].map(south=>({...rect(east,south,.06,.06),bottom:.002,height:height-.040})))
}
export const stairRecess = rect(1.347, 4.861, 2.534 - 1.347, 5.076 - 4.861)
export function stairOpeningPartsFor(id: FloorId): Rect[] {
  if (architectStudy) return longOpening(id)
  const northEnd = id === 'DG' ? 2.534 : 2.274
  const southEnd = id === 'DG' ? 2.499 : 2.274
  return [
    rect(.347, 3.861, 1, 2.214),
    rect(1.347, 3.861, northEnd - 1.347, 1),
    rect(1.347, 5.076, southEnd - 1.347, .999),
  ]
}
export const stairOpeningParts = stairOpeningPartsFor('OG')
export const basementWindow = { width: 1, height: .75, sill: 1.68 }
export const lightWellSize = { width: 1.13, depth: .685 }
export const lightWells: Rect[] = []
export function lightWellBars(well: Rect): Rect[] {
  const alongX = well.width >= well.depth
  const crossLength = alongX ? well.depth : well.width
  return Array.from({ length: Math.ceil((crossLength - .08) / .12) }, (_, index) => alongX
    ? rect(well.x, well.z + .08 + index * .12, well.width, .012)
    : rect(well.x + .08 + index * .12, well.z, .012, well.depth))
}
export const roofWindows: (Rect & { id: string; name: string; length: number })[] = architectStudy ? architectSkylights : [
  { ...rect(4.15, 1.615, .94, 1.147), id: 'DG-north-skylight', name: 'Dachfenster Nord (D03)', length: 1.4 },
  { ...rect(2.7, 7.828, .94, 1.147), id: 'DG-south-skylight', name: 'Dachfenster S\u00fcd (D04)', length: 1.4 },
]
// The family studies move the north light into the low north-west work zone.
// Keep the original roof geometry for the historical Danish and architect studies.
export function roofWindowsFor(bathPlan?: BathPlan): typeof roofWindows {
  if (!bathPlan || architectStudy || doubleStudy) return roofWindows
  const cosPitch = Math.cos(house.pitch * Math.PI / 180)
  const depth = 1.40 * cosPitch
  return [
    { ...rect(.85, 1.75, .94, depth), id: 'DG-north-skylight', name: 'Dachfenster Nord-West (D03a)', length: 1.40 },
    { ...rect(1.91, 1.75, .94, depth), id: 'DG-north-skylight-pair', name: 'Dachfenster Nord-West (D03b)', length: 1.40 },
    // D04 sits in the second bay of the portrait array, 2.60 m down the slope.
    { ...roofWindows.find(w => w.id === 'DG-south-skylight')!, ...rect(2.044, house.depth / 2 + 2.60 * cosPitch, .94, depth) },
    // Small remote-operated rooflight above the north stair arm/open landing.
    // 0.64 m from the ridge along the slope; one north PV module is omitted.
    { ...rect(2.040, house.depth / 2 - (0.64 + .98) * cosPitch, .55, .98 * cosPitch), id:'DG-north-stair-skylight', name:'Dachfenster Treppe Nord (D05)', length:.98 },
  ]
}
export const roofEdgeDetail = { vergeOverhang: .1, eavesOverhang: .11, thickness: .055, ventilationGap: .015, flashingHeight: .065, flashingThickness: .004 } as const
export function roofEnvelope(): Rect {
  const envelope = houseEnvelope('DG')
  return rect(envelope.x, envelope.z - roofEdgeDetail.eavesOverhang, envelope.width + roofEdgeDetail.vergeOverhang, envelope.depth + 2 * roofEdgeDetail.eavesOverhang)
}
export function roofPanels(windows = roofWindows): Rect[] {
  const envelope = roofEnvelope()
  const eastCuts = [...new Set([envelope.x, envelope.x + envelope.width, ...windows.flatMap(window => [window.x, window.x + window.width])])].sort((left, right) => left - right)
  const southCuts = [...new Set([envelope.z, house.depth / 2, envelope.z + envelope.depth, ...windows.flatMap(window => [window.z, window.z + window.depth])])].sort((left, right) => left - right)
  const panels: Rect[] = []
  for (let eastIndex = 0; eastIndex < eastCuts.length - 1; eastIndex++) for (let southIndex = 0; southIndex < southCuts.length - 1; southIndex++) {
    const x = eastCuts[eastIndex], z = southCuts[southIndex], width = eastCuts[eastIndex + 1] - x, depth = southCuts[southIndex + 1] - z
    if (!windows.some(window => x + width / 2 > window.x && x + width / 2 < window.x + window.width && z + depth / 2 > window.z && z + depth / 2 < window.z + window.depth)) panels.push(rect(x, z, width, depth))
  }
  return panels
}
export const area = (parts: Rect[]) => parts.reduce((sum, part) => sum + (part.footprint ? Math.abs(part.footprint.reduce((value, point, index, points) => { const next = points[(index + 1) % points.length]; return value + point[0] * next[1] - next[0] * point[1] }, 0)) / 2 : part.width * part.depth), 0)
// Dachprofil für ein Haus der Tiefe `depth` mit gleichem Wand- und Dachaufbau wie E3 (First mittig, Traufen Nord und Süd)
export const roofHeightFor = (depth: number, south: number) => house.knee + Math.min(south - house.north, depth - house.depth + house.south - south) * Math.tan(house.pitch * Math.PI / 180)
export const roofHeight = (south: number) => roofHeightFor(house.depth, south)
export const roofVerticalThickness = construction.roofNormal / Math.cos(house.pitch * Math.PI / 180)
export const roofFacadeRise = roofVerticalThickness - roofEdgeDetail.thickness - roofEdgeDetail.ventilationGap
export const roofInnerElevation = (south: number) => elevations.DG + roofHeight(south)
export const roofOuterElevation = (south: number) => roofInnerElevation(south) + roofVerticalThickness
export const roofOuterElevationFor = (depth: number, south: number) => elevations.DG + roofHeightFor(depth, south) + roofVerticalThickness
export const ridgeElevations = { inside: roofInnerElevation(house.depth / 2), roofSurface: roofOuterElevation(house.depth / 2), outside: roofOuterElevation(house.depth / 2) + construction.ridgeCapAllowance }
export const heightLine = (height: number) => house.north + (height - house.knee) / Math.tan(house.pitch * Math.PI / 180)
export function atticLivingArea(room: Room) {
  const band = (height: number) => room.parts.reduce((sum, part) => sum + part.width * Math.max(0, Math.min(part.z + part.depth, house.depth - heightLine(height)) - Math.max(part.z, heightLine(height))), 0)
  return (band(1) + band(2)) / 2
}
// The east DG is open to the roof. Only the provisional west house keeps a flat ceiling.
export const atticCeiling = { height: construction.atticClearHeight, thickness: .28 }
export const ceilingHeight = (south: number) => roofHeight(south)
export const westCeilingHeight = (south: number) => Math.min(roofHeight(south), atticCeiling.height)
export const atticRidgeHeight = ceilingHeight(house.depth / 2)
export function atticCeilingPanels(side: 'east' | 'west' = 'east'): Rect[] {
  if (side === 'east') return []
  const edge = heightLine(atticCeiling.height), full = heightLine(atticCeiling.height + atticCeiling.thickness)
  return [rect(house.west, edge, house.east - house.west, full - edge), rect(house.west, full, house.east - house.west, house.depth - 2 * full), rect(house.west, house.depth - full, house.east - house.west, full - edge)]
}

// Profile pieces shared by the 3D wall meshes and the north–south section.
// Split at the ridge and at ceiling/solid intersections to keep all edges exact.
export function atticWallProfile(north: number, south: number, bottom: number, top: number, heightAt = ceilingHeight) {
  const ridge = house.depth / 2
  const breaks = [north, ...(north < ridge && ridge < south ? [ridge] : []), south]
  return breaks.slice(1).flatMap((end, index) => {
    const start = breaks[index], first = roofHeight(start), last = roofHeight(end)
    const cap = Math.min(top, heightAt(ridge))
    if (bottom >= cap) return []
    const cuts = [start, end]
    for (const height of [bottom, cap]) {
      if (height > Math.min(first, last) && height < Math.max(first, last)) cuts.push(start + (height - first) / (last - first) * (end - start))
    }
    cuts.sort((a, b) => a - b)
    return cuts.slice(1).flatMap((z1, i) => {
      const z0 = cuts[i]
      const heights: [number, number] = [Math.max(bottom, Math.min(top, heightAt(z0))), Math.max(bottom, Math.min(top, heightAt(z1)))]
      return z1 - z0 > 1e-8 && Math.max(...heights) > bottom + 1e-8 ? [{ z0, z1, heights }] : []
    })
  })
}
export function roomArea(room: Room, floor: FloorId) {
  const gross = area(room.parts)
  if (floor === 'KG' || room.id === 'tech') return { floor: gross, living: 0 }
  if (floor !== 'DG') return { floor: gross, living: gross }
  return { floor: gross, living: atticLivingArea(room) }
}
export function makeFloor(id: FloorId, houseSide: 'east' | 'west' = 'east', windows: WindowEdits = {}, entryRecess = false, bathPlan?: BathPlan, galleryPlan?: GalleryPlan): Floor {
  if (architectStudy && houseSide === 'east' && id !== 'KG') return applyWindowEdits(architectFloor(id), windows)
  if(doubleStudy && id==='EG' && houseSide==='east') return doubleSiteFloor(cornerStudy(buildEgHolzhausE3Floor(id,houseSide),'B'))
  const floor = id === 'KG' ? buildProviderFloor(id, houseSide) : buildEgHolzhausE3Floor(id, houseSide)
  const family = houseSide === 'east' && !doubleStudy && id !== 'KG' && bathPlan
  if (family) furnishFamilyFloor(floor, family)
  if (family && galleryPlan === 'flurnische' && id === 'OG') applyGalleryNiche(floor)
  const niche = seatNicheStudy && houseSide==='east' && id==='EG'
  if (niche) applySeatNiche(floor)
  applyWindowEdits(floor, niche ? seatNicheWindowDefaults(windows) : windows)
  if (family && id === 'EG') fitFamilyTerraceFurniture(floor)
  if (family && id === 'OG') fitFamilyGalleryFurniture(floor)
  if (houseSide === 'east' && !doubleStudy && id !== 'KG') describeFamilyRooms(floor, Boolean(family))
  return entryRecess && houseSide === 'east' ? withEntryRecess(floor) : floor
}
export type Solid = Rect & { bottom: number; height: number; kind: 'wall' | 'stair' | 'floor' | 'rail'; id: string; footprint?: StairPoint[] }
export function wallSolids(wallData: Wall, height: number): Solid[] {
  height = Math.min(height, wallData.height ?? height)
  if (wallData.footprint) {
    const passage = wallData.openings.find(opening => opening.kind === 'passage' && opening.start === 0 && opening.width >= wallData.depth)
    const bottom = passage?.height ?? 0
    return bottom >= height ? [] : [{ ...wallData, bottom, height: height - bottom, kind: 'wall' }]
  }
  const length = wallData.axis === 'x' ? wallData.width : wallData.depth
  const openings = wallData.openings.map(opening => opening.cornerGlazing ? { ...opening, width: length - opening.start } : opening)
  const cuts = [0, length, ...openings.flatMap(open => [open.start, open.start + open.width])].sort((left, right) => left - right)
  const parts: Solid[] = []
  for (let index = 0; index < cuts.length - 1; index++) {
    const start = cuts[index], end = cuts[index + 1]
    if (end - start < .00001) continue
    const opening = openings.find(open => (start + end) / 2 > open.start && (start + end) / 2 < open.start + open.width)
    const base = wallData.axis === 'x' ? rect(wallData.x + start, wallData.z, end - start, wallData.depth) : rect(wallData.x, wallData.z + start, wallData.width, end - start)
    for (const [bottom, top] of opening ? [[0, opening.sill], [opening.sill + opening.height, height]] : [[0, height]]) if (top > bottom) parts.push({ ...base, id: wallData.id, bottom, height: top - bottom, kind: 'wall' })
  }
  return (wallData.recesses ?? []).reduce((solids, recess) => solids.flatMap(solid => {
    const left = Math.max(solid.x, recess.x), right = Math.min(solid.x + solid.width, recess.x + recess.width)
    const north = Math.max(solid.z, recess.z), south = Math.min(solid.z + solid.depth, recess.z + recess.depth)
    const bottom = Math.max(solid.bottom, recess.bottom), top = Math.min(solid.bottom + solid.height, recess.bottom + recess.height)
    if (right <= left || south <= north || top <= bottom) return [solid]
    return [
      { ...solid, width: left - solid.x },
      { ...solid, x: right, width: solid.x + solid.width - right },
      { ...solid, x: left, width: right - left, depth: north - solid.z },
      { ...solid, x: left, width: right - left, z: south, depth: solid.z + solid.depth - south },
      { ...solid, x: left, width: right - left, z: north, depth: south - north, height: bottom - solid.bottom },
      { ...solid, x: left, width: right - left, z: north, depth: south - north, bottom: top, height: solid.bottom + solid.height - top },
    ].filter(part => part.width > .00001 && part.depth > .00001 && part.height > .00001)
  }), parts)
}
export function stairSolids(rise: number, floorId?: FloorId): Solid[] {
  const stepThickness = rise / stair.risers + .03
  return winderSteps(rise, floorId).map(step => {
    const east = step.footprint.map(point => point[0]), south = step.footprint.map(point => point[1])
    return { ...rect(Math.min(...east), Math.min(...south), Math.max(...east) - Math.min(...east), Math.max(...south) - Math.min(...south)), footprint: step.footprint, bottom: step.height - stepThickness, height: stepThickness, kind: 'stair', id: step.id }
  })
}
export function floorSlabs(id: FloorId): Rect[] {
  if (id === 'KG') return [basementEnvelope()]
  const envelope = houseEnvelope(id)
  if (id === 'EG') return [envelope]
  if (architectStudy) return subtract(envelope, longOpening(id))
  const [, north, south] = stairOpeningPartsFor(id)
  const northCutEnd = north.x + north.width
  const southCutEnd = south.x + south.width
  return [
    rect(envelope.x, envelope.z, envelope.width, 3.861 - envelope.z),
    rect(envelope.x, 3.861, .347 - envelope.x, 6.075 - 3.861),
    rect(northCutEnd, 3.861, envelope.x + envelope.width - northCutEnd, 4.861 - 3.861),
    rect(1.347, 4.861, envelope.x + envelope.width - 1.347, 5.076 - 4.861),
    rect(southCutEnd, 5.076, envelope.x + envelope.width - southCutEnd, 6.075 - 5.076),
    rect(envelope.x, 6.075, envelope.width, envelope.z + envelope.depth - 6.075),
  ]
}
export function stairInnerWall(_rise: number): Solid[] {
  return []
}
export function stairGuards(_rise: number): Solid[] {
  return []
}
export const format = (value: number) => value.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
export function stairHandrails(rise: number, floorId?: FloorId): { from: [number, number, number]; to: [number, number, number] }[] {
  const point = ([east, south]: StairPoint, height: number): [number, number, number] => [
    east + (east < .42 ? .05 : 0),
    height + .95,
    south + (architectStudy ? (south === 2.8 ? .05 : south === 6.84 ? -.05 : 0) : south < 3.94 ? .05 : south > 5.98 ? -.05 : 0),
  ]
  return winderSteps(rise, floorId).map(step => ({
    from: point(step.outer[0], step.height - rise / stair.risers),
    to: point(step.outer[1], step.height),
  }))
}

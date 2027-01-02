import {doubleStudy,doubleCarport} from './doubleStudy'
import { partnerEnvelope, siteHouseEnvelope, siteHouseRect } from './context'
import type { WestHouseView } from './context'
import { existingPlants } from './existingSiteData'
import type { ExistingPlant, SitePoint } from './existingSiteData'
import { houseEnvelope } from './model'
import { doubleHousePath, e3DrivewayPolygon, rectCorners, siteParking } from './parking'
import { outdoorHeatPump, terraceMain, terraceStep, westTerraceMain } from './terrace'

export type ComparisonMode = 'existing' | 'field' | 'planned'
export type SiteComparison = {
  mode: ComparisonMode
  margin: number
  selected: string
  hidden: string[]
  keep: boolean
  westParking: boolean
  aerial: boolean
  aerialStrength: number
  aerialLines: boolean
}
export const initialComparison: SiteComparison = { mode: 'existing', margin: 1.5, selected: '', hidden: [], keep: false, westParking: false, aerial: false, aerialStrength: 85, aerialLines: true }
export interface WorkZone { label: string; points: SitePoint[]; building?: boolean }
export type Risk = 'overlap' | 'near' | 'clear'
export const riskColors = { overlap: '#c14832', near: '#d59219', clear: '#327259' }
export const riskLabels = { overlap: 'Überlappung', near: 'Im Puffer', clear: 'Außerhalb' }

export function workZones(west: WestHouseView, westParking = false): WorkZone[] {
  const zones: WorkZone[] = [
    { label: 'Haus Ost', points: rectCorners(siteHouseEnvelope()), building: true },
    { label: 'Terrasse', points: rectCorners(siteHouseRect(terraceMain)) },
    ...(doubleCarport ? [{label:'Hausweg Ost',points:doubleHousePath}] : []),
    ...(!doubleStudy ? [{ label: 'Terrassenstufe', points: rectCorners(siteHouseRect(terraceStep)) }] : []),
    { label: 'Wärmepumpe', points: rectCorners(siteHouseRect(outdoorHeatPump.pad)) },
    { label: 'Zufahrt / Weg Ost', points: e3DrivewayPolygon },
  ]
  if (west !== 'hidden') {
    const detailed = west === 'detailed'
    zones.push({ label: 'Haus West (Annahme)', points: rectCorners(detailed ? siteHouseRect(houseEnvelope(), 'west') : partnerEnvelope()), building: true })
    if (detailed) {
      zones.push({ label: 'Westterrasse', points: rectCorners(siteHouseRect(westTerraceMain, 'west')) })
    }
  }
  for (const { side, roof, open, openPoint, openApron, bins, binAccess, binAccessOutline, binPoint, bikeAccess, point, approach, passagePoints } of siteParking) {
    if (side === 'west' && west !== 'detailed' && !(west === 'shell' && westParking)) continue
    const name = side === 'west' ? 'West' : 'Ost'
    for (const [label, rect] of [['Carport', roof], ['Tonnen', bins], ['Zugang Tonnen', binAccess]] as const) {
      zones.push({ label: label + ' ' + name, points: (label==='Zugang Tonnen'?binAccessOutline:rectCorners(rect)).map(([x, z]) => (label==='Carport'?point:binPoint)(x, z)) })
    }
    if(!doubleCarport || side==='west')zones.push({ label: 'Stellplatz ' + name, points: rectCorners(open).map(([x,z])=>openPoint(x,z)) })
    if (openApron) zones.push({ label: 'Anschluss Querstellplatz Ost', points: rectCorners(openApron).map(([x,z])=>openPoint(x,z)) })
    if (bikeAccess) zones.push({ label: 'Radzugang Ost', points: rectCorners(bikeAccess).map(([x, z]) => point(x, z)) })
    if (side === 'west') zones.push({ label: 'Weg West', points: approach }, { label: 'Seitenweg West', points: passagePoints.map(([x, z]) => point(x, z)) })
  }
  return zones
}

export function crownOutline(plant: ExistingPlant): SitePoint[] {
  const a = (plant.angle ?? 0) * Math.PI / 180
  return Array.from({ length: 64 }, (_, i) => {
    const t = Math.PI * i / 32, x = plant.rx * Math.cos(t), z = plant.rz * Math.sin(t)
    return [plant.x + Math.cos(a) * x - Math.sin(a) * z, plant.z + Math.sin(a) * x + Math.cos(a) * z]
  })
}

function inside([x,z]: SitePoint, polygon: SitePoint[]) {
  let hit = false
  for (let i = 0; i < polygon.length; i++) {
    const [ax,az] = polygon[i], [bx,bz] = polygon[(i + 1) % polygon.length]
    if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) hit = !hit
  }
  return hit
}
function pointDistance([x,z]: SitePoint, [ax,az]: SitePoint, [bx,bz]: SitePoint) {
  const dx = bx - ax, dz = bz - az, length2 = dx * dx + dz * dz
  const t = length2 === 0 ? 0 : Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / length2))
  return Math.hypot(ax + t * dx - x, az + t * dz - z)
}

// Normalising the zone by the inverse crown transform makes a rotated ellipse a
// unit disk. This also catches crossings with both segment ends outside the disk.
export function crownGap(plant: ExistingPlant, polygon: SitePoint[]) {
  if (inside([plant.x,plant.z], polygon)) return 0
  const a = (plant.angle ?? 0) * Math.PI / 180
  const local = polygon.map(([x,z]): SitePoint => [
    ((x-plant.x) * Math.cos(a) + (z-plant.z) * Math.sin(a)) / plant.rx,
    ((z-plant.z) * Math.cos(a) - (x-plant.x) * Math.sin(a)) / plant.rz,
  ])
  if (local.some((p,i) => pointDistance([0,0], p, local[(i+1) % local.length]) <= 1 + 1e-8)) return 0
  // Distance between separated outlines. 64 segments approximate the buffer,
  // not the intersection itself; error below 0.7 cm at a 5 m crown radius.
  const crown = crownOutline(plant)
  let min = Infinity
  for (let i = 0; i < polygon.length; i++) for (let j = 0; j < crown.length; j++) {
    min = Math.min(min, pointDistance(polygon[i], crown[j], crown[(j+1) % crown.length]),
      pointDistance(crown[j], polygon[i], polygon[(i+1) % polygon.length]))
  }
  return min
}
export function assessPlants(west: WestHouseView, margin: number, westParking = false) {
  const zones = workZones(west, westParking)
  return existingPlants.map(plant => {
    const gaps = zones.map(zone => ({ label: zone.label, gap: crownGap(plant, zone.points) })).sort((a,b) => a.gap - b.gap)
    const { gap } = gaps[0]
    const risk: Risk = gap === 0 ? 'overlap' : gap <= margin ? 'near' : 'clear'
    return { plant, risk, gap, labels: gaps.filter(z => z.gap === gap).map(z => z.label) }
  })
}

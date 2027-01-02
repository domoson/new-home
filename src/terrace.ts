import {doubleStudy} from './doubleStudy'
import {architectStudy} from './architectStair'
import {isCornerStudy} from './suedostStudy'
import type { Furniture, Rect } from './model'
import { outdoorVitocal } from './utilityPlan'

// Both current E3.1/Sitznische designs use the compact eastern deck.
// The historical architect / corner / south-west entry and partner studies
// keep their previous terrace geometry.
export const compactTerrace = !doubleStudy && !architectStudy && !isCornerStudy
export const westTerraceMain: Rect = { x: doubleStudy ? .25 : 2.2, z: 10.59, width: 5, depth: doubleStudy ? 2.26 : 3 }
export const westTerraceParts: Rect[] = [westTerraceMain]
export const terraceMain: Rect = { ...westTerraceMain, depth: compactTerrace ? 2.7 : westTerraceMain.depth }
export const terraceStep: Rect = doubleStudy ? {x:4.20,z:12.85,width:.90,depth:0} : { x: 7.2, z: +(terraceMain.z+terraceMain.depth-1.205).toFixed(3), width: .34, depth: 1.205 }
export const terracePlantBed: Rect = doubleStudy ? {x:5.30,z:10.73,width:1.70,depth:2.15} : { x: .2, z: 10.7, width: 2, depth: +(terraceMain.z+terraceMain.depth-10.7).toFixed(3) }
export const terraceReturn: Rect = { x: 2.2, z: 10.59, width: 0, depth: 0 }
export const terraceParts: Rect[] = [terraceMain]
export const terraceArea = terraceParts.reduce((total, part) => total + part.width * part.depth, 0)
export const terraceOutline: [number, number][] = [
  [terraceMain.x, terraceMain.z],
  [terraceMain.x+terraceMain.width,terraceMain.z],
  [terraceMain.x+terraceMain.width,terraceMain.z+terraceMain.depth],
  [terraceMain.x,terraceMain.z+terraceMain.depth],
]

export const outdoorHeatPump = {
  pad: { x: .898, z: -2.563, width: .85, depth: 1.25 },
  unit: { x: 1.023, z: -2.51, width: outdoorVitocal.depth, depth: outdoorVitocal.width, height: outdoorVitocal.height },
}

export const westTerraceFurniture: Furniture[] = []
const standardFurniture: Furniture[] = [
  { id: 'terrace-table', kind: 'table', x: 4.2, z: 11.6, width: 1.6, depth: .8, height: .74 },
  { id: 'terrace-chair-n1', kind: 'chair', x: 4.37, z: 11.03, width: .46, depth: .46, height: .8 },
  { id: 'terrace-chair-n2', kind: 'chair', x: 5.17, z: 11.03, width: .46, depth: .46, height: .8 },
  { id: 'terrace-chair-s1', kind: 'chair', x: 4.37, z: 12.53, width: .46, depth: .46, height: .8, angle: Math.PI },
  { id: 'terrace-chair-s2', kind: 'chair', x: 5.17, z: 12.53, width: .46, depth: .46, height: .8, angle: Math.PI },
]
// Keep the full-size 160×80 cm dining table but shift it toward the west
// planting/carport side. The slimmer reclining chair faces the garden. The
// window landing (80 cm) and 1 m east route to the existing step stay open,
// including when every dining chair is pulled out by 35 cm.
const compactFurniture: Furniture[] = [
  { id: 'terrace-table', kind: 'table', x: 3.75, z: 11.39, width: .8, depth: 1.6, height: .74 },
  ...[11.56,12.36].flatMap((z,i):Furniture[] => [
    { id: 'terrace-chair-w'+i, kind: 'chair', x: 3.17, z, width: .46, depth: .46, height: .8, angle: -Math.PI/2 },
    { id: 'terrace-chair-e'+i, kind: 'chair', x: 4.67, z, width: .46, depth: .46, height: .8, angle: Math.PI/2 },
  ]),
  { id: 'terrace-lounger', kind:'chaise', x:5.52,z:11.44,width:.64,depth:1.48,height:.86, color:'#a9ad99' },
]
export const terraceFurniture: Furniture[] = doubleStudy ? [{id:'terrace-table',kind:'table',x:1.03,z:11.0,width:.72,depth:1.47,height:.74},...[11.15,11.88].flatMap((z,i):Furniture[]=>[{id:'terrace-chair-w'+i,kind:'chair',x:.48,z,width:.43,depth:.43,height:.8,angle:-Math.PI/2},{id:'terrace-chair-e'+i,kind:'chair',x:1.90,z,width:.43,depth:.43,height:.8,angle:Math.PI/2}])] : compactTerrace ? compactFurniture : standardFurniture

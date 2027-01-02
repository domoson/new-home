import { compactTerrace } from './terrace'
import { construction } from './model'
import type { Rect } from './model'

// Entwurfsstudien in Hauskoordinaten (m). Das 5.00 x 2.70 m Deck und
// seine 1 m breite, östliche Zuwegung bleiben bei allen Optionen unverändert.
export const terraceShadeOptions = [
  { id: 'none', name: 'Ohne Beschattung', description: 'Freier Himmel, ursprünglicher Entwurf.' },
  { id: 'umbrella', name: 'Sonnenschirm', description: '3,00 × 2,50 m · cremefarbener Ampelschirm mit Bodenhülse im westlichen Beet; kein Standfuß auf dem Deck. Fundament nach Hersteller und Bodenverhältnissen bemessen.' },
  { id: 'awning', name: 'Markise', description: '4,50 × 2,40 m · schlanke Warmgrau-Kassette und helle Gelenkarmmarkise ohne Pfosten.' },
  { id: 'sail', name: 'Sonnensegel', description: 'Ca. 3,80 × 2,35 m · gespanntes Naturweiß mit zwei schlanken Pfosten und Wandösen.' },
  { id: 'pergola', name: 'Pergola · nordisch', description: '3,80 × 2,40 m · filigranes Holzgestell, zwei Stützen und leichtes Falttextil.' },
] as const
export type TerraceShade = typeof terraceShadeOptions[number]['id']
export const terraceShadeIds = terraceShadeOptions.map(option => option.id)
export const isTerraceShade = (value: unknown): value is TerraceShade => typeof value === 'string' && terraceShadeIds.includes(value as TerraceShade)
export const supportsTerraceShade = compactTerrace
export type ShadePoint = readonly [number, number, number] // x, height, z
export type ShadeSupport = Rect & { id: string; top: number }
export type TerraceShadeLayout = { outline: readonly (readonly [number, number])[]; supports: ShadeSupport[]; foundation?: Rect }
const outline = (x: number,z: number,w: number,d:number): [number,number][]=>[[x,z],[x+w,z],[x+w,z+d],[x,z+d]]
export const shadeDeckY=.02
export const umbrella = {
  bounds: {x: 2.75,z:10.74,width:3,depth:2.5},
  pole: [1.90, 11.99] as const,
  // Schematic allowance for a buried concrete foundation. The actual
  // foundation, anchor and wind rating are manufacturer/site dependent.
  foundation: {x:1.65,z:11.74,width:.50,depth:.50},
  ground: construction.terrain+.015,
  base: { id:'umbrella-ground-socket', x:1.80,z:11.89,width:.20,depth:.20,top:construction.terrain+.055 },
  mastTop:2.68,
  eaves:2.30, peak:2.68,
}
export const awning = {x:2.40,width:4.50,wallZ:10.59,frontZ:13.12,backZ:10.72,backY:2.51,frontY:2.20}
export const sail = {
  // Opposite corners are high; the other two low (twisted, water-shedding cloth).
  anchors: [[2.52,2.52,10.69],[6.21,2.43,10.69],[6.07,2.54,13.07],[2.43,2.26,13.07]] as readonly ShadePoint[],
  supports:[{id:'sail-left-post',x:2.36,z:13.0,width:.14,depth:.14,top:2.26},{id:'sail-right-post',x:6.0,z:13.0,width:.14,depth:.14,top:2.54}],
}
export const pergola = {
  x:2.36,width:3.80,backZ:10.69,frontZ:13.09,backY:2.57,frontY:2.48,
  supports:[{id:'pergola-left-post',x:2.38,z:13.02,width:.14,depth:.14,top:2.32},{id:'pergola-right-post',x:6.0,z:13.02,width:.14,depth:.14,top:2.32}],
}
export function terraceShadeLayout(kind: TerraceShade): TerraceShadeLayout | null {
  if (!supportsTerraceShade || kind==='none') return null
  switch(kind) {
    case 'umbrella': return {outline:outline(umbrella.bounds.x,umbrella.bounds.z,umbrella.bounds.width,umbrella.bounds.depth),supports:[umbrella.base],foundation:umbrella.foundation}
    case 'awning': return {outline:outline(awning.x,awning.backZ,awning.width,awning.frontZ-awning.backZ),supports:[]}
    case 'sail': return {outline:sail.anchors.map(([x, ,z])=>[x,z]),supports:sail.supports}
    case 'pergola': return {outline:outline(pergola.x,pergola.backZ,pergola.width,pergola.frontZ-pergola.backZ+.07),supports:pergola.supports}
  }
}

import type { Furniture } from './model'

// B+ in house-local metres, referenced to finished floor and wall faces.
export const cleaningNiche = {
  x: 1.954, z: .347, width: .60, depth: .60, cheek: .10,
  exitHeight: .30, shelfBottom: 1.03, serviceDepth: 1.20,
  wcWall: .155, wcSouth: 1.897, wcDoor: [1.10, 1.86] as const,
}
export const cleaningNicheId = 'entry-cleaning-niche'
export const cleaningNicheLabel = 'Putzschrank · Wischroboter'
export const cleaningNicheDetails = '60 × 60 cm lichte Nische · 30 cm schwellenfreie Ausfahrt · Wartungstür vor den Tanks, Stauraum darüber · Station schematisch'
export const cleaningNicheFurniture: Furniture = {
  id: cleaningNicheId, kind: 'cabinet', x: cleaningNiche.x, z: cleaningNiche.z,
  width: cleaningNiche.width, depth: cleaningNiche.depth, height: 2.60,
}
export const cleaningDock = { x: .108, z: .023, width: .384, depth: .475, height: .504 }
export const cleaningRobot = { x: .30, z: .378, diameter: .347, height: .096 }

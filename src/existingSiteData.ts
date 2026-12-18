import { legacyToSurveySite } from './siteSurvey'

/** Local x/z in metres, z positive towards the street. No survey of individual stems. */
export type SitePoint = [number, number]
export interface ExistingPlant {
  id: string
  label: string
  kind: 'tree' | 'shrub' | 'hedge'
  x: number
  z: number
  rx: number
  rz: number
  angle?: number // degrees, clockwise on plan
  height: number
  range: [number, number]
  note?: string
}
// Bayerische Vermessungsverwaltung – www.geodaten.bayern.de (Daten verändert), LoD2 (18.08.2026), CC BY 4.0.
// Reduced to two objects, registered to the local site frame, metres above 288.90 m NHN.
export type Vertex = [number, number, number]
export type ExistingBuilding = {
  id: 'house' | 'garage'
  sourceId: string
  surfaces: { type: 'ground' | 'wall' | 'roof'; vertices: Vertex[] }[]
}
export const existingBuildings: ExistingBuilding[] = [
  { id: 'house', sourceId: 'DEBY_LOD2_3282392', surfaces: [
    { type: 'roof', vertices: [[7.287,3.24,9.781],[8.812,3.24,9.631],[8.137,3.24,7.205],[6.966,3.24,7.34]] },
    { type: 'roof', vertices: [[-6.757,2.776,3.166],[-6.471,2.775,5.349],[-4.993,3.819,5.172],[-5.278,3.82,2.992],[-6.922,2.776,1.912]] },
    { type: 'roof', vertices: [[-4.993,6.999,5.172],[-4.562,8.69,8.437],[6.891,8.69,7.086],[6.174,5.869,1.638],[1.476,5.87,2.194],[-5.278,5.87,2.992]] },
    { type: 'roof', vertices: [[-3.85,5.887,13.85],[7.603,5.911,12.452],[7.297,7.251,9.862],[7.287,7.292,9.781],[6.966,8.556,7.34],[6.925,8.556,7.345],[6.891,8.69,7.086],[-4.562,8.69,8.437]] },
    { type: 'roof', vertices: [[-6.922,2.776,1.912],[-5.278,3.82,2.992],[1.476,3.82,2.194],[1.298,2.742,0.901],[-5.448,2.74,1.695],[-6.928,2.74,1.87]] },
    { type: 'ground', vertices: [[7.287,0.0,9.781],[7.297,0.0,9.862],[7.603,0.0,12.452],[-3.85,0.0,13.85],[-4.562,0.0,8.437],[-4.993,0.0,5.172],[-6.471,0.0,5.349],[-6.757,0.0,3.166],[-6.922,0.0,1.912],[-6.928,0.0,1.87],[-5.448,0.0,1.695],[1.298,0.0,0.901],[1.476,0.0,2.194],[6.174,0.0,1.638],[6.891,0.0,7.086],[6.925,0.0,7.345],[6.966,0.0,7.34],[8.137,0.0,7.205],[8.812,0.0,9.631]] },
    { type: 'wall', vertices: [[8.137,0.0,7.205],[8.137,3.24,7.205],[8.812,3.24,9.631],[8.812,0.0,9.631]] },
    { type: 'wall', vertices: [[1.298,0.0,0.901],[1.298,2.742,0.901],[1.476,3.82,2.194],[1.476,0.0,2.194]] },
    { type: 'wall', vertices: [[6.925,8.556,7.345],[6.925,0.0,7.345],[6.891,0.0,7.086],[6.174,0.0,1.638],[6.174,5.869,1.638],[6.891,8.69,7.086]] },
    { type: 'wall', vertices: [[6.966,3.24,7.34],[6.966,8.556,7.34],[7.287,7.292,9.781],[7.287,3.24,9.781]] },
    { type: 'wall', vertices: [[8.812,0.0,9.631],[8.812,3.24,9.631],[7.287,3.24,9.781],[7.287,0.0,9.781]] },
    { type: 'wall', vertices: [[-4.993,3.819,5.172],[-4.993,6.999,5.172],[-5.278,5.87,2.992],[-5.278,3.82,2.992]] },
    { type: 'wall', vertices: [[6.925,8.556,7.345],[6.966,8.556,7.34],[6.966,3.24,7.34],[8.137,3.24,7.205],[8.137,0.0,7.205],[6.966,0.0,7.34],[6.925,0.0,7.345]] },
    { type: 'wall', vertices: [[-4.562,0.0,8.437],[-3.85,0.0,13.85],[-3.85,5.887,13.85],[-4.562,8.69,8.437],[-4.993,6.999,5.172],[-4.993,3.819,5.172],[-4.993,0.0,5.172]] },
    { type: 'wall', vertices: [[-4.993,0.0,5.172],[-4.993,3.819,5.172],[-6.471,2.775,5.349],[-6.471,0.0,5.349]] },
    { type: 'wall', vertices: [[1.476,0.0,2.194],[1.476,3.82,2.194],[1.476,5.87,2.194],[6.174,5.869,1.638],[6.174,0.0,1.638]] },
    { type: 'wall', vertices: [[-5.278,3.82,2.992],[-5.278,5.87,2.992],[1.476,5.87,2.194],[1.476,3.82,2.194]] },
    { type: 'wall', vertices: [[7.297,7.251,9.862],[7.603,5.911,12.452],[7.603,0.0,12.452],[7.297,0.0,9.862],[7.287,0.0,9.781],[7.287,3.24,9.781],[7.287,7.292,9.781]] },
    { type: 'wall', vertices: [[7.603,0.0,12.452],[7.603,5.911,12.452],[-3.85,5.887,13.85],[-3.85,0.0,13.85]] },
    { type: 'wall', vertices: [[-6.922,0.0,1.912],[-6.757,0.0,3.166],[-6.471,0.0,5.349],[-6.471,2.775,5.349],[-6.757,2.776,3.166],[-6.922,2.776,1.912],[-6.928,2.74,1.87],[-6.928,0.0,1.87]] },
    { type: 'wall', vertices: [[-6.928,2.74,1.87],[-5.448,2.74,1.695],[1.298,2.742,0.901],[1.298,0.0,0.901],[-5.448,0.0,1.695],[-6.928,0.0,1.87]] },
  ] },
  { id: 'garage', sourceId: 'DEBY_LOD2_3283097', surfaces: [
    { type: 'roof', vertices: [[8.137,3.242,7.205],[8.812,3.242,9.631],[8.864,3.242,10.067],[12.119,3.242,9.73],[11.766,3.242,6.774],[11.372,3.242,3.691],[10.815,3.242,-0.668],[10.682,3.242,-0.654],[7.223,3.242,-0.284]] },
    { type: 'ground', vertices: [[8.864,0.06,10.067],[8.812,0.06,9.631],[8.137,0.06,7.205],[7.223,0.06,-0.284],[10.682,0.06,-0.654],[10.815,0.06,-0.668],[11.372,0.06,3.691],[11.766,0.06,6.774],[12.119,0.06,9.73]] },
    { type: 'wall', vertices: [[12.119,0.06,9.73],[12.119,3.242,9.73],[8.864,3.242,10.067],[8.864,0.06,10.067]] },
    { type: 'wall', vertices: [[8.864,0.06,10.067],[8.864,3.242,10.067],[8.812,3.242,9.631],[8.812,0.06,9.631]] },
    { type: 'wall', vertices: [[11.372,3.242,3.691],[11.766,3.242,6.774],[11.766,0.06,6.774],[11.372,0.06,3.691],[10.815,0.06,-0.668],[10.815,3.242,-0.668]] },
    { type: 'wall', vertices: [[8.812,0.06,9.631],[8.812,3.242,9.631],[8.137,3.242,7.205],[8.137,0.06,7.205]] },
    { type: 'wall', vertices: [[7.223,3.242,-0.284],[10.682,3.242,-0.654],[10.815,3.242,-0.668],[10.815,0.06,-0.668],[10.682,0.06,-0.654],[7.223,0.06,-0.284]] },
    { type: 'wall', vertices: [[11.766,0.06,6.774],[11.766,3.242,6.774],[12.119,3.242,9.73],[12.119,0.06,9.73]] },
    { type: 'wall', vertices: [[8.137,0.06,7.205],[8.137,3.242,7.205],[7.223,3.242,-0.284],[7.223,0.06,-0.284]] },
  ] },
]
const previousDrive: SitePoint[] = [[7.29,9.78],[8.81,9.63],[8.86,10.07],[12.12,9.73],[13.62,20.79],[10.0,21.14],[8.87,13.2],[7.64,12.41]]
export const existingDrive = previousDrive.map(([x,z]) => legacyToSurveySite(x,z))
const previousPlants: ExistingPlant[] = [
  { id: 'S1', label: 'Hohe Gruppe Südwest', kind: 'tree', x: -11.7, z: 19.9, rx: 2, rz: 1.85, angle: -4, height: 14, range: [10, 17], note: 'Mehrere Nadelspitzen im Foto. Laserscan 2021 bis 15,3 m, Oberflächenmodell 2025 nur 10,3 m. Höhe und Zahl vor Ort klären.' },
  { id: 'S2', label: 'Straßenrand West', kind: 'hedge', x: -8.85, z: 22.05, rx: 4.8, rz: 0.85, angle: -6, height: 2, range: [1, 3.2], note: 'Unregelmäßiger Gehölzsaum am Zaun. Einzeldichte und Verlauf unsicher.' },
  { id: 'S3', label: 'Krone westlich der Teilung', kind: 'tree', x: -1.95, z: 21.05, rx: 2.1, rz: 1.8, angle: -12, height: 5.2, range: [4, 6.5], note: 'Westlicher Höhenpunkt im Kronenband. Keine sichere Aussage zu Stamm oder Grundstücksseite.' },
  { id: 'S4', label: 'Krone östlich der Teilung', kind: 'tree', x: 1.8, z: 20.05, rx: 2.35, rz: 2.25, angle: -8, height: 4.6, range: [3.5, 6], note: 'Östlicher Höhenpunkt; Kronen von S3 und S4 berühren sich.' },
  { id: 'S5', label: 'Niedrige Krone am Gartentor', kind: 'tree', x: 7.45, z: 19.6, rx: 1.85, rz: 1.65, angle: -8, height: 2.3, range: [1.5, 3.5], note: 'Niedriger Baum mit breiter Krone am Briefkasten im Straßenfoto, Zuordnung geschätzt. Überlagert von Sträuchern.' },
  { id: 'S6', label: 'Saum Südost', kind: 'hedge', x: 5.8, z: 20.85, rx: 1.9, rz: 0.62, angle: -6, height: 1.6, range: [0.7, 2.7], note: 'Niedrige Verbindung im Straßenbewuchs, Abgrenzung unsicher.' },
  { id: 'E1', label: 'Rand der Einfahrt Ost', kind: 'hedge', x: 12.1, z: 16.95, rx: 0.49, rz: 3.85, angle: -8, height: 1.1, range: [0.5, 1.8], note: 'Niedriger Bewuchs am Zaun, östlich der Einfahrt. Lage und Eigentum prüfen.' },
  { id: 'G1', label: 'Garten am Weg', kind: 'shrub', x: 7.15, z: 14.4, rx: 1.15, rz: 1.1, angle: 0, height: 1.65, range: [1, 2.5], note: 'Busch am Hausweg im Foto, Höhe nur annähernd, Dachkante in der Nähe.' },
  { id: 'G2', label: 'Garten vor der Fassade', kind: 'shrub', x: 3.3, z: 15.75, rx: 1.6, rz: 1.15, angle: -7, height: 2, range: [1, 2.8], note: 'Niedriger Bewuchs am ehemaligen Beet. Lage aus Orthofoto, Höhe unsicher.' },
  { id: 'G3', label: 'Niedrige Krone im Garten', kind: 'tree', x: 0.35, z: 16.5, rx: 1.7, rz: 1.6, angle: -7, height: 2.6, range: [1.8, 3.8], note: 'Breite niedrige Krone mit geneigtem Stamm im Gartenfoto, Zuordnung geschätzt. Übergang in S4 unscharf.' },
  { id: 'W1', label: 'Gehölz an der Westgrenze', kind: 'tree', x: -11.55, z: 13.55, rx: 2.15, rz: 2.2, angle: -4, height: 4.1, range: [3, 5.5], note: 'Krone reicht bis zur Nachbarseite, Stammseite unbekannt.' },
  { id: 'N1', label: 'Kronenüberhang Nordwest', kind: 'tree', x: -10.95, z: -5.05, rx: 5.1, rz: 5.3, angle: -5, height: 13.3, range: [11, 16], note: 'Höchster Punkt außerhalb. Nur als möglicher Überhang modelliert, kein Nachweis eines eigenen Baums.' },
  { id: 'N2', label: 'Saum Nordgrenze', kind: 'hedge', x: -2, z: -2.95, rx: 3.75, rz: 1.05, angle: -8, height: 1.9, range: [1, 3], note: 'Teils außerhalb der Grenze. Verlauf und Zuordnung nur näherungsweise.' },
  { id: 'N3', label: 'Gehölz Nord', kind: 'shrub', x: 3.65, z: -4.55, rx: 2.75, rz: 2.2, angle: -7, height: 3.7, range: [2.5, 5], note: 'Höhenpunkt jenseits der Nordgrenze, Krone teils über dem Grundstück.' },
  { id: 'E2', label: 'Schmaler Baum am Tor', kind: 'tree', x: 12.1, z: 19, rx: 0.88, rz: 0.78, angle: -6, height: 6, range: [4, 8], note: 'Schmale Krone aus den Fotos; Lage am östlichen Torrand plausibel. Laserscan 2021 bis 3,7 m; im Raster 2025 nicht aufgelöst. Höhe aus Perspektive geschätzt.' },
  { id: 'G4', label: 'Kleingehölz im Westgarten', kind: 'shrub', x: -6.1, z: 17.6, rx: 0.85, rz: 1.1, angle: 28, height: 1.3, range: [0.6, 2], note: 'Niedriger Bestand in der Rasenfläche. Unsicher, Raster bis 1 m, ältere Laserpunkte bis 1,6 m.' },
]

export const existingPlants: ExistingPlant[] = previousPlants.map(plant => {
  const [x,z] = legacyToSurveySite(plant.x,plant.z)
  const angle = (plant.angle ?? 0) * Math.PI / 180
  const [ex,ez] = legacyToSurveySite(plant.x + Math.cos(angle),plant.z + Math.sin(angle))
  const [sx,sz] = legacyToSurveySite(plant.x - Math.sin(angle),plant.z + Math.cos(angle))
  return { ...plant, x, z, angle: Math.atan2(ez-z,ex-x) * 180/Math.PI,
    rx: plant.rx * Math.hypot(ex-x,ez-z), rz: plant.rz * Math.hypot(sx-x,sz-z) }
})

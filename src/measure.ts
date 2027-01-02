import { cleaningNicheId, cleaningNicheLabel, cleaningNicheDetails } from './cleaningNiche'
import { entryTylkoId, entryTylkoLabel, entryTylkoDetails } from './tylkoEntryChest'
import { cookitDetails, cookitLabel, isBoschCookit } from './boschCookit'
import { coffeeDetails } from './coffeeStation'
import { isTesoroLowboard, tesoroDescription, tesoroLabel } from './tesoroLowboard'
import { isSamsungFrame, samsungFrameDescription, samsungFrameLabel } from './samsungFrame'
import { basementEnvelope, ceilingHeight, house, houseEnvelope, lightWells, rect, roofWindowsFor, roomArea, stairFor, stairInnerWall, stairSolids, storeyRise, wallSolids } from './model'
import type { Floor, Furniture, Rect } from './model'
import { terraceArea, terraceFurniture, terraceParts } from './terrace'
import { kitchenModules } from './kitchenStorage'
import { openingTitle } from './openingDimensions'
import { frenchBalconyTop } from './windowLayout'
import { equipmentDetails, equipmentStatus } from './utilityPlan'

export type PlanPoint = { x: number; z: number }
export type Measurable = Rect & { label: string; details: string; footprint?: [number, number][] }
export const metres = (value: number) => `${value.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 3 })} m`
export const distance = (start: PlanPoint, end: PlanPoint) => Math.hypot(end.x - start.x, end.z - start.z)
export const contains = (bounds: Rect & { footprint?: [number, number][] }, point: PlanPoint) => {
  if (!bounds.footprint) return point.x >= bounds.x && point.x <= bounds.x + bounds.width && point.z >= bounds.z && point.z <= bounds.z + bounds.depth
  let inside = false
  bounds.footprint.forEach((start, index) => {
    const end = bounds.footprint![(index + 1) % bounds.footprint!.length]
    if ((start[1] > point.z) !== (end[1] > point.z) && point.x < (end[0] - start[0]) * (point.z - start[1]) / (end[1] - start[1]) + start[0]) inside = !inside
  })
  return inside
}
export const furnitureName = (item: Furniture) => equipmentDetails(item.id)?.title ?? ({
  halbinsel: 'Kochhalbinsel', ofen: 'Backofen im Hochschrank', kuehlgeraet: 'Kühlschrank', waschen: 'Waschmaschine', trocknen: 'Wäschetrockner',
  speicher: 'Warmwasserspeicher', verteilung: 'Verteiler', inneneinheit: 'Inneneinheit', lesebank: 'Lesebank am Antritt', sitzbank: 'Garderobenbank',
  'lesen-nord': 'Lesenische Nord', 'lesen-sued': 'Lesenische Süd',
  'entry-wardrobe': 'Zweitüriger Jackenschrank', 'entry-wardrobe-extra': 'Eintüriger Jackenschrank', 'entry-shoe-bench': 'Sitzbank mit Schuhauszügen', 'entry-hook-panel': 'Lamellenwand mit Garderobenhaken', 'entry-overhead': 'Hängeschrank über der Sitzbank', 'entry-chest': 'Dielenkommode', 'gallery-hall-commode': 'Flurkommode · 86 × 40 cm',
  'bath-towel-radiator': 'Handtuchheizung', 'bath-linen': 'Wäscheauszüge', 'bath-vanity': 'Waschtisch', 'bath-shower': 'Bodengleiche Dusche', 'bath-shower-seat': 'Gefliester Duschsitz · 47 cm hoch',
  'kitchen-tall': 'Hochschrank / Backofen', fridge: 'Einbaukühl-/Gefrierschrank', peninsula: 'Kochhalbinsel', kitchen: 'Spülenzeile', 'coffee-counter': 'Geräte- und Eckarbeitsplatte', 'kitchen-upper': 'Deckenhohe Hängeschränke', 'kitchen-scribe': 'Hochschrank-Abschlussblende', toaster: 'Toaster', sodastream: 'Wassersprudler', cookit: 'Cookit / Küchenmaschine', wardrobe: 'Garderobe', bookshelf: 'Bücherregal', 'tylko-living': 'Tylko-Regal · weißes Multiplex', sideboard: 'Sideboard', 'sofa-chaise': 'Chaiselongue', 'terrace-lounger': 'Kipp-Liegestuhl', 'sofa-east-wing': 'Recamiere · mit Rückenlehne', 'parents-bed': 'Elternbett', 'guest-bed': 'Gästebett', 'kitchen-sink': 'Spüle', 'heat-pump': 'Wärmepumpe', tank: 'Warmwasserspeicher', washer: 'Waschmaschine', dryer: 'Wäschetrockner', 'utility-shelf': 'Technik-/Vorratsregal', 'cellar-shelf': 'Kellerregal', 'hobby-shelf': 'Hobby-/Lagerregal', 'storage-shelf': 'Lagerregal', 'hobby-table': 'Werkbank / Ablagetisch' }[item.id] ?? { bed: 'Bett', sofa: 'Sofa', chaise: 'Chaiselongue', bookcase: 'Regal', table: 'Tisch', chair: 'Stuhl', bench: 'Essbank', cabinet: 'Schrank', 'coat-rack': 'Wandhaken / Garderobe', mirror: 'Ganzkörperspiegel', counter: 'Arbeitsplatte', sink: 'Waschbecken', wc: 'WC', shower: 'Dusche', bath: 'Badewanne', desk: 'Schreibtisch', tv: 'Fernseher', plant: 'Pflanze', machine: 'Haustechnik / Gerät', hob: 'Induktionskochfeld', espresso: 'Siebträgermaschine' }[item.kind])
export const furnitureMeasure = (item: Furniture): Measurable => {
  const equipment = equipmentDetails(item.id)
  if (item.id === cleaningNicheId) return { ...item, label: cleaningNicheLabel, details: cleaningNicheDetails }
  if (item.id === entryTylkoId) return { ...item, label: entryTylkoLabel, details: entryTylkoDetails }
  if (isBoschCookit(item)) return { ...item, label: cookitLabel, details: cookitDetails }
  const coffee = coffeeDetails(item.id)
  if (coffee) return { ...item, ...coffee }
  if (isTesoroLowboard(item)) return { ...item, label: tesoroLabel, details: tesoroDescription }
  if (isSamsungFrame(item)) return { ...item, label: samsungFrameLabel, details: samsungFrameDescription }
  if (equipment) return { ...item, label: equipment.title, details: `${equipment.deviceSize} · ${equipmentStatus(equipment)}` }
  return ({ ...item, label: item.seatHeight ? 'Barhocker' : ({ 'cleaning-storage': 'Putzmittelschrank', 'entry-coats': 'Wandhaken / Mäntel', wardrobe: 'Garderobe / Schuhe / Schultaschen' }[item.id] ?? furnitureName(item)), details: `Höhe ${metres(item.height)}${item.bottom ? ` · Aufstand ${metres(item.bottom)}` : ''}${item.seatHeight ? ` · Sitzhöhe ${metres(item.seatHeight)}` : ''}${item.niche ? ` · Offenes Fach ${metres(item.niche.bottom)} bis ${metres(item.niche.bottom + item.niche.height)}` : ''}` })
}
export function planObjects(floor: Floor, furnished: boolean): Measurable[] {
  const objects: Measurable[] = [{ ...rect(-.22, 0, .22, house.depth), label: 'Nachbaranschluss (schematisch)', details: 'Keine vermessene Nachbarwand' }]
  if (floor.id === 'EG') {
    objects.push(...terraceParts.map((part, index) => ({ ...part, label: index ? 'Terrassenrücklauf' : 'Holzterrasse', details: `${terraceArea.toLocaleString('de-DE', { maximumFractionDigits: 2 })} m² gesamt · Dielen 14,4 cm / Fuge 6 mm` })))
    if (furnished) objects.push(...terraceFurniture.map(furnitureMeasure))
  }
  if (floor.id === 'KG') {
    const cellar = basementEnvelope(), full = houseEnvelope(), setback = full.x + full.width - cellar.x - cellar.width
    if (setback > .1) objects.push({ ...rect(cellar.x + cellar.width, full.z, setback, full.depth), label: 'Nicht unterkellert (Bodenplatte EG)', details: `${metres(setback)} Rücksprung von Ostfassade · Frostschürze / Gründung ungeprüft` })
    objects.push(...lightWells.map(well => ({ ...well, label: 'Lichtschacht / Abdeckung', details: `${Math.round(Math.max(well.width, well.depth) * 1000) / 10} × ${Math.round(Math.min(well.width, well.depth) * 1000) / 10} cm Außenmaß · Ausführung ungeprüft` })))
  }
  for (const room of floor.rooms) for (const part of room.parts) objects.push({ ...part, label: room.name + (room.parts.length > 1 ? ' · Teilfläche' : ''), details: `${roomArea(room, floor.id).floor.toLocaleString('de-DE', { maximumFractionDigits: 2 })} m² gesamt · ` + (floor.id === 'DG' ? `Lichte Höhe ${metres(Math.min(ceilingHeight(part.z), ceilingHeight(part.z + part.depth)))} bis ${metres(ceilingHeight(Math.max(part.z, Math.min(house.depth / 2, part.z + part.depth))))}` : `Lichte Höhe ${metres(floor.height)}`) })
  objects.push({ ...stairFor(), label: 'Treppenkern', details: 'Ein durchgehender Lauf, zwei Viertelwendelungen · Antritt Süd, Austritt Nord' })
  objects.push(...stairSolids(storeyRise(floor.id)).map(solid => ({ ...solid, label: solid.id.startsWith('landing') ? 'Treppenpodest' : 'Treppenstufe', details: `Oberkante +${metres(solid.bottom + solid.height)} ab Antritt · Steigung ${metres(storeyRise(floor.id) / stairFor().risers)}` })))
  objects.push(...stairInnerWall(storeyRise(floor.id)).map(solid => ({ ...solid, label: 'Treppenmittelwand', details: `Massiv, durchgehend · Stärke ${metres(solid.depth)} · Tragwerk ungeprüft` })))
  for (const wall of floor.walls) {
    const exterior = { north: 'Nord', south: 'Süd', east: 'Ost', west: 'West' }[wall.id]
    for (const part of wallSolids(wall, floor.id === 'DG' ? ceilingHeight(house.depth / 2) : floor.height).filter(solid => solid.bottom === 0)) objects.push({ ...part, label: (exterior ? `Außenwand ${exterior}` : wall.id === 'installation' ? 'Installationsschacht' : 'Innenwand') + (wall.openings.length ? ' · Teilstück' : ''), details: `Stärke ${metres(wall.axis === 'x' ? wall.depth : wall.width)} · Gesamtlänge ${metres(wall.axis === 'x' ? wall.width : wall.depth)} · ${floor.id === 'DG' ? `Höhe ${metres(Math.min(ceilingHeight(part.z), ceilingHeight(part.z + part.depth)))} bis ${metres(ceilingHeight(Math.max(part.z, Math.min(house.depth / 2, part.z + part.depth))))}` : `Höhe ${metres(floor.height)}`}` })
    for (const opening of wall.openings) objects.push({ ...rect(wall.x + (wall.axis === 'x' ? opening.start : 0), wall.z + (wall.axis === 'z' ? opening.start : 0), wall.axis === 'x' ? opening.width : wall.width, wall.axis === 'z' ? opening.width : wall.depth), label: openingTitle(opening), details: `Breite ${metres(opening.width)} · Höhe ${metres(opening.height)} · Brüstung ${metres(opening.sill)}${frenchBalconyTop(opening) ? ` · Französischer Balkon Glas, OK ${metres(frenchBalconyTop(opening))} über FFB` : ''}` })
  }
  if (furnished) {
    for (const item of floor.furniture) {
      objects.push(furnitureMeasure(item))
      objects.push(...kitchenModules(item).map(module => ({ ...module, label: { dishwasher: 'Geschirrspüler', sink: 'Spülenunterschrank', drawers: 'Auszugsschrank', cupboard: 'Geschirrschrank' }[module.use], details: `Nennmaß ${metres(module.width)} × ${metres(module.depth)} · Einbau ungeprüft` })))
    }
  }
  if (floor.id === 'DG') objects.push(...roofWindowsFor(floor.bathPlan).map(window => ({ ...window, label: window.name, details: `Dachflächenmaß ${metres(window.width)} × ${metres(window.depth / Math.cos(35 * Math.PI / 180))} · Grundrissprojektion` })))
  return objects
}
export function snapPoint(point: PlanPoint, objects: (Rect & { footprint?: [number, number][] })[], tolerance: number, origin?: PlanPoint, axisLock = false): PlanPoint {
  if (axisLock && origin) return Math.abs(point.x - origin.x) > Math.abs(point.z - origin.z) ? { x: point.x, z: origin.z } : { x: origin.x, z: point.z }
  let nearest = point, minimum = tolerance
  for (const bounds of objects) for (const [east, south] of bounds.footprint ?? [[bounds.x, bounds.z], [bounds.x + bounds.width, bounds.z], [bounds.x + bounds.width, bounds.z + bounds.depth], [bounds.x, bounds.z + bounds.depth]]) {
    const corner = { x: east, z: south }, gap = distance(point, corner)
    if (gap < minimum) { minimum = gap; nearest = corner }
  }
  return nearest
}
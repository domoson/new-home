import {clampExposureEV} from './lightCalibration'
import {gardenStyleFor,gardenStyleIds,isGardenStyle,type GardenStyle} from './gardenStyle'
import {isOakFloorFinish,oakFloorIds,type OakFloorFinish} from './oakFloor'
import { readSunshadeOverrides } from './sunshadeOverrides'
import { seatNicheStudy, seatNicheWindowDefaults, framelessSeatNicheStudy } from './seatNicheStudy'
import { architectStudy, architectV2 } from './architectStair'
import { danishStandard, facadeCompositions, initialSettings, woodProfiles, woodTones } from './context'
import type { HouseAppearance, SceneSettings } from './context'
import type { TimberArea } from './timberCladding'
import { floorIds, makeFloor } from './model'
import type { WindowEdit, WindowEdits } from './model'
import { southTerraceOpenings } from './egHolzhausE3'
import { windowDraft } from './windowEdits'
import { ceilingFinishes } from './interiorCeiling'
import { isTerraceShade, terraceShadeIds } from './terraceShade'
import type { TerraceShade } from './terraceShade'

export const sceneDesignStorageKey = framelessSeatNicheStudy ? 'grundriss.eg-holzhaus-e3-sitznische2.scene-designs.v1' : seatNicheStudy ? 'grundriss.eg-holzhaus-e3-sitznische.scene-designs.v1' : architectV2 ? 'grundriss.architekt2.scene-designs.v1' : architectStudy ? 'grundriss.architekt.scene-designs.v1' : 'grundriss.eg-holzhaus-e3.scene-designs.v2'
export type SceneDesign = { id: string; name: string; savedAt: string; settings: SceneSettings }
export type SceneDesignLibrary = { format: 'grundriss-scene-designs'; version: 1; lastSavedId: string | null; designs: SceneDesign[] }
export const emptyDesignLibrary = (): SceneDesignLibrary => ({ format: 'grundriss-scene-designs', version: 1, lastSavedId: null, designs: [] })

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Ungültige Entwurfsdaten.')
  return value as Record<string, unknown>
}
function text(value: unknown, max = 128): string {
  if (typeof value !== 'string' || !value.trim() || value.length > max) throw new Error('Ungültiger oder zu langer Name.')
  return value.trim()
}
function number(value: unknown, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) throw new Error('Wert außerhalb des zulässigen Bereichs.')
  return value
}
function boolean(value: unknown): boolean {
  if (typeof value !== 'boolean') throw new Error('Ungültiger Schalterwert.')
  return value
}
function choice<const Choice extends string>(value: unknown, choices: readonly Choice[]): Choice {
  if (typeof value !== 'string' || !choices.includes(value as Choice)) throw new Error('Unbekannte Entwurfsoption.')
  return value as Choice
}
function color(value: unknown): string {
  if (typeof value !== 'string' || !/^#[\da-f]{6}$/i.test(value)) throw new Error('Ungültige Farbe.')
  return value.toLowerCase()
}
function readArea(value: unknown): TimberArea {
  const area = record(value)
  const result: TimberArea = {
    id: text(area.id), face: choice(area.face, ['east', 'north', 'south']), floor: choice(area.floor, ['EG', 'OG', 'DG']),
    from: number(area.from, 0, 100), to: number(area.to, 0, 100), bottom: number(area.bottom, 0, 100), top: number(area.top, 0, 100),
    material: choice(area.material, ['wood', 'plaster']), enabled: area.enabled === undefined ? true : boolean(area.enabled),
  }
  if (result.to <= result.from || result.top <= result.bottom) throw new Error('Ungültige Holzflächen-Grenzen.')
  return result
}
function readWindows(value: unknown, side: 'east' | 'west', bathPlan?: SceneSettings['bathPlan'], galleryPlan?: SceneSettings['galleryPlan']): WindowEdits {
  const entries = Object.entries(record(value))
  if (entries.length > 40) throw new Error('Zu viele Fensteränderungen.')
  let windows: WindowEdits = Object.fromEntries(entries.sort(([left], [right]) => left.localeCompare(right)).map(([key, value]) => {
    if (!/^(EG|OG|DG)-[a-z0-9-]+$/.test(key)) throw new Error('Unbekannte Fenster-ID.')
    const edit = record(value), layout = record(edit.windowLayout), columns = number(layout.columns, 1, 3)
    if (!Number.isInteger(columns) || !Array.isArray(layout.fields) || layout.fields.length !== columns) throw new Error('Ungültige Fensteraufteilung.')
    const split3 = layout.split3 === undefined ? undefined : (() => {
      if (columns !== 3 || !Array.isArray(layout.split3) || layout.split3.length !== 2) throw new Error('Ungültige Dreiteilung.')
      const cuts: [number,number] = [number(layout.split3[0], .05, .95), number(layout.split3[1], .05, .95)]
      if (cuts[0] >= cuts[1]) throw new Error('Ungültige Dreiteilung.')
      return cuts
    })()
    const result: WindowEdit = {
      start: number(edit.start, 0, 20), width: number(edit.width, .3, 10), height: number(edit.height, .3, 4), sill: number(edit.sill, 0, 4),
      windowLayout: { columns: columns as 1 | 2 | 3, split: number(layout.split ?? .5, .05, .95), ...(split3 ? { split3 } : {}), lowerFixed: number(layout.lowerFixed ?? 0, 0, 4), frenchBalcony: number(layout.frenchBalcony ?? 0, 0, 4), fields: layout.fields.map(value => { const field = record(value); return { fixed: boolean(field.fixed), hinge: choice(field.hinge, ['start', 'end']) } }) },
    }
    return [key, result]
  }))
  if (side === 'east' && seatNicheStudy) windows = seatNicheWindowDefaults(windows)
  else if (side === 'east') {
    // Ein alter Einzel-Edit kann erst mit dem neuen Nachbarfeld kollidieren.
    // In dem Fall dessen damaligen Ausgangswert ergänzen, nicht den Edit löschen.
    const current = southTerraceOpenings()
    const legacy = southTerraceOpenings('legacy-E3')
    const overlaps = (a: WindowEdit, b: WindowEdit) =>
      a.start < b.start + b.width - 1e-6 && b.start < a.start + a.width - 1e-6 &&
      a.sill < b.sill + b.height - 1e-6 && b.sill < a.sill + a.height - 1e-6
    current.forEach((opening, index) => {
      const edit = windows[`EG-${opening.id}`]
      const other = 1 - index, otherKey = `EG-${current[other].id}`
      if (edit && !windows[otherKey] && overlaps(edit, windowDraft(current[other]))) {
        const previous = windowDraft(legacy[other])
        if (!overlaps(edit, previous)) windows[otherKey] = previous
      }
    })
  }
  for (const floor of floorIds) if (entries.some(([key]) => key.startsWith(`${floor}-`))) makeFloor(floor, side, windows, false, bathPlan, galleryPlan)
  return windows
}
function readHouse(value: unknown, side: 'east' | 'west' = 'east'): HouseAppearance {
  const house = record(value), timber = house.timber === undefined ? {} : record(house.timber)
  const windows = house.windows === undefined ? undefined : readWindows(house.windows, side, side==='east' && house.bathPlan !== undefined ? choice(house.bathPlan, ['ost','quer']) : undefined, side==='east' && house.galleryPlan !== undefined ? choice(house.galleryPlan, ['flurnische']) : undefined)
  if (timber.areas !== undefined && (!Array.isArray(timber.areas) || timber.areas.length > 300)) throw new Error('Zu viele oder ungültige Holzflächen.')
  const areas = (timber.areas as unknown[] | undefined)?.map(readArea) ?? []
  if (new Set(areas.map(area => area.id)).size !== areas.length) throw new Error('Doppelte Holzflächen-ID.')
  const woodTone = number(house.woodTone, 0, woodTones.length - 1)
  if (!Number.isInteger(woodTone)) throw new Error('Ungültiger Holzton.')
  return {
    facade: color(house.facade), roof: color(house.roof), roofTrim: color(house.roofTrim), entryDoor: color(house.entryDoor),
    frame: color(house.frame), frameInside: color(house.frameInside), composition: choice(house.composition, facadeCompositions.map(option => option.id)),
    plasterProfile: house.plasterProfile === undefined ? undefined : choice(house.plasterProfile, ['smooth', 'fine', 'comb-vertical']),
    woodTone, woodProfile: choice(house.woodProfile, woodProfiles.map(option => option.id)), entryCanopy: house.entryCanopy === undefined ? true : boolean(house.entryCanopy),
    ...(windows && Object.keys(windows).length ? { windows } : {}),
    timber: { surface: timber.surface === undefined ? 'fresh' : choice(timber.surface, ['fresh', 'oiled', 'weathered']), windows: timber.windows === undefined ? 'none' : choice(timber.windows, ['none', 'reveals', 'screen']), ...(timber.areas === undefined ? {} : { areas }), ...(timber.recessLining===undefined ? {} : { recessLining:boolean(timber.recessLining) }) },
  }
}
export function readSceneSettings(value: unknown): SceneSettings {
  const settings = record(value), lights = record(settings.lights)
  const gardenStyle=settings.gardenStyle===undefined?gardenStyleFor({landscaping:settings.landscaping===undefined?true:boolean(settings.landscaping)}):choice(settings.gardenStyle,gardenStyleIds)
  const dgDrempel = record(settings.dgDrempel ?? {})
  const tvArt = settings.tvArt === undefined ? undefined : record(settings.tvArt)
  if (tvArt && Object.keys(tvArt).length > 32) throw new Error('Zu viele Fernseher.')
  if (Object.keys(lights).length > 500) throw new Error('Zu viele Lichtkreise.')
  return {
    ...readHouse(settings),
    ...(settings.familyStudy === undefined ? {} : { familyStudy: choice(settings.familyStudy, ['paar','paar-alt','band','daenisch']) }),
    ...(settings.bathPlan === undefined ? {} : { bathPlan: choice(settings.bathPlan, ['ost','quer']) }),
    ...(settings.galleryPlan === undefined ? {} : { galleryPlan: choice(settings.galleryPlan, ['flurnische']) }),
    entryRecess: settings.entryRecess === undefined ? undefined : boolean(settings.entryRecess), west: readHouse(settings.west, 'west'), interiorDoor: color(settings.interiorDoor),
    showSolar: settings.showSolar === undefined ? initialSettings.showSolar : boolean(settings.showSolar),
    dgDrempel: { north: boolean(dgDrempel.north ?? true), south: boolean(dgDrempel.south ?? true) },
    // A legacy single ceiling selection applied to both storeys. Missing meant plaster.
    interiorCeiling: settings.interiorCeiling === undefined ? 'plaster' : choice(settings.interiorCeiling, ceilingFinishes.map(finish => finish.id)),
    ...(settings.interiorCeilingOG === undefined ? {} : { interiorCeilingOG: choice(settings.interiorCeilingOG, ceilingFinishes.map(finish => finish.id)) }),
    ...(settings.interiorCeilingDG === undefined ? {} : { interiorCeilingDG: choice(settings.interiorCeilingDG, ceilingFinishes.map(finish => finish.id)) }),
    oakFloor: settings.oakFloor === undefined ? 'natural' : choice(settings.oakFloor,oakFloorIds),
    westHouseView: settings.westHouseView !== undefined ? choice(settings.westHouseView, ['shell', 'detailed', 'hidden'])
      : settings.showWestHouse === undefined ? initialSettings.westHouseView : boolean(settings.showWestHouse) ? 'detailed' : 'hidden',
    people: boolean(settings.people), peopleMoving: boolean(settings.peopleMoving), surroundings: boolean(settings.surroundings), landscaping: gardenStyle!=='none', gardenStyle, transparentGround: boolean(settings.transparentGround),
    hour: number(settings.hour, 0, 23.75), exposureEV:clampExposureEV(settings.exposureEV), season: choice(settings.season, ['summer', 'spring', 'winter', 'march']),
    // Retain the old saved field for compatibility. It no longer selects a renderer.
    lightingMode: settings.lightingMode === undefined ? 'room' : choice(settings.lightingMode, ['room', 'global']),
    lampMode: settings.lampMode === undefined ? 'auto' : choice(settings.lampMode, ['auto', 'on', 'off']),
    raffstoreExtension: number(settings.raffstoreExtension, 0, 1), raffstoreTilt: number(settings.raffstoreTilt, 0, 75),
    ...(settings.raffstoreOverrides === undefined ? {} : {raffstoreOverrides: readSunshadeOverrides(settings.raffstoreOverrides)}),
    terraceShade: settings.terraceShade === undefined ? 'none' : choice(settings.terraceShade, terraceShadeIds),
    ...(tvArt === undefined ? {} : { tvArt: Object.fromEntries(Object.entries(tvArt).sort(([a],[b]) => a.localeCompare(b)).map(([key, enabled]) => [text(key), boolean(enabled)])) }),
    lights: Object.fromEntries(Object.entries(lights).sort(([left], [right]) => left.localeCompare(right)).map(([key, enabled]) => [text(key), boolean(enabled)])),
  }
}
export function settingsSignature(settings: SceneSettings): string {
  return JSON.stringify(readSceneSettings(settings))
}
export function parseDesignLibrary(source: string): SceneDesignLibrary {
  if (source.length > 5_000_000) throw new Error('Entwurfsdatei ist zu groß (maximal 5 MB).')
  const data = record(JSON.parse(source))
  if (data.format !== 'grundriss-scene-designs' || data.version !== 1) throw new Error('Unbekanntes Entwurfsformat oder nicht unterstützte Version.')
  if (!Array.isArray(data.designs) || data.designs.length > 200) throw new Error('Ungültige Entwurfsliste (maximal 200 Einträge).')
  const designs = data.designs.map(value => {
    const design = record(value), savedAt = text(design.savedAt)
    if (!Number.isFinite(Date.parse(savedAt))) throw new Error('Ungültiges Speicherdatum.')
    return { id: text(design.id), name: text(design.name, 80), savedAt, settings: readSceneSettings(design.settings) }
  })
  if (new Set(designs.map(design => design.id)).size !== designs.length) throw new Error('Doppelte Entwurfs-ID.')
  const lastSavedId = data.lastSavedId === null ? null : text(data.lastSavedId)
  if (lastSavedId !== null && !designs.some(design => design.id === lastSavedId)) throw new Error('Der Startentwurf fehlt in der Datei.')
  return { format: 'grundriss-scene-designs', version: 1, lastSavedId, designs }
}
export function readDesignStorage(storage: Pick<Storage, 'getItem'>): { library: SceneDesignLibrary; error: string } {
  try {
    const value = storage.getItem(sceneDesignStorageKey)
    return { library: value ? parseDesignLibrary(value) : emptyDesignLibrary(), error: '' }
  } catch {
    return { library: emptyDesignLibrary(), error: 'Gespeicherte Entwürfe konnten nicht gelesen werden. Die vorhandenen Browserdaten wurden nicht verändert.' }
  }
}
// One-time migration: the new standard opens immediately even when the browser
// remembered an earlier saved starting scene. Named work is preserved verbatim
// and can be selected again. Do not clear the user's localStorage.
export const standardRevisionKey = sceneDesignStorageKey + '.standard-revision'
export const standardRevision = 'danish-2027-01-02-v6-kindergiebel'
export function readStartupDesignStorage(storage: Pick<Storage,'getItem'|'setItem'>) {
  const result = readDesignStorage(storage)
  if (!danishStandard || result.error) return result
  try {
    if (storage.getItem(standardRevisionKey) === standardRevision) return result
    const library = {...result.library,lastSavedId:null}
    if (result.library.lastSavedId !== null) writeDesignStorage(storage,library)
    storage.setItem(standardRevisionKey,standardRevision)
    return {...result,library}
  } catch {
    // If updating storage fails, still provide the new starting scene without
    // discarding the readable library or mutating any saved settings.
    return {...result,library:{...result.library,lastSavedId:null}}
  }
}
export function writeDesignStorage(storage: Pick<Storage, 'setItem'>, library: SceneDesignLibrary): SceneDesignLibrary {
  const validated = parseDesignLibrary(JSON.stringify(library))
  storage.setItem(sceneDesignStorageKey, JSON.stringify(validated))
  return validated
}
export function startupScene(library: SceneDesignLibrary): SceneSettings {
  return readSceneSettings(library.designs.find(design => design.id === library.lastSavedId)?.settings ?? initialSettings)
}
export function savedSnapshot(library: SceneDesignLibrary, name: string, settings: SceneSettings, id: string = crypto.randomUUID(), savedAt = new Date().toISOString()): SceneDesignLibrary {
  return { ...library, lastSavedId: id, designs: [...library.designs, { id, name: text(name, 80), savedAt, settings: readSceneSettings(settings) }] }
}
export function deleteDesign(library: SceneDesignLibrary, id: string): SceneDesignLibrary {
  const designs = library.designs.filter(design => design.id !== id)
  return { ...library, designs, lastSavedId: library.lastSavedId === id ? designs.at(-1)?.id ?? null : library.lastSavedId }
}
export function mergeDesigns(library: SceneDesignLibrary, imported: SceneDesignLibrary): SceneDesignLibrary {
  const ids = new Set(library.designs.map(design => design.id)), remapped = new Map<string, string>()
  const additions = imported.designs.map(design => {
    let id = design.id
    while (ids.has(id)) id = crypto.randomUUID()
    ids.add(id); remapped.set(design.id, id)
    return { ...design, id }
  })
  return { ...library, designs: [...library.designs, ...additions], lastSavedId: library.lastSavedId ?? (imported.lastSavedId ? remapped.get(imported.lastSavedId) ?? null : null) }
}
// A shade is a reversible viewing option, like other display preferences.
// Persist per house variant without changing saved design library identities.
// Named designs still carry their own shade and overwrite this on selection.
export const terraceShadePreferenceKey = sceneDesignStorageKey + '.terrace-shade'
export function readTerraceShadePreference(storage: Pick<Storage,'getItem'>, fallback: TerraceShade = 'none') {
  try {const value=storage.getItem(terraceShadePreferenceKey);return isTerraceShade(value) ? value : fallback } catch {return fallback}
}
export function writeTerraceShadePreference(storage: Pick<Storage,'setItem'>, value: TerraceShade) {
  try {storage.setItem(terraceShadePreferenceKey,value)} catch { /* browser storage unavailable */ }
}

// A local finish preview survives reloads, independent per active floor-plan
// variant. Loading a named design still restores that design's exact finish.
export const oakFloorPreferenceKey=sceneDesignStorageKey+'.oak-floor'
export function readOakFloorPreference(storage:Pick<Storage,'getItem'>,fallback:OakFloorFinish='natural'){
  try{const value=storage.getItem(oakFloorPreferenceKey);return isOakFloorFinish(value)?value:fallback}catch{return fallback}
}
export function writeOakFloorPreference(storage:Pick<Storage,'setItem'>,value:OakFloorFinish){
  try{storage.setItem(oakFloorPreferenceKey,value)}catch{/* optional storage */}
}


// Same plot and garden in either floor-plan variant; share this reversible
// display preference. Named design snapshots carry their own garden style.
export const gardenStylePreferenceKey='grundriss.garden-style.v1'
export function readGardenStylePreference(storage:Pick<Storage,'getItem'>,fallback:GardenStyle='simple'){
  try{const value=storage.getItem(gardenStylePreferenceKey);return isGardenStyle(value)?value:fallback}catch{return fallback}
}
export function writeGardenStylePreference(storage:Pick<Storage,'setItem'>,value:GardenStyle){
  try{storage.setItem(gardenStylePreferenceKey,value)}catch{/* optional storage */}
}

// Exposure is a view preference, useful across both plan variants. A saved
// scene retains its own offset; older saved scenes and missing preferences
// migrate naturally to the calibrated automatic (0 EV) setting.
export const exposurePreferenceKey='grundriss.render-exposure-ev.v1'
export function readExposurePreference(storage:Pick<Storage,'getItem'>, fallback=0) {
  try {const value=storage.getItem(exposurePreferenceKey);if(value===null||value.trim()==='')return clampExposureEV(fallback);const numeric=Number(value);return Number.isFinite(numeric)?clampExposureEV(numeric):clampExposureEV(fallback)} catch {return clampExposureEV(fallback)}
}
export function writeExposurePreference(storage:Pick<Storage,'setItem'>,value:unknown) {
  try {storage.setItem(exposurePreferenceKey,String(clampExposureEV(value)))} catch {/* optional storage */}
}

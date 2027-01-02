import { seatNicheStudy, seatNicheWindowDefaults } from './seatNicheStudy'
import { familyWindows } from './familyWindows'
import type { BathPlan, FamilyStudy } from './familyWindows'
import type { GalleryPlan } from './galleryLayout'
import { architectStudy } from './architectStair'
import { doubleStudy } from './doubleStudy'
import * as SunCalc from 'suncalc'
import { basementEnvelope, defaultDrempel, houseEnvelope, housePlacement } from './model'
import type { DrempelVisibility, Rect, WindowEdits } from './model'
import { modelRoofSetbackInput, roofSetbackProfile } from './roofSetback'
import type { TimberOptions } from './timberCladding'
import type { TerraceShade } from './terraceShade'

import { siteBoundary, westBoundarySide } from './siteSurvey'
export { deedParcelArea, polygonArea, siteArea, siteBoundary, siteDivision, siteHalfArea, siteLengths, siteParcels } from './siteSurvey'

export function boundaryZ(east: number, side: 0 | 2) {
  const start = siteBoundary[side], end = siteBoundary[side + 1]
  return start[1] + (end[1] - start[1]) * (east - start[0]) / (end[0] - start[0])
}
export function boundaryX(south: number, side: 1 | 3) {
  const segment = side === 3 ? westBoundarySide(south) : side
  const start = siteBoundary[segment], end = siteBoundary[(segment + 1) % siteBoundary.length]
  return start[0] + (end[0] - start[0]) * (south - start[1]) / (end[1] - start[1])
}
export function boundaryDistance(point: [number, number], side: number) {
  const segment = side === 3 ? westBoundarySide(point[1]) : side
  const start = siteBoundary[segment], end = siteBoundary[(segment + 1) % siteBoundary.length], east = end[0] - start[0], south = end[1] - start[1]
  return (east * (point[1] - start[1]) - south * (point[0] - start[0])) / Math.hypot(east, south)
}
export const westHouseSize = { width: 6.7, depth: 11.5 }
// Die Nordtraufe darf mit ihrer Abstandsfläche die schräge Nordgrenze höchstens an der Nordwestecke berühren (auf cm aufgerundet).
export const northSetbackOffset = (width: number, traufDepth: number) => Math.ceil((Math.max(boundaryZ(-width - housePlacement.x, 0), boundaryZ(-housePlacement.x, 0)) + traufDepth - housePlacement.z) * 100 - 1e-9) / 100
export const partner = { x: -westHouseSize.width, z: northSetbackOffset(westHouseSize.width, roofSetbackProfile(modelRoofSetbackInput(westHouseSize.depth)).traufDepth), width: westHouseSize.width, depth: westHouseSize.depth }
// Mit side 'west' wird ein E3-Bauteil an der Kommunwand gespiegelt (Detailmodell), nicht das Volumen des Westhauses.
export const siteHouseRect = (bounds: Rect, side: 'east' | 'west' = 'east'): Rect => ({ ...bounds, x: side === 'east' ? bounds.x + housePlacement.x : -bounds.x - bounds.width - housePlacement.x, z: bounds.z + housePlacement.z + (side === 'west' ? partner.z : 0) })
export const siteHouseEnvelope = () => siteHouseRect(houseEnvelope())
export const partnerEnvelope = (): Rect => ({ x: -partner.width - housePlacement.x, z: housePlacement.z + partner.z, width: partner.width, depth: partner.depth })
export const siteBasementEnvelope = (side: 'east' | 'west' = 'east') => side === 'east' ? siteHouseRect(basementEnvelope()) : partnerEnvelope()
export const finishes = {
  interiorDoor: [{ name: 'Eiche natur', color: '#dfd6c2' }, { name: 'Reinweiß', color: '#ffffff' }, { name: 'Gebrochenes Weiß', color: '#f2efe6' }, { name: 'Hellgrau', color: '#c4c7c4' }],
  facade: [{ name: 'Kreideweiß', color: '#fafafa' }, { name: 'Lichtgrau', color: '#d3d7d6' }, { name: 'Salbeigrau', color: '#bfc9bd' }, { name: 'Muschelweiß', color: '#eeeae0' }, { name: 'Nebelblau', color: '#bdcdd3' }, { name: 'Mineralgrün', color: '#9eaea4' }, { name: 'Steingrau', color: '#b4b4b0' }, { name: 'Kohle', color: '#666b68' }, { name: 'Cremeweiß', color: '#eee8d8' }, { name: 'Warmweiß', color: '#f4f2eb' }, { name: 'Sand-Taupe', color: '#b7ab96' }, { name: 'Sandkalk (04)', color: '#c4b8a4' }, { name: 'Warmweiß (09)', color: '#eae2d4' }, { name: 'KEIM 9298 · warmes Greige', color: '#ece5da' }, { name: 'KEIM 9870 · warmes Steinweiß', color: '#e9e6e0' }, { name: 'KEIM 9437 · Grünweiß', color: '#e7e6dc' }],
  roof: [{ name: 'Graphit', color: '#424749' }, { name: 'Ziegelrot', color: '#99584c' }, { name: 'Zinkgrau', color: '#89928f' }, { name: 'Schwarz', color: '#252927' }, { name: 'Naturrot', color: '#b66b52' }, { name: 'Warmes Schiefergrau', color: '#747a78' }, { name: 'Basaltgrau', color: '#686f6e' }, { name: 'Kaffeebraun', color: '#5b493f' }, { name: 'Umbra', color: '#665247' }, { name: 'Mangan', color: '#4c4641' }, { name: 'Schieferanthrazit', color: '#353b43' }, { name: 'Taupegrau (04)', color: '#6f6356' }, { name: 'Warm-Graubraun (09)', color: '#75685e' }],
  frame: [{ name: 'Weiß', color: '#f7f7f4' }, { name: 'Anthrazit', color: '#3b4243' }, { name: 'Eiche', color: '#b79a70' }, { name: 'Aluminium', color: '#a8b1b0' }, { name: 'Moosgrün', color: '#536b5d' }, { name: 'Bronze', color: '#8b7760' }, { name: 'Warmgrau', color: '#756f65' }, { name: 'Hellgrau', color: '#bcbdb7' }, { name: 'Mittelgrau (E3)', color: '#7a7a7a' }, { name: 'Bronze-Taupe', color: '#80705a' }, { name: 'Salbeigrau · dänisch', color: '#8b978b' }, { name: 'Salbeigrau hell', color: '#a7b0a3' }],
  roofTrim: [{ name: 'Weiß', color: '#ffffff' }, { name: 'Hellgrau', color: '#c4c7c4' }, { name: 'Anthrazit', color: '#3b4243' }, { name: 'Eiche natur', color: '#b79a70' }, { name: 'Warmgrau', color: '#756f65' }, { name: 'Bronze-Taupe', color: '#80705a' }],
  entryDoor: [{ name: 'Eiche natur', color: '#dfd6c2' }, { name: 'Hellgrau', color: '#bcbdb7' }, { name: 'Anthrazit', color: '#3b4243' }, { name: 'Weiß', color: '#f7f7f4' }, { name: 'Moosgrün', color: '#536b5d' }, { name: 'Bronze', color: '#8b7760' }, { name: 'Schiefergrau (E3)', color: '#686c70' }, { name: 'Holz natur', color: '#b79a70' }, { name: 'Sand-Eiche (04)', color: '#a69479' }, { name: 'Lärche warm (09)', color: '#b99c76' }, { name: 'Dänisches Ziegelrot', color: '#963f30' }, { name: 'Salbeigrau · dänisch', color: '#8b978b' }, { name: 'Salbeigrau hell', color: '#a7b0a3' }],
} as const
export type FinishKey = keyof typeof finishes | 'frameInside'
export const facadeCompositions = [{ id: 'plaster', name: 'Putz durchgehend' }, { id: 'timber', name: 'Holzfassade ab EG' }, { id: 'upper', name: 'Putz + Holz OG und DG' }, { id: 'gable', name: 'Putz + Holzgiebelfeld' }, { id: 'entry', name: 'Putz + Holz am Eingang' }, { id: 'og', name: 'Nur OG in Holz' }, { id: 'og-entry', name: 'OG + Eingang in Holz' }, { id: 'panels', name: 'Vertikale Holzfelder' }, { id: 'custom', name: 'Freie Holzflächen' }, { id: 'lower', name: 'Holz nur im EG · heller Putz darüber' }, { id: 'terrace-wrap', name: 'Holz EG · Terrassenecke + Eingangsnische' }] as const
export type FacadeComposition = typeof facadeCompositions[number]['id']
export const woodTones = [{ name: 'Lärche natur', color: '#b99e74' }, { name: 'Silbergrau', color: '#92968f' }, { name: 'Dunkel lasiert', color: '#514f48' }, { name: 'Eiche hell', color: '#d2bb91' }, { name: 'Thermoesche', color: '#88644c' }, { name: 'Zeder', color: '#b97b5b' }, { name: 'Gekälkt', color: '#ddd7c8' }, { name: 'Verkohlt', color: '#303330' }, { name: 'Fichte', color: '#d7c39c' }, { name: 'Douglasie', color: '#bc8d70' }, { name: 'Thermofichte', color: '#876b53' }, { name: 'Lärche graubraun', color: '#827060' }, { name: 'Vorvergraut · warm', color: '#9b9383' }, { name: 'Sand-Taupe', color: '#b7ab96' }, { name: 'Schiefergrau', color: '#646868' }, { name: 'Rhombus graubraun', color: '#8b7b6e' }, { name: 'Sand-Taupe · HomeCB64', color: '#b0a18a' }, { name: 'R6 · Lärche warmgrau', color: '#9b8977' }, { name: 'Lärche vorvergraut · 4470 (Farbmuster)', color: '#a6998a' }, { name: 'ECOGRIS · Silbergrau (Farbmuster)', color: '#909397' }, { name: 'Lärche vorvergraut · 4870 (Farbmuster)', color: '#b0a79d' }] as const
export const woodProfiles = [
  { id: 'boards', name: 'A · Nut und Feder · 135 mm' },
  { id: 'board-batten', name: 'B · Boden-Deckel · 115 / 40 mm' },
  { id: 'rhombus', name: 'C · Rhombus · 60 / 12 mm' },
  { id: 'slats', name: 'D · Schmale Leisten · 38 / 15 mm' },
  { id: 'horizontal', name: 'E · Horizontal · 140 mm' },
  { id: 'e3-horizontal', name: 'E3 · Horizontal-Leisten · 75 mm' },
  { id: 'shiplap', name: 'F · Vertikaler Stufenfalz · 190 mm' },
  { id: 'variable-width', name: 'G · Wechselbreiten · 90 / 140 / 190 mm' },
  { id: 'grooved', name: 'H · Genutete Breitbretter · 190 mm' },
  { id: 'bevelled', name: 'I · Trapezprofil · 135 mm' },
  { id: 'alternating-depth', name: 'J · Tiefenwechsel · 45 / 75 mm' },
  { id: 'open-slats', name: 'Offene Leisten · 38 / 42 mm' },
] as const
export type WoodProfile = typeof woodProfiles[number]['id']
export type PlasterProfile = 'smooth' | 'fine' | 'comb-vertical'
export type HouseAppearance = { plasterProfile?: PlasterProfile; facade: string; roof: string; roofTrim: string; entryDoor: string; frame: string; frameInside: string; composition: FacadeComposition; woodTone: number; woodProfile: WoodProfile; timber?: TimberOptions; entryCanopy?: boolean; windows?: WindowEdits }
export type WestHouseView = 'shell' | 'detailed' | 'hidden'
export type { CeilingFinish } from './interiorCeiling'
export type SceneSettings = HouseAppearance & { familyStudy?: FamilyStudy; bathPlan?: BathPlan; galleryPlan?: GalleryPlan; entryRecess?: boolean; showSolar: boolean; dgDrempel: DrempelVisibility; interiorCeiling: import('./interiorCeiling').CeilingFinish; interiorCeilingOG?: import('./interiorCeiling').CeilingFinish; interiorCeilingDG?: import('./interiorCeiling').CeilingFinish; oakFloor?: import('./oakFloor').OakFloorFinish; people: boolean; peopleMoving: boolean; interiorDoor: string; hour: number; exposureEV?: number; season: 'summer' | 'spring' | 'winter' | 'march'; west: HouseAppearance; westHouseView: WestHouseView; surroundings: boolean; landscaping: boolean; gardenStyle?: import('./gardenStyle').GardenStyle; transparentGround: boolean; lights: Record<string, boolean>; tvArt?: Record<string, boolean>; lampMode?: 'auto' | 'on' | 'off'; lightingMode: 'room' | 'global'; raffstoreExtension: number; raffstoreTilt: number; raffstoreOverrides?: import('./sunshadeOverrides').SunshadeOverrides; terraceShade?: TerraceShade }
export const previousStandardAppearance: HouseAppearance = { facade: finishes.facade[3].color, roof: finishes.roof[4].color, roofTrim: finishes.roofTrim[1].color, entryDoor: finishes.entryDoor[6].color, frame: finishes.frame[8].color, frameInside: finishes.frame[0].color, composition: 'upper', woodTone: 9, woodProfile: 'e3-horizontal', entryCanopy: true, timber: { surface: 'fresh', windows: 'reveals' } }
// Material studies are digital color approximations, not a manufacturer's
// guaranteed finish on larch. The rendering series used Verano 4470 as a guide.
export const danishExterior = {
  facade: '#ece5da', roof: '#b66b52', roofTrim: '#c4c7c4',
  entryDoor: '#963f30', frame: '#8b978b', composition: 'lower',
  woodTone: woodTones.findIndex(tone=>tone.name.startsWith('Lärche vorvergraut · 4470')),
  woodProfile: 'boards', plasterProfile: 'fine', timber: { surface: 'fresh', windows: 'none' },
} satisfies Omit<HouseAppearance,'frameInside'>
export const danishStandard = !architectStudy && !doubleStudy
const fixed = {fixed:true,hinge:'start'} as const
const left = {fixed:false,hinge:'start'} as const
const right = {fixed:false,hinge:'end'} as const
// The facade-study window sizes remain editable and do not alter the original
// E3.1 reference floor geometry used by other saved designs.
export const danishWindows: WindowEdits = {
  'EG-e06w-living-south': {start:3.08-.348,width:.59,sill:0,height:2.22,windowLayout:{columns:1,fields:[fixed]}},
  'OG-o04-sleep-south': {start:1.285-.347,width:1.65,sill:0,height:2.22,windowLayout:{columns:2,split:.5,frenchBalcony:1,fields:[left,right]}},
  'OG-o05-study-south': {start:4.88-.347,width:1.82,sill:.90,height:1.32,windowLayout:{columns:3,fields:[fixed,left,fixed]}},
  'OG-o03-study-east': {start:5.873,width:1.219,sill:.90,height:1.32,windowLayout:{columns:3,fields:[fixed,fixed,right]}},
  'OG-o03a-gallery-east': {start:3.7185,width:.82,sill:.50,height:1.72,windowLayout:{columns:1,fields:[fixed]}},
  'DG-d01-child1-east': {start:3.519,width:1.219,sill:.50,height:1.72,windowLayout:{columns:1,frenchBalcony:1,fields:[left]}},
  'DG-d02-child2-east': {start:5.873,width:1.219,sill:.50,height:1.72,windowLayout:{columns:1,frenchBalcony:1,fields:[left]}},
}
export function applyFamilyStudy(settings: SceneSettings, study: FamilyStudy): SceneSettings {
  if (!danishStandard) return settings
  const old = study === 'daenisch'
  return { ...settings, ...danishExterior, entryRecess: true, entryCanopy: false,
    frame: study === 'band' ? finishes.frame[0].color : danishExterior.frame,
    entryDoor: study === 'band' ? danishExterior.frame : danishExterior.entryDoor,
    familyStudy: study, bathPlan: old ? undefined : 'quer', galleryPlan: old ? undefined : settings.galleryPlan,
    windows: seatNicheStudy ? {...(old ? structuredClone(danishWindows) : familyWindows(study)),...seatNicheWindowDefaults()} : old ? structuredClone(danishWindows) : familyWindows(study),
  }
}
export const initialAppearance: HouseAppearance = danishStandard
  ? {...previousStandardAppearance,...danishExterior,frameInside:finishes.frame[0].color,entryCanopy:false}
  : previousStandardAppearance
type ExteriorAppearance = Omit<HouseAppearance, 'frameInside'>
const originalExterior: ExteriorAppearance = { facade: finishes.facade[3].color, roof: finishes.roof[4].color, roofTrim: finishes.roofTrim[1].color, entryDoor: finishes.entryDoor[6].color, frame: finishes.frame[8].color, composition: 'upper', woodTone: 9, woodProfile: 'e3-horizontal', timber: { surface: 'fresh', windows: 'reveals' } }
export const exteriorStyles: { id: string; name: string; appearance: ExteriorAppearance }[] = [
  { id: 'danish-standard', name: 'Dänisch · Lärche & warmes Greige', appearance: danishExterior },
  { id: 'e3-standard', name: 'EG Holzhaus E3 (Original)', appearance: originalExterior },
  { id: 'cream-grey', name: 'Kiesel & Creme', appearance: { ...originalExterior, facade: finishes.facade[8].color, frame: finishes.frame[7].color, entryDoor: finishes.entryDoor[1].color, roofTrim: finishes.roofTrim[1].color, composition: 'plaster' } },
  { id: 'bronze-slate', name: 'Bronze & Schiefer', appearance: { ...originalExterior, frame: finishes.frame[5].color, entryDoor: finishes.entryDoor[5].color, roof: finishes.roof[10].color, roofTrim: finishes.roofTrim[2].color, composition: 'plaster' } },
  { id: 'silver-terracotta', name: 'Silber & Terrakotta', appearance: { ...originalExterior, frame: finishes.frame[7].color, entryDoor: finishes.entryDoor[1].color, roof: finishes.roof[4].color, roofTrim: finishes.roofTrim[1].color, composition: 'plaster' } },
  { id: 'graphite-terracotta', name: 'Graphit & Terrakotta', appearance: { ...originalExterior, facade: finishes.facade[8].color, frame: finishes.frame[1].color, entryDoor: finishes.entryDoor[2].color, roof: finishes.roof[4].color, roofTrim: finishes.roofTrim[2].color, composition: 'plaster' } },
  { id: 'oak-terracotta', name: 'Eiche & Terrakotta', appearance: { ...originalExterior, facade: finishes.facade[8].color, frame: finishes.frame[2].color, entryDoor: finishes.entryDoor[0].color, roof: finishes.roof[4].color, roofTrim: finishes.roofTrim[3].color, composition: 'plaster' } },
  { id: 'timber-natural', name: 'Holz · Lärche / heller Putz', appearance: { ...originalExterior, composition: 'upper', woodTone: 0, woodProfile: 'boards', frame: finishes.frame[7].color, roofTrim: finishes.roofTrim[1].color, entryDoor: finishes.entryDoor[1].color, timber: { surface: 'fresh', windows: 'none' } } },
]
export function exteriorStyleId(appearance: HouseAppearance) {
  return exteriorStyles.find(style => (Object.keys(style.appearance) as (keyof ExteriorAppearance)[]).every(key => key === 'timber' ? (appearance.timber?.surface ?? 'fresh') === (style.appearance.timber?.surface ?? 'fresh') && (appearance.timber?.windows ?? 'none') === (style.appearance.timber?.windows ?? 'none') : appearance[key] === style.appearance[key]))?.id ?? 'custom'
}
// Real local sun close to the frozen reference direction, without
// overriding the solar clock or baking a special light for one room.
export const studySun = {hour:11.25,season:'march'} as const
export const initialSettings: SceneSettings = { ...initialAppearance, showSolar: !architectStudy,
  ...(danishStandard ? { entryRecess:true, windows:seatNicheStudy ? {...familyWindows('paar'),...seatNicheWindowDefaults()} : familyWindows('paar'),familyStudy:'paar',bathPlan:'quer',galleryPlan:'flurnische' } : {}),
  ...(architectStudy ? {
    composition: 'timber', woodProfile: 'boards', woodTone: 0, entryCanopy: false,
    frame: finishes.frame[1].color, frameInside: finishes.frame[1].color,
    roofTrim: finishes.roofTrim[3].color, entryDoor: finishes.entryDoor[0].color,
    timber: { surface: 'fresh', windows: 'none' },
  } as Partial<HouseAppearance> : {}), dgDrempel: defaultDrempel, interiorCeiling: danishStandard ? 'beams' : 'plaster', ...(danishStandard ? {interiorCeilingOG: 'plaster' as const} : {}), oakFloor:'natural', people: false, peopleMoving: true, interiorDoor: finishes.interiorDoor[1].color, west: { ...previousStandardAppearance }, westHouseView: 'shell', ...studySun, exposureEV: 0, surroundings: true, landscaping: true, transparentGround: false, lights: {}, lampMode: 'auto', lightingMode: 'room', raffstoreExtension: 0, raffstoreTilt: 30, terraceShade: 'none' }
export function sunPosition(hour: number, season: SceneSettings['season']) {
  const [month, day, offset] = { march: [2, 4, 1], summer: [5, 21, 2], spring: [2, 20, 1], winter: [11, 21, 1] }[season]
  const date = new Date(Date.UTC(2026, month, day, 0, Math.round((hour - offset) * 60)))
  const position = SunCalc.getPosition(date, 49.593, 11.052)
  return { altitude: position.altitude * Math.PI / 180, azimuth: (position.azimuth - 180) * Math.PI / 180 }
}
// Snap to the closest quarter-hour at five degrees elevation. Date, time
// zone and location all come from the same SunCalc path used by the renderer.
const lowSunCache=new Map<SceneSettings['season'],{morning:number;evening:number}>()
export function lowSunHours(season:SceneSettings['season']){
  const cached=lowSunCache.get(season)
  if(cached)return cached
  const closest=(start:number)=>{
    let hour=start,error=Infinity
    for(let i=0;i<48;i++){
      const time=start+i*.25,delta=Math.abs(sunPosition(time,season).altitude-5*Math.PI/180)
      if(delta<error){hour=time;error=delta}
    }
    return hour
  }
  const times={morning:closest(0),evening:closest(12)}
  lowSunCache.set(season,times)
  return times
}

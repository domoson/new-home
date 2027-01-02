import { danishExterior, woodTones } from './context'
import type { HouseAppearance, SceneSettings } from './context'
import type { TimberArea } from './timberCladding'

/** Only east-house finish keys. Do not copy window edits, roof geometry, site,
 * neighbour, lighting, or interior preferences from another design. */
export type FacadeStudyAppearance = Pick<HouseAppearance, 'facade' | 'roof' | 'roofTrim' | 'entryDoor' | 'frame' | 'composition' | 'woodTone' | 'woodProfile' | 'timber' | 'plasterProfile'>
export type FacadeStudy = {
  id: string; label: string; note: string; source: string; appearance: FacadeStudyAppearance
}
const tone = (name: string) => {
  const index = woodTones.findIndex(entry => entry.name === name)
  if (index < 0) throw new Error('Unbekannter Holzton: ' + name)
  return index
}
function woodArea(id: string, face: TimberArea['face'], floor: TimberArea['floor'], from = 0, to = 100): TimberArea {
  return { id, face, floor, from, to, bottom: 0, top: 100, material: 'wood' }
}
const crisp = '#eeeae0', charcoal = '#3b4243', terra = '#b66b52', greyTrim = '#c4c7c4'
const base = {
  facade: crisp, frame: charcoal, roof: terra, roofTrim: greyTrim, entryDoor: '#686c70', plasterProfile: 'smooth' as const,
} as const
const brown = tone('Lärche graubraun')
const weathered = tone('Vorvergraut · warm')
const mutedSand = tone('Sand-Taupe · HomeCB64')
const warmGrey = tone('Rhombus graubraun')
export const facadeStudies: readonly FacadeStudy[] = [
  { id: 'danish', label: '00 · Dänischer Standard', source: 'https://www.keim.com/documents/de-DE/724/Prospekt_Lignosil-Verano-Farbtonuebersicht_DE-DE.pdf#page=3',
    note: 'Vorvergraute Lärche nur im EG, warmes Greige (KEIM 9298), salbeigraue Rahmen, rote Haustür und naturrote Ziegel. Digitale Farbannäherung an Verano 4470; Originalmuster auf Lärche beim Anbieter prüfen.', appearance: danishExterior },
  {
    id: 'lenkersheim', label: '01 · Lenkersheim', source: 'https://www.eg-holzhaus.de/hausprojekte/einfamilienhaus-carport-lenkersheim/',
    note: 'Vertikale graubraune Lärche über einem hellen Putzsockel. Rote Dachziegel; dunkle Fensterrahmen.',
    appearance: { ...base, composition: 'upper', woodTone: brown, woodProfile: 'boards', timber: { surface: 'fresh', windows: 'none' } },
  },
  {
    id: 'ljubljana', label: '02 · Ljubljana', source: 'https://www.mojmojster.net/clanek/1464/dvojcek_na_barju_jereb_in_budja_arhitekti',
    note: 'Heller Ostgiebel, zusammenhängende Holzfläche an der Südseite sowie ein Holzfeld am Eingang. Keine zusätzlichen Balkone oder Änderungen am Grundriss.',
    appearance: { ...base, facade: '#f4f2eb', roof: terra, roofTrim: '#3b4243', entryDoor: '#b79a70',
      composition: 'custom', woodTone: tone('Lärche natur'), woodProfile: 'slats',
      timber: { surface: 'fresh', windows: 'none', areas: [
        woodArea('ljubljana-s-eg', 'south', 'EG'), woodArea('ljubljana-s-og', 'south', 'OG'), woodArea('ljubljana-s-dg', 'south', 'DG'),
        woodArea('ljubljana-e-entry', 'east', 'EG', 0, 22),
      ] },
    },
  },
  {
    id: 'juliblau', label: '03 · JULIBLAU', source: 'https://www.byak.de/planen-und-bauen/projektsuche-systematik-alt-vor-16042026/detail/haus-im-garten.html',
    note: 'Feine durchgehende Leisten mit warm vorvergrautem Holz; ruhige Aufteilung und warmgraue Fensterrahmen.',
    appearance: { ...base, roof: terra, roofTrim: '#756f65', frame: '#756f65', entryDoor: '#b79a70',
      composition: 'timber', woodTone: weathered, woodProfile: 'slats', timber: { surface: 'fresh', windows: 'none' },
    },
  },
  {
    id: 'rk-next', label: '04 · RK NEXT', source: 'https://www.rk-next.de/portfolio/homecb64/',
    note: 'Sandkalk/Taupe, fein strukturierter Putz und vertikale Leisten am Garten-EG; taupegraue Dachziegel und bronzene Rahmen nach der Fotostudie.',
    appearance: { ...base, facade: '#c4b8a4', plasterProfile: 'fine', roof: '#6f6356', roofTrim: '#80705a', frame: '#80705a', entryDoor: '#a69479',
      composition: 'custom', woodTone: mutedSand, woodProfile: 'slats',
      timber: { surface: 'fresh', windows: 'none', areas: [
        woodArea('rk-next-s-eg', 'south', 'EG'),
      ] },
    },
  },
  {
    id: 'wuppertal', label: '05 · Wuppertal', source: 'https://www.schwoererhaus.de/haeuser/schwoerer-musterhaus-wuppertal/',
    note: 'Schiefergraues, horizontal gegliedertes Holz über hellem Putz. Rote Dachziegel, dunkle Rahmen und gedeckt grüne Haustür; keine Pergola.',
    appearance: { ...base, facade: '#f4f2eb', roof: terra, roofTrim: '#3b4243', entryDoor: '#536b5d',
      composition: 'upper', woodTone: tone('Schiefergrau'), woodProfile: 'e3-horizontal', timber: { surface: 'fresh', windows: 'none' },
    },
  },
  {
    id: 'erlangen', label: '06 · EG Erlangen', source: 'https://www.eg-holzhaus.de/hausprojekte/einfamilienhaus-in-erlangen/',
    note: 'Durchgehende horizontal gegliederte, graubraune Holzschalung. Anthrazitfarbene Fenster und rote Dachziegel.',
    appearance: { ...base, roof: terra, roofTrim: '#756f65',
      composition: 'timber', woodTone: warmGrey, woodProfile: 'e3-horizontal', timber: { surface: 'fresh', windows: 'none' },
    },
  },
  {
    id: 'abenberg', label: '07 · Abenberg', source: 'https://www.eg-holzhaus.de/hausprojekte/einfamilienhaus-abenberg-wassermungenau/',
    note: 'Puristische helle Putzfassade mit dunklen Öffnungen. Die bestehende Überdachung kann farblich angepasst werden. Eine echte zurückversetzte Eingangsnische bleibt eine separate Planungsidee.',
    appearance: { ...base, facade: '#f4f2eb', roof: terra, roofTrim: '#3b4243', entryDoor: '#b79a70',
      composition: 'plaster', woodTone: tone('Gekälkt'), woodProfile: 'boards', timber: { surface: 'fresh', windows: 'none' },
    },
  },
  {
    id: 'bucher-huettinger', label: '08 · BUCHER | HÜTTINGER', source: 'https://www.bh-architektur-innenarchitektur.de/architektur-innenarchitektur/architekt-holzhaus-oekologisch-forchheim-oberfranken-bayreuth.php',
    note: 'Feine vertikale, naturbelassene Holzschalung mit dunklen Laibungen. Die Satteldachform und die Fensterpositionen bleiben erhalten.',
    appearance: { ...base, roof: terra, roofTrim: charcoal, entryDoor: '#b79a70',
      composition: 'timber', woodTone: tone('Lärche natur'), woodProfile: 'slats', timber: { surface: 'fresh', windows: 'none' },
    },
  },
  {
    id: 'r6', label: '09 · R6 – Leben am Burgberg', source: 'https://www.weid-immobilien.de/immobilien/4734870',
    note: 'Warmer graubrauner Lärchenleistenmantel über cremeweißem, senkrecht gekämmtem Strukturputz. Graubraunes Dach, Bronze-Taupe-Rahmen und natürliche Holztür nach Fotostudie.',
    appearance: { ...base, facade: '#eae2d4', plasterProfile: 'comb-vertical', roof: '#75685e', roofTrim: '#80705a', frame: '#80705a', entryDoor: '#b99c76',
      composition: 'upper', woodTone: tone('R6 · Lärche warmgrau'), woodProfile: 'slats', timber: { surface: 'fresh', windows: 'none' },
    },
  },
]
export function facadeStudyById(id: string | null | undefined) {
  return facadeStudies.find(study => study.id === id)
}
export function facadeStudyAppearance(value: HouseAppearance): FacadeStudyAppearance {
  const { facade, roof, roofTrim, entryDoor, frame, composition, woodTone, woodProfile, timber, plasterProfile } = value
  return { facade, roof, roofTrim, entryDoor, frame, composition, woodTone, woodProfile, plasterProfile, timber: timber ? structuredClone(timber) : undefined }
}
export function facadeStudyId(appearance: HouseAppearance): string {
  const signature = (value: HouseAppearance | FacadeStudyAppearance) => {
    const { facade, roof, roofTrim, entryDoor, frame, composition, woodTone, woodProfile, timber, plasterProfile } = value
    return JSON.stringify([facade, roof, roofTrim, entryDoor, frame, composition, woodTone, woodProfile, plasterProfile ?? 'smooth', timber?.surface ?? 'fresh', timber?.windows ?? 'none', composition==='custom'&&timber?.recessLining===true, composition === 'custom' ? (timber?.areas ?? []).map(area => [area.id, area.face, area.floor, area.from, area.to, area.bottom, area.top, area.material, area.enabled !== false]) : []])
  }
  return facadeStudies.find(study => signature(study.appearance) === signature(appearance))?.id ?? ''
}
export function applyFacadeStudy(settings: SceneSettings, id: string | null | undefined): SceneSettings {
  const study = facadeStudyById(id)
  return study ? { ...settings, ...structuredClone(study.appearance) } : settings
}

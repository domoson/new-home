import { entryTylko } from './tylkoEntryChest'
import { boschCookit } from './boschCookit'
import { coffeeStationFurniture } from './coffeeStation'
import { tesoroCenterX, tesoroSize } from './tesoroLowboard'
import { samsungFrameSize } from './samsungFrame'
import type { Floor, FloorId, Furniture, Opening, Rect, Room, Wall } from './model'
import { standardDoor } from './model'
import { kitchenFurniture } from './kitchenLayout'
import { utilityEquipment } from './utilityPlan'
import { tylkoShelf } from './tylkoShelf'
import { familySofaD } from './livingSofaLayout'
import { cleaningNiche, cleaningNicheFurniture } from './cleaningNiche'
import { guestWcFit, guestWcLedge } from './guestWcPlanning'
import { frenchBalconyHeight } from './windowLayout'

const box = (xmin: number, zmin: number, xmax: number, zmax: number): Rect => ({
  x: xmin,
  z: zmin,
  width: xmax - xmin,
  depth: zmax - zmin,
})

const wallFromBounds = (
  id: string,
  xmin: number,
  zmin: number,
  xmax: number,
  zmax: number,
  axis: 'x' | 'z' = xmax - xmin >= zmax - zmin ? 'x' : 'z',
  openings: Opening[] = [],
  height?: number,
): Wall => ({
  id,
  axis,
  ...box(xmin, zmin, xmax, zmax),
  openings,
  ...(height !== undefined ? { height } : {}),
})

const interiorDoor = (
  id: string,
  wallOrigin: number,
  from: number,
  to: number,
  options: { hinge?: 'end'; swing?: 'reverse' } = {},
): Opening => ({
  id,
  kind: 'door',
  start: from - wallOrigin,
  width: to - from,
  sill: 0,
  height: standardDoor.height,
  frame: standardDoor.frame,
  ...options,
})

const itemFromBounds = (
  id: string,
  kind: Furniture['kind'],
  xmin: number,
  zmin: number,
  xmax: number,
  zmax: number,
  height: number,
  extra: Partial<Furniture> = {},
): Furniture => ({
  id,
  kind,
  ...box(xmin, zmin, xmax, zmax),
  height,
  ...extra,
})

const roomSpec = (
  id: string,
  name: string,
  parts: Rect[],
  spawn: [number, number],
  color: string,
  note: string,
  tileParts?: Rect[],
): Room => ({
  id,
  name,
  parts,
  spawn,
  color,
  note,
  ...(tileParts ? { tileParts } : {}),
})

// Plan-Flächenwerte laut E3 (Blätter 2–4): [Plan-Bodenfläche m², WoFlV-Wohnfläche m²]
export const e3PlanAreas: Record<'EG' | 'OG' | 'DG', Record<string, [number, number]>> = {
  EG: {
    wc: [3.181, 3.181],
    tech: [5.643, 0],
    entry: [8.919, 8.919],
    living: [42.27, 42.27],
  },
  OG: {
    tech: [6.706, 0],
    bath: [10.813, 10.813],
    // Der ehemalige Abstellraum und Flur werden in unserer Variante zur offenen Galerie.
    hall: [4.594 + 4.154, 4.594 + 4.154],
    bedroom: [14.663, 14.663],
    office: [14.31, 14.31],
  },
  DG: {
    'child-north': [18.041, 14.162],
    'child-south': [19.944, 16.066],
    hall: [2.437, 2.437],
  },
}

export const e3ReferenceAreas: Partial<Record<FloorId, Record<string, number>>> = {
  EG: { wc: 3.181, tech: 5.643, entry: 8.919, living: 42.27 },
  OG: { tech: 6.706, bath: 10.813, hall: 4.594 + 4.154, bedroom: 14.663, office: 14.31 },
  DG: { 'child-north': 18.041, 'child-south': 19.944, hall: 2.437 },
}

export const e3ReserveBath = box(.347, 1.615, 3.753, 3.646)

// E3.1, Blatt 2: Rohbauöffnung x=2,58..6,70 m. Die Teilungsachsen
// x≈3,67 und x≈4,77 m sind aus der Zeichnung abgenommen, nicht bemaßt.
// Zwei gekoppelte Elemente ohne Mauerpfeiler; IDs für den Fenstermodus beibehalten.
const egWestInner = .348

export function southTerraceOpenings(revision: 'E3.1' | 'legacy-E3' = 'E3.1'): [Opening, Opening] {
  const legacy = revision === 'legacy-E3'
  const fixedStart = legacy ? 2.48 : 2.58
  const doorStart = legacy ? 3.88 : 3.67
  const elementWidth = legacy ? 2.82 : 3.03
  return [
    {
      id: 'e06w-living-south', kind: 'window', start: fixedStart - egWestInner,
      width: legacy ? 1.10 : 1.09, sill: 0, height: 2.22,
      windowLayout: { columns: 1, fixed: true, fields: [{ fixed: true, hinge: 'start' }] },
    },
    {
      id: 'e06-terrace', kind: 'window', start: doorStart - egWestInner,
      width: elementWidth, sill: 0, height: 2.22,
      windowLayout: {
        columns: 2, split: (legacy ? .98 : 1.10) / elementWidth,
        fields: [{ fixed: false, hinge: 'start' }, { fixed: true, hinge: 'end' }],
      },
    },
  ]
}

function e3Shell(id: 'EG' | 'OG' | 'DG', side: 'east' | 'west'): Wall[] {
  const westInner = id === 'EG' ? egWestInner : .347
  const eastInner = 6.85
  const northInner = .347
  const southInner = 10.239

  const northOpenings: Opening[] = id === 'EG'
    ? [
      // E02: Gäste-WC 0.62 x 1.02, Band W
      {
        id: 'e02-wc',
        kind: 'window',
        start: .65 - westInner,
        width: .62,
        sill: 1.19,
        height: 1.02,
        windowLayout: { columns: 1, fields: [{ fixed: false, hinge: 'start' }] },
      },
      // E03: Hochliegendes Festfenster 1.22 × .52 m in der Osthälfte.
      // Gleiche Mittelachse wie O02 darüber und Sturzhöhe wie E02; darunter Stauraum und Sichtschutz.
      // Die Westhälfte bleibt im bisherigen Stand.
      {
        id: 'e03-hall-fixed',
        kind: 'window',
        start: (side === 'east' ? 4.535 : 4.235) - westInner,
        width: side === 'east' ? 1.22 : 1.82,
        sill: 1.69,
        height: .52,
        windowLayout: { columns: 1, fixed: true, fields: [{ fixed: true, hinge: 'start' }] },
      },
    ]
    : id === 'OG'
      ? [
        // O01: HWR/Technik 0.62 x 1.32, Band W
        {
          id: 'o01-hwr',
          kind: 'window',
          start: .65 - westInner,
          width: .62,
          sill: .89,
          height: 1.32,
          windowLayout: { columns: 1, fields: [{ fixed: false, hinge: 'start' }] },
        },
        // O02: Familienbad 1.82 x 1.32, Teilung x=5.075 (West 0.84 Flügel Band W, Ost 0.98 FIX)
        {
          id: 'o02-bath',
          kind: 'window',
          start: 4.235 - westInner,
          width: 1.82,
          sill: .89,
          height: 1.32,
          windowLayout: {
            columns: 2,
            split: side === 'east' ? .5 : (5.075 - 4.235) / 1.82,
            fields: [
              { fixed: false, hinge: 'start' },
              { fixed: true, hinge: 'end' },
            ],
          },
        },
      ]
      : []

  const eastOpenings: Opening[] = id === 'EG'
    ? [
      // E01: Haustür 1.12 x 2.19, Band S, öffnet nach W in die Diele, Lichtausschnitt im Blatt
      {
        id: 'entrance',
        kind: 'door',
        start: .5,
        width: 1.12,
        sill: 0,
        height: 2.19,
        frame: .05,
        hinge: 'end',
        swing: 'reverse',
      },
      // E04: Küche 2.12 x 1.02, Teilung y=4.36 (Nord 0.84 Flügel Band N, Süd 1.28 FIX)
      {
        id: 'e04-kitchen',
        kind: 'window',
        start: 3.52,
        width: 2.12,
        sill: 1.19,
        height: 1.02,
        windowLayout: {
          columns: 2,
          split: (4.36 - 3.52) / 2.12,
          fields: [
            { fixed: false, hinge: 'start' },
            { fixed: true, hinge: 'end' },
          ],
        },
      },
      // E05: Wohnen 1.82 x 2.22, bodennahe ungeteilte Festverglasung
      {
        id: 'e05-living-fixed',
        kind: 'window',
        start: 8.27,
        width: 1.82,
        sill: 0,
        height: 2.22,
        windowLayout: { columns: 1, fixed: true, fields: [{ fixed: true, hinge: 'start' }] },
      },
    ]
    : id === 'OG'
      ? [
        // Neue Galerie: tiefere Brüstung bündig oberhalb der Sitzbank,
        // Sturzhöhe wie die anderen OG-Fenster,
        // bündig mit dem darüberliegenden D01-Fenster. Eine einzige feste
        // Scheibe statt kleinteiliger Flügel/Unterlicht; kein Flügel über der Bank.
        // Absturzsichernde Verglasung und Lüftung mit EG klären. Nur Osthälfte.
        ...(side === 'east' ? [{
          id: 'o03a-gallery-east',
          kind: 'window' as const,
          start: 3.519,
          width: 1.219,
          sill: .50,
          height: 1.72,
          windowLayout: { columns: 1 as const, fixed: true, fields: [{ fixed: true, hinge: 'start' as const }] },
        }] : []),
        // O03: Büro/Gast 1.22 x 2.22, durchgehender Drehflügel Band S, Französischer Balkon aus Glas in der Laibung
        {
          id: 'o03-study-east',
          kind: 'window',
          start: side === 'east' ? 5.873 : 5.87,
          width: side === 'east' ? 1.219 : 1.22,
          sill: 0,
          height: 2.22,
          windowLayout: {
            columns: 1,
            frenchBalcony: frenchBalconyHeight,
            fields: [{ fixed: false, hinge: 'end' }],
          },
        },
      ]
      : [
        // D01: Kind 1 Giebelfenster 1.219 x 2.22, durchgehender Drehflügel Band N (schwenkt vom Schreibtisch weg), Französischer Balkon aus Glas
        {
          id: 'd01-child1-east',
          kind: 'window',
          start: 3.519,
          width: 1.219,
          sill: 0,
          height: 2.22,
          windowLayout: {
            columns: 1,
            frenchBalcony: frenchBalconyHeight,
            fields: [{ fixed: false, hinge: 'start' }],
          },
        },
        // D02: Kind 2 Giebelfenster 1.219 x 2.22, durchgehender Drehflügel Band N, Französischer Balkon aus Glas
        {
          id: 'd02-child2-east',
          kind: 'window',
          start: 5.873,
          width: 1.219,
          sill: 0,
          height: 2.22,
          windowLayout: {
            columns: 1,
            frenchBalcony: frenchBalconyHeight,
            fields: [{ fixed: false, hinge: 'start' }],
          },
        },
      ]

  const southOpenings: Opening[] = id === 'EG'
    ? southTerraceOpenings(side === 'east' ? 'E3.1' : 'legacy-E3')
    : id === 'OG'
      ? [
        // O04: Schlafen 1.22 x 2.22, durchgehender Drehflügel Band W, Französischer Balkon aus Glas in der Laibung
        {
          id: 'o04-sleep-south',
          kind: 'window',
          start: 1.5 - westInner,
          width: 1.22,
          sill: 0,
          height: 2.22,
          windowLayout: {
            columns: 1,
            frenchBalcony: frenchBalconyHeight,
            fields: [{ fixed: false, hinge: 'start' }],
          },
        },
        // O05: Osthälfte passend zu O04, gleiches schlankes bodentiefes Format,
        // Fensterachse bleibt bei x=5.79. Westhälfte bleibt im ursprünglichen E3-Stand.
        {
          id: 'o05-study-south',
          kind: 'window',
          start: (side === 'east' ? 5.18 : 4.88) - westInner,
          width: side === 'east' ? 1.22 : 1.82,
          sill: side === 'east' ? 0 : .89,
          height: side === 'east' ? 2.22 : 1.32,
          windowLayout: side === 'east' ? {
            columns: 1, frenchBalcony: frenchBalconyHeight,
            fields: [{ fixed: false, hinge: 'end' }],
          } : {
            columns: 2,
            split: (5.86 - 4.88) / 1.82,
            fields: [
              { fixed: true, hinge: 'start' },
              { fixed: false, hinge: 'end' },
            ],
          },
        },
      ]
      : []

  return [
    wallFromBounds('west', 0, 0, westInner, 10.59, 'z'),
    wallFromBounds('east', eastInner, 0, 7.2, 10.59, 'z', eastOpenings),
    wallFromBounds('north', westInner, 0, eastInner, northInner, 'x', northOpenings),
    wallFromBounds('south', westInner, southInner, eastInner, 10.59, 'x', southOpenings),
  ]
}

export function buildEgHolzhausE3Floor(id: 'EG' | 'OG' | 'DG', side: 'east' | 'west' = 'east'): Floor {
  const elevation = id === 'EG' ? 0 : id === 'OG' ? 3.03 : 6.03
  const walls = e3Shell(id, side)
  if (side === 'west') {
    return {
      id,
      name: id === 'EG' ? 'Erdgeschoss' : id === 'OG' ? 'Obergeschoss' : 'Dachgeschoss',
      elevation,
      height: 2.6,
      rooms: [],
      walls,
      furniture: [],
    }
  }

  if (id === 'EG') {
    const height = 2.6
    // Local planning variant: only the coffee bay is recessed. Preserve the
    // tech door, upper stair and the original upper wall above the new reveal.
    const techInner = 2.399, techOuter = 2.554, recess = .20
    const revealN = 3.665, revealS = 4.795, revealH = 2.30
    const revealOpening: Opening = { id: 'coffee-recess', kind: 'passage', start: revealN - 2.112, width: revealS - revealN, sill: 0, height: revealH }
    const wcEast = cleaningNiche.x - cleaningNiche.wcWall
    const nicheEast = cleaningNiche.x + cleaningNiche.width, nicheSouth = cleaningNiche.z + cleaningNiche.depth
    const nicheCheekEast = nicheEast + cleaningNiche.cheek
    const kitchenWall = wallFromBounds('eg_hall_kitchen', 3.653, 2.367, 6.85, 2.569, 'x')
    walls.push(
      wallFromBounds('eg_wc_e', wcEast, .347, cleaningNiche.x, cleaningNiche.wcSouth, 'z', [
        interiorDoor('wc', .347, ...cleaningNiche.wcDoor, { hinge: 'end' }),
      ]),
      wallFromBounds(guestWcLedge.id, .348, guestWcLedge.north, wcEast, guestWcLedge.face, 'x', [], guestWcLedge.height),
      wallFromBounds('eg_cleaning_cheek', nicheEast, cleaningNiche.z, nicheCheekEast, nicheSouth, 'z'),
      wallFromBounds('eg_wc_s', .348, 1.897, 2.554, 2.112, 'x'),
      wallFromBounds('eg_tech_e', 2.399, 2.112, 2.554, 4.861, 'z', [
        interiorDoor('tech', 2.112, 2.721, 3.606, { hinge: 'end', swing: 'reverse' }),
        revealOpening,
      ]),
      wallFromBounds('eg_coffee_niche_back', techInner - recess, revealN, techOuter - recess, revealS, 'z', [], revealH),
      wallFromBounds('eg_coffee_niche_n', techInner - recess, 3.606, techInner, revealN, 'x'),
      wallFromBounds('eg_coffee_niche_s', techInner - recess, revealS, techInner, 4.861, 'x'),
      wallFromBounds('eg_coffee_niche_head', techOuter - recess, revealN, techInner, revealS, 'z',
        [{ ...revealOpening, id: 'coffee-recess-head', start: 0 }]),
      wallFromBounds('eg_understair_w', .348, 4.861, 1.347, 5.016, 'x', [], 1.48),
      wallFromBounds('eg_understair_s', 1.347, 4.861, 2.554, 5.076, 'x'),
      kitchenWall,
      wallFromBounds('eg_stair_s', .348, 6.075, 3.346, 6.29, 'x'),
    )

    const entryParts = [
      box(nicheCheekEast, .347, 3.653, nicheSouth),
      box(cleaningNiche.x, .347, nicheEast, nicheSouth),
      box(cleaningNiche.x, nicheSouth, 3.653, cleaningNiche.wcSouth),
      box(2.554, cleaningNiche.wcSouth, 3.653, 2.05),
      box(3.653, .347, 6.85, 2.367),
    ]

    const rooms: Room[] = [
      roomSpec(
        'wc',
        'Gäste-WC',
        [box(.348, guestWcLedge.face, wcEast, cleaningNiche.wcSouth)],
        [1.02, 1.52],
        '#d8e8ea',
        'Gäste-WC B+ mit durchgehender Installationsvorwand wie in E3.1 (ca. 18 cm tief, Höhe 112 cm angenommen). Kompakt-WC 37 × 50 cm, Handwaschplatz 39 × 29 cm mit Eichenunterschrank und flachem Spiegelschrank. An der Südwand: 40 × 90 cm Handtuchheizkörper und 56 × 64 × 18 cm Eichen-Hängeschrank. Geräte und Anschluss sind Planungsannahmen. Die Tür öffnet in dieser Variante nach außen.',
      ),
      roomSpec(
        'tech',
        'Technik',
        [
          box(.348, 2.112, techInner, 3.606),
          box(.348, 3.606, techInner - recess, 4.861),
        ],
        [1.6, 3.15],
        '#dfe6e5',
        'EG-Technikraum (5,64 m² Zubehörfläche laut E3-Plan, ohne Keller) mit wandhängender Vitocal-Inneneinheit, 250-l-Trinkwasserspeicher, Hauswasserstation und Zählerplatz. Stromspeicher und Wechselrichter aus dem separaten PV-Musterangebot sind als Referenz ergänzt. Der 20-cm-Rücksprung der Kaffeestation und alle Gerätepositionen sind Planungsvarianten, keine Werkplanung.',
      ),
      roomSpec(
        'entry',
        'Diele / Flur',
        entryParts,
        [4.5, 1.2],
        '#e8e4d8',
        'Diele Variante B+ mit einflügeliger Haustür 112 × 219 cm im Osten und hochliegendem Festfenster 122 × 52 cm im Norden (Brüstungshöhe 169 cm; Sturz fluchtet mit WC-Fenster). Neben der Haustür hängt ein Ganzkörperspiegel. An der Küchenwand folgen eine schwebende Sitzbank mit Schuhauszügen, Eichenlamellen mit Haken und zwei deckenhohe Jackenschränke mit zusammen 1,45 m Breite. Neben dem Gäste-WC sitzt der 60 cm breite Putzschrank mit bodentiefer Wischroboter-Ausfahrt; die dunkelgraue Tylko-Kommode (86 × 123 × 40 cm) bleibt.',
        entryParts,
      ),
      roomSpec(
        'living',
        'Wohnen / Essen / Kochen',
        [
          box(2.554, 2.05, 3.653, 6.075),
          box(techOuter - recess, revealN, techOuter, revealS),
          box(3.653, 2.569, 6.85, 6.075),
          box(3.346, 6.075, 6.85, 6.29),
          box(.348, 6.29, 6.85, 10.239),
        ],
        [3.6, 7.2],
        '#eee8cf',
        'Offener Koch-, Ess- und Wohnbereich (42,27 m² laut E3-Plan). Fünf deckenhohe Hochschränke, Spülenzeile am Küchenfenster (212 × 102 cm, Drehflügel + Festfeld) und Kochhalbinsel (240 × 100 cm) mit zwei Hockern in der Sitznische. Bodennahe Festverglasung 182 × 222 cm im Osten sowie bodentiefe Terrassenfront in E3.1 mit 412 × 222 cm Rohbaumaß (zwei Festfelder, mittig ein nach innen öffnender Drehflügel) zur 15 m² Holzterrasse.',
      ),
    ]

    const wardrobeX = kitchenWall.x + .007, back = kitchenWall.z
    const extraX = wardrobeX + .95, benchX = extraX + .50, benchEnd = benchX + .84
    const seat = .46, benchBottom = .12, overhead = 2.02
    const furniture: Furniture[] = [
      itemFromBounds('entry-wardrobe', 'cabinet', wardrobeX, back - .60, extraX, back, height, { front: 'north' }),
      itemFromBounds('entry-wardrobe-extra', 'cabinet', extraX, back - .60, benchX, back, height, { front: 'north' }),
      itemFromBounds('entry-shoe-bench', 'bench', benchX, back - .46, benchEnd, back, seat - benchBottom, { bottom: benchBottom, front: 'north' }),
      itemFromBounds('entry-hook-panel', 'coat-rack', benchX, back - .105, benchEnd, back, overhead - seat, { bottom: seat, front: 'north' }),
      itemFromBounds('entry-overhead', 'cabinet', benchX, back - .30, benchEnd, back, height - overhead, { bottom: overhead, front: 'north' }),
      itemFromBounds('entry-mirror', 'mirror', kitchenWall.x + kitchenWall.width - .028, back - .685, kitchenWall.x + kitchenWall.width, back - .065, 1.84, { bottom: .22, front: 'west' }),
      { ...entryTylko },
      { ...cleaningNicheFurniture },
      // Küchenmaschine am Wandende der Halbinsel unter dem Festfeld, nicht vor dem Drehflügel.
      ...kitchenFurniture(height, 6.84, 2.581, 5.10, kitchenWall).filter(item => item.id !== 'espresso' && item.id !== 'cookit'),
      boschCookit(6.84, 5.10),
      // Outside the tech room, between the south door jamb and the stair partition.
      ...coffeeStationFurniture(techOuter - recess, 3.70),
      // Essplatz 180 x 90 cm längs N/S mit je 3 Stühlen West/Ost (14 cm Stuhlabstand zur Platte)
      itemFromBounds('dining', 'table', 5.05, 7.29, 5.95, 9.09, .75),
      ...[7.42, 7.975, 8.53].map((zPos, index) =>
        itemFromBounds(`dining-chair-w-${index}`, 'chair', 4.48, zPos, 4.91, zPos + .43, .8, { angle: -Math.PI / 2 }),
      ),
      ...[7.42, 7.975, 8.53].map((zPos, index) =>
        itemFromBounds(`dining-chair-e-${index}`, 'chair', 6.09, zPos, 6.52, zPos + .43, .8, { angle: Math.PI / 2 }),
      ),
      // Tylko bleibt unverändert. Die offene Recamiere sitzt zur Essplatzseite.
      { ...tylkoShelf },
      ...familySofaD.map(item => ({ ...item })),
      // TV-Bank bleibt vollständig vor der geschlossenen Südwand, nicht vor dem Festfeld.
      { id: 'tv-lowboard', kind: 'cabinet', cabinetModel: 'tesoro-6-oak', x: tesoroCenterX - tesoroSize.width / 2,
        z: 10.229 - tesoroSize.depth, ...tesoroSize, front: 'north' },
      { id: 'tv', kind: 'tv', tvModel: 'samsung-frame-55-2025', x: tesoroCenterX - samsungFrameSize.width / 2,
        z: 10.239 - .004 - samsungFrameSize.depth, ...samsungFrameSize, bottom: .88, front: 'north' },
      // Pflanze Südost-Eck
      itemFromBounds('living-plant', 'plant', 6.05, 9.24, 6.79, 9.98, 1.35),
      // Gäste-WC Ausstattung
      ...Object.values(guestWcFit).map(item => ({ ...item })),
      ...utilityEquipment('EG'),
    ]

    return { id, name: 'Erdgeschoss', elevation, height, rooms, walls, furniture }
  }

  if (id === 'OG') {
    walls.push(
      wallFromBounds('og_tech_e', 2.379, .347, 2.534, 3.646, 'z', [
        interiorDoor('tech', .347, 2.661, 3.546, { hinge: 'end', swing: 'reverse' }),
      ]),
      wallFromBounds('og_stair_n', .347, 3.646, 2.534, 3.861, 'x'),
      wallFromBounds('og_bath_entry', 2.534, 2.382, 3.788, 2.537, 'x', [
        interiorDoor('bath', 2.534, 2.634, 3.518),
      ]),
      // Ehemalige Abstellraumwand zwischen den beiden Querwänden entfällt
      // vollständig: 1,50 m lichte Öffnung bis zur Decke, keine Zarge/Sturz.
      wallFromBounds('og_hall_e_north', 3.633, 2.537, 3.788, 3.336, 'z'),
      wallFromBounds('og_hall_e_south', 3.633, 4.836, 3.788, 6.075, 'z', [
        interiorDoor('office', 4.836, 5.091, 5.975),
      ]),
      wallFromBounds('og_bath_store', 3.788, 3.181, 6.85, 3.336, 'x'),
      wallFromBounds('og_store_study', 3.788, 4.836, 6.85, 4.991, 'x'),
      wallFromBounds('og_sleep_n', .347, 6.075, 4.213, 6.29, 'x', [
        interiorDoor('bedroom', .347, 2.424, 3.308, { hinge: 'end', swing: 'reverse' }),
      ]),
      wallFromBounds('og_sleep_e', 4.058, 6.29, 4.213, 10.239, 'z'),
      wallFromBounds('og_bath_shower_partition', 5.59, 2.12, 5.74, 3.181, 'z', [], 2.2),
      wallFromBounds('og_bath_privacy', 5.74, 1.12, 6.85, 1.27, 'x', [], 1.35),
      wallFromBounds('og_stair_mid', 1.347, 4.861, 2.534, 5.076, 'x'),
    )

    const rooms: Room[] = [
      roomSpec(
        'tech',
        'Technik / HWR',
        [box(.347, .347, 2.379, 3.646)],
        [1.35, 2.25],
        '#dfe6e5',
        'Kombinierter Technik- und Hauswirtschaftsraum im Nordwesten (6,71 m² Zubehörfläche laut E3-Plan) mit nebeneinander stehender Waschmaschine und Trockner, wandhängender Vitoair und Nordfenster 62 × 132 cm. Die Lüftung ist im Angebot optional; das DG ist bisher nicht beschrieben.',
      ),
      roomSpec(
        'bath',
        'Familienbad',
        [
          box(2.534, .347, 3.788, 2.382),
          box(3.788, .347, 5.59, 3.181),
          box(5.59, .347, 5.74, 2.12),
          box(5.74, .347, 6.85, 1.12),
          box(5.74, 1.27, 6.85, 3.181),
        ],
        [4.55, 1.65],
        '#d8e8ea',
        'Großes Familienbad (10,81 m² laut E3-Plan) mit 1,70 m Waschtisch im Norden, Badewanne 180 × 80 cm, abgetrennter bodengleicher Dusche im Südosten, WC-Nische hinter halbhoher Sichtschutzwand und symmetrisch zweigeteiltem Nordfenster 182 × 132 cm.',
      ),
      roomSpec(
        'hall',
        'Flur / Galerie',
        [
          box(2.274, 3.861, 2.534, 4.861),
          box(2.274, 5.076, 2.534, 6.075),
          box(2.534, 2.537, 3.633, 6.075),
          box(3.633, 3.336, 6.85, 4.836),
        ],
        [4.76, 4.17],
        '#eeeee8',
        'Offene Tageslichtgalerie statt Abstellraum: die 1,50 m breite ehemalige Türwand entfällt komplett. Ostfenster 122 × 172 cm mit Brüstung 50 cm als durchgehender Festverglasung ohne Sprossen (Absturzsicherung und Lüftung prüfen), geschlossenes Schrankband Nord (39 cm tief), flaches Sideboard Süd und niedriger Stauraum unter dem Fenster. Fußboden und Treppenöffnung bleiben unverändert.',
      ),
      roomSpec(
        'bedroom',
        'Schlafen',
        [box(.347, 6.29, 4.058, 10.239)],
        [2.65, 8.2],
        '#e7ecd9',
        'Elternschlafzimmer im Südwesten (14,66 m² laut E3-Plan) mit Doppelbett an der Kommunwand, durchgehendem 3,95 m Kleiderschrank an der Ostwand und bodentiefer Fenstertür 122 × 222 cm als durchgehender Drehflügel mit Französischem Balkon aus Glas (OK 100 cm).',
      ),
      roomSpec(
        'office',
        'Büro / Gast',
        [
          box(3.788, 4.991, 6.85, 6.075),
          box(4.213, 6.075, 6.85, 10.239),
        ],
        [5.3, 6.7],
        '#e7ecd9',
        'Großes Arbeits- und Gästezimmer im Südosten (14,31 m² laut E3-Plan) mit Schreibtisch neben der bodentiefen Ostfenstertür 122 × 222 cm (durchgehender Drehflügel, Französischer Balkon aus Glas), identischer bodentiefer Fenstertür 122 × 222 cm im Süden mit französischem Glasbalkon (Fassadenstudie), Gästeschlafsofa und Sideboard.',
      ),
    ]

    const furniture: Furniture[] = [
      // Schlafen: Doppelbett Kopf West + 2 Nachttische + Schrankwand Ost
      itemFromBounds('parents-bed', 'bed', .36, 7.28, 2.34, 9.08, .52, { angle: -Math.PI / 2 }),
      itemFromBounds('nightstand-n', 'cabinet', .36, 6.76, .82, 7.22, .48, { front: 'east' }),
      itemFromBounds('nightstand-s', 'cabinet', .36, 9.14, .82, 9.6, .48, { front: 'east' }),
      itemFromBounds('sleep-wardrobe', 'cabinet', 3.458, 6.3, 4.048, 10.229, 2.25, { front: 'west' }),
      // Büro / Gast (inkl. Westwand-Schrank, Pflanze und TV gemäß Blatt 3)
      itemFromBounds('study-storage', 'cabinet', 5.451, 5.001, 6.84, 5.39, 2.15, { front: 'south' }),
      itemFromBounds('study-west-cabinet', 'cabinet', 4.223, 6.3, 4.623, 7.9, 2.15, { front: 'east' }),
      // Schreibtisch südlich neben der Fenstertür O03, damit der bodentiefe Drehflügel frei aufschwenkt; Pflanze in der Nordecke vor dem Schrank
      itemFromBounds('study-desk', 'desk', 6.05, 7.1, 6.84, 8.43, .75, { angle: -Math.PI / 2 }),
      itemFromBounds('study-chair', 'chair', 5.48, 7.525, 5.96, 8.005, .82, { angle: -Math.PI / 2 }),
      itemFromBounds('study-plant', 'plant', 6.36, 5.4, 6.8, 5.84, 1.25),
      itemFromBounds('guest-sofa', 'sofa', 4.284, 8.269, 4.934, 9.968, .8, { angle: -Math.PI / 2 }),
      itemFromBounds('study-sideboard', 'cabinet', 6.48, 8.459, 6.84, 9.669, .55, { front: 'west' }),
      itemFromBounds('study-tv', 'tv', 6.62, 8.66, 6.7, 9.46, 1.35, { angle: Math.PI }),
      // Galerie: flache Einbauten parallel zur Blickachse; kein Hochschrank vor
      // dem Ostfenster. Zwischen den Seitenmöbeln bleiben exakt 90 cm frei.
      itemFromBounds('gallery-cabinet-n', 'cabinet', 3.80, 3.346, 6.20, 3.736, 2.35, { front: 'south', color: '#e5e3d8' }),
      itemFromBounds('gallery-sideboard-s', 'cabinet', 4.15, 4.636, 5.95, 4.826, .72, { front: 'north', color: '#d3bb94' }),
      itemFromBounds('gallery-window-seat', 'cabinet', 6.42, 3.456, 6.84, 4.716, .48, { front: 'west', color: '#d3bb94' }),
      // Familienbad
      itemFromBounds('bath-vanity', 'sink', 2.55, .36, 4.233, .81, .85, { concealedFittings: true }),
      itemFromBounds('bath-tub', 'bath', 3.798, 2.382, 5.58, 3.171, .6),
      itemFromBounds('bath-shower', 'shower', 5.75, 2.13, 6.84, 3.17, .01, { angle: Math.PI, concealedFittings: true }),
      itemFromBounds('bath-wc', 'wc', 6.175, .611, 6.84, .971, .43, { angle: Math.PI / 2, concealedFittings: true }),
      ...utilityEquipment('OG'),
      itemFromBounds('hwr-cabinet', 'cabinet', .36, 2.15, .947, 2.75, 1.95, { front: 'east' }),
      // Das Bügelbrett lässt sich an der linken Wand verstauen; Gang vor den Geräten bleibt frei.
      itemFromBounds('ironing-board-folded', 'machine', .36, .86, .465, 1.27, 1.39, { bottom: .10 }),
    ]

    return { id, name: 'Obergeschoss', elevation, height: 2.6, rooms, walls, furniture }
  }

  // DG (Blatt 4)
  walls.push(
    wallFromBounds('knee-north', .347, 1.46, 6.85, 1.615, 'x'),
    wallFromBounds('knee-south', .347, 8.97, 6.85, 9.125, 'x'),
    wallFromBounds('dg_stair_n', .347, 3.646, 3.908, 3.861, 'x'),
    wallFromBounds('dg_hall_to_n', 3.753, 3.861, 3.908, 5.285, 'z', [
      interiorDoor('child-north', 3.861, 3.961, 4.846, { hinge: 'end' }),
    ]),
    wallFromBounds('dg_child_separator', 3.908, 5.285, 6.85, 5.44, 'x'),
    wallFromBounds('dg_hall_to_s_e', 3.753, 5.285, 3.908, 6.29, 'z'),
    wallFromBounds('dg_stair_and_hall_s', .347, 6.075, 3.753, 6.29, 'x', [
      interiorDoor('child-south', .347, 2.748, 3.633, { swing: 'reverse' }),
    ]),
    wallFromBounds('dg_stair_mid', 1.347, 4.861, 2.653, 5.075, 'x', [], 1),
    wallFromBounds('dg_stair_return', 2.499, 5.075, 2.653, 6.075, 'z', [], 1),
  )

  const rooms: Room[] = [
    roomSpec(
      'child-north',
      'Kind 1 (Nord)',
      [
        box(.347, 1.615, 3.908, 3.646),
        box(3.908, 1.615, 6.85, 5.285),
      ],
      [4.75, 3.45],
      '#e7ecd9',
      'Nördliches Kinderzimmer im Dachgeschoss (18,04 m² Bodenfläche, 14,16 m² Wohnfläche nach WoFlV laut E3-Plan) mit bodentiefer Ostgiebel-Fenstertür 122 × 222 cm (durchgehender Drehflügel, Französischer Balkon aus Glas) und großem Dachflächenfenster 94 × 140 cm. Im Nordwesten über dem OG-HWR ist optional ein späteres Reserve-Bad gestrichelt vorgesehen.',
    ),
    roomSpec(
      'hall',
      'Flur DG',
      [
        box(2.534, 3.861, 2.653, 4.861),
        box(2.653, 3.861, 3.753, 6.075),
      ],
      [3.2, 4.95],
      '#eeeee8',
      'Heller Dachgeschoss-Flur (2,44 m² laut E3-Plan) am Austritt der Treppe mit direktem Zugang zu beiden Kinderzimmern.',
    ),
    roomSpec(
      'child-south',
      'Kind 2 (Süd)',
      [
        box(.347, 6.29, 3.908, 8.97),
        box(3.908, 5.44, 6.85, 8.97),
      ],
      [3.15, 7.35],
      '#e7ecd9',
      'Südliches Kinderzimmer im Dachgeschoss (19,94 m² Bodenfläche, 16,07 m² Wohnfläche nach WoFlV laut E3-Plan) mit bodentiefer Ostgiebel-Fenstertür 122 × 222 cm (durchgehender Drehflügel, Französischer Balkon aus Glas) und Dachflächenfenster 94 × 140 cm.',
    ),
  ]

  const furniture: Furniture[] = [
    // Kind 1 (Nord)
    itemFromBounds('child1-bed', 'bed', 5.08, 1.71, 6.84, 2.61, .52, { angle: Math.PI / 2 }),
    itemFromBounds('child1-nightstand', 'cabinet', 6.4, 2.62, 6.84, 3.04, .48, { front: 'west' }),
    // Schreibtisch 60 cm tief an der Südwand und Stuhl am Westende: der Drehflügel D01 (Band N) schwenkt frei bis 90°
    itemFromBounds('child1-desk', 'desk', 5.25, 4.675, 6.84, 5.275, .75, { angle: Math.PI }),
    itemFromBounds('child1-chair', 'chair', 5.3, 4.08, 5.78, 4.56, .82),
    itemFromBounds('child1-wardrobe', 'cabinet', .36, 2.82, .91, 3.62, 1.52, { front: 'east', legHeight: .14 }),
    // Kind 2 (Süd)
    itemFromBounds('child2-bed', 'bed', 4.85, 8.03, 6.84, 8.93, .52, { angle: Math.PI / 2 }),
    itemFromBounds('child2-nightstand', 'cabinet', 6.4, 7.57, 6.84, 7.99, .48, { front: 'west' }),
    itemFromBounds('child2-desk', 'desk', 3.92, 5.45, 5.507, 6.24, .75),
    itemFromBounds('child2-chair', 'chair', 4.46, 6.32, 4.94, 6.8, .82, { angle: Math.PI }),
    itemFromBounds('child2-plant', 'plant', 6.38, 5.45, 6.82, 5.89, 1.25),
    itemFromBounds('child2-wardrobe', 'cabinet', .36, 6.37, .91, 7.37, 1.60, { front: 'east', legHeight: .14 }),
  ]

  return { id, name: 'Dachgeschoss', elevation, height: 2.6, rooms, walls, furniture }
}

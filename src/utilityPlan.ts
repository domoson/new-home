import type { FloorId, Furniture } from './model'

export const utilitySources = {
  pvBattery: 'https://www.fronius.com/de/solarenergie/solarloesungen/stromspeicher/reserva',
  pvInverter: 'https://www.fronius.com/de/help-center/solar-energie/products/solarwechselrichter/gen24/symo-gen24-plus/fronius-symo-gen24-6-0-plus',
  vitocal: 'https://www.viessmann.de/content/dam/public-brands/master/products/heat-pump/vitocal-250-a/DB-6195458-vitocal-250-a.pdf',
  vitocell: 'https://www.viessmann.de/content/dam/public-brands/master/products/water-heater/vitocell-100-v-w/DB-6191575-vitocell-100-v.pdf/_jcr_content/renditions/original./DB-6191575-vitocell-100-v.pdf#page=5',
  vitoair: 'https://www.viessmann.de/de/produkte/luft/vitoair-ct.html',
  bwt: 'https://www.bwt.com/de/-/media/sharepointpdfs/productdocuments_pdocumentsdt/1-534115_pdb_bolero_hws_de-en.pdf?rev=cff763c629fc4045ba55a4d2c41dde8f#page=2',
  washer: 'https://www.miele.de/product/12703560/w1-waschmaschine-frontlader-wsa123-wcs-8kg-active',
  dryer: 'https://www.miele.de/product/12703900/t1-warmepumpentrockner-tsc643wp-8kg',
  cabinet: 'https://hager.com/de/katalog/produkt/zb331x25-ks-universz-2zp-3p-h-1100mm-3-f',
  vessel: 'https://reflex-winkelmann.com/de/produkte/7208501',
} as const

export const outdoorVitocal = { width: 1.144, depth: .600, height: .841 } as const
const statusLabels = {
  quoted: 'Modell im Angebot',
  optional: 'Option im Angebot',
  refIncluded: 'Leistung im Angebot · Gerätegröße als Referenz',
  pvExample: 'PV-Musterangebot · Modell und Montageort nicht freigegeben',
  example: 'Einrichtungsbeispiel · kein Gerät im Angebot',
} as const

type OfferedEquipment = Furniture & { title: string; tag: string; status: keyof typeof statusLabels; deviceSize: string; notes: string; source?: string }
const device = (id: string, title: string, tag: string, status: OfferedEquipment['status'], [x, z, width, depth, height, bottom]: [number, number, number, number, number, number], deviceSize: string, notes: string, source?: string): OfferedEquipment =>
  ({ id, kind: 'machine', x, z, width, depth, height, bottom, title, tag, status, deviceSize, notes, source })

// E3.1 positions are planning suggestions. Local x/z bounds are projections of the
// manufacturer envelopes (front-facing east or west rotates B/T in plan).
const equipment = {
  EG: [
    device('vitocal-indoor', 'Viessmann Vitocal 250-A · Inneneinheit IDU-A', 'WP', 'quoted', [.350, 2.254, .360, .450, .920, .880],
      '45 × 36 × 92 cm', 'Pos. 21.1.1–2. Aufputz, links an der Kommunwand. 450-mm-Ausführung gemäß Angebot.', utilitySources.vitocal),
    device('vitocell-tank', 'Viessmann Vitocell 100-V CVWC · 250 l', 'WW', 'quoted', [.396, 2.813, .668, .714, 1.430, .070],
      'Ø 66,8 cm · 71,4 cm inkl. Anschlüsse · H 143 cm', 'Pos. 21.1.11. Stehender Trinkwarmwasserspeicher, kein separater Heizpuffer. Im Modell auf einem 7-cm-Podest; Lage nicht festgelegt.', utilitySources.vitocell),
    device('water-meter', 'BWT Bolero HWS DN 25 · Hauswasserstation', 'HWS', 'quoted', [.350, 3.587, .165, .184, .350, .875],
      '18,4 cm Einbaulänge · H 35 cm', 'Pos. 23.3.1. Filter und Druckminderer. Einbautiefe im Modell angenähert; Zähler und Bügel sind davon getrennt.', utilitySources.bwt),
    device('expansion-vessel', 'Heizungs-Ausdehnungsgefäß · 35 l', 'MAG', 'refIncluded', [.365, 4.020, .376, .376, .466, 0],
      'Ø 37,6 cm · H 46,6 cm', 'Pos. 21.1.15. Referenz: stehendes Reflex N 35; konkretes Modell und Montageart im Angebot offen.', utilitySources.vessel),
    // E3.1 shows both symbols under the stair. Positions are illustrative,
    // not approved clearances; the separate PV sample is not base house scope.
    device('pv-reserva', 'Fronius Reserva 6.3 · Stromspeicher', 'PV', 'pvExample', [1.108, 4.625, .780, .176, .860, 0],
      '78 × 17,6 × 86 cm (B × T × H)', 'Zwei Module im PV-Musterangebot. Aufstellung unter der Treppe nur als Platzhalter; Zugänglichkeit, Untergrund, Randabstände und Alternativstandort prüfen.', utilitySources.pvBattery),
    device('pv-symo', 'Fronius Symo GEN24 6.0 Plus · Wechselrichter', 'WR', 'pvExample', [1.450, 4.662, .529, .180, .595, 1.160],
      '52,9 × 18 × 59,5 cm (B × T × H)', 'Wandmontage über dem Referenzspeicher nur schematisch; Luft- und Serviceabstände sind nicht nachgewiesen.', utilitySources.pvInverter),
    device('meter-cabinet', 'Zählerschrank · Haushalt, Wärmepumpe, Reserve', 'Z', 'refIncluded', [1.476, 2.114, .800, .205, 1.100, .840],
      '80 × 20,5 × 110 cm', 'Pos. 20.14.2–4. Hager univers Z dient nur als Größenbeispiel; Feldaufteilung und Montagehöhe nicht freigegeben.', utilitySources.cabinet),
  ],
  OG: [
    device('washer', 'Waschmaschine · Frontlader', 'WM', 'example', [1.686, .405, .643, .596, .850, 0],
      '59,6 × 64,3 × 85 cm', 'Pos. 24.8 enthält den Anschluss, nicht die Maschine. Referenzmaß Miele W1; Front zum Gang.', utilitySources.washer),
    device('dryer', 'Wärmepumpentrockner · Frontlader', 'TR', 'example', [1.686, 1.036, .643, .596, .850, 0],
      '59,6 × 64,3 × 85 cm', 'Referenzmaß Miele T1; neben der Waschmaschine, nicht gestapelt. Kein Fabrikat im Hausangebot.', utilitySources.dryer),
    device('kwl-unit', 'Viessmann Vitoair CT 300 SMA', 'KWL', 'optional', [.350, 2.805, .599, .837, .777, 1.020],
      '83,7 × 59,9 × 77,7 cm', 'Pos. 21.3/21.4. Wandgerät ohne Sockel, mit modellierten DN-160-Anschlüssen. Enthalpietauscher optional; Angebotstext nur EG/OG. Leitungsführung sowie DG-Belüftung noch klären.', utilitySources.vitoair),
  ],
} satisfies Partial<Record<FloorId, OfferedEquipment[]>>

export function utilityEquipment(floor: FloorId): OfferedEquipment[] {
  return floor === 'EG' || floor === 'OG' ? equipment[floor] : []
}
export function equipmentDetails(id: string) {
  return [...equipment.EG, ...equipment.OG].find(device => device.id === id)
}
export const equipmentStatus = (item: OfferedEquipment) => statusLabels[item.status]

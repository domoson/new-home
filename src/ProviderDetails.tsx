import { construction, e3DatumOffset, elevations, floorIds, house, houseEnvelope, makeFloor, ridgeElevations, roofOuterElevation, roomArea } from './model'
import { e3PlanAreas } from './egHolzhausE3'
import { openingLabels } from './openingDimensions'
import { ceilingFinishes, ceilingForFloor, isTimberCeiling, timberCeilingLevels } from './interiorCeiling'
import './provider-details.css'

const number = (value: number) => value.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
export default function ProviderDetails({ settings }: { settings: import('./context').SceneSettings }) {
  const activeFloor = (id: Parameters<typeof makeFloor>[0]) => makeFloor(id,'east',settings.windows,settings.entryRecess,settings.bathPlan)
  const envelope = houseEnvelope()
  const totals = floorIds.flatMap(id => activeFloor(id).rooms.map(room => roomArea(room, id))).reduce((sum, room) => ({ floor: sum.floor + room.floor, living: sum.living + room.living }), { floor: 0, living: 0 })
  return <>
    <h3>EG-Holzbau · Entwurf E3 vom 11.12.2026 (P26-0524)</h3>
    <p>Weiterentwicklung der östlichen Doppelhaushälfte auf Basis des Entwurfs E3 (EG + OG + DG auf Bodenplatte, <strong>ohne Keller</strong>). Gebäudeaußenmaß durchgehend {number(envelope.width)} × {number(envelope.depth)} m (Außenwände und westliche Kommunwand je ca. 35 cm, Regel-Innenwände 15,5 cm, Treppenkernwände 21,5 cm; keine Öffnungen in der Kommunwand).</p>
    <p>Höhenentwicklung nach E3 (bezogen auf OK RFB EG ±0,00 m): Gelände Ost −0,15 m, FFB EG +{number(elevations.EG + e3DatumOffset)} m (Terrasse +0,18 m), RFB OG +3,00 m / FFB OG +{number(elevations.OG + e3DatumOffset)} m, RFB DG +6,00 m / FFB DG +{number(elevations.DG + e3DatumOffset)} m, Traufkante Dachoberkante +{number(roofOuterElevation(0) + e3DatumOffset)} m, First +{number(ridgeElevations.outside + e3DatumOffset)} m ({number(ridgeElevations.outside - construction.terrain)} m über gezeigtem Gelände). Satteldach {house.pitch}° (Kniestockbezug 0,50 m ab OK RFB DG bis UK Sparren innen; lichte Raumhöhen 2,60 m als Vorschau-Modellannahme bis zum Vorliegen eines Schnitts).</p>
    <p>Innendecken: {(['EG','OG'] as const).map(floor=>{
      const finish=ceilingForFloor(floor,settings.interiorCeiling,settings.interiorCeilingOG)
      const levels=isTimberCeiling(finish)?timberCeilingLevels(floor):undefined
      return <span key={floor}>{floor} {ceilingFinishes.find(f=>f.id===finish)!.label}{levels && <> (UK Balken {number(levels.beamBottom-elevations[floor])} m, im Feld {number(levels.bay-elevations[floor])} m)</>}; </span>
    })}DG offen bis unter die weiß verkleideten Dachschrägen. Deckenaufbau und tatsächliche lichte Höhe mit Holzbauplaner abstimmen.</p>
    <p>DG · E3.1, Blatt 4 und Ostansicht: 50 cm vom Rohfußboden bis UK Sparren innen, abzüglich 19 cm Fußbodenaufbau. Damit bleiben 31 cm bis UK Sparren bzw. rund 29 cm bis zur im Modell angenommenen Dachbekleidung. Die Drempel-Schalter zeigen nur die vorgestellten Abseitenwände an oder aus; Dach, Fassade und Flächenangaben bleiben auf Planstand.</p>
    {settings.bathPlan && <p>Die Familienentwürfe kombinieren neue Fensterachsen und zwei wählbare Badgrundrisse. Die Trennwand der Kinderzimmer rückt 32,5 cm nach Süden. Im Nordwesten: zwei Dachflächenfenster je 94 × 140 cm (12 cm Zwischenraum) mit 206 × 80 cm Schreibtisch darunter, PV-Raster entsprechend verschoben. Dachwechsel und Kombi-Eindeckrahmen sind zu prüfen. Die Tragfunktion der Wand, die Absturzsicherung am Fensterplatz und die Leitungsführung im Bad sind noch zu prüfen.</p>}
    <p>Die Außenfarben sind individuell wählbar. Im dänischen Standard liegt die vertikale Lärchenschalung im EG, darüber heller Mineralputz. Der Doppelcarport misst 5,20 × 5,50 m.</p>
    <p>Treppe über alle Geschosse: zwei asymmetrische halbgewendelte 16-stufige U-Läufe ohne Podest (Süden nach Westen ansteigend, Norden nach Osten austretend; OG-Antritt einen Auftritt weiter westlich, DG-Austritt einen Auftritt weiter östlich). Unter dem nördlichen EG-Lauf liegt der hintere Teil des Technikraums (reduzierte lichte Höhe über Vitocal-Inneneinheit beachten).</p>
    <h3>Aktiver Entwurf · Fenster und Türen</h3>
    <table className="area-comparison"><thead><tr><th>Element</th><th>B × H</th><th>Ausführung / BRH</th></tr></thead><tbody>{floorIds.flatMap(id => openingLabels(activeFloor(id)).map(label => <tr key={`${id}-${label.id}`}><th>{id} · {label.title} ({label.side === 'north' ? 'Nord' : label.side === 'south' ? 'Süd' : 'Ost'})</th><td>{label.size}</td><td>{label.execution.join('; ')}</td></tr>))}</tbody></table>
    <h3>Flächenabgleich (Modell vs. E3-Plan)</h3>
    <p>Modell gesamt (EG–DG): <strong>{number(totals.floor)} m²</strong> Bodenfläche (E3-Plan: 155,68 m²) · <strong>{number(totals.living)} m²</strong> Wohnfläche nach WoFlV (E3-Plan: 135,57 m² Wohnfläche + 12,35 m² Zubehörfläche = 147,92 m²).</p>
    <table className="area-comparison"><thead><tr><th>Raum</th><th>Boden Modell / E3</th><th>WoFlV Modell / E3</th></tr></thead><tbody>{(['EG', 'OG', 'DG'] as const).flatMap(id => activeFloor(id).rooms.map(room => { const actual = roomArea(room, id), plan = e3PlanAreas[id][room.id]; return <tr key={`${id}-${room.id}`}><th>{id} · {room.name}</th><td>{number(actual.floor)} / {plan ? number(plan[0]) : '-'}</td><td>{number(actual.living)} / {plan ? (plan[1] > 0 ? number(plan[1]) : 'Zubehör') : '-'}</td></tr> }))}</tbody><tfoot>{(['EG', 'OG', 'DG'] as const).map(id => { const actual = activeFloor(id).rooms.map(room => roomArea(room, id)), plan = Object.values(e3PlanAreas[id]); return <tr key={id}><th>Summe {id}</th><td>{number(actual.reduce((sum, room) => sum + room.floor, 0))} / {number(plan.reduce((sum, value) => sum + value[0], 0))}</td><td>{number(actual.reduce((sum, room) => sum + room.living, 0))} / {number(plan.reduce((sum, value) => sum + value[1], 0))}</td></tr> })}</tfoot></table>
    <p>Hinweis: Deckenunterkanten, Dachinnenaufbau, Fundamentdetails, Brüstungshöhen und Geländer sind im Entwurf E3 nicht bemaßt und im 3D-Modell als „Modellannahme“ dargestellt; keine Werk- oder Ausführungsplanung.</p>
  </>
}
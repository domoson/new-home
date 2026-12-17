import { useId } from 'react'
import { gardenAreas, gardenAreaTotal, gardenObstacles, squareMetres } from './gardenAreas'
import type { GardenPoint } from './gardenAreas'
import './gardenAreas.css'

export type GardenDisplay = 'gross' | 'net'
const colours = ['#2b7856', '#356f9e', '#796991']
const points = (polygon: GardenPoint[]) => polygon.map(point => point.join(',')).join(' ')

export function GardenAreaPanel({ id, display, onDisplay }: { id: string; display: GardenDisplay; onDisplay: (display: GardenDisplay) => void }) {
  return <section className="garden-area-panel" id={id} aria-label="Gartenflächen eurer Osthälfte">
    <div className="garden-area-heading">
      <h3>Gartenflächen <small>Osthälfte</small></h3>
      <div className="garden-area-switch" aria-label="Fläche im Plan einfärben" role="group">
        <button aria-pressed={display === 'gross'} onClick={() => onDisplay('gross')}>Gesamt</button>
        <button aria-pressed={display === 'net'} onClick={() => onDisplay('net')}>Frei</button>
      </div>
    </div>
    <table className="garden-area-table">
      <thead><tr><th scope="col">Bereich</th><th scope="col">Gesamt</th><th scope="col">Frei</th></tr></thead>
      <tbody>{gardenAreas.map((zone, i) => <tr key={zone.id} data-garden-areas={zone.id}>
        <th scope="row"><i style={{ background: colours[i] }} />{zone.name}</th>
        <td>{squareMetres(zone.gross)}</td><td>{squareMetres(zone.net)}</td>
      </tr>)}</tbody>
      <tfoot><tr><th scope="row">Summe</th><td>{squareMetres(gardenAreaTotal.gross)}</td><td>{squareMetres(gardenAreaTotal.net)}</td></tr></tfoot>
    </table>
    <p>Gesamt jeweils ohne Haus. Frei zusätzlich ohne Carport, Stellplatz, Pflaster, Terrasse, Technik- und Kiesflächen. Werte aus dem App-Modell, nicht vermessen.</p>
  </section>
}

export function GardenAreaLayer({ display }: { display: GardenDisplay }) {
  const maskId = useId()
  return <g data-garden-layer={display} pointerEvents="none" aria-hidden="true">
    {display === 'net' && <defs><mask id={maskId} maskUnits="userSpaceOnUse" x="-35" y="-35" width="70" height="70">
      <rect x="-35" y="-35" width="70" height="70" fill="white" />
      {gardenObstacles.map((obstacle, index) => <polygon key={index} points={points(obstacle)} fill="black" />)}
    </mask></defs>}
    {gardenAreas.map((zone, i) => <g key={zone.id} data-garden-zone={zone.id}>
      <polygon points={points(zone.points)} fill={colours[i]} fillOpacity=".42"
        mask={display === 'net' ? `url(#${maskId})` : undefined} />
      <polygon points={points(zone.points)} fill="none" stroke={colours[i]}
        strokeWidth="1.25" strokeDasharray={display === 'net' ? '4 3' : undefined} vectorEffect="non-scaling-stroke" />
    </g>)}
  </g>
}

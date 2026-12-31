import { useMemo, useState } from 'react'
import { Eye, EyeOff, ListTree, Map, Trees, X } from 'lucide-react'
import type { WestHouseView } from './context'
import { assessPlants, initialComparison, riskColors, riskLabels } from './siteComparison'
import type { SiteComparison } from './siteComparison'
import type { AerialStatus } from './siteAerial'
import './siteComparison.css'

export type ComparisonView = 'garden' | 'overhead' | 'street'
const metres = (value: number) => value.toLocaleString('de-DE',{ maximumFractionDigits: 1 }) + ' m'
interface Props {
  value: SiteComparison | null
  west: WestHouseView
  aerialStatus: AerialStatus
  onChange: (value: SiteComparison | null) => void
  onView: (view: ComparisonView) => void
}
export default function SiteComparisonPanel({ value, west, aerialStatus, onChange, onView }: Props) {
  const [inventory,setInventory] = useState(false)
  const margin = value?.margin ?? 0
  const enabled = !!value, westParking = !!value?.westParking
  const plants = useMemo(() => enabled ? assessPlants(west,margin,westParking) : [], [west,margin,enabled,westParking])
  if (!value) return <button className="site-compare-launch" aria-label="Bestand vergleichen" title="Bestand vergleichen" onClick={() => {
    setInventory(false); onChange(initialComparison); onView('garden')
  }}><Trees size={17} /><span>Bestand vergleichen</span></button>
  const update = (patch: Partial<SiteComparison>) => onChange({ ...value, ...patch })
  const field = value.mode === 'field'
  const selected = plants.find(p => p.plant.id === value.selected)
  const toggle = (id: string) => update({ hidden: value.hidden.includes(id) ? value.hidden.filter(v => v !== id) : [...value.hidden,id] })
  return <section className="site-comparison" aria-label="Bestandsvergleich">
    <div className="site-compare-controls">
      <div role="group" aria-label="Bauzustand" className="site-compare-tabs">
        {([['existing','Altbestand'],['planned','Neubau'],['field','Baufeld']] as const).map(([mode,label]) =>
          <button key={mode} aria-pressed={value.mode === mode} onClick={() => update({mode})}>{label}</button>)}
        <button aria-label="Vergleich schließen" title="Zurück zum Entwurf" onClick={() => onChange(null)}><X size={17}/></button>
      </div>
      <div role="group" aria-label="Blickwinkel" className="site-compare-views">
        <button onClick={() => onView('garden')}>Garten</button>
        <button onClick={() => onView('street')}>Straße</button>
        <button onClick={() => onView('overhead')}><Map size={14}/> Von oben</button>
        <button aria-pressed={inventory} onClick={() => { setInventory(!inventory); update({selected:''}) }}><ListTree size={15}/> Liste</button>
      </div>
      {value.mode === 'planned' && <label className="site-compare-keep"><input type="checkbox" checked={value.keep} onChange={event => update({keep:event.target.checked})}/>Bestandsgrün im Neubau zeigen</label>}
      {field && <div className="site-field-legend">
        <label><input type="checkbox" checked={value.aerial} onChange={event => {
          const aerial = event.target.checked
          update({ aerial })
          if (aerial) onView('overhead')
        }}/>Luftbild einblenden</label>
        {value.aerial && (aerialStatus === 'error'
          ? <small role="status">Luftbild konnte nicht geladen werden. Aus- und wieder einschalten.</small>
          : aerialStatus !== 'ready'
            ? <small role="status">Luftbild lädt …</small>
            : <div className="site-aerial-controls">
              <label>Luftbildstärke <input type="range" min="10" max="100" step="5" value={value.aerialStrength} onChange={event => update({aerialStrength:Number(event.target.value)})} />
                <output>{value.aerialStrength} %</output></label>
              <label><input type="checkbox" checked={value.aerialLines} onChange={event => update({aerialLines:event.target.checked})}/>Plan und Kronen zeigen</label>
              <a className="site-aerial-source" href="https://geodaten.bayern.de/opengeodata/OpenDataDetail.html?pn=dop20rgb" target="_blank" rel="noreferrer">BVV · DOP20 · 13.06.2025</a>
              {' · '}<a className="site-aerial-source" href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a><small>Bayerische Vermessungsverwaltung · georeferenziert und zugeschnitten</small>
            </div>)}
        {(!value.aerial || value.aerialLines || aerialStatus !== 'ready') && <>
        <div><strong>Blau</strong> Planung · gestrichelt Altbau · gelb Puffer</div>
        <label>Prüfpuffer <input type="range" min="0" max="4" step=".25" value={margin} onChange={event => update({margin:Number(event.target.value)})} />
          <output>{margin.toLocaleString('de-DE',{ minimumFractionDigits: 2 })} m</output></label>
        {west === 'shell' && <label><input type="checkbox" checked={westParking} onChange={event => update({westParking:event.target.checked})}/>Westzufahrt mitprüfen (Annahme)</label>}
        <div className="site-risks">{(['overlap','near','clear'] as const).map(risk => <span key={risk}>
          <i style={{ background:riskColors[risk] }}/>{riskLabels[risk]} {plants.filter(p => p.risk === risk).length}
        </span>)}</div>
        <small>Alle Kronenflächen · keine Rodungsempfehlung</small></>}
      </div>}
      {value.mode !== 'existing' && value.hidden.length > 0 && <button className="site-restore" onClick={() => update({hidden:[]})}>{value.hidden.length} ausgeblendet · alle zurück</button>}
    </div>
    {(inventory || selected) && <aside className="site-inventory" aria-label="Bewuchs">
      <header><strong>{selected ? selected.plant.id + ' · ' + selected.plant.label : 'Bewuchs · ' + plants.length + ' Bereiche'}</strong>
      <button aria-label="Pflanzendetails schließen" onClick={() => { setInventory(false); update({selected:''}) }}><X size={17}/></button></header>
      {selected && <div className="site-plant">
        <p>Höhe ca. <b>{metres(selected.plant.height)}</b> ({selected.plant.range.map(v => v.toLocaleString('de-DE')).join('–')} m) · Ausdehnung ca. {metres(2*selected.plant.rx)} × {metres(2*selected.plant.rz)}</p>
        <p><i style={{ background:riskColors[selected.risk] }}/><b>{riskLabels[selected.risk]}</b> · {selected.labels.join(' / ')}{selected.gap > 0 && ' · Abstand ca. ' + (selected.gap < .1 ? '< 0,1 m' : metres(selected.gap))}</p>
        {selected.plant.note && <p>{selected.plant.note}</p>}
        <button className="site-toggle" onClick={() => toggle(selected.plant.id)}>{value.hidden.includes(selected.plant.id) ? <><Eye size={16}/> Im Vergleich einblenden</> : <><EyeOff size={16}/> In Baufeld & Neubau ausblenden</>}</button>
        {value.mode === 'existing' && <small>Der Altbestand bleibt zum Vergleich vollständig.</small>}
        {value.mode === 'planned' && !value.keep && <small>Bestandsgrün ist für den Neubau ausgeschaltet.</small>}
      </div>}
      <p>Modellierte Kronen und Gruppen, keine Stammvermessung. Überschneidungen in der Draufsicht mit Häusern und Außenflächen. Puffer frei gewählt, nicht der Wurzelschutz. Vor Ort prüfen.</p>
      {inventory && <div className="site-plant-list">
        {plants.map(({ plant, risk }) => <button key={plant.id} aria-pressed={value.selected === plant.id} onClick={() => update({selected:plant.id})}>
          <i style={{background:riskColors[risk]}}/><span>{plant.id} · {plant.label}</span>{value.hidden.includes(plant.id) && <EyeOff size={14}/>}<b>{metres(plant.height)}</b>
        </button>)}
      </div>}
      <details><summary>Daten & Grenzen</summary>
        <p>Bayerische Vermessungsverwaltung – www.geodaten.bayern.de (Daten verändert) · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>. <a href="https://geodaten.bayern.de/opengeodata/" target="_blank" rel="noreferrer">OpenData</a>: LoD2 (18.08.2026), DOP20 und DOM20 (13.06.2025), DGM1 und Laserpunkte (2021), in das App-Modell übertragen und vereinfacht.</p>
        <p>Haupthaus ca. 8,7 m bis First, Garage ca. 3,2 m. Sichtdetails nach Foto angenähert. Westhälfte: {west === 'hidden' ? 'ausgeblendet' : west === 'shell' ? westParking ? 'Hülle und beispielhafte Westzufahrt' : 'nur angenommene Hülle, ohne Westzufahrt' : 'gespiegeltes Beispiel'}. Baugrube, Kran, Lager und Baustellenverkehr nicht berechnet.</p>
      </details>
    </aside>}
    <div className="site-compare-caption">Luftbild 06/2025 · Höhen geschätzt · Gehölz antippen für Details</div>
  </section>
}

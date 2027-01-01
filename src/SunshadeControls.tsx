import {useState} from 'react'
import type {SceneSettings} from './context'
import {clearShadeField, setShadeOverride, shadeValues, type SunshadeTarget, type SunshadeValues} from './sunshadeOverrides'

export function SunshadeControls({settings, targets, onChange}: {settings: SceneSettings; targets: SunshadeTarget[]; onChange: (patch: Partial<SceneSettings>) => void}) {
  const [selection, setSelection] = useState('')
  const target = targets.find(value => value.id === selection)
  const selectedHouse = selection === 'house-east' ? 'east' : selection === 'house-west' ? 'west' : undefined
  const house = targets.some(value => value.house === selectedHouse) ? selectedHouse : undefined
  const effectiveSelection = target?.id ?? (house ? selection : '')
  const global = {extension: settings.raffstoreExtension, tilt: settings.raffstoreTilt}
  const current = target ? shadeValues(global, settings.raffstoreOverrides, target.id, target.kind) : house ? {...global, ...settings.raffstoreOverrides?.[selection]} : global
  const change = (field: keyof SunshadeValues, value: number) => {
    if (target) onChange({raffstoreOverrides: setShadeOverride(settings.raffstoreOverrides, target.id, field, value)})
    else if (house) onChange({raffstoreOverrides: setShadeOverride(clearShadeField(settings.raffstoreOverrides, field, house), selection, field, value)})
    else onChange({[field === 'extension' ? 'raffstoreExtension' : 'raffstoreTilt']: value, raffstoreOverrides: clearShadeField(settings.raffstoreOverrides, field)})
  }
  return <fieldset className="finish-settings">
    <legend>Sonnenschutz</legend>
    <label htmlFor="raffstore-target">Fenster</label>
    <select id="raffstore-target" value={effectiveSelection} onChange={event => setSelection(event.target.value)}>
      <option value="">Alle · beide Häuser</option>
      {(['east', 'west'] as const).map(house => targets.some(value => value.house === house) && <optgroup key={house} label={house === 'east' ? 'Haus Ost' : 'Haus West'}>
        <option value={`house-${house}`}>Alle Fenster · {house === 'east' ? 'Ost' : 'West'}</option>
        {targets.filter(value => value.house === house).map(value => <option key={value.id} value={value.id}>{value.label} · {value.kind === 'raffstore' ? 'Raffstore' : 'Rollladen'}</option>)}
      </optgroup>)}
    </select>
    <label htmlFor="raffstore-extension">Absenkung <output>{Math.round(current.extension * 100)} %</output></label>
    <input id="raffstore-extension" type="range" min="0" max="1" step=".01" value={current.extension} onChange={event => change('extension', Number(event.target.value))} />
    {(!target || target.kind === 'raffstore') && <>
      <label htmlFor="raffstore-tilt">Raffstore-Lamellenwinkel <output>{current.tilt}°</output></label>
      <input id="raffstore-tilt" type="range" min="0" max="75" step="5" value={current.tilt} onChange={event => change('tilt', Number(event.target.value))} />
    </>}
    {effectiveSelection && settings.raffstoreOverrides?.[effectiveSelection] ? <button type="button" onClick={() => {
      const next = {...settings.raffstoreOverrides}; delete next[effectiveSelection]; onChange({raffstoreOverrides: next})
    }}>Gemeinsame Werte übernehmen</button> : !effectiveSelection && Object.keys(settings.raffstoreOverrides ?? {}).length > 0 ? <button type="button" onClick={() => onChange({raffstoreOverrides: {}})}>Alle Einzelwerte zurücksetzen</button> : null}
  </fieldset>
}

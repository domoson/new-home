import type { Object3D } from 'three'

export type SunshadeValues = { extension: number; tilt: number }
export type SunshadeOverrides = Record<string, Partial<SunshadeValues>>
export type SunshadeTarget = { id: string; house: 'east' | 'west'; kind: 'raffstore' | 'roller' | 'roof-roller'; label: string }

export function readSunshadeOverrides(value: unknown): SunshadeOverrides {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Ungültiger Sonnenschutz.')
  const entries = Object.entries(value)
  if (entries.length > 200) throw new Error('Zu viele Sonnenschutz-Einzelwerte.')
  return Object.fromEntries(entries.sort(([a], [b]) => a.localeCompare(b)).flatMap(([key, raw]) => {
    if (!/^[A-Za-z0-9][A-Za-z0-9_-]{0,100}$/.test(key) || ['constructor', 'prototype'].includes(key) || !raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('Ungültiges Sonnenschutz-Fenster.')
    const result: Partial<SunshadeValues> = {}
    for (const [field, max] of [['extension', 1], ['tilt', 75]] as const) {
      const current = (raw as Record<string, unknown>)[field]
      if (current === undefined) continue
      if (typeof current !== 'number' || !Number.isFinite(current) || current < 0 || current > max) throw new Error('Ungültiger Sonnenschutz-Wert.')
      result[field] = current
    }
    return Object.keys(result).length ? [[key, result]] : []
  }))
}

export function shadeValues(global: SunshadeValues, overrides: SunshadeOverrides | undefined, id: string, kind: SunshadeTarget['kind']): SunshadeValues {
  const shared = overrides?.[id.startsWith('west-') ? 'house-west' : 'house-east']
  const local = overrides && Object.hasOwn(overrides, id) ? overrides[id] : undefined
  return {extension: local?.extension ?? shared?.extension ?? global.extension, tilt: kind === 'raffstore' ? local?.tilt ?? shared?.tilt ?? global.tilt : 0}
}

export function setShadeOverride(overrides: SunshadeOverrides | undefined, id: string, field: keyof SunshadeValues, value: number): SunshadeOverrides {
  return {...overrides, [id]: {...overrides?.[id], [field]: value}}
}

export function clearShadeField(overrides: SunshadeOverrides | undefined, field: keyof SunshadeValues, house?: 'east' | 'west'): SunshadeOverrides {
  return Object.fromEntries(Object.entries(overrides ?? {}).flatMap(([id, values]) => {
    const next = {...values}
    if (!house || (id === 'house-west' || id.startsWith('west-') ? house === 'west' : house === 'east')) delete next[field]
    return Object.keys(next).length ? [[id, next]] : []
  }))
}

export function shadeTargets(group: Object3D, openings: Array<{id: string; label: string}>): SunshadeTarget[] {
  const targets: SunshadeTarget[] = []
  group.traverse(object => {
    const kind = object.userData.sunshadeKind
    const raw = object.userData.raffstore
    if (typeof raw !== 'string' || !['raffstore', 'roller', 'roof-roller'].includes(kind)) return
    let house: 'east' | 'west' = 'east'
    for (let ancestor = object.parent; ancestor; ancestor = ancestor.parent) if (ancestor.name === 'house-west') { house = 'west'; break }
    const id = (house === 'west' ? 'west-' : '') + raw
    const location = raw.replace(/east/g, house === 'west' ? 'West' : 'Ost').replace(/west/g, house === 'west' ? 'Ost' : 'West').replace(/south/g,'Süd').replace(/north/g,'Nord').replace(/living/g,'Wohnen').replace(/corner/g,'Ecke').replace(/fixed/g,'fest').replace(/terrace/g,'Terrasse').replace(/-/g,' · ')
    const named = house==='east' ? ({'EG-e04-kitchen':'EG · Küche / Ost (E04)','EG-e05-living-fixed':'EG · Wohnen / Ost (E05) · Festfeld'} as Record<string,string>)[raw] : undefined
    const label = named ?? openings.find(opening => opening.id === id)?.label.replace(/^West · /, '') ?? location
    targets.push({id, house, kind, label})
  })
  return targets.sort((a,b) => a.house.localeCompare(b.house) || a.id.localeCompare(b.id))
}


// Window frames, fixed glazing, movable leaves and the blind itself all
// address the same per-opening shade override. Roof-window fixed frames
// are named by the actual skylight id rather than facade editor metadata.
export function shadeIdForHit(object: Object3D, windowLeafId?: string): string {
  let house='east',raw='',name=''
  for(let node:Object3D|null=object;node;node=node.parent){
    if(node.name==='house-west')house='west'
    if(typeof node.userData.raffstore==='string')raw=node.userData.raffstore
    else if(!raw&&typeof node.userData.windowEdit==='string')raw=node.userData.windowEdit
    if(!name&&node.name.endsWith('-fixed-frame'))name=node.name.slice(0,-12)
  }
  const prefix=house==='west'?'west-':''
  return raw?prefix+raw:windowLeafId?windowLeafId.replace(/-(secondary|tertiary)$/,''):name?prefix+name:''
}

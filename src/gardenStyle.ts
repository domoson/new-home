import type { Object3D } from 'three'

export const gardenStyleOptions=[
  {id:'none',name:'Ohne Garten'},
  {id:'simple',name:'Einfach (bisher)'},
  {id:'family',name:'Familiengarten'},
] as const
export type GardenStyle=typeof gardenStyleOptions[number]['id']
export const gardenStyleIds=gardenStyleOptions.map(item=>item.id)
export const isGardenStyle=(value:unknown):value is GardenStyle=>typeof value==='string'&&gardenStyleIds.includes(value as GardenStyle)

// Old saved designs only contained landscaping:boolean. Keep that field
// synchronized on export, but allow a new, explicit state to take precedence.
export function gardenStyleFor(settings:{gardenStyle?:GardenStyle;landscaping?:boolean}):GardenStyle {
  return isGardenStyle(settings.gardenStyle)?settings.gardenStyle:settings.landscaping===false?'none':'simple'
}
export function gardenStylePatch(style:GardenStyle){return {gardenStyle:style,landscaping:style!=='none'}}

// Preserve the old model's exact object/transform/material hierarchy.
// Carport, slabs, driveway, lighting and other hardscape are untagged.
export function applyGardenStyle(garden:Object3D,style:GardenStyle){
  for(const object of garden.children){
    const layer=object.userData.gardenLayer
    if(layer==='simple')object.visible=style==='simple'
    else if(layer==='family')object.visible=style==='family'
    else if(layer==='boundary')object.visible=style!=='none'
    else if(layer==='terrace-bed')object.visible=style!=='none'
  }
}

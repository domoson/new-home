import type { Floor, Furniture } from './model'

// A resolved Floor is already specific to its house side, plan variant and
// window arrangement. The scene and irradiance must enumerate the identical
// plan furniture: all of it is hidden by the furniture toggle, including
// kitchen cabinetry, sanitary fittings and utility equipment. Architectural
// walls, stairs and mounted lamps are built separately and remain visible.
export function physicalPlanFurniture(floor:Floor,furnished:boolean):Furniture[]{
  return furnished ? floor.furniture.slice() : []
}

// Keep plan geometry and saved furniture intact. Both occupancy classification
// and GI occluder approximation consume this exact same disposable plan view.
export function physicalLightingPlan(floor:Floor,furnished:boolean):Floor{
  return {...floor,furniture:physicalPlanFurniture(floor,furnished)}
}

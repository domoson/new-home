import type {Rect} from './model'

// KIPSTA Classic 500, size M (Decathlon 8916938, Mondgrau/Indigoblau).
// Manufacturer's clear dimensions; 38 mm round steel tube. The rear frame
// and net profile follow the product image, not a generic rectangular cage.
export const classic500={id:'8916938',clearWidth:1.80,clearHeight:1.20,clearDepth:.90,tubeDiameter:.038}
export const goalOutside={width:classic500.clearWidth+2*classic500.tubeDiameter,
  height:classic500.clearHeight+classic500.tubeDiameter,depth:classic500.clearDepth+2*classic500.tubeDiameter}
export type FootballGoalPlacement={rect:Rect;faces:'north'}

// Position on the south edge of the play lawn backed by the central privacy
// planting; the entire shooting lane remains on the lawn, directed AWAY
// from terrace/house/windows. The frame is portable (no new hardstanding).
export function footballGoalPlacement(lawn:Rect):FootballGoalPlacement|undefined{
  const {width,depth}=goalOutside
  if(lawn.width<width+1||lawn.depth<depth+3)return undefined
  return {rect:{x:lawn.x+(lawn.width-width)*.40,z:lawn.z+lawn.depth-depth-.22,width,depth},faces:'north'}
}

import * as THREE from 'three'
import { sunPosition, type SceneSettings } from './context'
import type { Floor, Rect } from './model'

// Individual switches live in the existing persisted light-circuit map.
// Prefix by room so the existing room/storey controls can reset their lamps.
export const fixtureSwitchKey = (circuit: string, id: string) => `fixture:${circuit}:${id}`
export function fixtureLightFactor(settings: SceneSettings,circuit:string,id:string,evening:number,altitude=sunPosition(settings.hour,settings.season).altitude) {
  const explicit=settings.lights[fixtureSwitchKey(circuit,id)]??settings.lights[circuit]
  if(explicit!==undefined)return Number(explicit)
  if(settings.lampMode==='on')return 1
  if(settings.lampMode==='off')return 0
  return (1-THREE.MathUtils.smoothstep(Math.sin(altitude),-.065,.12))*evening
}

export function setRoomCircuits(lights:SceneSettings['lights'],circuits:string[],on:boolean) {
  const next=Object.fromEntries(Object.entries(lights).filter(([key])=>!circuits.some(c=>key.startsWith(`fixture:${c}:`))))
  for(const circuit of circuits)next[circuit]=on
  return next
}

type FixtureSpec={id:string;floor:string;room:string;evening:number;exterior?:boolean}
function contains(p:Rect,x:number,z:number){
  if(x<p.x||x>p.x+p.width||z<p.z||z>p.z+p.depth)return false
  if(!p.footprint)return true
  let inside=false
  for(let i=0,j=p.footprint.length-1;i<p.footprint.length;j=i++){
    const [a,b]=p.footprint[i],[c,d]=p.footprint[j]
    if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)inside=!inside
  }
  return inside
}
export function fixtureRoom(floor:Floor|undefined,spec:FixtureSpec,x:number,z:number){
  if(spec.exterior)return spec.room
  return floor?.rooms.find(r=>r.parts.some(p=>contains(p,x,z)))?.id??spec.room
}

// A lamp may be tapped on its shade, metal housing or stand. Ignore hidden
// geometry and invisible opening hitboxes, but never select through a wall.
export function visibleLamp(hits: THREE.Intersection[]) {
  const first=hits.find(({object})=>{
    for(let o:THREE.Object3D|null=object;o;o=o.parent)if(!o.visible)return false
    if(object instanceof THREE.Mesh){
      const materials=Array.isArray(object.material)?object.material:[object.material]
      if(!materials.some(m=>m.visible&&m.colorWrite&&(!m.transparent||m.opacity>0)))return false
    }
    return true
  })
  if(!first)return
  for(let o:THREE.Object3D|null=first.object;o;o=o.parent){
    if(!o.name.endsWith('-physical'))continue
    const shade=o.children.find(child=>child.userData.giFixture)
    if(!(shade instanceof THREE.Mesh))continue
    const spec=shade.userData.giFixture as FixtureSpec
    return {shade,spec}
  }
}

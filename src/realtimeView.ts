import * as THREE from 'three'
import fixtures from './photoFixtures.json'
import type { SceneSettings } from './context'
import type { SceneModel } from './scene'
import type { Floor } from './model'
import { housePlacement } from './model'
import { sunPosition } from './context'
import type { PhotoLamp } from './indirectLighting'
import { withBeautyLighting, type BeautyLighting } from './beautyLighting'

// Pixel budget independent of display DPI: a 1440p phone is not a desktop GPU.
// Move and rest use the same material/light pipeline, only framebuffer resolution differs.
export function realtimePixelRatio(width:number,height:number,dpr:number,mobile:boolean,moving:boolean) {
  const maxPixels = mobile ? (moving ? 550_000 : 1_100_000) : (moving ? 1_300_000 : 2_500_000)
  return Math.max(.25, Math.min(dpr, mobile ? (moving ? 1.15 : 1.65) : (moving ? 1.35 : 2),
    Math.sqrt(maxPixels / Math.max(1,width*height))))
}

export function changedCamera(camera:THREE.Camera, previous:THREE.Matrix4, projection:THREE.Matrix4) {
  camera.updateMatrixWorld()
  return !camera.projectionMatrix.equals(projection) || camera.matrixWorld.elements.some((value,index) =>
    Math.abs(value-previous.elements[index]) > (index>=12 ? .0003 : .00005))
}

// The current physical diffuser meshes, not a second set of lamp models, are
// the fallback source. A bounded room-clipped light remains available during
// shader/worker initialization and if the new lighting engine cannot load.
export function createRealtimeFallback(model:SceneModel,floors:Floor[],lighting:BeautyLighting) {
  const sources: {mesh:THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>; spec:typeof fixtures[number]}[]=[]
  const specs = new Map(fixtures.map(spec=>[spec.id+'-diffuser',spec]))
  model.group.traverse(o=>{
    if (!(o instanceof THREE.Mesh) || !(o.material instanceof THREE.MeshStandardMaterial)) return
    const spec = o.userData.giFixture ?? specs.get(o.name)
    if(spec) sources.push({mesh:o,spec})
  })
  const lamps:PhotoLamp[]=[]
  const centre = new THREE.Vector3()
  function update(settings:SceneSettings) {
    lamps.length=0
    const evening=1-THREE.MathUtils.smoothstep(lighting.sun.position.y/45,-.065,.12)
    model.group.updateMatrixWorld(true)
    for(const {mesh,spec} of sources){
      mesh.getWorldPosition(centre)
      const floor=floors.find(f=>f.id===spec.floor)
      if(!floor)continue
      const x=centre.x-housePlacement.x,z=centre.z-housePlacement.z
      const room=floor.rooms.find(r=>r.parts.some(p=>x>=p.x&&x<=p.x+p.width&&z>=p.z&&z<=p.z+p.depth))?.id??spec.room
      const mode=settings.lampMode??'auto', override=settings.lights[`${floor.id}-${room}`]
      const factor=override === undefined ? mode==='on'?1:mode==='off'?0:evening*spec.evening : Number(override)
      mesh.material.emissiveIntensity=factor*3
      if(factor>0) lamps.push({floor:floor.id,room,x,y:centre.y,z,lumens:spec.lumens*factor})
    }
  }
  function draw<T>(camera:THREE.Camera,draw:()=>T) {
    const restore=lighting.beginPhotoLamps?.(lamps)
    try { return withBeautyLighting(lighting,camera,draw) } finally {restore?.()}
  }
  return {update,draw,dispose(){sources.forEach(x=>{x.mesh.material.emissiveIntensity=0})}}
}

// A model-level light switch is persisted independently from the renderer.
export function automaticRoomLamp(settings:SceneSettings,id:string) {
  const override=settings.lights[id]
  if(override!==undefined)return override
  if(settings.lampMode==='off')return false
  if(settings.lampMode==='on')return true
  return Math.sin(sunPosition(settings.hour,settings.season).altitude)<.02
}

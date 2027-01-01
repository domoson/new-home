import * as THREE from 'three'
import type { PhotoLamp } from './indirectLighting'
import type { Floor, Rect } from './model'
import { house, housePlacement } from './model'

// Cheap photographic lighting, deliberately using the existing raster scene.
// A single direct sun shadow, diffuse room bounce from the actual openings,
// plus one batch of soft contact decals. No AO/SSR framebuffer or extra pass.
export type BeautyLighting = {
  ambient: THREE.HemisphereLight
  sky: THREE.DirectionalLight
  sun: THREE.DirectionalLight
  globalFill: THREE.Group
  setDaylight: (strength:number)=>void
  normalDaylight: ()=>number
  setPreviewFill?: (strength:number)=>void
  normalPreviewFill?: ()=>number
  beginPhotoLamps?: (lamps:readonly PhotoLamp[])=>()=>void
}
export function beautyLightLevels(up: number, indoors: boolean) {
  const day = THREE.MathUtils.smoothstep(up,-.08,.35)
  const sun = up > 0 ? 2.45 * Math.min(1,up*3) : 0
  return { day, sun, sky: day*(indoors ? .11 : .32), ambient: indoors ? .035 + day*.18 : .065 + day*.26, bounce: Math.min(1.45,day*1.35), exposure: indoors ? 1.12 : 1.04 }
}

// Change only lighting during the actual render, never save these as material
// or facade changes. Preserve exact prior settings, including if draw throws.
export function withBeautyLighting<T>(lights: BeautyLighting, camera: THREE.Camera, draw: (levels: ReturnType<typeof beautyLightLevels>)=>T): T {
  const { ambient,sky,sun,globalFill }=lights
  const x = camera.position.x-housePlacement.x, z=camera.position.z-housePlacement.z
  const inside = x>0 && x<house.width && z>0 && z<house.depth && camera.position.y<9
  const levels=beautyLightLevels(sun.position.y/45,inside)
  const previous={ambient:ambient.intensity, ambientColor:ambient.color.clone(), ground:ambient.groundColor.clone(), sky:sky.intensity, skyShadow:sky.castShadow, sun:sun.intensity, sunShadow:sun.castShadow, radius:sun.shadow.radius, fill:globalFill.visible, daylight:lights.normalDaylight(),previewFill:lights.normalPreviewFill?.()??0}
  try {
    ambient.intensity=levels.ambient
    ambient.color.set('#e5edf6'); ambient.groundColor.set(inside?'#b8a58d':'#9da58f')
    sky.intensity=levels.sky; sky.castShadow=false
    sun.intensity=levels.sun; sun.castShadow=levels.sun>.001; sun.shadow.radius=2.2
    globalFill.visible=false; lights.setPreviewFill?.(0)
    lights.setDaylight(levels.bounce)
    return draw(levels)
  } finally {
    ambient.intensity=previous.ambient; ambient.color.copy(previous.ambientColor); ambient.groundColor.copy(previous.ground)
    sky.intensity=previous.sky; sky.castShadow=previous.skyShadow
    sun.intensity=previous.sun; sun.castShadow=previous.sunShadow; sun.shadow.radius=previous.radius
    globalFill.visible=previous.fill; lights.setPreviewFill?.(previous.previewFill); lights.setDaylight(previous.daylight)
  }
}

// Moving pathtrace preview uses exactly the same bounded lighting as
// Schönrender. No unshadowed point light can light an opaque neighbour wall.
export function drawClippedPhotoPreview(renderer:THREE.WebGLRenderer,scene:THREE.Scene,camera:THREE.Camera,lights:BeautyLighting,lamps:readonly PhotoLamp[],ev:number) {
  const restore=lights.beginPhotoLamps?.(lamps)
  const oldTone=renderer.toneMapping,oldExposure=renderer.toneMappingExposure
  try {
    renderer.toneMapping=THREE.AgXToneMapping
    withBeautyLighting(lights,camera,levels=>{renderer.toneMappingExposure=levels.exposure*2**ev;renderer.render(scene,camera)})
  }finally{restore?.();renderer.toneMapping=oldTone;renderer.toneMappingExposure=oldExposure}
  return true
}

const contactKinds = new Set(['bed','sofa','chaise','bookcase','table','chair','bench','cabinet','counter','wc','bath','desk','plant','machine'])
const contains = (r:Rect,x:number,z:number)=>x>=r.x && x<=r.x+r.width && z>=r.z && z<=r.z+r.depth
export function beautyContactFootprints(floor:Floor) {
  return floor.furniture.flatMap(item=>{
    if (!contactKinds.has(item.kind) || (item.bottom??0)>.04 || item.width<.20 || item.depth<.20) return []
    const cx=item.x+item.width/2,cz=item.z+item.depth/2
    const room=floor.rooms.find(r=>r.parts.some(p=>contains(p,cx,cz)))
    const part=room?.parts.find(p=>contains(p,cx,cz))
    if(!part) return []
    // Avoid any shadow protruding through a real wall or into a stair opening.
    const spread=(item.kind==='table'||item.kind==='chair')?.16:.20
    const x=Math.max(part.x+.004,item.x-spread), z=Math.max(part.z+.004,item.z-spread)
    const right=Math.min(part.x+part.width-.004,item.x+item.width+spread), south=Math.min(part.z+part.depth-.004,item.z+item.depth+spread)
    if(right-x<.10||south-z<.10)return []
    return [{x,z,width:right-x,depth:south-z,elevation:floor.elevation+.0035,id:item.id}]
  })
}

// One 32x32 RGBA texture and instanced quad draw, regardless of furniture count.
// These are subtle grounding/contact accents, not a pretend ray-traced AO map.
export function createBeautyContacts(floors: Floor[]) {
  const footprints=floors.flatMap(beautyContactFootprints)
  const size=32,rgba=new Uint8Array(size*size*4)
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const px=Math.abs((x+.5)/size*2-1), py=Math.abs((y+.5)/size*2-1)
    const r=Math.pow(Math.pow(px,4)+Math.pow(py,4),.25)
    const alpha=1-THREE.MathUtils.smoothstep(r,.57,.99)
    const i=4*(y*size+x); rgba[i]=rgba[i+1]=rgba[i+2]=255;rgba[i+3]=Math.round(255*alpha)
  }
  const map=new THREE.DataTexture(rgba,size,size,THREE.RGBAFormat)
  map.magFilter=map.minFilter=THREE.LinearFilter;map.needsUpdate=true
  const geometry=new THREE.PlaneGeometry(1,1);geometry.rotateX(-Math.PI/2)
  const material=new THREE.MeshBasicMaterial({color:'#30291f',map,opacity:.23,transparent:true,depthWrite:false,toneMapped:false})
  const mesh=new THREE.InstancedMesh(geometry,material,footprints.length)
  mesh.name='photo-soft-contact-shadows';mesh.castShadow=false;mesh.receiveShadow=false
  const matrix=new THREE.Matrix4()
  for(const [i,p] of footprints.entries()){
    matrix.makeScale(p.width,1,p.depth).setPosition(p.x+p.width/2+housePlacement.x,p.elevation,p.z+p.depth/2+housePlacement.z)
    mesh.setMatrixAt(i,matrix)
  }
  mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere()
  return {mesh,footprints,dispose(){mesh.removeFromParent();mesh.dispose();geometry.dispose();material.dispose();map.dispose()}}
}

import * as THREE from 'three'
import { metricUV } from './outdoorSurfaces'
export const pathStoneSpan=.80
const photos:Partial<Record<'color'|'normal',HTMLImageElement>>={}
let loading:Promise<void>|undefined
// Local compact photographs, loaded before the 3D scene, never via third-party URLs.
export function preloadPathStone():Promise<void> {
  if(typeof Image==='undefined')return Promise.resolve()
  return loading??=Promise.all([
    ['color',new URL('./assets/path-stone/stone-color.jpg',import.meta.url).href],
    ['normal',new URL('./assets/path-stone/stone-normal.jpg',import.meta.url).href],
  ].map(([kind,url])=>new Promise<void>(resolve=>{
    const im=new Image()
    im.onload=()=>{photos[kind as 'color'|'normal']=im;resolve()}
    im.onerror=()=>resolve()
    im.src=url
  }))).then(()=>{})
}
export function createPathStoneMaterial() {
  const textures:THREE.Texture[]=[]
  const texture=(kind:'color'|'normal')=>{
    const im=photos[kind]
    if(!im)return null
    const map=new THREE.Texture(im)
    map.name='CC0 natural stone · '+kind
    map.colorSpace=kind==='color'?THREE.SRGBColorSpace:THREE.NoColorSpace
    map.wrapS=map.wrapT=THREE.RepeatWrapping
    map.anisotropy=8;map.needsUpdate=true;textures.push(map)
    return map
  }
  const map=texture('color'),normalMap=texture('normal')
  const material=new THREE.MeshStandardMaterial({name:'warm-grey natural stone path slabs',color:map?'#ffffff':'#b2afa6',map,normalMap,normalScale:new THREE.Vector2(.42,.42),roughness:.94})
  return {material,textures}
}
// Keep every planned outline and finished height intact, including oblique slabs.
export function createPathStoneMesh(points:[number,number][],top:number,material:THREE.Material) {
  const shape=new THREE.Shape(points.map(([x,z])=>new THREE.Vector2(x,z)))
  const geometry=new THREE.ExtrudeGeometry(shape,{depth:.045,bevelEnabled:false})
  geometry.rotateX(Math.PI/2);geometry.translate(0,top,0);geometry.clearGroups()
  const mesh=new THREE.Mesh(geometry,material)
  mesh.castShadow=true;mesh.receiveShadow=true
  metricUV(mesh,pathStoneSpan,pathStoneSpan)
  return mesh
}

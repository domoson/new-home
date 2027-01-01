import * as THREE from 'three'
import type { WoodPhotoName } from './woodPhotoData'
const photos: Partial<Record<WoodPhotoName,HTMLImageElement>> = {}
let loading:Promise<void>|undefined
// Decode once before constructing the scene. Procedural maps remain an offline
// fallback if image decoding fails and for geometry-only/node render tests.
export function preloadPhotographicWood():Promise<void> {
  if(typeof Image==='undefined')return Promise.resolve()
  return loading ??= import('./woodPhotoData').then(async data=>{
    await Promise.all(data.woodPhotoNames.map(name=>new Promise<void>(resolve=>{
      const image=new Image()
      image.onload=()=>{photos[name]=image;resolve()}
      image.onerror=()=>resolve()
      image.src='data:image/jpeg;base64,'+data.encodedWoodPhoto(name)
    })))
  }).catch(()=>{})
}
export function woodPhoto(name:WoodPhotoName) { return photos[name] }
export function woodPhotoTexture(name:WoodPhotoName,textures:THREE.Texture[],srgb=true) {
  const image=woodPhoto(name)
  if(!image)return undefined
  const map=new THREE.Texture(image)
  map.name='CC0 photographic wood · '+name
  map.wrapS=map.wrapT=THREE.RepeatWrapping
  map.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace
  map.generateMipmaps=true;map.minFilter=THREE.LinearMipmapLinearFilter;map.magFilter=THREE.LinearFilter
  map.anisotropy=8;map.needsUpdate=true;textures.push(map)
  return map
}

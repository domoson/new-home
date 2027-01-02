import * as THREE from 'three'

// Closed thin-box glazing: one front-facing surface is visible from either
// side of the glass, rather than compositing two shadow-darkened surfaces.
// Real transmission in the pathtracer still replaces these raster materials.
export function clearRasterGlazing(balcony=false) {
  const material=new THREE.MeshBasicMaterial({color:'#d6e5e8',transparent:true,opacity:balcony?.035:.055,depthWrite:false,side:THREE.FrontSide})
  material.userData.skyGlass=!balcony
  material.name=balcony?'Clear safety glass · raster':'Clear insulated window · raster'
  return material
}
export function setGlazingDaylight(glass:THREE.MeshBasicMaterial,daylight:number,balcony=false) {
  // A subtle reflection in daylight; no bright painted sheet after dark.
  const day=THREE.MathUtils.clamp(daylight/.62,0,1)
  glass.opacity=(balcony?.012:.018)+day*(balcony?.023:.037)
  glass.color.set('#29373d').lerp(new THREE.Color('#d6e5e8'),day)
}

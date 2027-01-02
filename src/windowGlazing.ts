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

// Approximate insulated glazing in a single transparent pass. Reflection
// and transmission have independent gains: simply raising Fresnel alpha
// would turn the pane into a white mirror. In full daylight, account for
// the exposure difference between the garden and the shaded interior.
// The returned premultiplied contribution is converted to straight alpha
// BEFORE the standard tone mapping and output colour transform.
export const exteriorGlassShader=/*glsl*/`
  vec4 exteriorGlass(vec3 radiance,float cosine,float sunHeight){
    float daylight=smoothstep(-.075,.32,sunHeight);
    float grazing=pow(1.-clamp(cosine,0.,1.),5.);
    float reflection=mix(.046,.185,daylight);
    reflection=mix(reflection,.94,grazing);
    float transmission=mix(.94,.038,daylight)*(1.-grazing);
    float alpha=1.-transmission;
    vec3 tint=mix(vec3(1.),vec3(.84,.955,1.),daylight);
    return vec4(min(radiance,vec3(16.))*tint*(reflection/alpha),alpha);
  }
`

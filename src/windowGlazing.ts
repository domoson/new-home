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
/** Same response for planar and cached neighborhood glass. Up close, a
 * viewer's head/position screens some of the ambient exterior reflection;
 * model the perceived effect smoothly, not a change to Fresnel physics. */
export function exteriorGlassResponse(cosine:number,sunHeight:number,distance:number){
  const day=THREE.MathUtils.smoothstep(sunHeight,-.075,.32),cos=THREE.MathUtils.clamp(Math.abs(cosine),0,1)
  const grazing=Math.pow(1-cos,5),near=day*(1-THREE.MathUtils.smoothstep(distance,.12,1.05))*THREE.MathUtils.smoothstep(cos,.35,.85)
  const reflection=THREE.MathUtils.lerp(THREE.MathUtils.lerp(THREE.MathUtils.lerp(.046,.185,day),.034,near),.94,grazing)
  const transmission=THREE.MathUtils.lerp(THREE.MathUtils.lerp(.94,.038,day),.78,near)*(1-grazing)
  return {reflection,transmission}
}
export type WindowEnvironmentUniforms={environmentMap:{value:THREE.CubeTexture|null};environmentReady:{value:number};environmentCenter:{value:THREE.Vector3}}
export const makeWindowEnvironment=():WindowEnvironmentUniforms=>({environmentMap:{value:null},environmentReady:{value:0},environmentCenter:{value:new THREE.Vector3()}})
// The neighborhood texture lives in world-space directions. Approximate
// local parallax on a 12 m radius sphere around the capture position.
export const windowEnvironmentShader=/*glsl*/`
  uniform samplerCube environmentMap;
  uniform float environmentReady;
  uniform vec3 environmentCenter;
  vec3 neighborhoodReflection(vec3 origin,vec3 ray){
    vec3 o=origin-environmentCenter;
    float b=dot(o,ray);
    float d=max(0.,b*b+144.-dot(o,o));
    return textureCube(environmentMap,normalize(o+ray*(-b+sqrt(d)))).rgb;
  }
`
export const exteriorGlassShader=/*glsl*/`
  vec4 exteriorGlass(vec3 radiance,float cosine,float sunHeight,float eyeDistance){
    float day=smoothstep(-.075,.32,sunHeight);
    cosine=clamp(abs(cosine),0.,1.);
    float grazing=pow(1.-cosine,5.);
    float nearGlass=day*(1.-smoothstep(.12,1.05,eyeDistance))*smoothstep(.35,.85,cosine);
    float reflection=mix(mix(.046,.185,day),.034,nearGlass);
    reflection=mix(reflection,.94,grazing);
    float transmission=mix(mix(.94,.038,day),.78,nearGlass)*(1.-grazing);
    float alpha=1.-transmission;
    vec3 tint=mix(vec3(1.),vec3(.84,.955,1.),day);
    return vec4(min(radiance,vec3(16.))*tint*(reflection/alpha),alpha);
  }
`

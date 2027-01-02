import * as THREE from 'three'

// A metric turf atlas: mown blades are 12–43 mm long and 2–5 mm wide.
// Separate height and pigment fields mean a yellow blade is not erroneously
// treated as a raised pebble. Both textures are periodic and mipmapped.
export const lawnTileMetres = .90
export const lawnTextureSize = 512
export function createLawnAtlas(seed = 91451) {
  const size=lawnTextureSize, count=size*size
  const colors=new Uint8Array(count*4), heights=new Float32Array(count)
  let state=seed
  const random=()=>{state=state*16807%2147483647;return state/2147483647}
  const index=(x:number,z:number)=>((z+size)%size)*size+(x+size)%size
  for(let z=0;z<size;z++)for(let x=0;x<size;x++){
    const i=index(x,z),k=i*4,a=x/size*Math.PI*2,b=z/size*Math.PI*2
    const moisture=(Math.sin(a*2+b)+Math.sin(a-b*3)*.65+Math.cos(a*4+b*2)*.3+2)/4
    const soilNoise=(random()-.5)*9
    colors[k]=48+moisture*12+soilNoise
    colors[k+1]=64+moisture*12+soilNoise
    colors[k+2]=31+moisture*8+soilNoise
    colors[k+3]=255
    heights[i]=.08+random()*.06
  }
  // Palette mixes shaded, young, mature and scattered dry leaves. No neon
  // green; the sunlight and sky provide the highlights.
  const greens=[[65,91,44],[83,111,54],[95,119,63],[77,102,49],[110,126,72],[63,85,46],[93,111,63],[119,128,76],[105,120,67],[127,132,81]]
  for(let i=0;i<23500;i++){
    const x=random()*size,z=random()*size,angle=random()*Math.PI*2,len=7+random()*17
    const width=.65+random()*.8,dx=Math.cos(angle),dz=Math.sin(angle)
    const curvature=(random()-.5)*len*.47, lift=.26+random()*.52
    const [r,g,b]=greens[Math.floor(random()*greens.length)]
    // A curled, tapering ribbon. Rasterize its metric projected profile into a
    // top-height field, so the blade's physical crown and edges catch the light.
    const ex=x+dx*len,ez=z+dz*len,pad=Math.abs(curvature)+width+1
    for(let oz=Math.floor(Math.min(z,ez)-pad);oz<=Math.ceil(Math.max(z,ez)+pad);oz++)
      for(let ox=Math.floor(Math.min(x,ex)-pad);ox<=Math.ceil(Math.max(x,ex)+pad);ox++){
        const rx=ox-x,rz=oz-z,t=(rx*dx+rz*dz)/len
        if(t<0||t>1)continue
        const bend=4*t*(1-t)*curvature
        const wd=width*(1-.83*t)
        const distance=Math.abs(-dz*rx+dx*rz-bend)/(wd+.5)
        if(distance>=1)continue
        const edge=Math.sqrt(1-distance*distance)
        const profile=(.14+lift*t*(1.9-.9*t)+edge*.16)*(.55+.45*edge)
        const p=index(ox,oz)
        if(profile<=heights[p])continue
        heights[p]=profile
        const k=p*4,shade=.79+.23*edge+.08*t
        colors[k]=r*shade;colors[k+1]=g*shade;colors[k+2]=b*shade
      }
  }
  // A scalar height map is intentionally darker between blades. Mip averaging
  // naturally drops tiny relief as the lawn recedes, with no view-dependent mesh
  // popping, alpha-card overdraw, grass shadow draws or hardscape intersections.
  const relief=new Uint8Array(colors.length)
  for(let i=0;i<count;i++){
    const k=i*4,h=Math.round(Math.min(1,heights[i])*255)
    relief[k]=relief[k+1]=relief[k+2]=h;relief[k+3]=255
  }
  return {colors,relief}
}

let lawnTextures:{map:THREE.DataTexture;bumpMap:THREE.DataTexture}|undefined
export function createLawnTextures(name:string, metricUV=false) {
  // The unbound prototypes share immutable CPU pixels and Three's Texture
  // Source. Each scene owns a disposable clone while the renderer can reuse the
  // underlying GPU atlas across the simple lawn, family turf and neighborhood.
  if(!lawnTextures){
    const {colors,relief}=createLawnAtlas()
    const texture=(data:Uint8Array,colorSpace:string)=>{
      const map=new THREE.DataTexture(data,lawnTextureSize,lawnTextureSize,THREE.RGBAFormat)
      map.colorSpace=colorSpace;map.wrapS=map.wrapT=THREE.RepeatWrapping
      map.generateMipmaps=true;map.minFilter=THREE.LinearMipmapLinearFilter;map.magFilter=THREE.LinearFilter
      map.anisotropy=8;map.needsUpdate=true
      return map
    }
    lawnTextures={map:texture(colors,THREE.SRGBColorSpace),bumpMap:texture(relief,THREE.NoColorSpace)}
  }
  const clone=(original:THREE.DataTexture,suffix:string)=>{
    const map=original.clone()
    map.name=name+suffix
    if(!metricUV)map.repeat.setScalar(1/lawnTileMetres)
    return map
  }
  return {map:clone(lawnTextures.map,''),bumpMap:clone(lawnTextures.bumpMap,'-relief')}
}

export function applyLawnFinish(material:THREE.MeshStandardMaterial,maps:ReturnType<typeof createLawnTextures>) {
  material.map=maps.map;material.bumpMap=maps.bumpMap
  material.bumpScale=.011;material.roughness=.96
}

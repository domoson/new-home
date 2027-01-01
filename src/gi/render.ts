import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { study, width, sunDir, sunRGB } from './house'

type Study=Awaited<ReturnType<typeof study>>
async function loadMap() {
  const res=await fetch('./eg-gi.bin?v=2')
  if(!res.ok || !res.body) throw Error('Lichtkarten fehlen')
  return new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
}

function decode(bytes:ArrayBuffer, study:Study){
  const [signature,w,rows,height]=new Uint32Array(bytes,0,4)
  const count=w*height
  if(signature!==study.fingerprint || w!==width || rows!==study.rows || height!==study.height || bytes.byteLength!==16+6*count)
    throw Error('Die Lichtkarten passen nicht zum Grundriss. Bitte neu laden.')
  const src=new Uint8Array(bytes,16)
  return [0,3].map(offset=>{
    const dst=new Uint8Array(4*count)
    for(let k=0;k<3;k++){
      let last=0
      for(let j=0;j<count;j++) dst[4*j+k]=last=(last+src[(offset+k)*count+j])&255
    }
    const map=new T.DataTexture(dst,w,height)
    map.minFilter=map.magFilter=T.LinearFilter
    map.needsUpdate=true
    return map
  })
}

const common=`
  uniform sampler2D giDay,giLamp;
  uniform vec3 giSize;
  uniform vec2 levels;
  varying vec2 vChart;
  varying vec3 vEnergy;
  vec3 readGI(vec2 uv) {
    vec3 a=texture2D(giDay,uv).rgb, b=texture2D(giLamp,uv).rgb;
    return ((exp2(a*(255./36.))-1.)*levels.x+(exp2(b*(255./36.))-1.)*levels.y)/12.;
  }
`
const vertex=`
  vChart=(irradianceUV+.5)/giSize.xy;
  vEnergy=vec3(0.);
  if(irradianceUV.x<0.)
    vEnergy=readGI(vec2(-vChart.x,vChart.y+giSize.z));
`
// Finite glazing rectangles give broad, view-dependent highlights. Keep them
// separate from diffuse irradiance and from Three's GGX direct sun response.
const fragment=`
  vec3 bounce=vChart.x<0. ? vEnergy : readGI(vChart);
  vec3 N=inverseTransformDirection(normal,viewMatrix);
  vec3 eye=inverseTransformDirection(normalize(vViewPosition),viewMatrix);
  vec3 P=cameraPosition-eye*length(vViewPosition);
  vec3 R=reflect(-eye,N);
  float rough=material.roughness;
  vec3 glass=vec3(0.);
  if(P.z>2.65){
    float z=(10.41-P.z)/max(R.z,.001);
    float x=(7.02-P.x)/max(R.x,.001);
    vec2 south=(P+z*R).xy,east=(P+x*R).zy;
    float blur=.08+rough*rough*3.8;
    float s=opening(south,vec2(2.335,1.11),vec2(1.18,1.04),blur)
           +opening(south,vec2(5.40,1.11),vec2(1.16,1.04),blur);
    float e=opening(east,vec2(9.06,1.11),vec2(.84,1.04),blur)
           +opening(east,vec2(4.52,1.71),vec2(.96,.44),blur);
    float fresnel=pow(1.-clamp(dot(N,eye),0.,1.),5.);
    vec3 F=mix(vec3(.042+.65*fresnel),diffuseColor.rgb,metalnessFactor);
    glass=(s*step(.01,R.z)+e*step(.01,R.x))*levels.x*F*vec3(2.7,3.,3.5)*pow(1.-rough,1.6);
  }
  outgoingLight += bounce * (material.diffuseContribution + metalnessFactor * diffuseColor.rgb * .6) + glass;
`

export async function createView(renderer:T.WebGLRenderer){
  const [plan,bytes]=await Promise.all([study(),loadMap()])
  const [day,lamp]=decode(bytes,plan)
  const {model,meshes,rows,height}=plan
  const scene=new T.Scene()
  const levels=new T.Vector2(1,0)
  const uniforms={giDay:{value:day},giLamp:{value:lamp},levels:{value:levels},
    giSize:{value:new T.Vector3(width,height,rows/height)}}
  const sun=new T.DirectionalLight(new T.Color(...sunRGB.toArray()),Math.PI)
  sun.target.position.set(3.6,1.3,5.3)
  sun.position.copy(sun.target.position).addScaledVector(sunDir,18)
  sun.castShadow=true
  Object.assign(sun.shadow.camera,{left:-6,right:6,top:6,bottom:-6,near:6,far:30})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.mapSize.setScalar(Math.min(renderer.capabilities.maxTextureSize,matchMedia('(pointer:coarse)').matches?2048:3072))
  sun.shadow.bias=-.000035
  sun.shadow.normalBias=.0032
  sun.shadow.radius=2
  const ambient=new T.HemisphereLight(0xd7e9ff,0xd3c5a1,2)
  scene.add(sun,sun.target,ambient)
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  renderer.shadowMap.autoUpdate=false
  renderer.shadowMap.needsUpdate=true
  renderer.toneMapping=T.AgXToneMapping
  const shades:T.MeshStandardMaterial[]=[]
  const materials=new Map<T.Material,T.MeshStandardMaterial>()
  const batches=new Map<T.Material,T.BufferGeometry[]>()
  function finish(source:T.MeshStandardMaterial,shade:boolean){
    if(materials.has(source))return materials.get(source)!
    const m=source.isMeshStandardMaterial?source.clone():new T.MeshStandardMaterial({color:source.color??0x777777,map:source.map??null,side:source.side})
    if(shade)shades.push(m)
    else m.emissiveIntensity=0
    m.roughness *= m.roughnessMap ? .7 : .89
    m.shadowSide=T.DoubleSide
    if(shade) m.side=T.DoubleSide
    for(const tex of [m.map,m.normalMap,m.bumpMap,m.roughnessMap]){
      if(tex) tex.anisotropy=Math.min(4,tex.anisotropy)
    }
    m.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,uniforms)
      shader.vertexShader=common+'attribute vec2 irradianceUV;\n'+shader.vertexShader
        .replace('#include <begin_vertex>','#include <begin_vertex>\n'+vertex)
      shader.fragmentShader=common+`
        float opening(vec2 p,vec2 centre,vec2 halfSize,float blur) {
          vec2 d=abs(p-centre)-halfSize;
          return 1.-smoothstep(-blur,blur,max(d.x,d.y));
        }
      `+shader.fragmentShader
        .replace('#include <lights_fragment_maps>','')
        .replace('#include <lights_fragment_end>','')
        .replace('vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;', '$&\n'+fragment)
    }
    materials.set(source,m)
    return m
  }
  for(const item of meshes){
    if(!Array.isArray(item.material) && item.material.name?.startsWith('Clear '))continue
    const raw=item.geometry as T.BufferGeometry
    const g=raw.index?raw.toNonIndexed():raw
    const group=Array.isArray(item.material)?g.groups:[{start:0,count:g.attributes.position.count,materialIndex:0}]
    for(const range of group){
      const source=Array.isArray(item.material)?item.material[range.materialIndex??0]:item.material
      const m=finish(source as T.MeshStandardMaterial,!!item.userData.litShade)
      const part=new T.BufferGeometry()
      for(const [name,size] of [['position',3],['normal',3],['uv',2],['irradianceUV',2]] as const){
        const src=g.attributes[name]
        const data=src?new Float32Array(src.array.buffer,src.array.byteOffset+range.start*size*4,range.count*size):new Float32Array(range.count*size)
        part.setAttribute(name,new T.BufferAttribute(data,size))
      }
      if(!batches.has(m))batches.set(m,[])
      batches.get(m)!.push(part)
    }
  }
  for(const [m,parts] of batches){
    const object=new T.Mesh(mergeGeometries(parts),m)
    object.receiveShadow=true
    object.castShadow=!m.transparent
    scene.add(object)
  }

  // Site geometry is lit separately. Do not retain the editor's room fill
  // lights or the other storeys in the close-range shadow map.
  const site=new T.Group()
  site.renderOrder=1
  site.position.copy(model.group.position)
  for(const child of [...model.group.children])if(child.name!=='house-east')site.add(child)
  site.traverse(o=>{
    if(o instanceof T.Mesh){
      o.castShadow=false
      o.receiveShadow=true
      o.renderOrder=1
    }
  })
  scene.add(site)
  scene.background=new T.Color()
  const sky=scene.background
  function setLight(skyLight:number,bulbs:number,gain:number,indirect=true){
    levels.set(indirect?skyLight:0,indirect?bulbs:0)
    sun.intensity=skyLight*Math.PI
    ambient.intensity=skyLight*5.2
    shades.forEach(m=>{m.emissiveIntensity=bulbs*5})
    sky.setRGB(.77*skyLight,.86*skyLight,skyLight)
    renderer.toneMappingExposure=gain
  }
  // Reject moves through furniture or walls at body height. Colliders in
  // the editor are in plot coordinates, the study uses house coordinates.
  const barriers=model.colliders.flatMap(({position,size,rotation})=>{
    if(position.y-size.y/2>1.76 || position.y+size.y/2<.17) return []
    const centre=position.clone().add(model.group.position)
    const extent=size.clone().multiplyScalar(.5)
    const inverse=rotation.clone().invert()
    return [{centre,extent,inverse}]
  })
  const delta=new T.Vector3()
  function accessible(x:number,z:number){
    if(x<.6||x>6.61||z<.59||z>10.00|| (x<2.5&&z<6.26&&z>3.7))return false
    return !barriers.some(({centre,extent,inverse})=>{
      delta.set(x-centre.x,0,z-centre.z).applyQuaternion(inverse)
      return Math.abs(delta.x)<extent.x+.19 && Math.abs(delta.z)<extent.z+.19
    })
  }
  return {scene,setLight,accessible}
}

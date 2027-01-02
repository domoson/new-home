import {exteriorGlassShader,makeWindowEnvironment,windowEnvironmentShader} from './windowGlazing'
import * as T from 'three'

/** Unit direction from a surface towards the sun. +x east, +z south. */
export function solarVector({altitude,azimuth}:{altitude:number;azimuth:number}){
  const c=Math.cos(altitude)
  return new T.Vector3(-Math.sin(azimuth)*c,Math.sin(altitude),Math.cos(azimuth)*c).normalize()
}

// A periodic six-octave density tile, generated once. A single filtered
// channel instead of a ray march or per-frame CPU/cloud map updates.
let tile:Uint8Array<ArrayBuffer>|undefined
function cloudTile(){
  if(tile)return tile
  const size=512, field=new Float32Array(size*size)
  let seed=87391, weight=1,total=0
  for(let n=8;n<=256;n*=2){
    const grid=Float32Array.from({length:n*n},()=>{
      seed=(Math.imul(seed,1664525)+1013904223)>>>0
      return seed/4294967296
    })
    for(let i=0;i<size;i++){
      const v=i*n/size,lo=Math.floor(v),t=v-lo,fy=t*t*(3-2*t)
      const row=n*lo,next=n*((lo+1)%n)
      for(let j=0;j<size;j++){
        const u=j*n/size,x=Math.floor(u),h=u-x,fx=h*h*(3-2*h),x1=(x+1)%n
        const a=grid[row+x]*(1-fx)+grid[row+x1]*fx
        const b=grid[next+x]*(1-fx)+grid[next+x1]*fx
        field[i*size+j]+=weight*(a*(1-fy)+b*fy)
      }
    }
    total+=weight;weight*=.60
  }
  tile=Uint8Array.from(field,f=>Math.round(f*255/total))
  return tile
}

const skyFunction=/*glsl*/`
  uniform vec3 toSun;
  uniform sampler2D clouds;
  float density(vec2 p){
    return texture2D(clouds,p).r*.79+texture2D(clouds,mat2(1.7,-1.3,1.3,1.7)*p+.41).r*.21;
  }
  vec3 skyRadiance(vec3 ray){
    float h=max(0.,ray.y),s=toSun.y;
    float day=smoothstep(-.082,.225,s);
    float dusk=smoothstep(-.19,-.025,s)*(1.-smoothstep(.0,.30,s));
    float face=max(0.,dot(ray,toSun));
    float angle=length(ray-toSun);
    float horizon=exp(-5.4*h);
    vec3 zenith=mix(vec3(.003,.007,.018),vec3(.092,.382,1.03),day);
    vec3 air=mix(vec3(.013,.022,.041),vec3(1.65,2.32,2.95),day);
    vec3 radiance=mix(zenith,air,horizon);
    radiance+=dusk*(.1+.9*pow(face,4.))*vec3(3.6,.89,.16)*exp(-4.*h);
    vec3 sunTint=mix(vec3(1.,.34,.08),vec3(1.,.94,.80),smoothstep(.0,.38,s));
    float sunUp=smoothstep(-.012,.025,s);
    radiance+=sunTint*sunUp*(.21*pow(face,10.)+.035/(.008+angle*angle)+14.*exp(-angle*84.))*smoothstep(-.02,.04,ray.y);
    // Perspective projection on a high cloud deck. Fade before the
    // horizon where the shallow viewing angle would alias the noise.
    vec2 p=ray.xz*(.205/(.075+h))+vec2(.21,.32);
    vec2 lightStep=(toSun.xz-ray.xz*s)*.017;
    float body=density(p);
    float shade=density(p+lightStep);
    float lit=clamp(.46+4.4*(body-shade)+1.55*(.61-body),.04,1.);
    float alpha=smoothstep(.528,.643,body)*smoothstep(.012,.19,h);
    vec3 water=mix(vec3(.023,.037,.058),mix(vec3(.60,.74,.98),vec3(4.,4.1,4.2),lit),day);
    water+=dusk*vec3(2.3,.67,.19)*(.25+.75*face)*lit;
    radiance=mix(radiance,water,.91*alpha);
    // 0.53 degrees apparent diameter, analytic pixel coverage. Only the
    // solar disk reaches HDR white, without an unoccluded screen overlay.
    float aa=max(.00004,.5*fwidth(angle));
    float disk=(1.-smoothstep(.00463-aa,.00463+aa,angle))*smoothstep(-.001,.001,ray.y);
    radiance+=sunTint*disk*70.*(1.-.94*alpha);
    return radiance;
  }
`
const fragmentShader=/*glsl*/`
  ${skyFunction}
  varying vec3 worldRay;
  void main(){
    gl_FragColor=vec4(skyRadiance(normalize(worldRay)),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

export function createDaySky(){
  const clouds=new T.DataTexture(cloudTile(),512,512,T.RedFormat)
  clouds.wrapS=clouds.wrapT=T.RepeatWrapping
  clouds.magFilter=T.LinearFilter;clouds.minFilter=T.LinearMipmapLinearFilter
  clouds.generateMipmaps=true;clouds.needsUpdate=true
  const toSun=new T.Vector3(0,-1,0)
  const material=new T.ShaderMaterial({
    uniforms:{toSun:{value:toSun},clouds:{value:clouds}},
    vertexShader:`
      varying vec3 worldRay;
      void main(){
        worldRay=position;
        vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
        gl_Position=p.xyww;
      }
    `,fragmentShader,side:T.BackSide,depthWrite:false,depthFunc:T.LessEqualDepth
  })
  const mesh=new T.Mesh(new T.BoxGeometry(2,2,2),material)
  mesh.name='day-sky';mesh.frustumCulled=false;mesh.renderOrder=10000;mesh.raycast=()=>{}
  // Share the distant sky with the exterior side of the actual panes.
  // The existing close planar pass still owns the terrace when selected.
  function glaze(root:T.Object3D,house:{width:number;depth:number}){
    for(const name of ['house-east','house-west']){
      const building=root.getObjectByName(name)
      if(!building)continue
      const center=building.localToWorld(new T.Vector3(house.width*.5,0,house.depth*.5))
      const seen=new Set<T.Material>()
      building.traverse(o=>{
        if(!(o instanceof T.Mesh)||!o.userData.glazing)return
        const pane=o.material
        if(!(pane instanceof T.MeshBasicMaterial)||!pane.userData.skyGlass||seen.has(pane))return
        seen.add(pane)
        const environment=makeWindowEnvironment()
        pane.userData.windowEnvironment=environment
        pane.customProgramCacheKey=()=>'sky-glass-v3'
        pane.onBeforeCompile=shader=>{
          Object.assign(shader.uniforms,material.uniforms,environment,{houseCenter:{value:center}})
          const varyings='varying vec3 panePoint,paneFacing;\n'
          shader.vertexShader=varyings+shader.vertexShader.replace('#include <project_vertex>',`
            #include <project_vertex>
            panePoint=(modelMatrix*vec4(transformed,1.)).xyz;
            paneFacing=mat3(modelMatrix)*normal;
          `)
          shader.fragmentShader=varyings+'uniform vec3 houseCenter;\n'+skyFunction+exteriorGlassShader+windowEnvironmentShader+shader.fragmentShader.replace('#include <opaque_fragment>',`
            vec3 outward=normalize(paneFacing);
            vec3 eyeRay=normalize(cameraPosition-panePoint);
            vec3 skyRay=reflect(-eyeRay,outward);
            vec3 skyLight=skyRadiance(skyRay);
            // Distant glass sees the same cloud deck and sky as the camera.
            // Below the horizon use a subdued ground lobe. The closest
            // prominent facade instead receives a live planar site image.
            if(abs(outward.y)<.98 && dot(outward,panePoint-houseCenter)>.35){
              float daylight=smoothstep(-.1,.29,toSun.y);
              vec3 ground=mix(vec3(.012,.017,.024),vec3(.39,.48,.35),daylight);
              vec3 environment=mix(ground,skyLight,smoothstep(-.12,.17,skyRay.y));
              if(environmentReady>.5)environment=neighborhoodReflection(panePoint,skyRay);
              vec4 glass=exteriorGlass(environment,dot(outward,eyeRay),toSun.y,length(cameraPosition-panePoint));
              diffuseColor.a=glass.a;
              outgoingLight=glass.rgb;
            }
            #include <opaque_fragment>
          `)
        }
        pane.needsUpdate=true
      })
    }
  }
  return {mesh,glaze,sunHeight:()=>toSun.y,update(direction:T.Vector3){toSun.copy(direction)},dispose(){mesh.removeFromParent();mesh.geometry.dispose();material.dispose();clouds.dispose()}}
}

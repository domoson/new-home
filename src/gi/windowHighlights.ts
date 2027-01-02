import {Vector3} from 'three'
import {shadeTransmission,type ApertureSample,type Shade,type LampSample} from './probes'

// Each room has a short list of physical openings. Row zero remains the
// existing diffuse mean, sharing one sampler even on 16-texture devices.
export const maxPanes=6
const maxLights=maxPanes+3
export const roomRows=1+4*maxLights
export type LightPane={
  sample:ApertureSample;center:Vector3;up:Vector3;width:number;height:number
  bottom:number;region:number
}
export function writePanes(table:Float32Array,panes:LightPane[],active:ApertureSample[],shades:Record<string,Shade>,lamps:LampSample[]=[]){
  table.fill(0,1024)
  const enabled=new Set(active),counts=new Uint8Array(256)
  // Prefer broad glazed areas if a future design exceeds our uniform budget.
  for(const p of panes){
    const {region,sample}=p
    if(!region||counts[region]>=maxPanes||!enabled.has(sample))continue
    const shade=sample.shade?shades[sample.id]:undefined
    const open=shade?Math.min(p.height,Math.max(0,(1-shade.extension)*sample.height-p.bottom)):p.height
    const n=new Vector3(...sample.normal)
    const gap=sample.shade==='raffstore'&&shade?
      shadeTransmission({...sample,v:1},shade,n.clone().addScaledVector(p.up,.34).normalize()):0
    // Keep an open strip at full luminance. Tilted slats contribute a
    // weaker lobe behind the covered area instead of moving the whole pane.
    const add=(start:number,height:number,gain:number)=>{
      if(height<.008||gain<.03||counts[region]>=maxPanes)return
      const center=p.center.clone().addScaledVector(p.up,start+(height-p.height)*.5)
      const off=1024*(1+4*counts[region]++)+region*4
      table.set([center.x,center.y,center.z,p.width*.5],off)
      table.set([n.x,n.y,n.z,height*.5],off+1024)
      table.set([p.up.x,p.up.y,p.up.z,gain],off+2048)
    }
    add(0,open,1)
    add(open,p.height-open,gap)
  }
  // Recover the long axis from the actual quadrature points. The emitter
  // specular lobe is separate from the probe field's diffuse illumination.
  for(const lamp of lamps){
    const region=lamp.region,samples=lamp.samples
    if(!region||!samples||samples.length<2||lamp.factor<=.001||counts[region]>=maxLights)continue
    if(lamp.kind!=='linear'&&lamp.kind!=='linear-pendant')continue
    const n=new Vector3(...lamp.direction).negate().normalize()
    const axis=new Vector3(...samples[samples.length-1].point).sub(new Vector3(...samples[0].point))
    const up=n.clone().cross(axis).normalize()
    if(up.lengthSq()<.9)continue
    const off=1024*(1+4*counts[region]++)+region*4
    table.set([...lamp.point,lamp.radius],off)
    table.set([n.x,n.y,n.z,(lamp.lensWidth??.07)/2],off+1024)
    table.set([up.x,up.y,up.z,-1],off+2048)
    table.set([...lamp.rgb,Math.min(16,lamp.lumens*.008)*lamp.factor],off+3072)
  }
}

// Analytic soft rectangular lights, in world space. Integrate the blurred
// interval on both axes to preserve energy at mullions and grazing angles.
export const paneShader=/*glsl*/`
vec3 giAreaHighlights(vec3 p,vec3 r,float roughness,float region){
  float response=0.;
  vec3 lamps=vec3(0.);
  for(int i=0;i<${maxLights};i++){
    ivec2 ij=ivec2(int(region),1+4*i);
    vec4 c=texelFetch(giRoomMean,ij,0);
    if(c.w==0.)break;
    vec4 normalH=texelFetch(giRoomMean,ij+ivec2(0,1),0);
    float facing=dot(r,normalH.xyz);
    if(facing<=.025)continue;
    float t=dot(c.xyz-p,normalH.xyz)/facing;
    if(t<=0.||t>16.)continue;
    vec4 up=texelFetch(giRoomMean,ij+ivec2(0,2),0);
    vec3 dp=p+t*r-c.xyz;
    vec2 delta=abs(vec2(dot(dp,cross(normalH.xyz,up.xyz)),dot(dp,up.xyz)));
    vec2 halfSize=vec2(c.w,normalH.w);
    float blur=.028+(.65*t+.45)*roughness*roughness;
    vec2 weight=smoothstep(vec2(-blur),vec2(blur),halfSize-delta)
               -smoothstep(vec2(-blur),vec2(blur),-halfSize-delta);
    float factor=weight.x*weight.y*smoothstep(.025,.20,facing);
    if(up.w>0.)response+=factor*up.w;
    else{
      vec4 emission=texelFetch(giRoomMean,ij+ivec2(0,3),0);
      lamps+=emission.rgb*emission.w*factor;
    }
  }
  return vec3(3.2,3.62,4.24)*min(response,1.)*giSunlit+lamps;
}
`

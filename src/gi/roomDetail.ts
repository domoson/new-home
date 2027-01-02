import * as T from 'three'

// Screen-space detail for chair legs, handles, switches, moving doors, people
// and other features finer than the irradiance grid. Reuse the main view's
// depth. No second geometry pass, no history and no effect on reflections.
const fragmentShader=/*glsl*/`
  uniform sampler2D hdr;
  uniform highp sampler2D zBuffer;
  uniform vec2 projection;
  uniform vec2 clipPlanes;
  varying vec2 uv0;
  float metres(vec2 uv){
    float z=texture2D(zBuffer,uv).r;
    return clipPlanes.x*clipPlanes.y/(clipPlanes.y-z*(clipPlanes.y-clipPlanes.x));
  }
  vec3 reconstruct(vec2 uv,float depth){
    return vec3((2.*uv-1.)*projection,-1.)*depth;
  }
  vec3 tangentAt(vec3 p,vec2 offset){
    vec3 a=reconstruct(uv0+offset,metres(uv0+offset))-p;
    vec3 b=p-reconstruct(uv0-offset,metres(uv0-offset));
    return abs(a.z)<abs(b.z)?a:b;
  }
  float nearOcclusion(float depth){
    vec2 pixel=1./vec2(textureSize(zBuffer,0));
    vec3 p=reconstruct(uv0,depth);
    vec3 n=cross(tangentAt(p,vec2(pixel.x,0.)),tangentAt(p,vec2(0.,pixel.y)));
    n/=max(1.e-10,length(n));
    float radius=clamp(.21+.039*depth,.22,.52);
    float pixels=min(64.,radius/(2.*projection.y*depth*pixel.y));
    // Rotate a fixed spiral over a short range. Bounded bias in metres
    // suppresses self-occlusion on nearly edge-on plaster and glazing.
    float turn=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*.90;
    vec2 dir=vec2(cos(turn),sin(turn));
    float sum=0.;
    const mat2 rotor=mat2(-.73737,.67549,-.67549,-.73737);
    for(int i=0;i<DETAIL_SAMPLES;i++){
      float r=(float(i)+.5)/float(DETAIL_SAMPLES);
      vec2 uv=uv0+round(dir*(1.5+pixels*r*r))*pixel;
      dir=rotor*dir;
      if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.))))continue;
      vec3 v=reconstruct(uv,metres(uv))-p;
      float d=max(.0001,length(v));
      float toward=max(0.,(dot(n,v)-.0018)/d-.058);
      sum+=toward*(1.-smoothstep(.0,radius,d));
    }
    return min(.48,sum*(2.1/float(DETAIL_SAMPLES)))*(1.-smoothstep(11.,23.,depth));
  }
  // An MSAA subsample can pick up an illuminated end face between two
  // otherwise flush slab boxes. Reject a lone bright spike only if all four
  // neighbours agree. Keep lines, real silhouettes and continuous highlights.
  vec3 suppressSpeck(vec3 c){
    vec2 px=1./vec2(textureSize(hdr,0));
    vec3 l=texture2D(hdr,uv0-vec2(px.x,0.)).rgb;
    vec3 r=texture2D(hdr,uv0+vec2(px.x,0.)).rgb;
    vec3 b=texture2D(hdr,uv0-vec2(0.,px.y)).rgb;
    vec3 t=texture2D(hdr,uv0+vec2(0.,px.y)).rgb;
    const vec3 lum=vec3(.2126,.7152,.0722);
    vec3 hi=max(max(l,r),max(b,t)),lo=min(min(l,r),min(b,t));
    float high=dot(hi,lum),low=dot(lo,lum);
    float spike=smoothstep(1.12,1.42,dot(c,lum)/(.001+high));
    return mix(c,(l+r+b+t)*.25,spike*(1.-smoothstep(.26,.64,(high-low)/(.003+high))));
  }
  void main(){
    vec3 c=texture2D(hdr,uv0).rgb;
    float z=metres(uv0);
    if(z<23.){
      c=suppressSpeck(c);
      // Emissive diffusers and direct sun already have their own shadows.
      float indirect=1.-smoothstep(1.4,5.,dot(c,vec3(.2126,.7152,.0722)));
      c*=1.-nearOcclusion(z)*indirect;
    }
    gl_FragColor=vec4(c,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

export function createRoomDetail(renderer:T.WebGLRenderer,mobile:boolean){
  if(!renderer.extensions.has('EXT_color_buffer_float'))return
  const gl=renderer.getContext() as WebGL2RenderingContext
  const supported=(format:number)=>Array.from(gl.getInternalformatParameter(gl.RENDERBUFFER,format,gl.SAMPLES) as Int32Array)
  const depthCounts=supported(gl.DEPTH_COMPONENT24)
  const counts=supported(gl.RGBA16F).filter(n=>n>0&&n<=4&&depthCounts.includes(n))
  if(!counts.length)return
  const samples=Math.min(...counts)
  const target=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,samples,
    depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType),resolveDepthBuffer:true,
    minFilter:T.NearestFilter,magFilter:T.NearestFilter})
  const projection=new T.Vector2(),clipPlanes=new T.Vector2(),size=new T.Vector2()
  const material=new T.ShaderMaterial({
    name:'Room contact detail',uniforms:{hdr:{value:target.texture},zBuffer:{value:target.depthTexture},projection:{value:projection},clipPlanes:{value:clipPlanes}},
    defines:{DETAIL_SAMPLES:mobile?10:16},
    vertexShader:'varying vec2 uv0; void main(){ uv0=uv; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader,depthTest:false,depthWrite:false,blending:T.NoBlending
  })
  const triangle=new T.BufferGeometry()
  triangle.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3))
  triangle.setAttribute('uv',new T.Float32BufferAttribute([0,0,2,0,0,2],2))
  const pass=new T.Mesh(triangle,material),flat=new T.Camera()
  pass.frustumCulled=false
  let disabled=false
  return {
    active:()=>!disabled,
    render(scene:T.Scene,camera:T.PerspectiveCamera){
      if(disabled){renderer.render(scene,camera);return}
      renderer.getDrawingBufferSize(size)
      if(!size.x||!size.y)return
      const resized=target.width!==size.x||target.height!==size.y
      target.setSize(size.x,size.y)
      const m=camera.projectionMatrix.elements
      projection.set(1/m[0],1/m[5]);clipPlanes.set(camera.near,camera.far)
      const previous=renderer.getRenderTarget()
      try{
        renderer.setRenderTarget(target)
        if(resized&&gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE){
          disabled=true
        }else renderer.render(scene,camera)
      }finally{renderer.setRenderTarget(previous)}
      if(disabled){target.dispose();renderer.render(scene,camera);return}
      const {calls,triangles}=renderer.info.render
      renderer.render(pass,flat)
      renderer.info.render.calls+=calls;renderer.info.render.triangles+=triangles
    },
    dispose(){target.dispose();material.dispose();triangle.dispose()}
  }
}

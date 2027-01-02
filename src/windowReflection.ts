import {exteriorGlassShader,makeWindowEnvironment,windowEnvironmentShader,type WindowEnvironmentUniforms} from './windowGlazing'
import * as T from 'three'
import {createWindowEnvironment} from './windowEnvironment'
import {house} from './model'

/** Indoors only the terrace needs live reflections. From the garden,
 * reuse the same single pass for the dominant visible window plane. */
export const terraceReflectionOpening = (floor:string,id:string) => floor==='EG' && /^(?:e06w-living-south|e06-terrace|garden-fixed|terrace|garden-door-.*)$/.test(id)
export const windowFresnel=(cos:number)=>.04+.96*Math.pow(1-T.MathUtils.clamp(Math.abs(cos),0,1),5)
// Default framebuffer blend is display-space on typical LDR WebGL. In a
// dark transmitted image a small linear reflection maps to a visibly larger
// display signal. This bounded approximation is not exact radiometric blending.
export const displayReflectionAlpha=(f:number,darkness:number)=>T.MathUtils.lerp(f,Math.sqrt(f),.75*T.MathUtils.clamp(darkness,0,1))
export type GlassPlane={point:T.Vector3;normal:T.Vector3;bounds:T.Box3;house:string}
const shown=(o:T.Object3D|null)=>{for(;o;o=o.parent)if(!o.visible)return false;return true}
const houseRoot=(o:T.Object3D|null)=>{for(;o;o=o.parent)if(o.name==='house-west'||o.name==='house-east')return o;return null}
const houseOf=(o:T.Object3D|null)=>houseRoot(o)?.name??'house-east'
/** The small box axis is the actual pane normal, including a rotated sash or
 * the mirrored west house. Front-side box rendering composites only one face. */
export function glassPlane(o:T.Mesh,eye:T.Vector3):GlassPlane{
  o.updateWorldMatrix(true,false);const g=o.geometry as T.BufferGeometry
  if(!g.boundingBox)g.computeBoundingBox();const b=g.boundingBox!,s=b.getSize(new T.Vector3()),point=b.getCenter(new T.Vector3()).applyMatrix4(o.matrixWorld)
  const n=s.x<=s.y&&s.x<=s.z?new T.Vector3(1,0,0):s.y<=s.z?new T.Vector3(0,1,0):new T.Vector3(0,0,1)
  n.applyNormalMatrix(new T.Matrix3().getNormalMatrix(o.matrixWorld));if(n.dot(eye.clone().sub(point))<0)n.negate()
  return {point,normal:n,bounds:b.clone().applyMatrix4(o.matrixWorld),house:houseOf(o)}
}
export function coplanar(a:GlassPlane,b:GlassPlane){return a.house===b.house&&a.normal.dot(b.normal)>.9998&&Math.abs(a.normal.dot(b.point.clone().sub(a.point)))<.025}
const vertex=/* glsl */`
  uniform mat4 reflectionMatrix;
  varying vec4 vReflection;
  varying vec3 vNormalView;
  varying vec3 vEyeView;
  varying vec3 vWorldPoint;
  #include <common>
  #include <logdepthbuf_pars_vertex>
  void main(){
    vec4 p=modelViewMatrix*vec4(position,1.0);
    vEyeView=-p.xyz;vNormalView=normalize(normalMatrix*normal);
    vWorldPoint=(modelMatrix*vec4(position,1.)).xyz;
    vReflection=reflectionMatrix*vec4(vWorldPoint,1.);
    gl_Position=projectionMatrix*p;
    #include <logdepthbuf_vertex>
  }`
const fragment=/* glsl */`
  uniform sampler2D reflectionImage;
  uniform vec3 paneNormalWorld;
  uniform float darkTransmission,exteriorHeight;
  ${exteriorGlassShader}
  ${windowEnvironmentShader}
  varying vec4 vReflection;
  varying vec3 vNormalView;
  varying vec3 vEyeView;
  varying vec3 vWorldPoint;
  #include <logdepthbuf_pars_fragment>
  void main(){
    #include <logdepthbuf_fragment>
    vec3 n=normalize(vNormalView),v=normalize(vEyeView);
    if(abs(dot(n,normalize(mat3(viewMatrix)*paneNormalWorld)))<.9)discard; // box edge, not the broad glass face
    float f=.04+.96*pow(1.-clamp(abs(dot(n,v)),0.,1.),5.);
    vec2 uv=vReflection.xy/vReflection.w;
    bool valid=vReflection.w>0.&&min(uv.x,uv.y)>=0.&&max(uv.x,uv.y)<=1.;
    bool fallback=exteriorHeight>=-1.5&&environmentReady>.5;
    if(!valid&&!fallback)discard;
    float alpha=mix(f,sqrt(f),.75*darkTransmission);
    vec3 reflected=valid?texture2D(reflectionImage,uv).rgb:vec3(0.);
    if(fallback){
      vec3 ray=reflect(-normalize(cameraPosition-vWorldPoint),normalize(paneNormalWorld));
      vec3 cached=neighborhoodReflection(vWorldPoint,ray);
      reflected=valid?reflected:cached;
    }
    gl_FragColor=exteriorHeight < -1.5 ? vec4(reflected,alpha)
      : exteriorGlass(reflected,abs(dot(n,v)),exteriorHeight,length(vEyeView));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`
type Candidate={mesh:T.Mesh;plane:GlassPlane;outside:boolean}
type ReflectionPass={target:T.WebGLRenderTarget;material:T.ShaderMaterial;matrix:T.Matrix4;camera:T.Matrix4;projection:T.Matrix4;state:string;planeKey:string}
const clipPadding=12,allocationTile=64
/** Crop every exact reflection to its visible projected pane bounds. Pixel
 * density is the same as the full high-quality allocation at every angle;
 * narrower views consume fewer pixels without downsampling the visible glass. */
export function reflectionCrop(bounds:T.Box3[],projection:T.Matrix4,fullWidth:number,fullHeight:number){
  let x0=1,y0=1,x1=-1,y1=-1,unsafe=false
  const p=new T.Vector4()
  for(const b of bounds)for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z]){
    p.set(x,y,z,1).applyMatrix4(projection)
    if(p.w<=.00001){unsafe=true;continue}
    x0=Math.min(x0,p.x/p.w);y0=Math.min(y0,p.y/p.w);x1=Math.max(x1,p.x/p.w);y1=Math.max(y1,p.y/p.w)
  }
  if(unsafe||x1<x0||y1<y0){x0=y0=-1;x1=y1=1}
  // Round to whole high-resolution pixels plus margin, so the exact image
  // extends beyond pane edges including multisampling / subpixel motion.
  const a=T.MathUtils.clamp(Math.floor(((x0+1)*fullWidth/2-clipPadding)/allocationTile)*allocationTile,0,fullWidth-1)
  const b=T.MathUtils.clamp(Math.ceil(((x1+1)*fullWidth/2+clipPadding)/allocationTile)*allocationTile,a+1,fullWidth)
  const c=T.MathUtils.clamp(Math.floor(((y0+1)*fullHeight/2-clipPadding)/allocationTile)*allocationTile,0,fullHeight-1)
  const d=T.MathUtils.clamp(Math.ceil(((y1+1)*fullHeight/2+clipPadding)/allocationTile)*allocationTile,c+1,fullHeight)
  const w=b-a,h=d-c,hx=w/fullWidth,hy=h/fullHeight,cx=(a+b)/fullWidth-1,cy=(c+d)/fullHeight-1
  return {w,h,transform:new T.Matrix4().set(1/hx,0,0,-cx/hx,0,1/hy,0,-cy/hy,0,0,1,0,0,0,0,1)}
}
/** Render each actually visible coplanar group at a stable high pixel
 * density; crop the raster instead of dropping a plane due to grazing angle. */
export function createWindowReflections(model:T.Object3D,mobile:boolean,linearTarget=()=>false,sunHeight?:()=>number,environmentKey=()=>'environment',restSize?:()=>[number,number]){
  const neighborhood=createWindowEnvironment(mobile),noEnvironment=makeWindowEnvironment()
  const environments=new Map<T.Mesh,WindowEnvironmentUniforms>()
  const panes:T.Mesh[]=[],occluders:T.Mesh[]=[]
  const centers=new Map<T.Mesh,T.Vector3>()
  model.traverse(o=>{
    if(!(o instanceof T.Mesh))return
    if(o.userData.mirrorOccluder)occluders.push(o)
    const window=sunHeight&&o.userData.glazing&&o.material instanceof T.MeshBasicMaterial&&o.material.userData.skyGlass
    if(!o.userData.terraceReflection&&!window)return
    panes.push(o)
    const host=houseRoot(o)
    if(host){const center=host.localToWorld(new T.Vector3(house.width/2,0,house.depth/2));centers.set(o,center)
      const environment=(o.material as T.Material).userData.windowEnvironment as WindowEnvironmentUniforms|undefined
      if(environment){environments.set(o,environment);neighborhood.register(host,center,environment)}}
  })
  let disposed=false,failure=false,passes=0,reused=0,lastPassCalls=0,lastPassTriangles=0,active:T.Mesh[]=[]
  let moving=true
  const cache=new Map<string,ReflectionPass>(),original=new Map<T.Mesh,T.Material|T.Material[]>()
  const reflectedCamera=new T.PerspectiveCamera(),point=new T.Vector3(),eye=new T.Vector3(),look=new T.Vector3(),up=new T.Vector3()
  const frustum=new T.Frustum(),pv=new T.Matrix4(),viewport=new T.Vector4(),scissor=new T.Vector4(),bufferSize=new T.Vector2()
  const raycaster=new T.Raycaster(),hits:T.Intersection[]=[]
  const restore=()=>{for(const mesh of active){const m=original.get(mesh);if(m)mesh.material=m;original.delete(mesh)}active=[]}
  const disposePass=(p:ReflectionPass)=>{p.target.dispose();p.material.dispose()}
  const clear=()=>{restore();for(const p of cache.values())disposePass(p);cache.clear()}
  const blocked=(p:T.Vector3)=>{
    const dist=p.distanceTo(eye)
    if(dist<=.04)return false
    raycaster.set(eye,point.copy(p).sub(eye).divideScalar(dist));raycaster.near=.025;raycaster.far=dist-.025
    for(const b of occluders){if(!shown(b)||(!b.layers.test(reflectedCamera.layers)&&!b.userData.staticBatchOriginal))continue;hits.length=0;b.raycast(raycaster,hits);if(hits.length)return true}
    return false
  }
  const visible=(c:Candidate)=>{
    if(!blocked(c.plane.point))return true
    // A window behind a partial obstruction is still visible at an edge.
    const box=c.mesh.geometry.boundingBox!,size=box.getSize(new T.Vector3()),center=box.getCenter(new T.Vector3())
    const axis=size.x<=size.y&&size.x<=size.z?0:size.y<=size.z?1:2
    const [u,v]=[0,1,2].filter(a=>a!==axis)
    for(const i of [-.42,.42])for(const j of [-.42,.42]){
      const p=center.clone();p.setComponent(u,p.getComponent(u)+size.getComponent(u)*i);p.setComponent(v,p.getComponent(v)+size.getComponent(v)*j);p.applyMatrix4(c.mesh.matrixWorld)
      if(frustum.containsPoint(p)&&!blocked(p))return true
    }
    return false
  }
  const makePass=(renderer:T.WebGLRenderer,w:number,h:number)=>{
    const matrix=new T.Matrix4(),target=new T.WebGLRenderTarget(w,h,{type:renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType,depthBuffer:true,samples:0})
    const material=new T.ShaderMaterial({name:'TerraceWindowReflection',vertexShader:vertex,fragmentShader:fragment,uniforms:{reflectionImage:{value:target.texture},reflectionMatrix:{value:matrix},paneNormalWorld:{value:new T.Vector3()},darkTransmission:{value:0},exteriorHeight:{value:-2},...makeWindowEnvironment()},transparent:true,opacity:1,depthWrite:false,side:T.FrontSide})
    return {matrix,target,material,camera:new T.Matrix4(),projection:new T.Matrix4(),state:'',planeKey:''}
  }
  function renderReflection(renderer:T.WebGLRenderer,scene:T.Scene,camera:T.Camera,stateKey='',now=performance.now(),force=false){
    lastPassCalls=lastPassTriangles=0
    if(disposed||failure||!(camera instanceof T.PerspectiveCamera)||!panes.length){clear();return false}
    restore()
    scene.updateMatrixWorld();camera.updateMatrixWorld();eye.setFromMatrixPosition(camera.matrixWorld)
    reflectedCamera.layers.mask=camera.layers.mask
    frustum.setFromProjectionMatrix(pv.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    const candidates:Candidate[]=[],wanted=new Set<string>()
    for(const mesh of panes){
      if(!shown(mesh)||!mesh.layers.test(camera.layers))continue
      const center=centers.get(mesh)
      const outside=!!center&&(Math.abs(eye.x-center.x)>house.width/2||Math.abs(eye.z-center.z)>house.depth/2||eye.y>9.6)
      const exterior=outside&&!!sunHeight
      const plane=glassPlane(mesh,eye)
      if(!frustum.intersectsBox(plane.bounds))continue
      if(exterior&&plane.normal.dot(point.copy(plane.point).sub(center!))<.35)continue
      if(exterior&&environments.has(mesh))wanted.add(plane.house)
      if(!mesh.userData.terraceReflection&&!exterior)continue
      // There is no projected-area, distance or view-angle quality cutoff.
      candidates.push({mesh,plane,outside:exterior})
    }
    const environment=environmentKey();stateKey+=':'+environment
    neighborhood.request(wanted,environment,now)
    const groups:Candidate[][]=[]
    for(const c of candidates){const group=groups.find(g=>g[0].outside===c.outside&&coplanar(g[0].plane,c.plane));if(group)group.push(c);else groups.push([c])}
    const selected=groups.filter(g=>g.some(visible))
    if(!selected.length){clear();if(!moving)neighborhood.capture(renderer,scene,camera,now);return false}
    renderer.getDrawingBufferSize(bufferSize)
    const ref=restSize?.()??[bufferSize.x,bufferSize.y]
    const rw=Math.max(1,ref[0],force?bufferSize.x:0),rh=Math.max(1,ref[1],force?bufferSize.y:0)
    const scale=Math.min(2,1920/rw,1920/rh)
    const fullWidth=Math.max(1,Math.round(rw*scale)),fullHeight=Math.max(1,Math.round(rh*scale))
    const dirty=renderer.shadowMap.needsUpdate,used=new Set<string>()
    for(const group of selected){
      group.sort((a,b)=>a.mesh.id-b.mesh.id)
      const chosen=group[0],{point:p,normal:n}=chosen.plane
      const key=group.map(c=>c.mesh.id).join(':')
      const planeKey=JSON.stringify([n.toArray().map(v=>Math.round(v*100000)),...group.map(c=>c.mesh.matrixWorld.elements.map(v=>Math.round(v*100000)))])
      const reflect=(v:T.Vector3)=>v.sub(p).reflect(n).add(p)
      reflectedCamera.position.copy(reflect(eye.clone()));camera.getWorldDirection(look);look.add(eye);reflect(look)
      up.set(0,1,0).transformDirection(camera.matrixWorld).reflect(n);reflectedCamera.up.copy(up);reflectedCamera.lookAt(look)
      reflectedCamera.near=camera.near;reflectedCamera.far=camera.far;reflectedCamera.updateMatrixWorld();reflectedCamera.projectionMatrix.copy(camera.projectionMatrix)
      const plane=new T.Plane().setFromNormalAndCoplanarPoint(n,p).applyMatrix4(reflectedCamera.matrixWorldInverse)
      const clip=new T.Vector4(plane.normal.x,plane.normal.y,plane.normal.z,plane.constant),e=reflectedCamera.projectionMatrix.elements
      const q=new T.Vector4((Math.sign(clip.x)+e[8])/e[0],(Math.sign(clip.y)+e[9])/e[5],-1,(1+e[10])/e[14]);const denom=clip.dot(q)
      if(Math.abs(denom)<.00001)continue
      clip.multiplyScalar(2/denom);e[2]=clip.x;e[6]=clip.y;e[10]=clip.z+1-.003;e[14]=clip.w
      const crop=reflectionCrop(group.map(c=>c.plane.bounds),pv.multiplyMatrices(reflectedCamera.projectionMatrix,reflectedCamera.matrixWorldInverse),fullWidth,fullHeight)
      reflectedCamera.projectionMatrix.premultiply(crop.transform);reflectedCamera.projectionMatrixInverse.copy(reflectedCamera.projectionMatrix).invert()
      let pass=cache.get(key)
      const same=!!pass&&pass.target.width===crop.w&&pass.target.height===crop.h&&pass.planeKey===planeKey&&pass.state===stateKey&&pass.camera.equals(camera.matrixWorld)&&pass.projection.equals(camera.projectionMatrix)&&!dirty
      if(!pass){pass=makePass(renderer,crop.w,crop.h);cache.set(key,pass)}
      used.add(key)
      if(!force&&same){reused++}
      else{
        if(pass.target.width!==crop.w||pass.target.height!==crop.h)pass.target.setSize(crop.w,crop.h)
        pass.matrix.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1).multiply(reflectedCamera.projectionMatrix).multiply(reflectedCamera.matrixWorldInverse)
        const material=pass.material
        material.uniforms.paneNormalWorld.value.copy(n);material.uniforms.exteriorHeight.value=chosen.outside?sunHeight!():-2
        Object.assign(material.uniforms,environments.get(chosen.mesh)??noEnvironment)
        const host=houseRoot(chosen.mesh),local=host?.worldToLocal(eye.clone())
        const inside=local&&local.x>house.west&&local.x<house.east&&local.z>house.north&&local.z<house.south
        const luminance=scene.background instanceof T.Color?scene.background.r*.2126+scene.background.g*.7152+scene.background.b*.0722:1
        material.uniforms.darkTransmission.value=inside&&!linearTarget()?1-T.MathUtils.smoothstep(luminance,.015,.12):0
        const hidden:T.Object3D[]=[],previous=renderer.getRenderTarget(),xr=renderer.xr.enabled,shadows=renderer.shadowMap.autoUpdate,needsUpdate=renderer.shadowMap.needsUpdate
        renderer.getViewport(viewport);renderer.getScissor(scissor);const scissorTest=renderer.getScissorTest()
        let rendered=false
        try{
          scene.traverse(o=>{if(!o.visible)return;const m=o instanceof T.Mesh?(Array.isArray(o.material)?o.material:[o.material]):[];if(o.userData.glazing||m.some(x=>x.name==='PlanarMirror')||o.name==='facade-editor'){hidden.push(o);o.visible=false}})
          renderer.xr.enabled=false;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=needsUpdate
          renderer.setRenderTarget(pass.target);renderer.setScissorTest(false);renderer.state.buffers.depth.setMask(true);if(!renderer.autoClear)renderer.clear();renderer.render(scene,reflectedCamera)
          rendered=true;passes++;lastPassCalls+=renderer.info.render.calls;lastPassTriangles+=renderer.info.render.triangles
        }finally{
          renderer.setRenderTarget(previous);renderer.setViewport(viewport);renderer.setScissor(scissor);renderer.setScissorTest(scissorTest);renderer.xr.enabled=xr;renderer.shadowMap.autoUpdate=shadows;renderer.shadowMap.needsUpdate=rendered?false:needsUpdate;for(const o of hidden)o.visible=true
        }
        pass.camera.copy(camera.matrixWorld);pass.projection.copy(camera.projectionMatrix);pass.state=stateKey;pass.planeKey=planeKey
      }
      for(const {mesh} of group){original.set(mesh,mesh.material);mesh.material=pass.material;active.push(mesh)}
    }
    for(const [key,pass] of cache)if(!used.has(key)){disposePass(pass);cache.delete(key)}
    // Refresh the fallback without displacing any high-quality planar pass.
    if(!moving)neighborhood.capture(renderer,scene,camera,now)
    return active.length>0
  }
  const update=(...args:Parameters<typeof renderReflection>)=>{try{return renderReflection(...args)}catch(error){failure=true;clear();console.warn('Fensterreflexion nicht verfügbar',error);return false}}
  return {update,setMoving(value:boolean){const changed=moving!==value;moving=value;return changed},stats:()=>({passes,reused,lastPassCalls,lastPassTriangles,panes:panes.length,active:active.length,activeMeshes:active.map(o=>o.name||o.parent?.name||String(o.id)),normal:active.length?(active[0].material as T.ShaderMaterial).uniforms.paneNormalWorld.value.toArray():null,target:cache.size?[...cache.values()].map(p=>[p.target.width,p.target.height])[0]:[0,0],targets:[...cache.values()].map(p=>[p.target.width,p.target.height]),quality:'high',failed:failure,environment:neighborhood.stats()}),pending(now:number){return !moving&&neighborhood.pending(now)},invalidate(){failure=false;clear();neighborhood.invalidate()},dispose(){disposed=true;clear();neighborhood.dispose()}}
}

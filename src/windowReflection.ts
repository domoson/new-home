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
export type WindowReflectionQuality='performance'|'adaptive'|'high'
export function readWindowReflectionQuality():WindowReflectionQuality {
  try {const value=localStorage.getItem('windowReflectionQuality');return value==='performance'||value==='high'?value:'adaptive'} catch{return 'adaptive'}
}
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
      float edge=min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y));
      reflected=mix(cached,reflected,valid?smoothstep(0.,.08,edge):0.);
    }
    gl_FragColor=exteriorHeight < -1.5 ? vec4(reflected,alpha)
      : exteriorGlass(reflected,abs(dot(n,v)),exteriorHeight,length(vEyeView));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`
type Candidate={mesh:T.Mesh;plane:GlassPlane;score:number;outside:boolean}
/** Exactly one visible coplanar group and one explicitly low-resolution pass.
 * Other panes use the shared sky shader. No changes to native mirror targets. */
export function createWindowReflections(model:T.Object3D,mobile:boolean,linearTarget=()=>false,sunHeight?:()=>number,environmentKey=()=>'environment'){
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
  let target:T.WebGLRenderTarget|undefined,disposed=false,failure=false,passes=0,reused=0,lastPassCalls=0,lastPassTriangles=0,active:T.Mesh[]=[]
  let quality:WindowReflectionQuality='adaptive',moving=true,lastQuality='',needsPlanar=false;let lastRefresh=-Infinity,lastState='',lastPlaneKey='';const lastCamera=new T.Matrix4(),lastProjection=new T.Matrix4()
  const original=new Map<T.Mesh,T.Material|T.Material[]>()
  const reflectedCamera=new T.PerspectiveCamera(),matrix=new T.Matrix4(),point=new T.Vector3(),eye=new T.Vector3(),look=new T.Vector3(),up=new T.Vector3()
  const frustum=new T.Frustum(),pv=new T.Matrix4(),viewport=new T.Vector4(),scissor=new T.Vector4(),bufferSize=new T.Vector2()
  const raycaster=new T.Raycaster(),hits:T.Intersection[]=[]
  const material=new T.ShaderMaterial({name:'TerraceWindowReflection',vertexShader:vertex,fragmentShader:fragment,uniforms:{reflectionImage:{value:null},reflectionMatrix:{value:matrix},paneNormalWorld:{value:new T.Vector3()},darkTransmission:{value:0},exteriorHeight:{value:-2},...noEnvironment},transparent:true,opacity:1,depthWrite:false,side:T.FrontSide})
  const restore=()=>{for(const mesh of active){const m=original.get(mesh);if(m)mesh.material=m;original.delete(mesh)}active=[]}
  const visible=(c:Candidate)=>{
    const p=c.plane.point,dist=p.distanceTo(eye); if(dist>.02){raycaster.set(eye,point.copy(p).sub(eye).divideScalar(dist));raycaster.near=.03;raycaster.far=dist-.05
      for(const b of occluders){if(!shown(b)||(!b.layers.test(reflectedCamera.layers)&&!b.userData.staticBatchOriginal))continue;hits.length=0;b.raycast(raycaster,hits);if(hits.length)return false}}
    return true
  }
  function renderReflection(renderer:T.WebGLRenderer,scene:T.Scene,camera:T.Camera,stateKey='',now=performance.now(),force=false){
    lastPassCalls=lastPassTriangles=0;needsPlanar=false;if(disposed||!(camera instanceof T.PerspectiveCamera)||!panes.length){restore();return false}
    scene.updateMatrixWorld();camera.updateMatrixWorld();eye.setFromMatrixPosition(camera.matrixWorld)
    reflectedCamera.layers.mask=camera.layers.mask
    frustum.setFromProjectionMatrix(pv.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    const candidates:Candidate[]=[],wanted=new Set<string>(['house-east'])
    for(const mesh of panes){if(!shown(mesh)||!mesh.layers.test(camera.layers))continue
      const center=centers.get(mesh)
      const outside=!!center&&(Math.abs(eye.x-center.x)>house.width/2||Math.abs(eye.z-center.z)>house.depth/2||eye.y>9.6)
      const exterior=outside&&!!sunHeight
      const plane=glassPlane(mesh,eye),dist=plane.point.distanceTo(eye)
      const exteriorFacing=exterior&&plane.normal.dot(point.copy(plane.point).sub(center!))>.35
      if(exteriorFacing&&frustum.intersectsBox(plane.bounds)&&environments.has(mesh))wanted.add(plane.house)
      if(!mesh.userData.terraceReflection&&(!exterior||sunHeight!()<-.09))continue
      if(dist>(exterior?24:mobile?6:9)||dist<.16||!frustum.intersectsBox(plane.bounds))continue
      if(exterior&&plane.normal.dot(point.copy(plane.point).sub(center!))<.35)continue
      const s=plane.bounds.getSize(new T.Vector3()),a=Math.max(s.x*s.y,s.x*s.z,s.y*s.z)
      const facing=Math.max(.02,plane.normal.dot(eye.clone().sub(plane.point).normalize()))
      // Conservative projected area estimate, independent of framebuffer DPR.
      // A tiny pane or almost edge-on plane cannot justify a full scene pass.
      const halfHeight=Math.tan(T.MathUtils.degToRad(camera.fov*.5))/camera.zoom
      const projected=plane.point.clone().project(camera)
      const screenFraction=a*facing/(4*halfHeight*halfHeight*camera.aspect*Math.max(.16,dist*dist))
      const prominence=1/(1+Math.hypot(projected.x,projected.y))
      const threshold=(exterior?(mobile?.010:.006):(mobile?.035:.018))*(active.includes(mesh)?.7:1)
      const score=screenFraction>=threshold?screenFraction*prominence:0
      candidates.push({mesh,plane,score,outside:exterior})}
    neighborhood.request(wanted,environmentKey(),now)
    if(!moving&&neighborhood.capture(renderer,scene,camera,now)){needsPlanar=true;return true}
    if(failure){restore();return false}
    // Prefer a previously selected coplanar group until a genuinely more
    // prominent one appears. Other groups always use the scene cube cache.
    candidates.sort((a,b)=>b.score*(active.includes(b.mesh)?1.35:1)-a.score*(active.includes(a.mesh)?1.35:1)||a.mesh.id-b.mesh.id)
    const chosen=candidates.find(c=>c.score>0&&visible(c));if(!chosen){restore();return false}
    material.uniforms.exteriorHeight.value=chosen.outside?sunHeight!():-2
    const group=candidates.filter(c=>c.outside===chosen.outside&&coplanar(c.plane,chosen.plane)).map(c=>c.mesh).sort((a,b)=>a.id-b.id)
    const {point:p,normal:n}=chosen.plane
    const planeKey=JSON.stringify([n.toArray().map(v=>Math.round(v*100000)),...group.map(o=>[o.id,...o.matrixWorld.elements.map(v=>Math.round(v*100000))])])
    const high=quality==='high'||(quality==='adaptive'&&!moving)||force
    const tier=high?'high':'low'
    const same=lastQuality===tier&&target&&active.length===group.length&&group.every(o=>active.includes(o))&&lastPlaneKey===planeKey&&lastState===stateKey&&!renderer.shadowMap.needsUpdate
    if(!force&&same&&(lastCamera.equals(camera.matrixWorld)&&lastProjection.equals(camera.projectionMatrix)||!high&&(mobile||chosen.outside)&&now-lastRefresh<(mobile?45:32))){reused++;return true}
    restore();material.uniforms.paneNormalWorld.value.copy(n);Object.assign(material.uniforms,environments.get(chosen.mesh)??noEnvironment)
    const host=houseRoot(chosen.mesh),local=host?.worldToLocal(eye.clone())
    const inside=local&&local.x>house.west&&local.x<house.east&&local.z>house.north&&local.z<house.south
    const luminance=scene.background instanceof T.Color?scene.background.r*.2126+scene.background.g*.7152+scene.background.b*.0722:1
    // The HDR walkthrough composites in linear space before tone mapping.
    // Only the direct-to-display fallback needs the darkness approximation.
    material.uniforms.darkTransmission.value=inside&&!linearTarget()?1-T.MathUtils.smoothstep(luminance,.015,.12):0
    const reflect=(v:T.Vector3)=>v.sub(p).reflect(n).add(p)
    reflectedCamera.position.copy(reflect(eye.clone()));camera.getWorldDirection(look);look.add(eye);reflect(look)
    up.set(0,1,0).transformDirection(camera.matrixWorld).reflect(n);reflectedCamera.up.copy(up);reflectedCamera.lookAt(look)
    reflectedCamera.near=camera.near;reflectedCamera.far=camera.far;reflectedCamera.updateMatrixWorld();reflectedCamera.projectionMatrix.copy(camera.projectionMatrix)
    const plane=new T.Plane().setFromNormalAndCoplanarPoint(n,p).applyMatrix4(reflectedCamera.matrixWorldInverse)
    const clip=new T.Vector4(plane.normal.x,plane.normal.y,plane.normal.z,plane.constant),e=reflectedCamera.projectionMatrix.elements
    const q=new T.Vector4((Math.sign(clip.x)+e[8])/e[0],(Math.sign(clip.y)+e[9])/e[5],-1,(1+e[10])/e[14]);const denom=clip.dot(q)
    if(Math.abs(denom)<.00001)return false
    clip.multiplyScalar(2/denom);e[2]=clip.x;e[6]=clip.y;e[10]=clip.z+1-.003;e[14]=clip.w
    reflectedCamera.projectionMatrixInverse.copy(reflectedCamera.projectionMatrix).invert()
    matrix.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1).multiply(reflectedCamera.projectionMatrix).multiply(reflectedCamera.matrixWorldInverse)
    renderer.getDrawingBufferSize(bufferSize);const maxWidth=high?1920:mobile?480:640,maxHeight=high?1920:mobile?360:480,scale=Math.min(high?2:1,maxWidth/bufferSize.x,maxHeight/bufferSize.y)
    const w=Math.max(1,Math.round(bufferSize.x*scale)),h=Math.max(1,Math.round(bufferSize.y*scale))
    target??=new T.WebGLRenderTarget(w,h,{type:renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType,depthBuffer:true,samples:0});if(target.width!==w||target.height!==h)target.setSize(w,h)
    material.uniforms.reflectionImage.value=target.texture
    const hidden:T.Object3D[]=[]
    const previous=renderer.getRenderTarget(),xr=renderer.xr.enabled,shadows=renderer.shadowMap.autoUpdate,needsUpdate=renderer.shadowMap.needsUpdate
    renderer.getViewport(viewport);renderer.getScissor(scissor);const scissorTest=renderer.getScissorTest()
    try{
      scene.traverse(o=>{if(!o.visible)return;const m=o instanceof T.Mesh?(Array.isArray(o.material)?o.material:[o.material]):[]
        if(o.userData.glazing||m.some(x=>x.name==='PlanarMirror')||o.name==='facade-editor'){hidden.push(o);o.visible=false}})
      renderer.xr.enabled=false;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=needsUpdate
      renderer.setRenderTarget(target);renderer.state.buffers.depth.setMask(true);if(!renderer.autoClear)renderer.clear();renderer.render(scene,reflectedCamera);passes++;lastPassCalls=renderer.info.render.calls;lastPassTriangles=renderer.info.render.triangles
    }catch(error){failure=true;console.warn('Terrassenreflexion nicht verfügbar',error)}
    finally{renderer.setRenderTarget(previous);renderer.setViewport(viewport);renderer.setScissor(scissor);renderer.setScissorTest(scissorTest);renderer.xr.enabled=xr;renderer.shadowMap.autoUpdate=shadows;renderer.shadowMap.needsUpdate=failure?needsUpdate:false;for(const o of hidden)o.visible=true}
    if(failure)return false
    lastQuality=tier;lastRefresh=now;lastState=stateKey;lastPlaneKey=planeKey;lastCamera.copy(camera.matrixWorld);lastProjection.copy(camera.projectionMatrix)
    for(const mesh of group){original.set(mesh,mesh.material);mesh.material=material;active.push(mesh)}return true
  }
  const update=(...args:Parameters<typeof renderReflection>)=>{try{return renderReflection(...args)}catch(error){failure=true;restore();target?.dispose();target=undefined;console.warn('Terrassenreflexion nicht verfügbar',error);return false}}
  return {update,setQuality(value:WindowReflectionQuality,isMoving:boolean){const changed=quality!==value||moving!==isMoving;quality=value;moving=isMoving;return changed},stats:()=>({passes,reused,lastPassCalls,lastPassTriangles,panes:panes.length,active:active.length,activeMeshes:active.map(o=>o.name||o.parent?.name||String(o.id)),normal:active.length?material.uniforms.paneNormalWorld.value.toArray():null,target:target?[target.width,target.height]:[0,0],failed:failure,environment:neighborhood.stats()}),pending(now:number){return !moving&&(needsPlanar||neighborhood.pending(now))},invalidate(){failure=false;restore();target?.dispose();target=undefined;neighborhood.invalidate()},dispose(){disposed=true;restore();target?.dispose();material.dispose();neighborhood.dispose()}}
}

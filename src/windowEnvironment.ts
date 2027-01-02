import * as T from 'three'
import type {WindowEnvironmentUniforms} from './windowGlazing'

type Probe={host:T.Object3D;center:T.Vector3;uniforms:Set<WindowEnvironmentUniforms>;ready?:T.WebGLCubeRenderTarget;building?:T.WebGLCubeRenderTarget;camera?:T.CubeCamera;face:number;key:string;requested:string;requestedAt:number;failed:boolean}
/** An inexpensive real-scene cube fallback independent of the viewing camera.
 * Update at most one face, at most every 90 ms, only while the user is still.
 * Publish the six faces atomically; keep old content during invalidation. */
export function createWindowEnvironment(mobile:boolean){
  const probes=new Map<string,Probe>(),size=mobile?512:768,interval=90
  let wanted=new Set<string>(),lastCapture=-Infinity,passes=0,disposed=false
  function register(host:T.Object3D,center:T.Vector3,uniforms:WindowEnvironmentUniforms){
    let p=probes.get(host.name)
    if(!p){p={host,center:center.clone().setY(2.6),uniforms:new Set(),face:0,key:'',requested:'',requestedAt:0,failed:false};probes.set(host.name,p)}
    p.uniforms.add(uniforms);uniforms.environmentCenter.value.copy(p.center)
  }
  function request(hosts:Set<string>,key:string,now:number){
    wanted=hosts
    for(const id of hosts){const p=probes.get(id);if(!p)continue
      if(p.requested!==key){p.requested=key;p.requestedAt=now;p.failed=false;p.face=0}
    }
  }
  const next=(now:number)=>[...wanted].map(id=>probes.get(id)).find(p=>p&&!p.failed&&p.key!==p.requested&&now-p.requestedAt>=120)
  const pending=(now:number)=>!disposed&&!!next(now)&&now-lastCapture>=interval
  function capture(renderer:T.WebGLRenderer,scene:T.Scene,camera:T.Camera,now:number){
    const p=next(now)
    if(disposed||!p||now-lastCapture<interval||renderer.shadowMap.needsUpdate)return false
    const old=renderer.getRenderTarget(),oldFace=renderer.getActiveCubeFace(),oldMip=renderer.getActiveMipmapLevel(),xr=renderer.xr.enabled,auto=renderer.shadowMap.autoUpdate,needs=renderer.shadowMap.needsUpdate
    const viewport=renderer.getViewport(new T.Vector4()),scissor=renderer.getScissor(new T.Vector4()),scissorTest=renderer.getScissorTest(),hidden:T.Object3D[]=[]
    try{
      if(!p.building){p.building=new T.WebGLCubeRenderTarget(size,{type:renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType,generateMipmaps:false,minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthBuffer:true});p.camera=new T.CubeCamera(.08,150,p.building);p.camera.coordinateSystem=T.WebGLCoordinateSystem;p.camera.updateCoordinateSystem()}
      // Probe at the building center with its own shell removed. Other
      // buildings, garden, actual terrain and analytic sky remain visible.
      p.camera!.position.copy(p.center);p.camera!.layers.mask=camera.layers.mask;p.camera!.updateMatrixWorld(true)
      scene.traverse(o=>{if(!o.visible)return;const m=o instanceof T.Mesh?(Array.isArray(o.material)?o.material:[o.material]):[]
        if(o===p.host||o.userData.glazing||m.some(x=>x.name==='PlanarMirror')||o.name==='facade-editor'){hidden.push(o);o.visible=false}})
      renderer.xr.enabled=false;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=false
      renderer.setRenderTarget(p.building,p.face);renderer.setScissorTest(false);renderer.state.buffers.depth.setMask(true);if(!renderer.autoClear)renderer.clear()
      renderer.render(scene,p.camera!.children[p.face] as T.PerspectiveCamera);passes++;lastCapture=now;p.face++
      if(p.face===6){const previous=p.ready;p.ready=p.building;p.building=previous;p.camera!.renderTarget=p.ready;p.key=p.requested;p.face=0
        for(const u of p.uniforms){u.environmentMap.value=p.ready.texture;u.environmentReady.value=1}
        p.camera=undefined
        // The spare buffer can be reused on the next invalidation, with a new camera.
        if(p.building){p.camera=new T.CubeCamera(.08,150,p.building);p.camera.coordinateSystem=T.WebGLCoordinateSystem;p.camera.updateCoordinateSystem()}
      }
      return true
    }catch(error){p.failed=true;console.warn('Umgebungsreflexion nicht verfügbar',error);return false}
    finally{renderer.setRenderTarget(old,oldFace,oldMip);renderer.setViewport(viewport);renderer.setScissor(scissor);renderer.setScissorTest(scissorTest);renderer.xr.enabled=xr;renderer.shadowMap.autoUpdate=auto;renderer.shadowMap.needsUpdate=needs;for(const o of hidden)o.visible=true}
  }
  function invalidate(){for(const p of probes.values()){p.ready?.dispose();p.building?.dispose();p.ready=p.building=undefined;p.camera=undefined;p.face=0;p.key='';p.failed=false;for(const u of p.uniforms){u.environmentReady.value=0;u.environmentMap.value=null}}lastCapture=-Infinity}
  return {register,request,pending,capture,stats:()=>({passes,ready:[...probes.values()].filter(p=>p.ready).length,size,targets:[...probes.values()].reduce((n,p)=>n+Number(!!p.ready)+Number(!!p.building),0)}),invalidate,dispose(){disposed=true;invalidate();probes.clear()}}
}

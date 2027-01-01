import * as T from 'three'
import type {SurfaceAuditRequest,SurfaceProbeResult,XYZ} from './probes'
import type {SceneModel} from '../scene'
export type SurfacePatchDescriptor={width:number;height:number;bounds:[number,number,number,number];y:number;region:number;request:SurfaceAuditRequest}
type SurfaceLayout={domains:{side:'east'|'west';group:T.Object3D;regions:Map<string,number>}[];labels:{origin:T.Vector2;dims:T.Vector2;bytes:Uint8Array}}
/** One bounded existing ground-floor dining patch. The geometry is the
 * actual visible dining furniture not present in the coarse light BVH. Never
 * use a camera selection, rebuild when compatible sources change, or include
 * the partner's house. */
export function buildSurfacePatch(_model:SceneModel,layout:SurfaceLayout,mobile:boolean,furnished:boolean):SurfacePatchDescriptor|undefined{
  if(!furnished)return
  const domain=layout.domains.find(d=>d.side==='east'),region=domain?.regions.get('EG-living')
  if(!domain||!region)return
  const bounds=new T.Box3(),positions:number[]=[],albedo:number[]=[],pos=new T.Vector3();let overBudget=false
  domain.group.updateWorldMatrix(true,true)
  domain.group.traverseVisible(o=>{
    if(!(o instanceof T.Mesh)||o instanceof T.InstancedMesh||o.userData.staticBatchProxy||!/^dining(?:-|$)/.test(o.userData.furniture??'')||(!o.layers.isEnabled(0)&&!o.userData.staticBatchOriginal))return
    const box=new T.Box3().setFromObject(o)
    if(box.min.y<-.01||box.max.y>2.65)return
    bounds.union(box)
    const g=o.geometry,attribute=g.attributes.position,index=g.index,count=index?.count??attribute?.count??0
    if(!attribute)return
    if(positions.length/9+count/3>22000){overBudget=true;return}
    const mats=Array.isArray(o.material)?o.material:[o.material]
    const groups=Array.isArray(o.material)?g.groups:[{start:0,count,materialIndex:0}]
    for(const group of groups){
      const mat=mats[group.materialIndex??0]
      if(!mat||!mat.visible||!mat.colorWrite||mat.transparent||mat.opacity<.92)continue
      const start=Math.max(g.drawRange.start,group.start),end=Math.min(g.drawRange.start+g.drawRange.count,group.start+group.count,count)
      for(let i=start;i+2<end;i+=3){for(let j=0;j<3;j++){pos.fromBufferAttribute(attribute,index?.getX(i+j)??i+j).applyMatrix4(o.matrixWorld);positions.push(...pos.toArray())}
        albedo.push(.52,.46,.39)
      }
    }
  })
  if(overBudget||bounds.isEmpty()||positions.length<90)return
  const floorBounds=new T.Box3()
  domain.group.traverseVisible(o=>{if(o instanceof T.Mesh&&o.name==='EG-slab')floorBounds.union(new T.Box3().setFromObject(o))})
  if(floorBounds.isEmpty())return
  const y=floorBounds.max.y
  if(Math.abs(y)>.015)return
  const b:[number,number,number,number]=[Math.max(floorBounds.min.x,bounds.min.x-.40),Math.max(floorBounds.min.z,bounds.min.z-.40),Math.min(floorBounds.max.x,bounds.max.x+.40),Math.min(floorBounds.max.z,bounds.max.z+.40)]
  const dx=b[2]-b[0],dz=b[3]-b[1]
  if(dx*dz<.2||dx*dz>25)return
  const budget=mobile?512:1024
  let step=mobile?.15:.10,width=Math.ceil(dx/step)+1,height=Math.ceil(dz/step)+1
  while(width*height>budget){step*=1.05;width=Math.ceil(dx/step)+1;height=Math.ceil(dz/step)+1}
  const points:{position:XYZ;region:number}[]=[]
  let eligible=0
  for(let z=0;z<height;z++)for(let x=0;x<width;x++){
    const px=T.MathUtils.lerp(b[0],b[2],x/(width-1)),pz=T.MathUtils.lerp(b[1],b[3],z/(height-1))
    const ix=Math.floor((px-layout.labels.origin.x)/.1),iz=Math.floor((pz-layout.labels.origin.y)/.1)
    const owned=ix>=0&&iz>=0&&ix<layout.labels.dims.x&&iz<layout.labels.dims.y&&layout.labels.bytes[((layout.labels.dims.y+iz)*layout.labels.dims.x+ix)*4]===region
    if(owned)eligible++
    points.push({position:[px,y+.055,pz],region:owned?region:0})
  }
  if(eligible<50||eligible<.65*points.length)return
  const request:SurfaceAuditRequest={points,localOccluders:{positions:new Float32Array(positions),albedo:new Float32Array(albedo)},patch:{width,height,region}}
  return {width,height,bounds:b,y,region,request}
}
export type DisplaySurface={width:number;height:number;region:number;field:Float32Array;direct:Float32Array;valid:Float32Array;directLuma:Float32Array}
export const copySurface=(s?:DisplaySurface):DisplaySurface|undefined=>s&&({...s,field:s.field.slice(),direct:s.direct.slice(),valid:s.valid.slice(),directLuma:s.directLuma.slice()})
export function compactSurfaceDirect(surface:SurfaceProbeResult,submitted:readonly {id:string}[],slots:readonly (string|undefined)[],out:Float32Array){
  const n=surface.width*surface.height
  out.fill(0)
  for(let slot=0;slot<2;slot++){
    const index=submitted.findIndex(l=>l.id===slots[slot])
    if(index<0||index>=surface.lampCount)continue
    for(let i=0;i<n;i++)out[i*2+slot]=surface.lampDirect[i*surface.lampCount+index]
  }
}
export function displaySurface(surface:SurfaceProbeResult|undefined,submitted:readonly {id:string}[],slots:readonly (string|undefined)[]):DisplaySurface|undefined{
  if(!surface)return
  const direct=new Float32Array(surface.width*surface.height*2)
  compactSurfaceDirect(surface,submitted,slots,direct)
  return {width:surface.width,height:surface.height,region:surface.region,field:surface.field,direct,valid:Float32Array.from(surface.valid),directLuma:surface.directLuma}
}
/** Surface energy/moments are already linear. The C revision transaction
 * blends this together with its main field and exact stable direct slots. */
export function blendSurface(out:DisplaySurface|undefined,from:DisplaySurface|undefined,to:DisplaySurface|undefined,t:number,fromRegionWeight:Uint8Array):DisplaySurface|undefined{
  if(!to){
    if(!from||t>=1)return
    if(!out)out=copySurface(from)!
    out.valid.set(from.valid.map(v=>v*(1-t)))
    return out
  }
  if(!out||out.width!==to.width||out.height!==to.height||out.region!==to.region)out=copySurface(to)!
  const compatible=from?.width===to.width&&from.height===to.height&&from.region===to.region
  const f=compatible&&fromRegionWeight[to.region]!==0?t:1
  for(const key of ['field','direct','valid','directLuma'] as const){
    const dst=out[key],b=to[key],a=from?.[key]
    if(f>=1||!a){dst.set(b);continue}
    for(let i=0;i<dst.length;i++)dst[i]=a[i]*(1-f)+b[i]*f
  }
  if(!compatible&&fromRegionWeight[to.region]!==0)for(let i=0;i<out.valid.length;i++)out.valid[i]=to.valid[i]*t
  return out
}
/** One texture, three RGBA linear texels per point: RGB+validity,
 * directional moment+slot0, slot1+exact-direct luma. No encoded-byte mix. */
export function packSurface(s:DisplaySurface,out:Float32Array){
  for(let i=0;i<s.valid.length;i++){
    const at=i*12,from=i*6
    out[at]=s.field[from];out[at+1]=s.field[from+1];out[at+2]=s.field[from+2];out[at+3]=s.valid[i]
    out[at+4]=s.field[from+3];out[at+5]=s.field[from+4];out[at+6]=s.field[from+5];out[at+7]=s.direct[i*2]
    out[at+8]=s.direct[i*2+1];out[at+9]=s.directLuma[i];out[at+10]=out[at+11]=0
  }
}

import {doorwayIndex,doorwayShader,tableRows,writeDoorways} from './doorways'
import {paneShader,writePanes,type LightPane} from './windowHighlights'
import {techStairEnclosure} from '../techStairEnclosure'
import {materialReflectance} from './textureAlbedo'
import { INTERIOR_SKY_GAIN, realtimeExposureForSunAltitude, exposureOnlyChanged } from '../lightCalibration'
import * as T from 'three'
import {solarVector} from '../daySky'
import { sunPosition } from '../context'
import { fixtureLightFactor, fixtureRoom } from '../lampSwitches'
import type { SceneSettings } from '../context'
import { house,elevations,makeFloor,roofWindowsFor,roofInnerElevation,roofOuterElevation,roofOuterElevationFor,roofVerticalThickness,construction,stairOpeningPartsFor,stairSolids,storeyRise,furnitureVolumes,wallSolids,floorSlabs } from '../model'
import type { Floor,FloorId,Rect } from '../model'
import type { SceneModel } from '../scene'
import { windowPanels } from '../windowLayout'
import { facadeShadeKind } from '../raffstore'
import fixtures from '../photoFixtures.json'
import type { PhotoLamp } from '../indirectLighting'
import { roomDaylight, stairLanding } from '../roomDaylight'
import { physicalLightingPlan } from '../physicalFurniture'
import {buildSurfacePatch,compactSurfaceDirect,packSurface,type SurfacePatchDescriptor} from './surfacePatch'
import { GI_EXTERIOR, GI_MAX_ENERGY, gridPoint, shadeTransmission } from './probes'
import { affectedRegions,blendFields,compactDirect,copyField,displayField,emptyField,suppressExterior,type DisplayField,type RegionTopology,type SourceSnapshot } from './transitions'
import type { Grid, XYZ, Triangles, ApertureSample, LampSample, Shade, LightState, ProbeResult } from './probes'

type Options={
  renderer:T.WebGLRenderer; scene:T.Scene; camera:T.PerspectiveCamera; model:SceneModel
  people?:{group:T.Group}; sun:T.DirectionalLight; sky:T.DirectionalLight; ambient:T.HemisphereLight
  outdoorLighting?:unknown; settings:SceneSettings; floors:Floor[]; mobile:boolean; furnished:boolean; measuredTextureAlbedo?:boolean
}

type Domain={ side:'east'|'west'; group:T.Object3D; matrix:T.Matrix4; inverse:T.Matrix4; plans:Floor[]; regions:Map<string,number>; offsetZ:number }
type LabelGrid={origin:T.Vector2; step:number; dims:T.Vector2; bytes:Uint8Array}
type ExteriorEnvelope={minX:number;maxX:number;minZ:number;maxZ:number}
type Layout={thresholds:ReturnType<typeof doorwayIndex>;panes:LightPane[];domains:Domain[]; grid:Grid; labels:LabelGrid; apertures:ApertureSample[]; exterior:ExteriorEnvelope[]; recess?:ExteriorEnvelope}
type PackedGeometry={positions:number[];albedo:number[]}

const v=(p:XYZ)=>new T.Vector3(...p)
const asXYZ=(p:T.Vector3):XYZ=>[p.x,p.y,p.z]
const boxGeometry=new T.BoxGeometry(1,1,1)
const blocksLight=(m:T.Material)=>m.visible!==false&&m.colorWrite!==false&&!m.transparent&&m.opacity>.92
const hasAncestor=(o:T.Object3D,p:(child:T.Object3D)=>boolean)=>{let n:T.Object3D|null=o;while(n){if(p(n))return true;n=n.parent}return false}

function appendGeometry(out:PackedGeometry,geometry:T.BufferGeometry,matrix:T.Matrix4,material:T.Material|T.Material[],role:string,measured=true) {
  const pos=geometry.getAttribute('position'),index=geometry.index
  if(!pos||pos.itemSize<3)return
  const groups=Array.isArray(material)?geometry.groups:[{start:0,count:index?.count??pos.count,materialIndex:0}]
  const p=new T.Vector3()
  for(const g of groups){
    const m=Array.isArray(material)?material[g.materialIndex??0]:material
    if(!m||!blocksLight(m))continue
    const rgb=materialReflectance(m,role,measured),end=Math.min(g.start+g.count,index?.count??pos.count)
    for(let i=g.start;i+2<end;i+=3){
      for(let j=i;j<i+3;j++){p.fromBufferAttribute(pos,index?index.getX(j):j).applyMatrix4(matrix);out.positions.push(p.x,p.y,p.z)}
      out.albedo.push(...rgb)
    }
  }
}

function appendBox(out:PackedGeometry,min:XYZ,size:XYZ,matrix:T.Matrix4,rgb:XYZ) {
  if(size.some(x=>x<=.001))return
  const transform=new T.Matrix4().makeScale(...size).setPosition(min[0]+size[0]/2,min[1]+size[1]/2,min[2]+size[2]/2)
  const pos=boxGeometry.attributes.position,idx=boxGeometry.index!,world=new T.Matrix4().multiplyMatrices(matrix,transform),p=new T.Vector3()
  for(let i=0;i<idx.count;i+=3){
    for(let j=i;j<i+3;j++){p.fromBufferAttribute(pos,idx.getX(j)).applyMatrix4(world);out.positions.push(p.x,p.y,p.z)}
    out.albedo.push(...rgb)
  }
}

const finish=(g:PackedGeometry):Triangles=>({positions:new Float32Array(g.positions),albedo:new Float32Array(g.albedo)})

function pointInRect(p:Rect,x:number,z:number){
  if(x<p.x||x>p.x+p.width||z<p.z||z>p.z+p.depth)return false
  if(!p.footprint)return true
  let inside=false
  for(let i=0,j=p.footprint.length-1;i<p.footprint.length;j=i++){
    const [a,b]=p.footprint[i],[c,d]=p.footprint[j]
    if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)inside=!inside
  }
  return inside
}
function planarDistance(p:Rect,x:number,z:number){
  return Math.hypot(Math.max(p.x-x,0,x-p.x-p.width),Math.max(p.z-z,0,z-p.z-p.depth))
}
// Exact tread outlines are triangular/winding in places. Their receiver
// tolerance must follow the actual polygon, not an enlarged bounding box.
function stairReceiverDistance(p:Rect,x:number,z:number){
  if(!p.footprint)return planarDistance(p,x,z)
  if(pointInRect(p,x,z))return 0
  let nearest=Infinity
  for(let i=0;i<p.footprint.length;i++){
    const [a,b]=p.footprint[i],[c,d]=p.footprint[(i+1)%p.footprint.length]
    const dx=c-a,dz=d-b,den=dx*dx+dz*dz
    const t=den>0?T.MathUtils.clamp(((x-a)*dx+(z-b)*dz)/den,0,1):0
    nearest=Math.min(nearest,Math.hypot(x-a-t*dx,z-b-t*dz))
  }
  return nearest
}
// The EG service room extends underneath the north flight. Its 2D
// footprint ends at two different soffit heights. Bake those boundaries
// into the label texture alongside the air-space above the lining.
// Occupied stair air also lies above the actual upward treads. The
// upper slab's void deliberately begins after the lowest tread; using
// only its footprint for the receiving-room atlas omitted the 26 cm
// first-tread strip between opening and adjacent living-room polygon.
// Keep actual tread geometry separate from the slab transfer aperture.
const stairReceiverTreads={EG:stairSolids(storeyRise('EG'),'EG'),OG:stairSolids(storeyRise('OG'),'OG')}
const soffits=techStairEnclosure().filter(part=>part.id.endsWith('soffit-west')||part.id.endsWith('soffit-east'))
function splitHeight(f:Floor,x:number,z:number){
  if(f.id!=='EG')return 0
  const part=soffits.find(r=>pointInRect(r,x,z))
  return part?part.bottom+part.height:0
}
function domainFloorLabel(d:Domain,f:Floor,x:number,z:number,y=f.elevation){
  // Exact room polygon first. Stair opening belongs to the actual air space.
  if(x<house.west-.001||x>house.east+.001||z<house.north-.001||z>house.south+.001)return 0
  if(f.entryRecess&&pointInRect(f.entryRecess,x,z))return 0
  const split=splitHeight(f,x,z)
  if(split && y>=split)return d.regions.get(f.id+'-stairs')??0
  const r=f.rooms.find(r=>r.parts.some(p=>pointInRect(p,x,z)))
  if(r)return d.regions.get(f.id+'-'+r.id)??0
  if(stairOpeningPartsFor(f.id).some(p=>pointInRect(p,x,z))||
    ((f.id==='EG'||f.id==='OG')&&stairReceiverTreads[f.id].some(p=>pointInRect(p,x,z))))return d.regions.get(f.id+'-stairs')??0
  // Exposed half-height service blocks and linings have narrow gaps between
  // their floor-area polygons. Assign at most 12cm on room-facing surfaces.
  let nearest=.12,label=0
  // The head of the 1m stair parapet lies between the stair-opening
  // polygons, not on any floor-area polygon. Its visible cap, narrow wall
  // returns and the open stairwell all belong to the same indoor air.
  for(const p of stairOpeningPartsFor(f.id)){
    const distance=planarDistance(p,x,z)
    if(distance<nearest){
      nearest=distance;label=d.regions.get(f.id+'-stairs')??0
    }
  }
  if(f.id==='EG'||f.id==='OG')for(const p of stairReceiverTreads[f.id]){
    const distance=stairReceiverDistance(p,x,z)
    if(distance<nearest){
      nearest=distance;label=d.regions.get(f.id+'-stairs')??0
    }
  }
  for(const r of f.rooms)for(const p of r.parts){
    const distance=planarDistance(p,x,z)
    if(distance<nearest){nearest=distance;label=d.regions.get(f.id+'-'+r.id)??0}
  }
  return label
}
function roomLabelAt(domains:Domain[],world:T.Vector3) {
  const local=new T.Vector3()
  for(const d of domains){
    local.copy(world).applyMatrix4(d.inverse)
    const f=[...d.plans].sort((a,b)=>b.elevation-a.elevation).find(f=>local.y>=f.elevation-.015)
    if(!f)continue
    if(f.id==='DG'&&local.y>roofInnerElevation(local.z)+.018)continue
    if(f.id!=='DG'&&local.y>f.elevation+f.height+.33)continue
    const label=domainFloorLabel(d,f,local.x,local.z,local.y)
    if(label)return label
  }
  return 0
}
function domainsFor(model:SceneModel,floors:Floor[],settings:SceneSettings,furnished:boolean):Domain[]{
  model.group.updateMatrixWorld(true)
  let next=1
  const result:Domain[]=[]
  for(const side of ['east','west'] as const){
    const group=model.group.getObjectByName('house-'+side)
    if(!group)continue // shell has no habitable room light
    const matrix=group.matrixWorld.clone(),inverse=matrix.clone().invert()
    const sidePlans=side==='east'?floors:floors.map(f=>makeFloor(f.id,'west',settings.west.windows,false))
    const plans=sidePlans.map(f=>physicalLightingPlan(f,furnished))
    const regions=new Map<string,number>()
    for(const f of plans){
      for(const r of f.rooms)regions.set(f.id+'-'+r.id,next++)
      // The stair and its open landing share the same air. Separate
      // interpolation IDs were making the opening bright and the adjacent
      // landing almost black, especially where a riser blocks a grid row.
      const landing=f.id==='KG'?undefined:stairLanding(f)
      regions.set(f.id+'-stairs',landing?(regions.get(f.id+'-'+landing.id)??next++):next++)
    }
    result.push({side,group,matrix,inverse,plans,regions,offsetZ:new T.Vector3().setFromMatrixPosition(matrix).z})
  }
  if(next>GI_EXTERIOR)throw new Error('Zu viele Räume für Lichtmesspunkte')
  return result
}
function blockFurniture(d:Domain,world:T.Vector3){
  const local=world.clone().applyMatrix4(d.inverse)
  for(const f of d.plans){
    if(local.y<f.elevation||local.y>f.elevation+f.height)continue
    for(const item of f.furniture){
      if(!['cabinet','counter','bed','sofa','chaise','bath','machine','wc'].includes(item.kind))continue
      const base=f.elevation+(item.bottom??0),upper=base+(item.kind==='sofa'||item.kind==='chaise'?.50:item.height)
      if(local.y>base+.035&&local.y<upper-.035&&local.x>item.x+.025&&local.x<item.x+item.width-.025&&local.z>item.z+.025&&local.z<item.z+item.depth-.025)return true
    }
  }
  return false
}
function sourcesFor(d:Domain,panes:LightPane[]):ApertureSample[]{
  const samples:ApertureSample[]=[]
  const prefix=d.side==='west'?'west-':''
  function add(center:T.Vector3,across:T.Vector3,up:T.Vector3,normal:T.Vector3,width:number,height:number,depth:number,id:string,shade:ApertureSample['shade'],bottom=0){
    // Six (or four for a low ribbon) area-weighted points avoid pinholes and
    // preserve which portion is behind a partially lowered blind.
    const nX=Math.max(2,Math.min(4,Math.ceil(width/.7))),nY=height>.7?3:2
    const w=width-.14,h=height-.14
    if(w<.09||h<.06)return
    const start=samples.length
    for(let x=0;x<nX;x++)for(let y=0;y<nY;y++){
      const u=(x+.5)/nX,v=(y+.5)/nY
      const point=center.clone().addScaledVector(across,(u-.5)*w).addScaledVector(up,(v-.5)*h)
      const outside=point.clone().addScaledVector(normal,depth/2+.065)
      samples.push({id:prefix+id,point:asXYZ(point.applyMatrix4(d.matrix)),outside:asXYZ(outside.applyMatrix4(d.matrix)),
        normal:asXYZ(normal.clone().transformDirection(d.matrix)),area:w*h/(nX*nY),across:width,height,v,shade})
    }
    const mid=center.clone().applyMatrix4(d.matrix),upWorld=up.clone().transformDirection(d.matrix)
    const sample=samples[start],inside=mid.clone().addScaledVector(v(sample.normal),-depth/2-.12)
    const region=roomLabelAt([d],inside)||roomLabelAt([d],inside.add(new T.Vector3(0,-.34,0)))
    if(region)panes.push({sample,center:mid,up:upWorld,width:w,height:h,bottom,region})
  }
  for(const f of d.plans){
    for(const wall of f.walls){
      if(!['east','north','south','entry-recess-back','entry-recess-north','entry-recess-south'].includes(wall.id))continue
      const n=wall.id==='east'||wall.id==='entry-recess-back'?new T.Vector3(1,0,0):wall.id==='north'||wall.id==='entry-recess-south'?new T.Vector3(0,0,-1):new T.Vector3(0,0,1)
      const axis=wall.axis==='x',across=new T.Vector3(axis?1:0,0,axis?0:1),up=new T.Vector3(0,1,0),thickness=axis?wall.depth:wall.width
      for(const o of wall.openings){
        if(o.infill||o.kind==='passage')continue
        const base=new T.Vector3(wall.x+(axis?o.start:wall.width/2),f.elevation+o.sill,wall.z+(axis?wall.depth/2:o.start))
        const shade=o.kind==='window'||o.id==='terrace'||o.id.startsWith('garden-door')?facadeShadeKind(f.id,wall.id,o.id,d.side):undefined
        if(o.kind==='window'){
          // Use real panel openings, not the clearances or mullion material.
          for(const panel of windowPanels(o)){
            const point=base.clone().addScaledVector(across,panel.start+panel.width/2).addScaledVector(up,panel.bottom+panel.height/2)
            // Sample coordinates relative to the entire window height for the
            // curtain's covered fraction, including unequal lower fields.
            const before=samples.length
            // Panel width already excludes frame. Compensate helper margin.
            add(point,across,up,n,panel.width+.14,panel.height+.14,thickness,f.id+'-'+o.id,shade,panel.bottom)
            for(let i=before;i<samples.length;i++){
              const s=samples[i]
              s.v=(panel.bottom+s.v*panel.height)/o.height
              s.height=o.height
            }
          }
        }else{
          add(base.clone().addScaledVector(across,o.width/2).addScaledVector(up,o.height/2),across,up,n,o.width,o.height,thickness,f.id+'-'+o.id,shade)
        }
      }
    }
    if(f.id==='DG'&&d.side==='east'){
      for(const w of roofWindowsFor(f.bathPlan)){
        const z=w.z+w.depth/2,angle=(z<house.depth/2?1:-1)*house.pitch*Math.PI/180
        const normal=new T.Vector3(0,Math.cos(angle),-Math.sin(angle))
        const up=new T.Vector3(0,Math.sin(angle),Math.cos(angle))
        // Window position on actual roof slope. Roof opening shafts are in
        // the static visibility mesh and prevent rays outside the true aperture.
        const center=new T.Vector3(w.x+w.width/2,roofOuterElevation(z)-.12,z)
        add(center,new T.Vector3(1,0,0),up,normal,w.width,w.length,.35,w.id,'roof-roller')
      }
    }
  }
  return samples
}

const boundsToEnvelope=(b:T.Box3):ExteriorEnvelope=>({minX:b.min.x,maxX:b.max.x,minZ:b.min.z,maxZ:b.max.z})
const containsExteriorEnvelope=(b:ExteriorEnvelope,p:T.Vector3)=>p.x>=b.minX&&p.x<=b.maxX&&p.z>=b.minZ&&p.z<=b.maxZ
function outsideEnvelope(envelopes:ExteriorEnvelope[],recess:ExteriorEnvelope|undefined,p:T.Vector3){
  if(p.y<construction.terrain-.10)return false
  if(recess&&p.y<2.6&&containsExteriorEnvelope(recess,p))return true
  return !envelopes.some(b=>containsExteriorEnvelope(b,p)&&p.y<roofOuterElevationFor(b.maxZ-b.minZ,p.z-b.minZ)-.015)
}
function exteriorEnvelope(d:Domain){
  return boundsToEnvelope(new T.Box3(new T.Vector3(),new T.Vector3(house.width,1,house.depth)).applyMatrix4(d.matrix))
}

export function buildGiLayout(model:SceneModel,settings:SceneSettings,floors:Floor[],mobile:boolean,furnished:boolean):Layout{
  const domains=domainsFor(model,floors,settings,furnished)
  if(!domains.length)throw Error('Kein Haus für Lichtmesspunkte')
  const bounds=new T.Box3()
  for(const d of domains)for(const x of [0,house.width])for(const z of [0,house.depth]){
    const min=Math.min(...d.plans.map(f=>f.elevation)),max=Math.max(...d.plans.map(f=>f.id==='DG'?roofInnerElevation(house.depth/2):f.elevation+f.height+.32))
    bounds.expandByPoint(new T.Vector3(x,min,z).applyMatrix4(d.matrix))
    bounds.expandByPoint(new T.Vector3(x,max,z).applyMatrix4(d.matrix))
  }
  const habitable=domains.map(exteriorEnvelope), exterior=[...habitable]
  const westShell=model.group.getObjectByName('house-west-shell')
  if(westShell?.visible)exterior.push(boundsToEnvelope(new T.Box3().setFromObject(westShell)))
  const east=domains.find(d=>d.side==='east'),entry=east?.plans.find(f=>f.id==='EG')?.entryRecess
  const recess=east&&entry?boundsToEnvelope(new T.Box3(new T.Vector3(entry.x,0,entry.z),new T.Vector3(entry.x+entry.width,2.6,entry.z+entry.depth)).applyMatrix4(east.matrix)):undefined
  // 0.70m on touch devices; desktop denser. Keep all rooms and a bounded
  // near-building shell resident. Outdoor probes receive only real aperture
  // spill; no GI rebuild, frustum streaming or local-light swap on walking.
  const step=mobile?.70:.58,spillReach=3.5
  const origin:XYZ=[Math.floor((bounds.min.x-spillReach)/step)*step-step*.5,Math.floor(Math.min(bounds.min.y,construction.terrain)/step)*step+step*.5,Math.floor((bounds.min.z-spillReach)/step)*step-step*.5]
  const dims=asXYZ(new T.Vector3(
    Math.ceil((bounds.max.x+spillReach-origin[0])/step)+2,Math.ceil((bounds.max.y+.6-origin[1])/step)+2,Math.ceil((bounds.max.z+spillReach-origin[2])/step)+2))
  const grid:Grid={origin,step,dims,labels:new Uint8Array(dims[0]*dims[1]*dims[2])}
  for(let i=0;i<grid.labels.length;i++){
    const point=v(gridPoint(grid,i)),label=roomLabelAt(domains,point)
    if(label){if(!domains.some(d=>blockFurniture(d,point)))grid.labels[i]=label;continue}
    // Avoid wasting high-level probes far above the ground/roof or beyond
    // the useful spill range. Preserve whole near-house walls and terrace.
    const distance=Math.min(...habitable.map(b=>planarDistance({x:b.minX,z:b.minZ,width:b.maxX-b.minX,depth:b.maxZ-b.minZ},point.x,point.z)))
    if(distance<=spillReach&&outsideEnvelope(exterior,recess,point))grid.labels[i]=GI_EXTERIOR
  }
  const labelStep=.10, labelOrigin=new T.Vector2(bounds.min.x-.15,bounds.min.z-.15)
  const labelDims=new T.Vector2(Math.ceil((bounds.max.x-labelOrigin.x+.15)/labelStep),Math.ceil((bounds.max.z-labelOrigin.y+.15)/labelStep))
  const labelBytes=new Uint8Array(labelDims.x*labelDims.y*4*4)
  const allIds:FloorId[]=['KG','EG','OG','DG'],p=new T.Vector3(),local=new T.Vector3()
  for(let f=0;f<4;f++)for(let z=0;z<labelDims.y;z++)for(let x=0;x<labelDims.x;x++){
    p.set(labelOrigin.x+(x+.5)*labelStep,elevations[allIds[f]]+.12,labelOrigin.y+(z+.5)*labelStep)
    let label=0
    for(const d of domains){
      const floor=d.plans.find(plan=>plan.id===allIds[f])
      if(!floor)continue
      local.copy(p).applyMatrix4(d.inverse)
      label=domainFloorLabel(d,floor,local.x,local.z)
      if(!label)continue
      const index=((f*labelDims.y+z)*labelDims.x+x)*4
      labelBytes[index]=label;labelBytes[index+3]=255
      // EG has no stair down to KG. Its unused G stores the room
      // above the soffit, A stores its height in centimetres (255 = none).
      const split=splitHeight(floor,local.x,local.z)
      if(split){
        labelBytes[index+1]=d.regions.get('EG-stairs')??0
        labelBytes[index+3]=Math.round(split*100)
      }
      // Only a real void in the UPPER slab joins two neighbouring layers.
      // G = downstairs room, B = upstairs room. Keep per-side IDs so the
      // neighbour never borrows light and a cut floor cannot see a hidden one.
      for(const delta of [-1,1]){
        const upper=allIds[Math.max(f,f+delta)]
        if(upper!=='OG'&&upper!=='DG')continue
        const adjacent=d.plans.find(plan=>plan.id===allIds[f+delta])
        if(!adjacent||!stairOpeningPartsFor(upper).some(r=>pointInRect(r,local.x,local.z)))continue
        labelBytes[index+(delta<0?1:2)]=domainFloorLabel(d,adjacent,local.x,local.z,delta<0?floor.elevation-.01:adjacent.elevation+.01)
      }
      break
    }
  }
  const panes:LightPane[]=[]
  const apertures=domains.flatMap(d=>sourcesFor(d,panes))
  panes.sort((a,b)=>b.width*b.height-a.width*a.height)
  const labels={origin:labelOrigin,step:labelStep,dims:labelDims,bytes:labelBytes}
  const thresholds=doorwayIndex(domains,labels,domainFloorLabel)
  return {thresholds,panes,domains,grid,labels,apertures,exterior,recess}
}

/** Export only relevant opaque geometry. Original meshes are untouched:
 * no UV/matrix mutation, no removal from scene, and no baked people. */
export function collectOccluders(model:SceneModel,layout:Layout,measured=true):Triangles{
  const out:PackedGeometry={positions:[],albedo:[]},moving=new Set(model.doors.map(d=>d.pivot))
  const bounds=new T.Box3().setFromPoints(layout.apertures.map(s=>v(s.outside))).expandByScalar(22)
  model.group.updateMatrixWorld(true)
  const cut=layout.domains[0]?.plans.length===1
  const localBox=new T.Box3(),identity=new T.Matrix4()
  model.group.traverseVisible(o=>{
    if(!(o instanceof T.Mesh)||o.userData.staticBatchProxy||(!o.layers.isEnabled(0)&&!o.userData.staticBatchOriginal)||o.userData.glazing||o.userData.rasterFixture||o.name==='opening-target'||o.name==='photo-soft-contact-shadows')return
    if(hasAncestor(o,n=>moving.has(n as T.Group)||n.userData.sunshadeKind&&n!==o||n.name==='scale-people'))return
    const materials=Array.isArray(o.material)?o.material:[o.material]
    if(!materials.some(blocksLight))return
    const name=o.name
    // Architectural surfaces are exact triangles. Furniture uses separate
    // simplified volumes below; small decorative meshes never enter the BVH.
    const structure=!!o.userData.mirrorOccluder||!!o.userData.windowFrame||!!o.userData.windowEdit||
      /(?:^|-)stair-|^(?:main-roof-core|roof-interior|roof-(?:panel|core)|(?:EG|OG|DG|KG)-(?:slab|wall-|plinth|exposed-|plaster-infill|ceiling-perimeter|stair-ceiling|.*joist|.*infill)|entry-recess-soffit|paired-skylight-shared-cover)/.test(name)
    const neighbor=hasAncestor(o,n=>n.name==='house-west-shell')||/^neighbor-(?:\d+-)?(?:body|roof|gable|garage(?:-roof|-canopy)?$)/.test(name)
    const site=hasAncestor(o,n=>n.name==='terrace-shade'||n.name.startsWith('carport-'))&&!name.includes('slat')&&!name.includes('lamellen')
    const vegetation=!!o.userData.vegetation||name==='division-hedge'
    if(!structure&&!neighbor&&!site&&!vegetation)return
    if(cut&&/^(EG|OG|DG|KG)-wall-/.test(name)&&name!=='DG-wall-dg_stair_mid')return // full-height closures below; sloped guard is already exact
    if(o instanceof T.InstancedMesh||vegetation){
      // A conservative coarse plant canopy (not individual transparent leaf
      // cards). Direct sun still uses the rendered shadow geometry.
      if(!vegetation)return
      localBox.setFromObject(o)
      if(!bounds.intersectsBox(localBox))return
      const size=localBox.getSize(new T.Vector3())
      if(size.x<.18||size.y<.18||size.z<.18)return
      appendBox(out,asXYZ(localBox.min),asXYZ(size),identity,[.15,.22,.11]);return
    }
    if(!o.geometry.boundingBox)o.geometry.computeBoundingBox()
    if(!o.geometry.boundingBox)return
    localBox.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld)
    if(bounds.isEmpty()||!bounds.intersectsBox(localBox))return
    // The true roof core replaces thousands of decorative tiles; never
    // approximate a sloped roof by its AABB (would block daylight at DFF).
    const triangles=(o.geometry.index?.count??o.geometry.attributes.position?.count??0)/3
    if(triangles>25000)return
    appendGeometry(out,o.geometry,o.matrixWorld,o.material,name,measured)
  })
  for(const d of layout.domains)for(const floor of d.plans){
    if(cut){
      for(const wall of floor.walls){
        if(wall.id==='og_bath_glass'||floor.id==='DG'&&wall.id==='dg_stair_mid')continue
        for(const solid of wallSolids(wall,wall.height??floor.height))appendBox(out,[solid.x,floor.elevation+solid.bottom,solid.z],[solid.width,solid.height,solid.depth],d.matrix,[.79,.77,.71])
      }
      // Hidden upper structure must still stop sky and cross-floor leakage.
      if(floor.id!=='DG'){
        const upper=floor.id==='EG'?'OG':'DG'
        for(const slab of floorSlabs(upper))appendBox(out,[slab.x,floor.elevation+floor.height,slab.z],[slab.width,.12,slab.depth],d.matrix,[.71,.69,.65])
      }
    }
    for(const item of floor.furniture){
      if(!['cabinet','counter','bed','sofa','chaise','bath','machine'].includes(item.kind))continue
      for(const b of furnitureVolumes(item)){
        const height=['sofa','chaise'].includes(item.kind)?Math.min(b.height,.55):b.height
        appendBox(out,[b.x,floor.elevation+(item.bottom??0)+b.bottom,b.z],[b.width,height,b.depth],d.matrix,[.52,.46,.39])
      }
    }
  }
  return finish(out)
}
const vehicles=['seat-leon-st-grey','seat-leon-st-red']
function vehiclePoseKey(model:SceneModel){
  return vehicles.map(name=>model.group.getObjectByName(name)).filter(Boolean).map(car=>{
    const p=car!.getWorldPosition(new T.Vector3()),q=car!.getWorldQuaternion(new T.Quaternion())
    return [...p.toArray().map(x=>Math.round(x*4)),...q.toArray().map(x=>Math.round(x*12))]
  }).join()
}
export function movingGeometry(model:SceneModel,measured=true):Triangles{
  const out:PackedGeometry={positions:[],albedo:[]}
  for(const door of model.doors){
    door.pivot.updateWorldMatrix(true,true)
    door.pivot.traverseVisible(o=>{
      if(o instanceof T.Mesh&&!o.userData.glazing&&o.name!=='opening-target'&&!(o instanceof T.InstancedMesh))appendGeometry(out,o.geometry,o.matrixWorld,o.material,o.name,measured)
    })
  }
  for(const name of vehicles){
    const car=model.group.getObjectByName(name)
    if(!car||!car.visible||hasAncestor(car,p=>!p.visible))continue
    car.updateWorldMatrix(true,true)
    const b=new T.Box3().setFromObject(car),size=b.getSize(new T.Vector3())
    if(size.x<.2||size.y<.2||size.z<.2)continue
    appendBox(out,asXYZ(b.min),asXYZ(size),new T.Matrix4(),[.22,.22,.21])
  }
  return finish(out)
}

type PhysicalFixture = { mesh:T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>; spec:{id:string;floor:string;room:string;lumens:number;kelvin:number;evening:number;beam:number;type:string;width:number;depth:number;direction?:number[]}; west:boolean }
function actualFixtures(model:SceneModel):PhysicalFixture[]{
  const result:PhysicalFixture[]=[]
  model.group.traverseVisible(o=>{
    if(!(o instanceof T.Mesh)||!o.name.endsWith('-diffuser')||!(o.material instanceof T.MeshStandardMaterial))return
    const fallback=fixtures.find(f=>f.id+'-diffuser'===o.name)
    const spec=o.userData.giFixture??fallback
    if(!spec||spec.exterior||!Number.isFinite(spec.lumens))return
    result.push({mesh:o as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>,spec,west:hasAncestor(o,n=>n.name==='house-west')})
  })
  return result
}
export function fixtureState(model:SceneModel,settings:SceneSettings,altitude:number,domains:Domain[]) {
  const current=actualFixtures(model),lamps:LampSample[]=[],fallback:PhotoLamp[]=[]
  for(const item of current){
    const {mesh,spec,west}=item
    const domain=domains.find(d=>d.side===(west?'west':'east')),floor=domain?.plans.find(f=>f.id===spec.floor)
    const world=mesh.getWorldPosition(new T.Vector3()),local=world.clone().applyMatrix4(domain?.inverse??new T.Matrix4())
    const room=fixtureRoom(floor,spec,local.x,local.z)
    const key=(west?'west-':'')+spec.floor+'-'+room
    const factor=fixtureLightFactor(settings,key,spec.id,spec.evening,altitude)
    mesh.material.emissiveIntensity=factor*5
    const point=world, direction=spec.direction?v(spec.direction as XYZ):
      spec.type==='uplight'?new T.Vector3(.12,1,0):spec.type==='sconce'?new T.Vector3(1,-.4,0):new T.Vector3(0,-1,0)
    // For actual mounted shades use their physical world transform. A plane
    // emits along its visible normal, actual aim metadata handles opal globes.
    if(!spec.direction&&['linear','linear-pendant','strip','task','sconce','uplight'].includes(spec.type))direction.set(0,0,-1).transformDirection(mesh.matrixWorld)
    else if(spec.direction)direction.transformDirection(mesh.parent?.matrixWorld??new T.Matrix4())
    direction.normalize()
    if(spec.beam<=200)point.addScaledVector(direction,spec.type==='uplight'?.055:.035)
    const color=mesh.material.emissive.clone()
    // Normalize photometric chroma so energy is controlled by lumens, not
    // by the artist's sRGB color value.
    const max=Math.max(.001,color.r,color.g,color.b);color.multiplyScalar(1/max)
    // Longer physical lenses emit from their actual mounted geometry. Local
    // X/Y are the lens axes; matrixWorld handles any slope or partner mirror.
    const length=Math.max(spec.width,spec.depth),minor=Math.min(spec.width,spec.depth)
    let samples:LampSample['samples']
    if(['linear','linear-pendant','strip','uplight'].includes(spec.type)&&length>=.45&&length>=minor*2.5){
      const count=length>.9?5:3,axis=new T.Vector3(spec.width>=spec.depth?1:0,spec.width>=spec.depth?0:1,0).transformDirection(mesh.matrixWorld)
      samples=Array.from({length:count},(_,i)=>({point:asXYZ(point.clone().addScaledVector(axis,length*((i+.5)/count-.5))),weight:1/count,radius:Math.max(.025,minor/2,length/(2*count))}))
    }
    lamps.push({id:(west?'west-':'')+spec.id,region:domain?.regions.get(spec.floor+'-'+room),point:asXYZ(point),direction:asXYZ(direction),rgb:[color.r,color.g,color.b],lumens:spec.lumens,beam:spec.beam,radius:length/2,factor,kind:spec.type,lensWidth:minor,samples})
    if(!west&&factor>.001){
      const localPoint=point.clone().applyMatrix4(domain?.inverse??new T.Matrix4())
      fallback.push({floor:spec.floor as FloorId,room,x:localPoint.x,y:localPoint.y,z:localPoint.z,lumens:spec.lumens*factor})
    }
  }
  return {lamps,fallback}
}

export function activeGiApertures(model:SceneModel,layout:Layout){
  return layout.apertures.filter(a=>{
    if(a.shade)return true
    const door=model.doors.find(d=>d.id===a.id)
    return !door||door.amount>.001
  })
}
function shadeState(model:SceneModel):Record<string,Shade>{
  const result:Record<string,Shade>={}
  model.group.traverseVisible(o=>{
    if(!o.userData.sunshadeKind)return
    const west=hasAncestor(o,p=>p.name==='house-west')
    const id=(west?'west-':'')+(o.userData.raffstore??o.name.replace(/-roller$/,''))
    const extension=Number(o.userData.extension??0),tilt=Number(o.userData.tilt??0)
    result[id]={extension:T.MathUtils.clamp(extension,0,1),tilt:T.MathUtils.clamp(tilt,0,75)}
  })
  return result
}
/** Determine rooms from physical plan openings and lamp positions; only
 * open air can extend the temporary invalidation across a room boundary. */
function transitionTopology(layout:Layout,state:Omit<LightState,'dynamic'>):RegionTopology {
  const regions=[...new Set(layout.domains.flatMap(d=>[...d.regions.values()]))]
  const lampRegions=new Map<string,number>(),apertureRegions=new Map<string,number[]>(),doorRegions=new Map<string,number[]>()
  const connections:[number,number][]=[],glazedOpenings=new Set<string>()
  for(const lamp of state.lamps){
    const p=v(lamp.point),label=lamp.region||roomLabelAt(layout.domains,p)||roomLabelAt(layout.domains,p.clone().add(new T.Vector3(0,-.22,0)))
    if(label)lampRegions.set(lamp.id,label)
  }
  for(const a of layout.apertures){
    const p=v(a.point).addScaledVector(v(a.normal),-.30)
    const label=roomLabelAt(layout.domains,p)||roomLabelAt(layout.domains,p.clone().add(new T.Vector3(0,-.30,0)))
    if(!label)continue
    const list=apertureRegions.get(a.id)??[]
    if(!list.includes(label))list.push(label)
    apertureRegions.set(a.id,list)
    doorRegions.set(a.id,list)
  }
  for(const d of layout.domains){
    const prefix=d.side==='west'?'west-':''
    let below=0
    for(const f of d.plans.slice().sort((a,b)=>a.elevation-b.elevation)){
      const stair=d.regions.get(f.id+'-stairs')??0,landing=d.regions.get(f.id+'-'+stairLanding(f)?.id)??0
      if(stair&&landing&&stair!==landing)connections.push([stair,landing])
      if(stair&&below&&f.id!=='KG')connections.push([below,stair])
      below=stair
      for(const w of f.walls)for(const o of w.openings){
        const id=prefix+f.id+'-'+o.id
        if(o.kind==='window'){
          // Secondary sash still belongs to the same physical aperture.
          const list=apertureRegions.get(id)
          if(list){doorRegions.set(id+'-secondary',list);doorRegions.set(id+'-tertiary',list)}
          for(const suffix of ['','-secondary','-tertiary'])glazedOpenings.add(id+suffix)
          continue
        }
        if(o.kind!=='door'&&o.kind!=='passage')continue
        if(o.glazed)glazedOpenings.add(id)
        const axis=w.axis==='x',x=w.x+(axis?o.start+o.width/2:w.width/2),z=w.z+(axis?w.depth/2:o.start+o.width/2)
        const dx=axis?0:w.width/2+.065,dz=axis?w.depth/2+.065:0
        const labels=[domainFloorLabel(d,f,x-dx,z-dz),domainFloorLabel(d,f,x+dx,z+dz)].filter(Boolean)
        const distinct=[...new Set(labels)]
        if(distinct.length)doorRegions.set(id,distinct)
        if(o.kind==='passage'&&distinct.length===2)connections.push([distinct[0],distinct[1]])
      }
    }
  }
  return {regions,lampRegions,apertureRegions,doorRegions,connections,glazedOpenings}
}
/** Temporary room-local fallback uses CURRENT fixture states and actual
 * shutter aperture transmission. It contains no light from disabled sources.
 * The complete solver replaces it in a short smooth transition. */
function transitionFallback(layout:Layout,snapshot:SourceSnapshot,topology:RegionTopology){
  const area=new Map<number,number>(),colors=new Float32Array(256*3)
  for(const d of layout.domains)for(const f of d.plans){
    for(const room of f.rooms){
      const label=d.regions.get(f.id+'-'+room.id)
      if(label)area.set(label,(area.get(label)??0)+room.parts.reduce((n,p)=>n+p.width*p.depth,0))
    }
    const label=d.regions.get(f.id+'-stairs')
    if(label&&!f.rooms.some(r=>d.regions.get(f.id+'-'+r.id)===label))area.set(label,(area.get(label)??0)+stairOpeningPartsFor(f.id).reduce((n,p)=>n+p.width*p.depth,0))
  }
  const add=(id:number,rgb:XYZ,energy:number)=>{for(let k=0;k<3;k++)colors[id*3+k]+=rgb[k]*energy/Math.max(3,area.get(id)??8)}
  for(const lamp of snapshot.light.lamps){
    const label=topology.lampRegions.get(lamp.id)
    if(label&&lamp.factor>.001)add(label,lamp.rgb,lamp.factor*lamp.lumens*.006)
  }
  for(const aperture of snapshot.light.apertures){
    const label=topology.apertureRegions.get(aperture.id)?.[0]
    if(!label)continue
    const normal=v(aperture.normal)
    // A conservative sky quadrature incl elevated light. Fully shut
    // lamellas/rollers cannot leave the old open-window ambient behind.
    const transmission=.55*shadeTransmission(aperture,snapshot.light.shades[aperture.id],normal)+.45*shadeTransmission(aperture,snapshot.light.shades[aperture.id],normal.clone().add(new T.Vector3(0,.65,0)).normalize())
    add(label,[1,.98,.95],aperture.area*snapshot.light.daylight*transmission*3.0*INTERIOR_SKY_GAIN)
  }
  const original=colors.slice()
  const edges=[...topology.connections]
  for(const [id,labels] of topology.doorRegions)if(labels.length===2&&(snapshot.doors[id]??0)>.015)edges.push([labels[0],labels[1]])
  // One bounded transfer for a connected dark hall rather than blanket fill.
  for(const [x,y] of edges)for(let k=0;k<3;k++){
    colors[x*3+k]=Math.max(colors[x*3+k],original[y*3+k]*.35)
    colors[y*3+k]=Math.max(colors[y*3+k],original[x*3+k]*.35)
  }
  return colors
}
function texture3d(bytes:Uint8Array,dims:XYZ){
  const texture=new T.Data3DTexture(bytes,...dims)
  texture.format=T.RGBAFormat;texture.type=T.UnsignedByteType
  texture.minFilter=texture.magFilter=T.NearestFilter;texture.unpackAlignment=1
  texture.generateMipmaps=false;texture.colorSpace=T.NoColorSpace;texture.needsUpdate=true
  return texture
}
function labelTexture(layout:Layout){
  const bytes=new Uint8Array(layout.labels.bytes.length+layout.thresholds.indices.length)
  bytes.set(layout.labels.bytes)
  bytes.set(layout.thresholds.indices,layout.labels.bytes.length)
  const t=new T.DataTexture(bytes,layout.labels.dims.x,layout.labels.dims.y*5,T.RGBAFormat,T.UnsignedByteType)
  t.minFilter=t.magFilter=T.NearestFilter;t.generateMipmaps=false;t.colorSpace=T.NoColorSpace;t.needsUpdate=true
  return t
}

// Shared receiver policy: the CPU regression samples the exact same
// distances and support range as the generated GLSL below.
export const GI_RECEIVER_OFFSETS=[.055,.10,.18] as const
export const GI_ROOM_SUPPORT_RANGE=[.025,.19] as const
const shaderCommon=`
uniform highp sampler3D giEnergy,giDirection;
uniform sampler2D giRooms,giRoomMean,giLampDirect,giRegionState;
vec3 giContactFlow;
float giTransitionRegion,giFineDirectFraction,giPeer,giPeerMix;
#ifdef GI_SURFACE_REFINED
uniform sampler2D giSurface;
uniform vec4 giSurfaceBounds,giSurfaceSize;
uniform float giSurfaceEnabled;
#endif
uniform vec4 giLocalPos[2],giLocalColor[2],giLocalAim[2];
uniform float giLampAtlasWidth;
uniform vec3 giOrigin,giDims;
uniform vec4 giRoomGrid;
uniform vec2 giHouseZ;
uniform vec4 giExteriorEnvelopes[2],giEntryRecess;
uniform float giStep,giBlend,giSpillEnabled,giSunlit;
varying vec3 giWorldPosition;
${paneShader}
${doorwayShader}
vec3 giRoomsAt(vec3 p){
  int level=p.y>=6.03 ? 3 : p.y>=3.03 ? 2 : p.y>=0.0 ? 1 : 0;
  if(p.y< -2.91)return vec3(0.);
  // Room map is two-dimensional by storey, but attic receivers terminate at
  // the actual roof underside rather than lighting the roof/PV outdoors.
  float z=p.z-(p.x<0. ? giHouseZ.y : giHouseZ.x);
  if(level==3 && p.y>6.03+${house.knee} + min(z-${house.north},${house.south}-z)*${Math.tan(house.pitch*Math.PI/180)}+.015)return vec3(0.);
  vec2 ij=floor((p.xz-giRoomGrid.xy)/.10);
  if(ij.x<0. || ij.y<0. || ij.x>=giRoomGrid.z || ij.y>=giRoomGrid.w)return vec3(0.);
  vec4 rooms=round(texelFetch(giRooms,ivec2(int(ij.x),int(ij.y)+level*int(giRoomGrid.w)),0)*255.);
  if(level==1 && rooms.a<255. && rooms.g>.5 && p.y>=rooms.a*.01)rooms.r=rooms.g;
  return rooms.rgb;
}
float giRoom(vec3 p){return giRoomsAt(p).r;}
bool giWithin(vec4 bounds,vec2 xz){return all(greaterThanEqual(xz,bounds.xy))&&all(lessThanEqual(xz,bounds.zw));}
bool giOutside(vec3 p){
  if(p.y<${construction.terrain-.10})return false;
  if(p.y<2.6 && giWithin(giEntryRecess,p.xz))return true;
  for(int i=0;i<2;i++){
    vec4 envelope=giExteriorEnvelopes[i];
    float roof=6.03+${house.knee}+${roofVerticalThickness}+min(p.z-envelope.y-${house.north},envelope.w-p.z-(${house.depth}-${house.south}))*${Math.tan(house.pitch*Math.PI/180)};
    if(giWithin(envelope,p.xz)&&p.y<roof-.015)return false;
  }
  return true;
}
bool giSample(vec3 P, vec3 N, out vec3 irradiance, out vec3 flow, out float strength,out bool exterior){
  // Classify from the geometric face, not the sampled micro-normal. Probe
  // just into the exposed air first; the larger step is only for recessed
  // frames/reveals and a missing room texel, never through an owned region.
  vec3 p=P+N*${GI_RECEIVER_OFFSETS[0]};
  float region=giRoom(p);
  if(region<.5){p=P+N*${GI_RECEIVER_OFFSETS[1]};region=giRoom(p);}
  if(region<.5){p=P+N*${GI_RECEIVER_OFFSETS[2]};region=giRoom(p);}
  // White attic skylight lining/reveal sits above the inclined interior
  // roof plane. Project its receiver just into actual attic air. The marker
  // is per material, never on exterior roofing, metal or glazing.
  #ifdef GI_ROOF_REVEAL
    if(region<.5){
      p=P+N*${GI_RECEIVER_OFFSETS[0]};
      float z=p.z-(p.x<0. ? giHouseZ.y : giHouseZ.x);
      float roofY=6.03+${house.knee}+min(z-${house.north},${house.south}-z)*${Math.tan(house.pitch*Math.PI/180)};
      p.y=min(p.y,roofY-.12);
      region=giRoom(p);
      if(region<.5){p.xz=P.xz;region=giRoom(p);}
    }
  #endif
  // A masonry window reveal is physically recessed outside the floor-area
  // polygon. Its roomward half is tagged at mesh creation, independently
  // of the exterior coating. Project only this receiver into its own room.
  #ifdef GI_WALL_REVEAL
    if(region<.5){
      p=P+N*${GI_RECEIVER_OFFSETS[0]};
      bool mirrored=P.x<0.;
      vec4 envelope=mirrored?giExteriorEnvelopes[1]:giExteriorEnvelopes[0];
      float innerWest=mirrored?envelope.z-${house.east}:envelope.x+${house.west};
      float innerEast=mirrored?envelope.z-${house.west}:envelope.x+${house.east};
      p.x=clamp(p.x,innerWest+.055,innerEast-.055);
      p.z=clamp(p.z,envelope.y+${house.north}+.055,envelope.y+${house.south}-.055);
      if(!mirrored&&P.y<2.6&&giEntryRecess.x<giEntryRecess.z
        &&P.z>=giEntryRecess.y&&P.z<=giEntryRecess.w
        &&P.x>=giEntryRecess.x-${construction.exteriorWall}-.001){
        p.x=min(p.x,giEntryRecess.x-${construction.exteriorWall}-.055);
      }
      region=giRoom(p);
    }
  #endif
  exterior=false;
  if(region<.5){
    #if defined(GI_ROOF_REVEAL) || defined(GI_WALL_REVEAL)
      return false;
    #else
      p=P+N*${GI_RECEIVER_OFFSETS[0]};
      if(!giOutside(p))return false;
      exterior=true;
      if(giSpillEnabled<.5)return false;
      region=${GI_EXTERIOR.toFixed(1)};
    #endif
  }
  // Share the trilinear footprint through the actual stair aperture.
  // Both sides use the same pair at the boundary, including the fallback
  // room means when the nearest probes are inside the stair structure.
  float other=0., across=0.;
  float seam=p.y<4.53 ? 3.03 : 6.03;
  if(!exterior && abs(p.y-seam)<giStep){
    vec3 rooms=giRoomsAt(p);
    other=p.y<seam?rooms.b:rooms.g;
    if(other>.5)across=1.-smoothstep(0.,giStep,abs(p.y-seam));
  }
  if(!exterior&&N.y>.8&&across<=0.)giThreshold(p,region,other,across);
  giTransitionRegion=region;
  vec3 grid=(p-giOrigin)/giStep;
  if(exterior&&(any(lessThan(grid,vec3(-1.)))||any(greaterThan(grid,giDims))))return false;
  ivec3 cell=ivec3(floor(grid));
  vec3 f=fract(grid);
  irradiance=vec3(0.);flow=vec3(0.);strength=0.;
  vec2 direct=vec2(0.);
  for(int z=0;z<2;z++)for(int y=0;y<2;y++)for(int x=0;x<2;x++){
    ivec3 q=cell+ivec3(x,y,z);
    if(any(lessThan(q,ivec3(0)))||any(greaterThanEqual(q,ivec3(giDims))))continue;
    vec4 dir=texelFetch(giDirection,q,0);
    float id=round(dir.a*255.);
    float connected=id==region?1.:(id==other?across:0.);
    if(connected<=0.)continue;
    vec4 e=texelFetch(giEnergy,q,0);
    float w=(x==0?1.-f.x:f.x)*(y==0?1.-f.y:f.y)*(z==0?1.-f.z:f.z)*e.a*connected;
    vec3 rgb=e.rgb*e.rgb*${GI_MAX_ENERGY.toFixed(1)};
    irradiance+=rgb*w;
    // A dark probe has no directional power. Interpolate the first
    // moment, not unit directions, before subtracting local spotlights.
    flow+=(dir.rgb*2.-1.)*w*dot(rgb,vec3(.2126,.7152,.0722));
    strength+=w;
    for(int k=0;k<2;k++){
      if(exterior||giLocalPos[k].w<0.)continue;
      int flatIndex=((q.z*int(giDims.y)+q.y)*int(giDims.x)+q.x)+int(giLocalPos[k].w)*int(giDims.x*giDims.y*giDims.z);
      int atlasWidth=int(giLampAtlasWidth);
      float e=texelFetch(giLampDirect,ivec2(flatIndex%atlasWidth,flatIndex/atlasWidth),0).r;
      direct[k]+=e*e*4.0*w;
    }
  }
  // Exterior receives only actual valid spill probes, never a room mean.
  // In an occupied room the confidence must not switch from fully replaced
  // GI below .025 to fully unshaded legacy ambient just above it. At a sparse
  // corner that discontinuity was visible as a sharp white strip.
  vec4 mean=exterior?vec4(0.):texelFetch(giRoomMean,ivec2(int(region),0),0);
  float support=smoothstep(${GI_ROOM_SUPPORT_RANGE[0]},${GI_ROOM_SUPPORT_RANGE[1]},strength);
  vec3 roomEnergy=mean.rgb*mean.rgb*${GI_MAX_ENERGY.toFixed(1)}*.84;
  if(across>0.){
    vec4 peer=texelFetch(giRoomMean,ivec2(int(other),0),0);
    if(peer.a>.5){
      roomEnergy=mix(roomEnergy,peer.rgb*peer.rgb*${GI_MAX_ENERGY.toFixed(1)}*.84,mean.a>.5?.5*across:1.);
      mean.a=1.;
    }
  }
  if(strength<${GI_ROOM_SUPPORT_RANGE[0]}){
    if(mean.a<.5)return false;
    irradiance=roomEnergy;flow=vec3(0.);strength=${GI_ROOM_SUPPORT_RANGE[1]};
    return true;
  }
  irradiance/=strength;flow/=strength;direct/=strength;
  if(exterior){flow/=max(.00001,dot(irradiance,vec3(.2126,.7152,.0722)));return true;}
  // Remove exactly the cached direct component replaced by a shadowed local
  // GPU spotlight. Indirect transport from that lamp stays in the atlas.
  vec3 luma=vec3(.2126,.7152,.0722);
  vec3 moment=flow;
  for(int k=0;k<2;k++){
    if(giLocalPos[k].w<0.)continue;
    vec3 incoming=normalize(giLocalPos[k].xyz-p);
    // The stored value already includes the exact beam lobe and occlusion.
    // Multiplying by the lobe again would retain duplicate direct light.
    vec3 removed=direct[k]*giLocalColor[k].rgb*giLocalColor[k].w;
    irradiance=max(vec3(0.),irradiance-removed);
    moment-=incoming*dot(removed,luma);
  }
  if(mean.a>.5){
    irradiance=mix(roomEnergy,irradiance,support);
    moment*=support;
    strength=${GI_ROOM_SUPPORT_RANGE[1]};
  }
  flow=clamp(moment/max(.00001,dot(irradiance,luma)),vec3(-1.),vec3(1.));
  return true;
}
#ifdef GI_SURFACE_REFINED
// Same linear diffuse field; finer direct-source sampling + unchanged
// transported residual replace the coarse field only on this real floor.
void giRefineSurface(vec3 P,vec3 N,inout vec3 energy,inout vec3 flow) {
  if(giSurfaceEnabled<.5||abs(giTransitionRegion-giSurfaceSize.w)>.25||N.y<.995||abs(P.y-giSurfaceSize.z)>.008)return;
  vec2 extent=giSurfaceBounds.zw-giSurfaceBounds.xy;
  vec2 uv=(P.xz-giSurfaceBounds.xy)/extent;
  if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.))))return;
  vec2 edge=min(uv,1.-uv)*extent;
  float edgeConfidence=smoothstep(0.,.26,min(edge.x,edge.y));
  if(edgeConfidence<.001)return;
  vec2 coord=uv*(giSurfaceSize.xy-1.);
  ivec2 base=ivec2(floor(coord));
  vec2 f=fract(coord);
  vec3 localEnergy=vec3(0.),localMoment=vec3(0.);
  vec2 direct=vec2(0.);
  float exactDirectLuma=0.,coverage=0.;
  // Manual bilinear sampling of linear float texels. No dependence on
  // optional float-linear filtering extensions or sqrt-encoded byte mixes.
  for(int z=0;z<2;z++)for(int x=0;x<2;x++){
    ivec2 q=min(base+ivec2(x,z),ivec2(giSurfaceSize.xy)-1);
    ivec2 tc=ivec2(q.x*3,q.y);
    vec4 a=texelFetch(giSurface,tc,0);
    float w=(x==0?1.-f.x:f.x)*(z==0?1.-f.y:f.y)*a.a;
    vec4 b=texelFetch(giSurface,tc+ivec2(1,0),0),c=texelFetch(giSurface,tc+ivec2(2,0),0);
    localEnergy+=a.rgb*w;localMoment+=b.rgb*w;
    direct+=vec2(b.a,c.r)*w;exactDirectLuma+=c.g*w;coverage+=w;
  }
  if(coverage<.025)return;
  localEnergy/=coverage;localMoment/=coverage;direct/=coverage;exactDirectLuma/=coverage;
  const vec3 luma=vec3(.2126,.7152,.0722);
  // Same GPU slots and exact source IDs as the primary field. Subtract the
  // fine visible direct term once, retaining its transported residual.
  for(int k=0;k<2;k++){
    if(giLocalPos[k].w<0.)continue;
    vec3 incoming=normalize(giLocalPos[k].xyz-(P+N*.055));
    vec3 removed=direct[k]*giLocalColor[k].rgb*giLocalColor[k].w;
    localEnergy=max(vec3(0.),localEnergy-removed);
    localMoment-=incoming*dot(removed,luma);
    exactDirectLuma=max(0.,exactDirectLuma-dot(removed,luma));
  }
  float confidence=edgeConfidence*smoothstep(.025,.85,coverage);
  float oldLuma=max(.00001,dot(energy,luma)),newLuma=max(.00001,dot(localEnergy,luma));
  vec3 localFlow=clamp(localMoment/newLuma,vec3(-1.),vec3(1.));
  energy=mix(energy,localEnergy,confidence);
  flow=clamp(mix(flow*oldLuma,localFlow*newLuma,confidence)/max(.00001,dot(energy,luma)),vec3(-1.),vec3(1.));
  // Existing contact atlas modulates only the portion not already resolved
  // by exact local occluder rays. Use luminance-weighted direct proportion.
  giFineDirectFraction=clamp(confidence*exactDirectLuma/max(.00001,dot(energy,luma)),0.,1.);
}
#endif
`
const shaderOverride=`
  giFineDirectFraction=0.;giContactFlow=vec3(0.);
  if(giBlend>.001){
    vec3 normalWorld=inverseTransformDirection(normal,viewMatrix);
    vec3 irradiance,flow;
    float weight;
    bool exterior;
    // Normal/bump maps are a shading detail, never a reason to relocate a
    // receiver. Derivatives give the real triangle plane even for smoothed
    // furniture; orient it consistently with Three's pre-map normal.
    vec3 surfaceFacing=inverseTransformDirection(nonPerturbedNormal,viewMatrix);
    vec3 plane=cross(dFdx(giWorldPosition),dFdy(giWorldPosition));
    vec3 surfaceNormal=dot(plane,plane)>1e-18?normalize(plane):surfaceFacing;
    if(dot(surfaceNormal,surfaceFacing)<0.)surfaceNormal=-surfaceNormal;
    giTransitionRegion=0.;giPeer=0.;giPeerMix=0.;
    bool giValid=giSample(giWorldPosition,surfaceNormal,irradiance,flow,weight,exterior);
    #ifdef GI_SURFACE_REFINED
      if(giValid&&!exterior)giRefineSurface(giWorldPosition,surfaceNormal,irradiance,flow);
    #endif
    if(giTransitionRegion>.5&&giTransitionRegion<255.){
      vec4 local=texelFetch(giRegionState,ivec2(int(giTransitionRegion),0),0);
      if(giPeerMix>0.){
        vec4 peer=texelFetch(giRegionState,ivec2(int(giPeer),0),0);
        local.rgb=sqrt(mix(local.rgb*local.rgb,peer.rgb*peer.rgb,giPeerMix));
        local.a=mix(local.a,peer.a,giPeerMix);
      }
      if(local.a<.999){
        giFineDirectFraction*=local.a;
        vec3 currentFallback=local.rgb*local.rgb*4.;
        if(giValid){
          float l0=dot(currentFallback,vec3(.2126,.7152,.0722));
          float l1=dot(irradiance,vec3(.2126,.7152,.0722));
          vec3 moment=flow*l1*local.a;
          irradiance=mix(currentFallback,irradiance,local.a);
          flow=moment/max(.00001,mix(l0,l1,local.a));
          weight=mix(.19,weight,local.a);
        }else{irradiance=currentFallback;flow=vec3(0.);weight=.19;}
        giValid=true;exterior=false;
      }
    }
    if(exterior){
      // The exterior gets a broad sky and ground bounce even when the
      // night-time window spill volume is disabled. Never fill a room on
      // account of a missing probe or an occluded pane.
      float skyView=normalWorld.y*.5+.5;
      vec3 dome=mix(vec3(.24,.205,.168),vec3(.62,.79,1.04),skyView);
      reflectedLight.indirectDiffuse+=material.diffuseColor*dome*.67*giSunlit*giBlend;
      // Preserve facade midtones with a gentle highlight shoulder.
      float beam=dot(reflectedLight.directDiffuse,vec3(.2126,.7152,.0722));
      reflectedLight.directDiffuse/=1.+giSunlit*(.48+.205*beam);
    }
    if(giValid){
      if(!exterior)giContactFlow=flow;
      float directional=clamp(1.+mix(1.06,1.76,giSunlit)*dot(normalWorld,flow),.14,2.42);
      float blend=giBlend*smoothstep(${GI_ROOM_SUPPORT_RANGE[0]},${GI_ROOM_SUPPORT_RANGE[1]},weight);
      // Replace (do NOT add) the legacy indoor diffuse/ambient contribution.
      // Direct sun and its shadow map still enter Three's direct response.
      if(exterior){
        // Exterior sky/sun and real outdoor Spots remain intact. Outgoing
        // diffuse radiance from actual windows is added only where received,
        // never as a façade/ground flood or camera-relative spotlight.
        reflectedLight.indirectDiffuse+=material.diffuseColor*irradiance*max(0.,dot(normalWorld,flow))*blend;
      }else{
        // Keep daylight headroom for the direct sun. A single luminance
        // shoulder preserves hue and texture contrast near large openings.
        vec3 diffuseField=irradiance*directional;
        float brightness=dot(diffuseField,vec3(.2126,.7152,.0722));
        diffuseField/=1.+giSunlit*(.34*smoothstep(.04,.65,brightness)+.28*brightness);
        reflectedLight.indirectDiffuse=mix(reflectedLight.indirectDiffuse,material.diffuseColor*diffuseField,blend);
      }
      vec3 eye=inverseTransformDirection(normalize(vViewPosition),viewMatrix);
      vec3 reflection=reflect(-eye,normalWorld);
      float gloss=pow(1.-material.roughness,2.);
      float fresnel=.04+.40*pow(1.-clamp(dot(normalWorld,eye),0.,1.),5.);
      vec3 reflected=irradiance*max(.20,1.+dot(reflection,flow))*mix(vec3(fresnel),diffuseColor.rgb,metalnessFactor)*gloss;
      if(!exterior){
        // A broad sky lobe from the actual local incoming direction.
        // No camera-mounted fill, and no glint after closing the blinds.
        float coherence=length(flow);
        float alignment=max(0.,dot(reflection,flow)/max(.001,coherence));
        float highlight=pow(alignment,mix(18.,2.,material.roughness))*coherence;
        reflectedLight.indirectSpecular+=reflected*blend*(.22+giSunlit*highlight*.66);
        if(gloss>.008){
          vec3 highlights=giAreaHighlights(giWorldPosition,reflection,material.roughness,giTransitionRegion);
          if(giPeerMix>0.)highlights=mix(highlights,giAreaHighlights(giWorldPosition,reflection,material.roughness,giPeer),giPeerMix);
          float power=smoothstep(.02,.42,dot(irradiance,vec3(.2126,.7152,.0722)));
          vec3 F=mix(vec3(.042+.65*pow(1.-clamp(dot(normalWorld,eye),0.,1.),5.)),diffuseColor.rgb,metalnessFactor);
          reflectedLight.indirectSpecular+=highlights*F*pow(1.-material.roughness,1.6)*blend*power;
        }
      }
    }
  }
  // REALTIME_GI_BAKED_BLEND
`

 /** A bounded world-space priority for supplemental high-frequency shadow
 * lamps. It deliberately contains no camera position, room, projection or
 * visibility test. Every other lamp remains present in the world probe field. */
export function localLampPriority(lamp:LampSample){
  // Do not replace a real extended source with a spot at the center:
  // this would subtract the correct aggregate and re-add incorrect energy.
  if(lamp.factor<=.01||lamp.beam>200||(lamp.samples?.length??0)>1)return 0
  const role=lamp.kind==='uplight'?1.75:lamp.kind==='linear'||lamp.kind==='linear-pendant'?1.22:1
  return role*Math.sqrt(Math.max(.02,lamp.factor*lamp.lumens/1000))
}
export function stableLocalLampSelection(lamps:LampSample[],limit:number){
  return lamps.map((lamp,index)=>({lamp,index,priority:localLampPriority(lamp)}))
    .filter(x=>x.priority>.025).sort((a,b)=>b.priority-a.priority||a.lamp.id.localeCompare(b.lamp.id)||a.index-b.index).slice(0,limit)
}

/** One existing renderer, camera, loop and geometry. No mesh reassignment,
 * no extra GPU passes for GI, no camera freezing or path-tracing. */
export function createRealtimeGi(options:Options){
  const {renderer,model,sun,sky,ambient,people}=options
  let disposed=false,layout=buildGiLayout(model,options.settings,options.floors,options.mobile,options.furnished)
  let measuredAlbedo=options.measuredTextureAlbedo??true
  let settings=options.settings,revision=0,stateRevision=0,worker:Worker|undefined,initialized=false,busy=false,dirty=true,requested=true
  let cacheHit=false
  let ready=false,pending=false,failed='',rays=0,probes=0,exteriorProbes=0,spillWindows=0,spillEnergy=0,lastSolveMs=0,lastKey='',geometryKey='',lastSent=-Infinity
  let lastRender=0,restoreLamps:(()=>void)|undefined,rebuildAt=0,lastScan=0,lastVehicleKey=vehiclePoseKey(model),lastVehicleCheck=0
  let acceptedRevision=-1,displayedRevision=-1,blendProgress=0,displayedBlend=0
  let frame=emptyField(layout.grid.labels.length)
  // WebGL2 float data textures with nearest texelFetch require no optional
  // linear-filter extension. Restrict additional sampler to the oak-floor
  // program and conservatively require the baseline mobile sampler budget.
  const allowSurface=(renderer.capabilities.maxTextures??16)>=16
  let surfaceDescriptor:SurfacePatchDescriptor|undefined,surfaceVisible=true
  let texSurface=new T.DataTexture(new Float32Array(4),1,1,T.RGBAFormat,T.FloatType)
  texSurface.minFilter=texSurface.magFilter=T.NearestFilter;texSurface.needsUpdate=true
  let surfaceStats:{samples:number;valid:number;rays:number;milliseconds:number;width:number;height:number}|undefined
  const surfaceMaterials=new Set<T.Material>()
  const eastHouse=layout.domains.find(d=>d.side==='east')?.group
  if(allowSurface)eastHouse?.traverseVisible(o=>{if(o instanceof T.Mesh&&o.name==='EG-slab'){const m=Array.isArray(o.material)?o.material[2]:o.material;if(m)surfaceMaterials.add(m)}})
  let transition:{from:DisplayField;to:DisplayField;weights:Uint8Array;start:number}|undefined
  let previousState:SourceSnapshot|undefined
  let requestedTopology:RegionTopology|undefined
  let accepted:{result:ProbeResult;lamps:readonly LampSample[]}|undefined
  let inFlight:{revision:number;stateRevision:number;lamps:readonly LampSample[]}|undefined
  const regionWeights=new Uint8Array(256)
  let fallbackColors=new Float32Array(256*3)
  const regionBytes=new Uint8Array(256*4)
  const texRegionState=new T.DataTexture(regionBytes,256,1,T.RGBAFormat,T.UnsignedByteType)
  texRegionState.minFilter=texRegionState.magFilter=T.NearestFilter;texRegionState.needsUpdate=true
  let texEnergy=texture3d(frame.energy,layout.grid.dims)
  let texDirection=texture3d(frame.direction,layout.grid.dims)
  let texRooms=labelTexture(layout)
  const roomTable=new Float32Array(256*4*tableRows)
  const texRoomMean=new T.DataTexture(roomTable,256,tableRows,T.RGBAFormat,T.FloatType)
  texRoomMean.minFilter=texRoomMean.magFilter=T.NearestFilter;texRoomMean.needsUpdate=true
  const makeDirectAtlas=()=>{
    const width=Math.min(1024,renderer.capabilities.maxTextureSize),height=Math.max(1,Math.ceil(frame.direct.length/width))
    const tex=new T.DataTexture(new Uint8Array(width*height),width,height,T.RedFormat,T.UnsignedByteType)
    tex.minFilter=tex.magFilter=T.NearestFilter;tex.unpackAlignment=1;tex.needsUpdate=true
    return tex
  }
  let texLampDirect=makeDirectAtlas()
  const localLights=Array.from({length:options.mobile?1:2},()=>new T.SpotLight(0xffe6ce,0,9,1.10,.35,2))
  const localSelection:(string|undefined)[]=[undefined,undefined]
  const installedSelection:(string|undefined)[]=[undefined,undefined]
  const localGroup=new T.Group();localGroup.name='realtime-local-lamps'
  for(const l of localLights){l.visible=false;l.castShadow=true;l.shadow.mapSize.set(options.mobile?512:1024,options.mobile?512:1024);l.shadow.camera.near=.04;l.shadow.camera.far=9;l.shadow.normalBias=.006;l.shadow.bias=-.00006;l.shadow.radius=2;localGroup.add(l,l.target)}
  options.scene.add(localGroup)
  const envelopeUniform=(b?:ExteriorEnvelope)=>b?new T.Vector4(b.minX,b.minZ,b.maxX,b.maxZ):new T.Vector4(1,1,-1,-1)
  const uniforms={
    giEnergy:{value:texEnergy},giDirection:{value:texDirection},giRooms:{value:texRooms},
    giRoomMean:{value:texRoomMean},giLampDirect:{value:texLampDirect},giLampAtlasWidth:{value:texLampDirect.image.width},giRegionState:{value:texRegionState},
    giSurface:{value:texSurface},giSurfaceBounds:{value:new T.Vector4()},giSurfaceSize:{value:new T.Vector4()},giSurfaceEnabled:{value:0},
    giLocalPos:{value:[new T.Vector4(0,0,0,-1),new T.Vector4(0,0,0,-1)]},
    giLocalColor:{value:[new T.Vector4(),new T.Vector4()]},
    giLocalAim:{value:[new T.Vector4(),new T.Vector4()]},
    giOrigin:{value:v(layout.grid.origin)},giDims:{value:v(layout.grid.dims)},giStep:{value:layout.grid.step},
    giRoomGrid:{value:new T.Vector4(...layout.labels.origin.toArray(),...layout.labels.dims.toArray())},
    giHouseZ:{value:new T.Vector2(layout.domains[0]?.offsetZ??0,layout.domains[1]?.offsetZ??layout.domains[0]?.offsetZ??0)},
    giExteriorEnvelopes:{value:[envelopeUniform(layout.exterior[0]),envelopeUniform(layout.exterior[1])]},giEntryRecess:{value:envelopeUniform(layout.recess)},
    giSunlit:{value:0},giBlend:{value:0},giSpillEnabled:{value:0},
  }
  const hooks=new Map<T.MeshStandardMaterial,{compile:T.MeshStandardMaterial['onBeforeCompile'];key:T.MeshStandardMaterial['customProgramCacheKey'];ourCompile:T.MeshStandardMaterial['onBeforeCompile']}>()
  function installMaterials(){
    lastScan=performance.now()
    for(const root of [model.group,people?.group].filter(Boolean) as T.Object3D[]){
      root.traverse(o=>{
        if(!(o instanceof T.Mesh))return
        for(const m of Array.isArray(o.material)?o.material:[o.material]){
          if(!(m instanceof T.MeshStandardMaterial)||m.transparent||hooks.has(m))continue
          const compile=m.onBeforeCompile,key=m.customProgramCacheKey,cacheKey=key.call(m)
          const ourCompile:T.MeshStandardMaterial['onBeforeCompile']=(shader,r)=>{
            compile.call(m,shader,r)
            Object.assign(shader.uniforms,uniforms)
            shader.vertexShader=('varying vec3 giWorldPosition;\n'+shader.vertexShader).replace('#include <project_vertex>',`#include <project_vertex>
              vec4 giVertex=vec4(transformed,1.);
              #ifdef USE_BATCHING
                giVertex=batchingMatrix*giVertex;
              #endif
              #ifdef USE_INSTANCING
                giVertex=instanceMatrix*giVertex;
              #endif
              giWorldPosition=(modelMatrix*giVertex).xyz;`)
            shader.fragmentShader=(m.userData.giRoofReveal?'#define GI_ROOF_REVEAL\n':'')+(m.userData.giWallReveal?'#define GI_WALL_REVEAL\n':'')+(surfaceMaterials.has(m)?'#define GI_SURFACE_REFINED\n':'')+shaderCommon+shader.fragmentShader
              .replace('#include <lights_physical_fragment>',`
                // Satin response on mapped wood, without modifying source textures.
                #ifdef USE_ROUGHNESSMAP
                  roughnessFactor*=.76;
                #else
                  roughnessFactor*=.92;
                #endif
                #include <lights_physical_fragment>
              `)
              .replace('#include <aomap_fragment>',shaderOverride+'\n#include <aomap_fragment>')
          }
          m.onBeforeCompile=ourCompile;m.customProgramCacheKey=()=>cacheKey+'-realtime-gi-v5'+(surfaceMaterials.has(m)?'-floor-detail':'')+(m.userData.giRoofReveal?'-roof-reveal':'')+(m.userData.giWallReveal?'-wall-reveal':'')
          m.needsUpdate=true
          hooks.set(m,{compile,key,ourCompile})
        }
      })
    }
  }
  installMaterials()
  const original={
    toneMapping:renderer.toneMapping,exposure:renderer.toneMappingExposure,
    sun:{intensity:sun.intensity,color:sun.color.clone(),position:sun.position.clone(),target:sun.target.position.clone(),shadow:sun.castShadow,left:sun.shadow.camera.left,right:sun.shadow.camera.right,top:sun.shadow.camera.top,bottom:sun.shadow.camera.bottom,near:sun.shadow.camera.near,far:sun.shadow.camera.far,bias:sun.shadow.bias,normalBias:sun.shadow.normalBias,radius:sun.shadow.radius,mapSize:sun.shadow.mapSize.clone()},
    sky:{intensity:sky.intensity,shadow:sky.castShadow},ambient:{intensity:ambient.intensity,color:ambient.color.clone(),ground:ambient.groundColor.clone()},
  }
  let lightState:Omit<LightState,'dynamic'>|undefined
  function setLighting(s:SceneSettings){
    const solar=sunPosition(s.hour,s.season),up=Math.sin(solar.altitude),day=T.MathUtils.smoothstep(up,-.08,.35)
    const direction=solarVector(solar)
    uniforms.giSunlit.value=day
    const sunStrength=up>0?3.7*Math.min(1,up*3):0
    const bounds=new T.Box3().setFromPoints(layout.domains.flatMap(d=>[
      new T.Vector3(0,0,0).applyMatrix4(d.matrix),new T.Vector3(house.width,roofInnerElevation(house.depth/2),house.depth).applyMatrix4(d.matrix)]))
    const centre=bounds.getCenter(new T.Vector3())
    sun.target.position.copy(centre);sun.position.copy(centre).addScaledVector(direction,40)
    sun.target.updateMatrixWorld();sun.updateMatrixWorld()
    // The worker already normalizes first-bounce energy separately.
    // Increase beam/sky contrast without multiplying indirect transport.
    sun.intensity=sunStrength*T.MathUtils.lerp(8.15,4.2,T.MathUtils.smoothstep(up,.58,.91));sun.color.set('#ff9c52').lerp(new T.Color('#fff2de'),T.MathUtils.smoothstep(up,.015,.52));sun.castShadow=sunStrength>.001
    const shadowExtent=Math.max(12,bounds.getSize(new T.Vector3()).length()*.65)
    const c=sun.shadow.camera
    c.left=-shadowExtent;c.right=shadowExtent;c.top=shadowExtent;c.bottom=-shadowExtent;c.near=8;c.far=75;c.updateProjectionMatrix()
    const mapSize=Math.min(renderer.capabilities.maxTextureSize,options.mobile?2048:3072)
    if(sun.shadow.mapSize.x!==mapSize){sun.shadow.mapSize.setScalar(mapSize);sun.shadow.map?.dispose();sun.shadow.map=null}
    // Keep the bias below the width of the reveal/roller guides. The old
    // 30 mm normal offset detached the shade shadow from its frame.
    sun.shadow.radius=1.6;sun.shadow.bias=-.000045;sun.shadow.normalBias=.007
    // A real shadowed sun is the only directional exterior light. Hemisphere
    // lights the open landscape; indoor diffuse is replaced by the cache.
    sky.intensity=0;sky.castShadow=false
    ambient.intensity=.012+day*(ready?.88:.48)
    ambient.color.set('#e9edf4');ambient.groundColor.set('#c8bcaa')
    renderer.toneMapping=T.AgXToneMapping;renderer.toneMappingExposure=realtimeExposureForSunAltitude(solar.altitude,s.exposureEV)
    restoreLamps?.();restoreLamps=undefined
    model.setPreviewFill(0);model.setDaylight(day*1.14,INTERIOR_SKY_GAIN)
    const fixture=fixtureState(model,s,solar.altitude,layout.domains)
    // Keep a camera-independent, all-storey room fallback available on
    // narrow invalid/unclassified receivers. Probe-covered surfaces replace it.
    restoreLamps=model.beginPhotoLamps(fixture.fallback)
    const shades=shadeState(model)
    const apertures=activeGiApertures(model,layout)
    writePanes(roomTable,layout.panes,apertures,shades,fixture.lamps)
    writeDoorways(roomTable,layout.thresholds.entries,model.doors)
    texRoomMean.needsUpdate=true
    // Same-air-space stair/landing transfer is constrained by actual lower
    // floor glazing and open connecting doors; no fictitious roof windows.
    // Wide rooms retain the spatial probe solution, rather than a blanket fill.
    const stairPrior:Record<number,number>={}
    for(const d of layout.domains){
      const windows=d.side==='east'?s.windows:s.west.windows
      const amounts=new Map(model.doors.filter(door=>d.side==='west'?door.id.startsWith('west-'):!door.id.startsWith('west-')).map(door=>[door.id.replace(/^west-/,''),door.amount]))
      const sums=new Map<string,{area:number;lit:number}>()
      for(const a of apertures){
        if(a.id.startsWith('west-')!==(d.side==='west'))continue
        const id=a.id.replace(/^west-/,'')
        const sum=sums.get(id)??{area:0,lit:0}
        const sky=v(a.normal).add(new T.Vector3(0,.35,0)).normalize()
        sum.area+=a.area
        sum.lit+=a.area*shadeTransmission(a,shades[a.id],sky)
        sums.set(id,sum)
      }
      const transmission=new Map(Array.from(sums,([id,sum])=>[id,sum.lit/sum.area]))
      for(const f of d.plans){
        if(f.id==='KG')continue
        const indoor=roomDaylight(f.id,d.side,windows,f.bathPlan,!!f.entryRecess,f.galleryPlan,amounts,transmission)
        const source=indoor.find(r=>r.id===f.id+'-stairs')
        const stairsId=d.regions.get(f.id+'-stairs')??0
        if(!source||source.strength<=0)continue
        const energy=Math.min(.20,source.strength*.29)
        if(stairsId)stairPrior[stairsId]=energy
      }
    }
    lightState={daylight:day,sunDir:asXYZ(direction),sunStrength,apertures,lamps:fixture.lamps,shades,stairPrior}
    renderer.shadowMap.needsUpdate=true
  }
  function publishRegionState(){
    for(let i=0;i<256;i++){
      for(let k=0;k<3;k++)regionBytes[i*4+k]=Math.round(255*Math.sqrt(Math.max(0,Math.min(1,fallbackColors[i*3+k]/GI_MAX_ENERGY))))
      regionBytes[i*4+3]=regionWeights[i]
    }
    texRegionState.needsUpdate=true
  }
  function publishSurface(){
    const detail=frame.surface,d=surfaceDescriptor
    if(!detail||!d||detail.width!==d.width||detail.height!==d.height||detail.region!==d.region){uniforms.giSurfaceEnabled.value=0;return}
    const width=d.width*3,height=d.height
    if(texSurface.image.width!==width||texSurface.image.height!==height){
      texSurface.dispose();texSurface=new T.DataTexture(new Float32Array(width*height*4),width,height,T.RGBAFormat,T.FloatType)
      texSurface.minFilter=texSurface.magFilter=T.NearestFilter;uniforms.giSurface.value=texSurface
    }
    packSurface(detail,texSurface.image.data as Float32Array);texSurface.needsUpdate=true
    uniforms.giSurfaceBounds.value.set(...d.bounds);uniforms.giSurfaceSize.value.set(d.width,d.height,d.y,d.region);uniforms.giSurfaceEnabled.value=Number(surfaceVisible)
  }
  function publishField(){
    texEnergy.image.data=frame.energy;texDirection.image.data=frame.direction
    for(let i=0;i<frame.roomMean.length;i++)roomTable[i]=frame.roomMean[i]/255
    texEnergy.needsUpdate=true;texDirection.needsUpdate=true;texRoomMean.needsUpdate=true
    ;(texLampDirect.image.data as Uint8Array).set(frame.direct);texLampDirect.needsUpdate=true
    publishSurface()
  }
  function replaceTextures(){
    texEnergy.dispose();texDirection.dispose();texRooms.dispose();texLampDirect.dispose();texSurface.dispose()
    texSurface=new T.DataTexture(new Float32Array(4),1,1,T.RGBAFormat,T.FloatType);texSurface.minFilter=texSurface.magFilter=T.NearestFilter;texSurface.needsUpdate=true
    uniforms.giSurface.value=texSurface;uniforms.giSurfaceEnabled.value=0
    frame=emptyField(layout.grid.labels.length)
    texEnergy=texture3d(frame.energy,layout.grid.dims)
    texDirection=texture3d(frame.direction,layout.grid.dims)
    texRooms=labelTexture(layout);texLampDirect=makeDirectAtlas()
    uniforms.giEnergy.value=texEnergy;uniforms.giDirection.value=texDirection;uniforms.giRooms.value=texRooms
    uniforms.giLampDirect.value=texLampDirect;uniforms.giLampAtlasWidth.value=texLampDirect.image.width
    uniforms.giOrigin.value.copy(v(layout.grid.origin));uniforms.giDims.value.copy(v(layout.grid.dims));uniforms.giStep.value=layout.grid.step
    uniforms.giRoomGrid.value.set(...layout.labels.origin.toArray(),...layout.labels.dims.toArray())
    uniforms.giHouseZ.value.set(layout.domains[0]?.offsetZ??0,layout.domains[1]?.offsetZ??layout.domains[0]?.offsetZ??0)
    uniforms.giExteriorEnvelopes.value[0].copy(envelopeUniform(layout.exterior[0]));uniforms.giExteriorEnvelopes.value[1].copy(envelopeUniform(layout.exterior[1]));uniforms.giEntryRecess.value.copy(envelopeUniform(layout.recess))
    publishField()
  }
  function resetDisplay(){
    ready=false;acceptedRevision=-1;displayedRevision=-1;blendProgress=0;displayedBlend=0;transition=undefined;accepted=undefined;previousState=undefined;requestedTopology=undefined
    regionWeights.fill(0);localSelection.fill(undefined);uniforms.giBlend.value=0;uniforms.giSpillEnabled.value=0;uniforms.giSurfaceEnabled.value=0;surfaceStats=undefined
  }
  function fail(error:unknown){
    if(disposed)return
    failed=error instanceof Error?error.message:String(error)
    worker?.terminate();worker=undefined;busy=false;initialized=false;pending=false;inFlight=undefined;resetDisplay()
    setLighting(settings);dirty=true
    console.warn('Echtzeitlicht nutzt kompatible Raumbeleuchtung:',failed)
  }
  function chooseLocalSlots(){
    const candidates=lightState?stableLocalLampSelection(lightState.lamps,localLights.length):[]
    const assignments=localLights.map((_,i)=>candidates.find(c=>c.lamp.id===localSelection[i]))
    for(let i=0;i<assignments.length;i++)if(!assignments[i])assignments[i]=candidates.find(c=>!assignments.includes(c))
    for(let i=0;i<2;i++)localSelection[i]=assignments[i]?.lamp.id
  }
  function acceptResult(result:ProbeResult,submitted:readonly LampSample[],resultRevision:number){
    const wasReady=ready
    // Select any initial supplemental lamps only when their matching atlas
    // exists. Keep slots stable through the subsequent blend.
    if(!wasReady)chooseLocalSlots()
    const to=displayField(result,submitted,localSelection)
    const from=wasReady?copyField(frame):copyField(to)
    if(!wasReady){regionWeights.fill(0);suppressExterior(from,layout.grid,[],true)}
    transition={from,to,weights:regionWeights.slice(),start:performance.now()}
    frame=copyField(from)
    // An invalidated indoor region's old field is never sampled during its
    // fallback fade: install new field there but keep the region weight zero.
    blendFields(frame,from,to,0,regionWeights)
    accepted={result,lamps:submitted}
    if(result.surfacePatch){const p=result.surfacePatch;surfaceStats={width:p.width,height:p.height,samples:p.width*p.height,valid:p.valid.reduce((a,b)=>a+b,0),rays:p.rays,milliseconds:p.milliseconds}}
    else surfaceStats=undefined
    ready=true;acceptedRevision=resultRevision;pending=false;blendProgress=0
    probes=result.valid;exteriorProbes=result.exteriorProbes;spillWindows=result.spillWindows;spillEnergy=result.spillEnergy
    uniforms.giSpillEnabled.value=Number(spillEnergy>.0001||wasReady)
    rays=result.rays;lastSolveMs=result.milliseconds
    uniforms.giBlend.value=1;publishField();publishRegionState();dirty=true
    ambient.intensity=.012+.88*(lightState?.daylight??0)
  }
  function startWorker(){
    worker?.terminate();worker=undefined
    initialized=false;busy=false;pending=true;failed='';requested=true;inFlight=undefined
    resetDisplay()
    const currentRevision=++revision
    if(typeof Worker==='undefined'){fail('Web Worker nicht verfügbar');return}
    try{
      const currentWorker=new Worker(new URL('./realtimeWorker.ts',import.meta.url),{type:'module'})
      worker=currentWorker
      currentWorker.onerror=e=>{if(!disposed&&worker===currentWorker&&currentRevision===revision)fail(e.message)}
      currentWorker.onmessage=({data})=>{
        if(disposed||worker!==currentWorker||data.revision!==revision||currentRevision!==revision)return
        if(data.type==='error'){fail(data.error);return}
        if(data.type==='ready'){initialized=true;requested=true;dirty=true;return}
        if(data.type!=='result')return
        const submitted=inFlight
        // An obsolete/duplicate reply may not release a newer in-flight slot.
        if(!submitted||data.stateRevision!==submitted.stateRevision||data.revision!==submitted.revision)return
        busy=false;inFlight=undefined
        if(data.stateRevision!==stateRevision){requested=true;dirty=true;return}
        cacheHit=!!data.cacheHit
        acceptResult(data as ProbeResult,submitted.lamps,data.stateRevision)
      }
      const geometry=collectOccluders(model,layout,measuredAlbedo)
      const grid={...layout.grid,labels:layout.grid.labels.slice()}
      surfaceDescriptor=undefined
      if(allowSurface&&surfaceMaterials.size)try{surfaceDescriptor=buildSurfacePatch(model,layout,options.mobile,options.furnished)}catch(error){console.warn('Optional surface patch:',error)}
      const surface=surfaceDescriptor?.request,transfer:Transferable[]=[geometry.positions.buffer,geometry.albedo.buffer,grid.labels.buffer]
      if(surface)transfer.push(surface.localOccluders.positions.buffer,surface.localOccluders.albedo.buffer)
      currentWorker.postMessage({type:'init',revision,geometry,grid,surface},transfer)
    }catch(error){fail(error)}
  }
  function geometrySignature(s:SceneSettings){
    return JSON.stringify({...s,hour:undefined,season:undefined,exposureEV:undefined,lightingMode:undefined,lampMode:undefined,lights:undefined,tvArt:undefined,people:undefined,peopleMoving:undefined,raffstoreExtension:undefined,raffstoreTilt:undefined,raffstoreOverrides:undefined})
  }
  function sourceSignature(){
    const s=lightState
    if(!s)return ''
    return JSON.stringify([s.daylight,s.sunDir,s.sunStrength,s.lamps.map(l=>[l.id,l.region,l.point,l.direction,l.rgb,l.lumens,l.beam,l.radius,l.factor,l.samples]),s.shades,lastVehicleKey,model.doors.map(d=>[d.id,Math.round(d.amount*1000)/1000])])
  }
  function refreshState(force=false){
    setLighting(settings)
    const next=sourceSignature()
    if((force||next!==lastKey)&&lightState){
      const snapshot:SourceSnapshot={light:lightState,doors:Object.fromEntries(model.doors.map(d=>[d.id,Math.round(d.amount*1000)/1000])),vehicles:lastVehicleKey}
      const topology=transitionTopology(layout,lightState)
      fallbackColors=transitionFallback(layout,snapshot,topology)
      requestedTopology=topology
      if(ready&&previousState){
        // Freeze the exact last displayed intermediate; a pending solve never
        // erases compatible unaffected rooms. Mask affected old contributions.
        transition=undefined
        const affected=affectedRegions(previousState,snapshot,topology)
        // The worker has the exact direct contribution of every submitted
        // lamp. If an extinguished source actually reached a further room,
        // hide that stale contribution too, but do not reset disconnected
        // rooms merely because an open stair connects the floor plans.
        // A solar change masks every old indoor field. Install the final
        // spotlight set alongside the sun and exterior lights, avoiding
        // a second shader variant with a temporary number of shadow maps.
        // On local changes, keep the old atlas slots until the blend ends.
        if(affected.global)chooseLocalSlots()
        const extraRemoved=new Set<number>()
        if(accepted&&!affected.global){
          const n=layout.grid.labels.length
          const nextLamps=new Map(snapshot.light.lamps.map(l=>[l.id,l]))
          for(let index=0;index<accepted.lamps.length;index++){
            const l=accepted.lamps[index],current=nextLamps.get(l.id)
            if(l.factor<.001||l.factor*l.lumens<=(current?.factor??0)*(current?.lumens??0))continue
            for(let i=0;i<n;i++){
              const label=layout.grid.labels[i]
              // > .01 linear energy; tiny reflected remnants converge with
              // the next full solve. Direct high-energy stale light does not.
              if(label&&label!==GI_EXTERIOR&&accepted.result.lampDirect[index*n+i]>13)extraRemoved.add(label)
            }
          }
        }
        for(const id of extraRemoved)affected.regions.add(id)
        for(const id of affected.regions)regionWeights[id]=0
        const extraSpill=layout.apertures.filter(a=>topology.apertureRegions.get(a.id)?.some(r=>extraRemoved.has(r))).map(a=>a.outside)
        suppressExterior(frame,layout.grid,[...affected.spillPoints,...extraSpill],affected.global)
        publishField()
      }
      publishRegionState()
      previousState=snapshot
      lastKey=next;stateRevision++;requested=true;pending=!!worker;dirty=true
    }
  }
  function queueGeometry(){
    requested=false;pending=true;dirty=true;resetDisplay()
    // Incompatible geometry requires actual fallback; never reuse old labels,
    // receivers, source indices or texture dimensions in a new layout.
    worker?.terminate();worker=undefined;revision++;busy=false;initialized=false;inFlight=undefined
    rebuildAt=performance.now()+120
    setLighting(settings)
  }
  function rebuildGeometry(){
    rebuildAt=0
    try{
      const plans=options.floors.map(f=>makeFloor(f.id,'east',settings.windows,settings.entryRecess,settings.bathPlan,settings.galleryPlan))
      layout=buildGiLayout(model,settings,plans,options.mobile,options.furnished);replaceTextures();installMaterials();startWorker();refreshState(true)
    }catch(error){fail(error)}
  }

  function updateLocalLights(){
    let changed=false
    for(let i=0;i<localLights.length;i++){
      const light=localLights[i],id=localSelection[i]
      const lamp=ready&&id?lightState?.lamps.find(l=>l.id===id&&l.factor>.001):undefined
      if(!lamp){if(light.visible)changed=true;light.visible=false;installedSelection[i]=undefined;uniforms.giLocalPos.value[i].w=-1;continue}
      const angle=Math.min(1.50,lamp.beam*Math.PI/360)
      if(installedSelection[i]!==id||!light.visible){
        changed=true;installedSelection[i]=id
        light.position.copy(v(lamp.point));light.target.position.copy(light.position).add(v(lamp.direction))
        light.target.updateMatrixWorld();light.updateMatrixWorld();light.color.setRGB(...lamp.rgb)
        light.angle=angle;light.penumbra=.30
        light.shadow.camera.updateProjectionMatrix();renderer.shadowMap.needsUpdate=true
      }
      light.visible=true
      light.intensity=lamp.lumens*lamp.factor*.0052
      // Atlas index is always the fixed GPU slot, never live source index.
      uniforms.giLocalPos.value[i].set(...lamp.point,i)
      uniforms.giLocalColor.value[i].set(...lamp.rgb,1)
      uniforms.giLocalAim.value[i].set(...lamp.direction,Math.cos(angle))
    }
    return changed
  }

  geometryKey=geometrySignature(settings)
  startWorker();refreshState(true)
  return {
    // Developer comparison only: identical geometry, materials and camera;
    // compare first-sun-bounce transport using measured or legacy albedo.
    debugMeasuredTextureAlbedo(enabled:boolean){if(measuredAlbedo!==enabled){measuredAlbedo=enabled;queueGeometry()}},
    update(s:SceneSettings,_activeFloor:FloorId){
      if(disposed)return
      if(exposureOnlyChanged(settings,s)){
        settings=s
        renderer.toneMappingExposure=realtimeExposureForSunAltitude(sunPosition(s.hour,s.season).altitude,s.exposureEV)
        dirty=true;return
      }
      if(settings.people!==s.people)installMaterials()
      settings=s
      const key=geometrySignature(s)
      if(key!==geometryKey){
        geometryKey=key
        queueGeometry()
      }else refreshState(false)
    },
    invalidate(reason?:'opening'|'geometry'|'light'|'moving'){
      if(disposed)return
      renderer.shadowMap.needsUpdate=true
      if(reason==='moving'){
        const now=performance.now()
        if(now-lastScan>650)installMaterials()
        // People receive and cast direct shadows dynamically but are never
        // burned into probe fields. A moving car can block a real window; only
        // re-solve when its quantized world pose changes, not every frame.
        if(now-lastVehicleCheck>250){
          lastVehicleCheck=now
          const key=vehiclePoseKey(model)
          if(key!==lastVehicleKey){lastVehicleKey=key;refreshState(false)}
        }
        dirty=true;return
      }
      if(reason==='geometry'){queueGeometry();return}
      // Geometry setter changes are handled by update signature. Door/window
      // interaction is evaluated from the actual pivot on this frame.
      refreshState(false)
    },
    beforeRender(now:number){
      if(disposed)return false
      if(rebuildAt&&performance.now()>=rebuildAt)rebuildGeometry()
      if(requested&&initialized&&!busy&&worker&&lightState&&now-lastSent>=85){
        requested=false;busy=true;lastSent=now
        const dynamic=movingGeometry(model,measuredAlbedo)
        const state:LightState={...lightState,dynamic}
        inFlight={revision,stateRevision,lamps:lightState.lamps.slice()}
        try{worker.postMessage({type:'solve',revision,stateRevision,state},[dynamic.positions.buffer,dynamic.albedo.buffer])}catch(error){fail(error)}
      }
      let draw=dirty;dirty=false
      if(ready&&transition){
        const {from,to,weights,start}=transition
        const t=T.MathUtils.smoothstep(performance.now()-start,0,180)
        if(t!==blendProgress){
          blendFields(frame,from,to,t,weights)
          for(const id of requestedTopology?.regions??[])regionWeights[id]=Math.round(T.MathUtils.lerp(weights[id],255,t))
          publishField();publishRegionState();blendProgress=t;draw=true
        }
        if(t>=1){
          transition=undefined
          // All fields now refer to one exact revision: remap slots atomically
          // before the next draw, preserving the appropriate subtraction.
          if(accepted){chooseLocalSlots();compactDirect(accepted.result,accepted.lamps,localSelection,frame.direct);if(accepted.result.surfacePatch&&frame.surface)compactSurfaceDirect(accepted.result.surfacePatch,accepted.lamps,localSelection,frame.surface.direct);publishField()}
          uniforms.giSpillEnabled.value=Number(spillEnergy>.0001)
        }
      }
      // Stable scenes do not update a shadow or re-solve on camera movement.
      draw=updateLocalLights()||draw
      if(now<lastRender)lastSent=-Infinity;lastRender=now
      return draw
    },
    // Internal comparison hook: no user-visible quality toggle. Geometry,
    // revision, source terms, and camera stay identical for the A/B image.
    setSurfaceRefinement(enabled:boolean){surfaceVisible=enabled;publishSurface();dirty=true},
    noteDrawn(){displayedRevision=ready?acceptedRevision:-1;displayedBlend=ready?blendProgress:0},
    isCalculating(){return !disposed&&!failed&&(pending||busy||requested||!!transition||!!rebuildAt)},
    diagnostics(){return {ready,cacheHit,revision,stateRevision,probes,exteriorProbes,spillWindows,spillEnergy,localLamps:localSelection.filter((id,i)=>!!id&&localLights[i]?.visible),acceptedRevision,displayedRevision,blend:blendProgress,displayedBlend,surfacePatch:surfaceStats?{...surfaceStats,enabled:uniforms.giSurfaceEnabled.value===1}:undefined,settled:ready&&displayedRevision===stateRevision&&acceptedRevision===stateRevision&&!pending&&!busy&&!transition&&displayedBlend===1,retained:ready&&displayedRevision!==stateRevision,fallbackRegions:ready?(requestedTopology?.regions??[]).filter(id=>regionWeights[id]<255):[],rays,lastSolveMs,pending:pending||busy,mode:ready?'probes' as const:'fallback' as const,error:failed||undefined}},
    dispose(){
      if(disposed)return;disposed=true;worker?.terminate();restoreLamps?.()
      for(const [m,h] of hooks)if(m.onBeforeCompile===h.ourCompile){m.onBeforeCompile=h.compile;m.customProgramCacheKey=h.key;m.needsUpdate=true}
      hooks.clear();texEnergy.dispose();texDirection.dispose();texRooms.dispose();texRoomMean.dispose();texLampDirect.dispose();texRegionState.dispose();texSurface.dispose()
      localGroup.removeFromParent();for(const light of localLights)light.dispose()
      renderer.toneMapping=original.toneMapping;renderer.toneMappingExposure=original.exposure
      sun.intensity=original.sun.intensity;sun.color.copy(original.sun.color);sun.position.copy(original.sun.position);sun.target.position.copy(original.sun.target);sun.castShadow=original.sun.shadow
      const {left,right,top,bottom,near,far}=original.sun;Object.assign(sun.shadow.camera,{left,right,top,bottom,near,far});sun.shadow.camera.updateProjectionMatrix()
      sun.shadow.bias=original.sun.bias;sun.shadow.normalBias=original.sun.normalBias;sun.shadow.radius=original.sun.radius
      sun.shadow.mapSize.copy(original.sun.mapSize);sky.intensity=original.sky.intensity;sky.castShadow=original.sky.shadow
      ambient.intensity=original.ambient.intensity;ambient.color.copy(original.ambient.color);ambient.groundColor.copy(original.ambient.ground)
      renderer.shadowMap.needsUpdate=true
    },
  }
}

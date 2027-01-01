import * as T from 'three'
import { sunPosition } from '../context'
import { fixtureLightFactor, fixtureRoom } from '../lampSwitches'
import type { SceneSettings } from '../context'
import { house,elevations,makeFloor,roofWindowsFor,roofInnerElevation,roofOuterElevation,roofOuterElevationFor,roofVerticalThickness,construction,stairOpeningPartsFor,furnitureVolumes,wallSolids,floorSlabs } from '../model'
import type { Floor,FloorId,Rect } from '../model'
import type { SceneModel } from '../scene'
import { windowPanels } from '../windowLayout'
import { facadeShadeKind } from '../raffstore'
import fixtures from '../photoFixtures.json'
import type { PhotoLamp } from '../indirectLighting'
import { roomDaylight, stairLanding } from '../roomDaylight'
import { GI_EXTERIOR, GI_MAX_ENERGY, gridPoint, shadeTransmission } from './probes'
import type { Grid, XYZ, Triangles, ApertureSample, LampSample, Shade, LightState, ProbeResult } from './probes'

type Options={
  renderer:T.WebGLRenderer; scene:T.Scene; camera:T.PerspectiveCamera; model:SceneModel
  people?:{group:T.Group}; sun:T.DirectionalLight; sky:T.DirectionalLight; ambient:T.HemisphereLight
  outdoorLighting?:unknown; settings:SceneSettings; floors:Floor[]; mobile:boolean
}

type Domain={ side:'east'|'west'; group:T.Object3D; matrix:T.Matrix4; inverse:T.Matrix4; plans:Floor[]; regions:Map<string,number>; offsetZ:number }
type LabelGrid={origin:T.Vector2; step:number; dims:T.Vector2; bytes:Uint8Array}
type ExteriorEnvelope={minX:number;maxX:number;minZ:number;maxZ:number}
type Layout={domains:Domain[]; grid:Grid; labels:LabelGrid; apertures:ApertureSample[]; exterior:ExteriorEnvelope[]; recess?:ExteriorEnvelope}
type PackedGeometry={positions:number[];albedo:number[]}

const v=(p:XYZ)=>new T.Vector3(...p)
const asXYZ=(p:T.Vector3):XYZ=>[p.x,p.y,p.z]
const boxGeometry=new T.BoxGeometry(1,1,1)
const materialAlbedo=(material:T.Material,role:string)=>{
  const m=material as T.MeshStandardMaterial
  const c=m.color?.clone()??new T.Color(.70,.67,.62)
  const oakFloorAlbedo=m.userData.giOakFloorAlbedo as XYZ|undefined
  if(oakFloorAlbedo)c.multiply(new T.Color(...oakFloorAlbedo))
  else if(/slab|stair|joist|ceiling|wood|oak|timber|floor/i.test(role+' '+(m.map?.name??''))&&m.map){
    c.multiply(new T.Color(.60,.46,.32))
  }else if(m.map)c.multiplyScalar(.80)
  return [T.MathUtils.clamp(c.r,.04,.90),T.MathUtils.clamp(c.g,.035,.90),T.MathUtils.clamp(c.b,.025,.90)] as XYZ
}
const blocksLight=(m:T.Material)=>m.visible!==false&&m.colorWrite!==false&&!m.transparent&&m.opacity>.92
const hasAncestor=(o:T.Object3D,p:(child:T.Object3D)=>boolean)=>{let n:T.Object3D|null=o;while(n){if(p(n))return true;n=n.parent}return false}

function appendGeometry(out:PackedGeometry,geometry:T.BufferGeometry,matrix:T.Matrix4,material:T.Material|T.Material[],role:string) {
  const pos=geometry.getAttribute('position'),index=geometry.index
  if(!pos||pos.itemSize<3)return
  const groups=Array.isArray(material)?geometry.groups:[{start:0,count:index?.count??pos.count,materialIndex:0}]
  const p=new T.Vector3()
  for(const g of groups){
    const m=Array.isArray(material)?material[g.materialIndex??0]:material
    if(!m||!blocksLight(m))continue
    const rgb=materialAlbedo(m,role),end=Math.min(g.start+g.count,index?.count??pos.count)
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
function domainFloorLabel(d:Domain,f:Floor,x:number,z:number){
  // Exact room polygon first. Stair opening belongs to the actual air space.
  if(x<house.west-.001||x>house.east+.001||z<house.north-.001||z>house.south+.001)return 0
  if(f.entryRecess&&pointInRect(f.entryRecess,x,z))return 0
  const r=f.rooms.find(r=>r.parts.some(p=>pointInRect(p,x,z)))
  if(r)return d.regions.get(f.id+'-'+r.id)??0
  if(stairOpeningPartsFor(f.id).some(p=>pointInRect(p,x,z)))return d.regions.get(f.id+'-stairs')??0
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
    const label=domainFloorLabel(d,f,local.x,local.z)
    if(label)return label
  }
  return 0
}
function domainsFor(model:SceneModel,floors:Floor[],settings:SceneSettings):Domain[]{
  model.group.updateMatrixWorld(true)
  let next=1
  const result:Domain[]=[]
  for(const side of ['east','west'] as const){
    const group=model.group.getObjectByName('house-'+side)
    if(!group)continue // shell has no habitable room light
    const matrix=group.matrixWorld.clone(),inverse=matrix.clone().invert()
    const plans=side==='east'?floors:floors.map(f=>makeFloor(f.id,'west',settings.west.windows,false))
    const regions=new Map<string,number>()
    for(const f of plans){
      for(const r of f.rooms)regions.set(f.id+'-'+r.id,next++)
      // A low balustrade is not a full-height room partition. In DG the
      // stair opening, parapet and landing share one continuous attic air
      // space. Separate interpolation IDs here create a hard dark seam on
      // the exposed plaster ends, even when both sides see the same lamp.
      const landing=f.id==='DG'?stairLanding(f):undefined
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
function sourcesFor(d:Domain):ApertureSample[]{
  const samples:ApertureSample[]=[]
  const prefix=d.side==='west'?'west-':''
  function add(center:T.Vector3,across:T.Vector3,up:T.Vector3,normal:T.Vector3,width:number,height:number,depth:number,id:string,shade:ApertureSample['shade']){
    // Six (or four for a low ribbon) area-weighted points avoid pinholes and
    // preserve which portion is behind a partially lowered blind.
    const nX=Math.max(2,Math.min(4,Math.ceil(width/.7))),nY=height>.7?3:2
    const w=width-.14,h=height-.14
    if(w<.09||h<.06)return
    for(let x=0;x<nX;x++)for(let y=0;y<nY;y++){
      const u=(x+.5)/nX,v=(y+.5)/nY
      const point=center.clone().addScaledVector(across,(u-.5)*w).addScaledVector(up,(v-.5)*h)
      const outside=point.clone().addScaledVector(normal,depth/2+.065)
      samples.push({id:prefix+id,point:asXYZ(point.applyMatrix4(d.matrix)),outside:asXYZ(outside.applyMatrix4(d.matrix)),
        normal:asXYZ(normal.clone().transformDirection(d.matrix)),area:w*h/(nX*nY),across:width,height,v,shade})
    }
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
            add(point,across,up,n,panel.width+.14,panel.height+.14,thickness,f.id+'-'+o.id,shade)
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

export function buildGiLayout(model:SceneModel,settings:SceneSettings,floors:Floor[],mobile:boolean):Layout{
  const domains=domainsFor(model,floors,settings)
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
      if(label)break
    }
    const index=((f*labelDims.y+z)*labelDims.x+x)*4
    labelBytes[index]=label;labelBytes[index+3]=255
  }
  return {domains,grid,labels:{origin:labelOrigin,step:labelStep,dims:labelDims,bytes:labelBytes},apertures:domains.flatMap(sourcesFor),exterior,recess}
}

/** Export only relevant opaque geometry. Original meshes are untouched:
 * no UV/matrix mutation, no removal from scene, and no baked people. */
export function collectOccluders(model:SceneModel,layout:Layout):Triangles{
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
    if(cut&&/^(EG|OG|DG|KG)-wall-/.test(name))return // full-height closures below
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
    appendGeometry(out,o.geometry,o.matrixWorld,o.material,name)
  })
  for(const d of layout.domains)for(const floor of d.plans){
    if(cut){
      for(const wall of floor.walls){
        if(wall.id==='og_bath_glass')continue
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
export function movingGeometry(model:SceneModel):Triangles{
  const out:PackedGeometry={positions:[],albedo:[]}
  for(const door of model.doors){
    door.pivot.updateWorldMatrix(true,true)
    door.pivot.traverseVisible(o=>{
      if(o instanceof T.Mesh&&!o.userData.glazing&&o.name!=='opening-target'&&!(o instanceof T.InstancedMesh))appendGeometry(out,o.geometry,o.matrixWorld,o.material,o.name)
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
    lamps.push({id:spec.id,point:asXYZ(point),direction:asXYZ(direction),rgb:[color.r,color.g,color.b],lumens:spec.lumens,beam:spec.beam,radius:Math.max(spec.width,spec.depth)/2,factor,kind:spec.type})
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
function texture3d(bytes:Uint8Array,dims:XYZ){
  const texture=new T.Data3DTexture(bytes,...dims)
  texture.format=T.RGBAFormat;texture.type=T.UnsignedByteType
  texture.minFilter=texture.magFilter=T.NearestFilter;texture.unpackAlignment=1
  texture.generateMipmaps=false;texture.colorSpace=T.NoColorSpace;texture.needsUpdate=true
  return texture
}
function labelTexture(layout:Layout){
  const t=new T.DataTexture(layout.labels.bytes,layout.labels.dims.x,layout.labels.dims.y*4,T.RGBAFormat,T.UnsignedByteType)
  t.minFilter=t.magFilter=T.NearestFilter;t.generateMipmaps=false;t.colorSpace=T.NoColorSpace;t.needsUpdate=true
  return t
}

const shaderCommon=`
uniform highp sampler3D giEnergy,giDirection;
uniform sampler2D giRooms,giRoomMean,giLampDirect;
uniform vec4 giLocalPos[2],giLocalColor[2],giLocalAim[2];
uniform float giLampAtlasWidth;
uniform vec3 giOrigin,giDims;
uniform vec4 giRoomGrid;
uniform vec2 giHouseZ;
uniform vec4 giExteriorEnvelopes[2],giEntryRecess;
uniform float giStep,giBlend,giSpillEnabled;
varying vec3 giWorldPosition;
float giRoom(vec3 p){
  int level=p.y>=6.03 ? 3 : p.y>=3.03 ? 2 : p.y>=0.0 ? 1 : 0;
  if(p.y< -2.91)return 0.;
  // Room map is two-dimensional by storey, but attic receivers terminate at
  // the actual roof underside rather than lighting the roof/PV outdoors.
  float z=p.z-(p.x<0. ? giHouseZ.y : giHouseZ.x);
  if(level==3 && p.y>6.03+${house.knee} + min(z-${house.north},${house.south}-z)*${Math.tan(house.pitch*Math.PI/180)}+.015)return 0.;
  vec2 ij=floor((p.xz-giRoomGrid.xy)/.10);
  if(ij.x<0. || ij.y<0. || ij.x>=giRoomGrid.z || ij.y>=giRoomGrid.w)return 0.;
  return round(texelFetch(giRooms,ivec2(int(ij.x),int(ij.y)+level*int(giRoomGrid.w)),0).r*255.);
}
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
  vec3 p=P+N*.115;
  float region=giRoom(p);
  if(region<.5){p=P+N*.22;region=giRoom(p);}
  if(region<.5){p=P+N*.32;region=giRoom(p);}
  // White attic skylight lining/reveal sits above the inclined interior
  // roof plane. Project its receiver just into actual attic air. The marker
  // is per material, never on exterior roofing, metal or glazing.
  #ifdef GI_ROOF_REVEAL
    if(region<.5){
      p=P+N*.115;
      float z=p.z-(p.x<0. ? giHouseZ.y : giHouseZ.x);
      float roofY=6.03+${house.knee}+min(z-${house.north},${house.south}-z)*${Math.tan(house.pitch*Math.PI/180)};
      p.y=min(p.y,roofY-.12);
      region=giRoom(p);
      if(region<.5){p.xz=P.xz;region=giRoom(p);}
    }
  #endif
  exterior=false;
  if(region<.5){
    #ifdef GI_ROOF_REVEAL
      return false;
    #else
      p=P+N*.115;
      if(giSpillEnabled<.5||!giOutside(p))return false;
      exterior=true;region=${GI_EXTERIOR.toFixed(1)};
    #endif
  }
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
    if(abs(round(dir.a*255.)-region)>.25)continue;
    vec4 e=texelFetch(giEnergy,q,0);
    float w=(x==0?1.-f.x:f.x)*(y==0?1.-f.y:f.y)*(z==0?1.-f.z:f.z)*e.a;
    vec3 rgb=e.rgb*e.rgb*${GI_MAX_ENERGY.toFixed(1)};
    irradiance+=rgb*w;
    flow+=(dir.rgb*2.-1.)*w;
    strength+=w;
    for(int k=0;k<2;k++){
      if(exterior||giLocalPos[k].w<0.)continue;
      int flatIndex=((q.z*int(giDims.y)+q.y)*int(giDims.x)+q.x)+int(giLocalPos[k].w)*int(giDims.x*giDims.y*giDims.z);
      int atlasWidth=int(giLampAtlasWidth);
      float e=texelFetch(giLampDirect,ivec2(flatIndex%atlasWidth,flatIndex/atlasWidth),0).r;
      direct[k]+=e*e*4.0*w;
    }
  }
  if(strength<.025){
    if(exterior)return false; // no whole-exterior ambient/room mean
    // Narrow reveals/furniture can leave too few valid probe neighbours. Use
    // only this room's mean (never the adjacent one, even across a thin wall).
    vec4 mean=texelFetch(giRoomMean,ivec2(int(region),0),0);
    if(mean.a<.5)return false;
    irradiance=mean.rgb*mean.rgb*4.0*.84;
    flow=vec3(0.);strength=.19;
    return true;
  }
  irradiance/=strength;flow/=strength;direct/=strength;
  if(exterior)return true;
  // Remove exactly the cached direct component replaced by a shadowed local
  // GPU spotlight. Indirect transport from that lamp stays in the atlas.
  vec3 luma=vec3(.2126,.7152,.0722);
  vec3 moment=flow*max(.00001,dot(irradiance,luma));
  for(int k=0;k<2;k++){
    if(giLocalPos[k].w<0.)continue;
    vec3 incoming=normalize(giLocalPos[k].xyz-p);
    // The stored value already includes the exact beam lobe and occlusion.
    // Multiplying by the lobe again would retain duplicate direct light.
    vec3 removed=direct[k]*giLocalColor[k].rgb*giLocalColor[k].w;
    irradiance=max(vec3(0.),irradiance-removed);
    moment-=incoming*dot(removed,luma);
  }
  flow=clamp(moment/max(.00001,dot(irradiance,luma)),vec3(-1.),vec3(1.));
  return true;
}
`
const shaderOverride=`
  if(giBlend>.001){
    vec3 normalWorld=inverseTransformDirection(normal,viewMatrix);
    vec3 irradiance,flow;
    float weight;
    bool exterior;
    if(giSample(giWorldPosition,normalWorld,irradiance,flow,weight,exterior)){
      float directional=clamp(1.+1.06*dot(normalWorld,flow),.21,2.06);
      float blend=giBlend*smoothstep(.025,.19,weight);
      // Replace (do NOT add) the legacy indoor diffuse/ambient contribution.
      // Direct sun and its shadow map still enter Three's direct response.
      if(exterior){
        // Exterior sky/sun and real outdoor Spots remain intact. Outgoing
        // diffuse radiance from actual windows is added only where received,
        // never as a façade/ground flood or camera-relative spotlight.
        reflectedLight.indirectDiffuse+=material.diffuseColor*irradiance*max(0.,dot(normalWorld,flow))*blend;
      }else reflectedLight.indirectDiffuse=mix(reflectedLight.indirectDiffuse,material.diffuseColor*irradiance*directional,blend);
      vec3 eye=inverseTransformDirection(normalize(vViewPosition),viewMatrix);
      vec3 reflection=reflect(-eye,normalWorld);
      float gloss=pow(1.-material.roughness,2.);
      float fresnel=.04+.40*pow(1.-clamp(dot(normalWorld,eye),0.,1.),5.);
      vec3 reflected=irradiance*max(.20,1.+dot(reflection,flow))*mix(vec3(fresnel),diffuseColor.rgb,metalnessFactor)*gloss;
      if(!exterior)reflectedLight.indirectSpecular+=reflected*blend*.22;
    }
  }
  // REALTIME_GI_BAKED_BLEND
`

 /** A bounded world-space priority for supplemental high-frequency shadow
 * lamps. It deliberately contains no camera position, room, projection or
 * visibility test. Every other lamp remains present in the world probe field. */
export function localLampPriority(lamp:LampSample){
  if(lamp.factor<=.01||lamp.beam>200)return 0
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
  let disposed=false,layout=buildGiLayout(model,options.settings,options.floors,options.mobile)
  let settings=options.settings,revision=0,stateRevision=0,worker:Worker|undefined,initialized=false,busy=false,dirty=true,requested=true
  let ready=false,pending=false,failed='',rays=0,probes=0,exteriorProbes=0,spillWindows=0,spillEnergy=0,lastSolveMs=0,lastKey='',geometryKey='',lastSent=-Infinity
  let blendStart=0,lastRender=0,restoreLamps:(()=>void)|undefined,rebuildAt=0,lastScan=0,lastVehicleKey=vehiclePoseKey(model),lastVehicleCheck=0
  let texEnergy=texture3d(new Uint8Array(layout.grid.labels.length*4),layout.grid.dims)
  let texDirection=texture3d(new Uint8Array(layout.grid.labels.length*4),layout.grid.dims)
  let texRooms=labelTexture(layout)
  const texRoomMean=new T.DataTexture(new Uint8Array(256*4),256,1,T.RGBAFormat,T.UnsignedByteType)
  texRoomMean.minFilter=texRoomMean.magFilter=T.NearestFilter;texRoomMean.needsUpdate=true
  let texLampDirect=new T.DataTexture(new Uint8Array(4),1,1,T.RGBAFormat,T.UnsignedByteType)
  texLampDirect.minFilter=texLampDirect.magFilter=T.NearestFilter;texLampDirect.needsUpdate=true
  const localLights=Array.from({length:options.mobile?1:2},()=>new T.SpotLight(0xffe6ce,0,9,1.10,.35,2))
  const localSelection=[-1,-1]
  const localGroup=new T.Group();localGroup.name='realtime-local-lamps'
  for(const l of localLights){l.visible=false;l.castShadow=true;l.shadow.mapSize.set(options.mobile?512:1024,options.mobile?512:1024);l.shadow.camera.near=.04;l.shadow.camera.far=9;l.shadow.normalBias=.006;l.shadow.bias=-.00006;l.shadow.radius=2;localGroup.add(l,l.target)}
  options.scene.add(localGroup)
  const envelopeUniform=(b?:ExteriorEnvelope)=>b?new T.Vector4(b.minX,b.minZ,b.maxX,b.maxZ):new T.Vector4(1,1,-1,-1)
  const uniforms={
    giEnergy:{value:texEnergy},giDirection:{value:texDirection},giRooms:{value:texRooms},
    giRoomMean:{value:texRoomMean},giLampDirect:{value:texLampDirect},giLampAtlasWidth:{value:1},
    giLocalPos:{value:[new T.Vector4(0,0,0,-1),new T.Vector4(0,0,0,-1)]},
    giLocalColor:{value:[new T.Vector4(),new T.Vector4()]},
    giLocalAim:{value:[new T.Vector4(),new T.Vector4()]},
    giOrigin:{value:v(layout.grid.origin)},giDims:{value:v(layout.grid.dims)},giStep:{value:layout.grid.step},
    giRoomGrid:{value:new T.Vector4(...layout.labels.origin.toArray(),...layout.labels.dims.toArray())},
    giHouseZ:{value:new T.Vector2(layout.domains[0]?.offsetZ??0,layout.domains[1]?.offsetZ??layout.domains[0]?.offsetZ??0)},
    giExteriorEnvelopes:{value:[envelopeUniform(layout.exterior[0]),envelopeUniform(layout.exterior[1])]},giEntryRecess:{value:envelopeUniform(layout.recess)},
    giBlend:{value:0},giSpillEnabled:{value:0},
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
            shader.fragmentShader=(m.userData.giRoofReveal?'#define GI_ROOF_REVEAL\n':'')+shaderCommon+shader.fragmentShader
              .replace('#include <aomap_fragment>',shaderOverride+'\n#include <aomap_fragment>')
          }
          m.onBeforeCompile=ourCompile;m.customProgramCacheKey=()=>cacheKey+'-realtime-gi-v2'+(m.userData.giRoofReveal?'-roof-reveal':'')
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
    const direction=new T.Vector3(-Math.sin(solar.azimuth)*Math.cos(solar.altitude),up,Math.cos(solar.azimuth)*Math.cos(solar.altitude)).normalize()
    const sunStrength=up>0?3.7*Math.min(1,up*3):0
    const bounds=new T.Box3().setFromPoints(layout.domains.flatMap(d=>[
      new T.Vector3(0,0,0).applyMatrix4(d.matrix),new T.Vector3(house.width,roofInnerElevation(house.depth/2),house.depth).applyMatrix4(d.matrix)]))
    const centre=bounds.getCenter(new T.Vector3())
    sun.target.position.copy(centre);sun.position.copy(centre).addScaledVector(direction,40)
    sun.target.updateMatrixWorld();sun.updateMatrixWorld()
    sun.intensity=sunStrength;sun.color.set(up<.25?'#ffd3ab':'#fff4e1');sun.castShadow=sunStrength>.001
    const shadowExtent=Math.max(12,bounds.getSize(new T.Vector3()).length()*.65)
    const c=sun.shadow.camera
    c.left=-shadowExtent;c.right=shadowExtent;c.top=shadowExtent;c.bottom=-shadowExtent;c.near=8;c.far=75;c.updateProjectionMatrix()
    const mapSize=Math.min(renderer.capabilities.maxTextureSize,options.mobile?2048:3072)
    if(sun.shadow.mapSize.x!==mapSize){sun.shadow.mapSize.setScalar(mapSize);sun.shadow.map?.dispose();sun.shadow.map=null}
    sun.shadow.radius=2.2;sun.shadow.bias=-.00016;sun.shadow.normalBias=.030
    // A real shadowed sun is the only directional exterior light. Hemisphere
    // lights the open landscape; indoor diffuse is replaced by the cache.
    sky.intensity=0;sky.castShadow=false
    ambient.intensity=.012+day*(ready?.88:.48)
    ambient.color.set('#e9edf4');ambient.groundColor.set('#c8bcaa')
    renderer.toneMapping=T.AgXToneMapping;renderer.toneMappingExposure=.98
    restoreLamps?.();restoreLamps=undefined
    model.setPreviewFill(0);model.setDaylight(day*1.14)
    const fixture=fixtureState(model,s,solar.altitude,layout.domains)
    // Keep a camera-independent, all-storey room fallback available on
    // narrow invalid/unclassified receivers. Probe-covered surfaces replace it.
    restoreLamps=model.beginPhotoLamps(fixture.fallback)
    const shades=shadeState(model)
    const apertures=activeGiApertures(model,layout)
    // Same-air-space stair/landing transfer is constrained by actual lower
    // floor glazing and open connecting doors; no fictitious roof windows.
    // Wide rooms retain the spatial probe solution, rather than a blanket fill.
    const stairPrior:Record<number,number>={}
    for(const d of layout.domains){
      const windows=d.side==='east'?s.windows:s.west.windows
      const amounts=new Map(model.doors.filter(door=>d.side==='west'?door.id.startsWith('west-'):!door.id.startsWith('west-')).map(door=>[door.id.replace(/^west-/,''),door.amount]))
      let inheritedTransmission=0
      for(const f of d.plans.slice().sort((a,b)=>a.elevation-b.elevation)){
        if(f.id==='KG')continue
        const landing=stairLanding(f)
        const indoor=roomDaylight(f.id,d.side,windows,f.bathPlan,!!f.entryRecess,f.galleryPlan,amounts)
        const source=indoor.find(r=>r.id===f.id+'-stairs')
        const landingSource=indoor.find(r=>r.id===f.id+'-'+landing?.id)
        const landingId=d.regions.get(f.id+'-'+landing?.id)??0
        const stairsId=d.regions.get(f.id+'-stairs')??0
        let area=0,transmitted=0
        for(const a of apertures){
          const pt=v(a.point).addScaledVector(v(a.normal),-.24)
          const label=roomLabelAt([d],pt)
          if(label!==landingId&&label!==stairsId)continue
          area+=a.area;transmitted+=a.area*shadeTransmission(a,shades[a.id],v(a.normal))
        }
        // Open-door prior is intentionally conservative if there is no
        // landing glazing; a naturally connected stair inherits lower light.
        const transmission=area>0?transmitted/area:inheritedTransmission*.85
        inheritedTransmission=transmission
        if(!source||source.strength<=0||transmission<=.001)continue
        const energy=Math.min(.57,source.strength*.64)*transmission
        if(stairsId)stairPrior[stairsId]=energy
        if(landingId&&landingId!==stairsId&&landingSource&&landingSource.glazing===0&&landing?.id!=='living')stairPrior[landingId]=energy*.88
      }
    }
    lightState={daylight:day,sunDir:asXYZ(direction),sunStrength,apertures,lamps:fixture.lamps,shades,stairPrior}
    renderer.shadowMap.needsUpdate=true
  }
  function replaceTextures(){
    texEnergy.dispose();texDirection.dispose();texRooms.dispose()
    texEnergy=texture3d(new Uint8Array(layout.grid.labels.length*4),layout.grid.dims)
    texDirection=texture3d(new Uint8Array(layout.grid.labels.length*4),layout.grid.dims)
    texRooms=labelTexture(layout)
    uniforms.giEnergy.value=texEnergy;uniforms.giDirection.value=texDirection;uniforms.giRooms.value=texRooms
    uniforms.giOrigin.value.copy(v(layout.grid.origin));uniforms.giDims.value.copy(v(layout.grid.dims));uniforms.giStep.value=layout.grid.step
    uniforms.giRoomGrid.value.set(...layout.labels.origin.toArray(),...layout.labels.dims.toArray())
    uniforms.giHouseZ.value.set(layout.domains[0]?.offsetZ??0,layout.domains[1]?.offsetZ??layout.domains[0]?.offsetZ??0)
    uniforms.giExteriorEnvelopes.value[0].copy(envelopeUniform(layout.exterior[0]));uniforms.giExteriorEnvelopes.value[1].copy(envelopeUniform(layout.exterior[1]));uniforms.giEntryRecess.value.copy(envelopeUniform(layout.recess))
  }
  function fail(error:unknown){
    if(disposed)return
    failed=error instanceof Error?error.message:String(error)
    worker?.terminate();worker=undefined;busy=false;initialized=false;pending=false;ready=false
    uniforms.giBlend.value=0;setLighting(settings);dirty=true
    console.warn('Echtzeitlicht nutzt kompatible Raumbeleuchtung:',failed)
  }
  function startWorker(){
    worker?.terminate();worker=undefined
    initialized=false;busy=false;ready=false;pending=true;failed='';requested=true
    uniforms.giBlend.value=0
    const currentRevision=++revision
    if(typeof Worker==='undefined'){fail('Web Worker nicht verfügbar');return}
    try{
      worker=new Worker(new URL('./realtimeWorker.ts',import.meta.url),{type:'module'})
      worker.onerror=e=>{if(currentRevision===revision)fail(e.message)}
      worker.onmessage=({data})=>{
        if(disposed||data.revision!==revision)return
        if(data.type==='error'){fail(data.error);return}
        if(data.type==='ready'){initialized=true;requested=true;dirty=true;return}
        if(data.type!=='result')return
        busy=false
        if(data.stateRevision!==stateRevision){requested=true;dirty=true;return}
        const result=data as ProbeResult
        // Result comes from exact geometry generation and latest revision only.
        texEnergy.image.data=result.energy;texDirection.image.data=result.direction
        texRoomMean.image.data=result.roomMean;texRoomMean.needsUpdate=true
        texLampDirect.dispose()
        const lampAtlasWidth=Math.min(1024,renderer.capabilities.maxTextureSize), lampAtlasHeight=Math.max(1,Math.ceil(result.lampDirect.length/lampAtlasWidth))
        const packed=new Uint8Array(lampAtlasWidth*lampAtlasHeight*4)
        for(let i=0;i<result.lampDirect.length;i++)packed[i*4]=result.lampDirect[i]
        texLampDirect=new T.DataTexture(packed,lampAtlasWidth,lampAtlasHeight,T.RGBAFormat,T.UnsignedByteType)
        texLampDirect.minFilter=texLampDirect.magFilter=T.NearestFilter;texLampDirect.needsUpdate=true
        uniforms.giLampDirect.value=texLampDirect;uniforms.giLampAtlasWidth.value=lampAtlasWidth
        localSelection.fill(-1)
        texEnergy.needsUpdate=true;texDirection.needsUpdate=true
        ready=true;pending=false;probes=result.valid;exteriorProbes=result.exteriorProbes;spillWindows=result.spillWindows;spillEnergy=result.spillEnergy;uniforms.giSpillEnabled.value=Number(spillEnergy>.0001);rays=result.rays;lastSolveMs=result.milliseconds
        blendStart=performance.now();dirty=true
        ambient.intensity=.012+.88*(lightState?.daylight??0)
      }
      const geometry=collectOccluders(model,layout)
      const grid={...layout.grid,labels:layout.grid.labels.slice()}
      worker.postMessage({type:'init',revision,geometry,grid},[geometry.positions.buffer,geometry.albedo.buffer,grid.labels.buffer])
    }catch(error){fail(error)}
  }
  function geometrySignature(s:SceneSettings){
    return JSON.stringify({...s,hour:undefined,season:undefined,lightingMode:undefined,lampMode:undefined,lights:undefined,tvArt:undefined,people:undefined,peopleMoving:undefined,raffstoreExtension:undefined,raffstoreTilt:undefined,raffstoreOverrides:undefined})
  }
  function sourceSignature(){
    const s=lightState
    if(!s)return ''
    return JSON.stringify([s.daylight,s.sunDir,s.sunStrength,s.lamps.map(l=>[l.id,l.point,l.factor]),s.shades,lastVehicleKey,model.doors.map(d=>[d.id,Math.round(d.amount*1000)/1000])])
  }
  function refreshState(force=false){
    setLighting(settings)
    const next=sourceSignature()
    if(force||next!==lastKey){
      lastKey=next;stateRevision++;requested=true;pending=!!worker;dirty=true
      // On state changes use up-to-date legacy fallback until the new geometry
      // solve completes; never leave warm night light baked after switch-off.
      uniforms.giBlend.value=0;ready=false
      setLighting(settings)
    }
  }
  function queueGeometry(){
    ready=false;requested=false;pending=true;dirty=true;uniforms.giBlend.value=0
    // Invalidate immediately and debounce expensive geometry copies while
    // dragging facade/ceiling controls. Late results cannot attach.
    worker?.terminate();worker=undefined;revision++;busy=false;initialized=false
    rebuildAt=performance.now()+120
    setLighting(settings)
  }
  function rebuildGeometry(){
    rebuildAt=0
    try{
      const plans=options.floors.map(f=>makeFloor(f.id,'east',settings.windows,settings.entryRecess,settings.bathPlan,settings.galleryPlan))
      layout=buildGiLayout(model,settings,plans,options.mobile);replaceTextures();installMaterials();startWorker();refreshState(true)
    }catch(error){fail(error)}
  }

  function updateLocalLights(){
    const chosen=ready&&lightState?stableLocalLampSelection(lightState.lamps,localLights.length):[]
    const assignments=localLights.map((_,i)=>chosen.find(c=>c.index===localSelection[i]))
    for(let i=0;i<assignments.length;i++)if(!assignments[i])assignments[i]=chosen.find(c=>!assignments.includes(c))
    let changed=false
    for(let i=0;i<localLights.length;i++){
      const light=localLights[i],candidate=assignments[i]
      if(!candidate){if(light.visible)changed=true;light.visible=false;localSelection[i]=-1;uniforms.giLocalPos.value[i].w=-1;continue}
      const {lamp,index}=candidate,old=localSelection[i]
      const angle=Math.min(1.50,lamp.beam*Math.PI/360)
      if(old!==index||!light.visible){
        changed=true;localSelection[i]=index
        light.position.copy(v(lamp.point));light.target.position.copy(light.position).add(v(lamp.direction))
        light.target.updateMatrixWorld();light.updateMatrixWorld();light.color.setRGB(...lamp.rgb)
        light.angle=angle;light.penumbra=.30
        light.shadow.camera.updateProjectionMatrix();renderer.shadowMap.needsUpdate=true
      }
      light.visible=true
      // Replace the same sampled direct term, preserving cached indirect.
      // Photometric units in the cache are normalized to the render exposure.
      light.intensity=lamp.lumens*lamp.factor*.0052*uniforms.giBlend.value
      uniforms.giLocalPos.value[i].set(...lamp.point,index)
      uniforms.giLocalColor.value[i].set(...lamp.rgb,1)
      uniforms.giLocalAim.value[i].set(...lamp.direction,Math.cos(angle))
    }
    return changed
  }

  geometryKey=geometrySignature(settings)
  startWorker();refreshState(true)
  return {
    update(s:SceneSettings,_activeFloor:FloorId){
      if(disposed)return
      settings=s;installMaterials()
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
      installMaterials();refreshState(false)
    },
    beforeRender(now:number){
      if(disposed)return false
      if(rebuildAt&&performance.now()>=rebuildAt)rebuildGeometry()
      if(requested&&initialized&&!busy&&worker&&lightState&&now-lastSent>=85){
        requested=false;busy=true;lastSent=now
        const dynamic=movingGeometry(model)
        const state:LightState={...lightState,dynamic}
        try{worker.postMessage({type:'solve',revision,stateRevision,state},[dynamic.positions.buffer,dynamic.albedo.buffer])}catch(error){fail(error)}
      }
      let draw=dirty;dirty=false
      if(ready&&uniforms.giBlend.value<1){
        const blend=T.MathUtils.smoothstep(performance.now()-blendStart,0,240)
        if(blend!==uniforms.giBlend.value){uniforms.giBlend.value=blend;draw=true}
        // The probe replaces the room fallback where valid, preserving the
        // same real fixture list even for uncovered narrow surfaces.
      }
      // Stable scenes do not update a shadow or re-solve on camera movement.
      draw=updateLocalLights()||draw
      if(now<lastRender)lastSent=-Infinity;lastRender=now
      return draw
    },
    diagnostics(){return {ready,revision,stateRevision,probes,exteriorProbes,spillWindows,spillEnergy,localLamps:localSelection.filter(i=>i>=0).map(i=>lightState?.lamps[i]?.id),rays,lastSolveMs,pending:pending||busy,mode:ready?'probes' as const:'fallback' as const,error:failed||undefined}},
    dispose(){
      if(disposed)return;disposed=true;worker?.terminate();restoreLamps?.()
      for(const [m,h] of hooks)if(m.onBeforeCompile===h.ourCompile){m.onBeforeCompile=h.compile;m.customProgramCacheKey=h.key;m.needsUpdate=true}
      hooks.clear();texEnergy.dispose();texDirection.dispose();texRooms.dispose();texRoomMean.dispose();texLampDirect.dispose()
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

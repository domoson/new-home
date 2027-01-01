import {test,expect,vi} from 'vitest'
import type {Box3,Vector3} from 'three'
import type {XYZ,Grid,ProbeResult} from './probes'
import {MeshBVH} from 'three-mesh-bvh'
import {appendFileSync} from 'node:fs'

const decoded=(v:number)=>(v/255)**2*4
const luma=(v:number[])=>.2126*v[0]+.7152*v[1]+.0722*v[2]
const quantile=(a:number[],p:number)=>a.slice().sort((x,y)=>x-y)[Math.floor((a.length-1)*p)]??0

test.each(['','sitznische2'])('D2 feasibility: actual floor patch, same-room visible 4-probe stencil %s',async variant=>{
  vi.stubGlobal('location',{search:variant?'?variante='+variant:''});vi.resetModules()
  const ctx=new Proxy({}, {get:(_,key)=>key==='createLinearGradient'||key==='createRadialGradient'?()=>({addColorStop(){}}):key==='createImageData'||key==='getImageData'?(w=1,h=1)=>({data:new Uint8ClampedArray(w*h*4)}):()=>{}})
  vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>ctx})})
  try{
    const T=await import('three')
    const {initialSettings,sunPosition}=await import('../context')
    const {makeFloor,floorIds}=await import('../model')
    const {buildScene}=await import('../scene')
    const {buildGiLayout,collectOccluders,fixtureState,activeGiApertures,movingGeometry,stableLocalLampSelection}=await import('./realtime')
    const {createProbeSolver,gridPoint,gridIndex}=await import('./probes')
    const s=initialSettings
    const model=buildScene('EG',true,true,true,false,true,{}, {east:s.windows,bathPlan:s.bathPlan,galleryPlan:s.galleryPlan},'shell',s.entryRecess)
    try{
      model.setInteriorCeiling(s.interiorCeiling,s.interiorCeilingOG);model.group.updateMatrixWorld(true)
      const floors=floorIds.map(id=>makeFloor(id,'east',s.windows,s.entryRecess,s.bathPlan,s.galleryPlan))
      const layout=buildGiLayout(model,s,floors,true,true),grid=layout.grid
      const domain=layout.domains[0],label=domain.regions.get('EG-living')!
      const opaque=collectOccluders(model,layout)
      const bvhGeom=new T.BufferGeometry();bvhGeom.setAttribute('position',new T.BufferAttribute(opaque.positions,3));const bvh=new MeshBVH(bvhGeom,{indirect:true})
      const bounds=new T.Box3()
      domain.group.traverseVisible(o=>{if(o instanceof T.Mesh&&/^dining(?:-|$)/.test(o.userData.furniture??''))bounds.union(new T.Box3().setFromObject(o))})
      expect(bounds.isEmpty()).toBe(false)
      bounds.expandByScalar(.26)
      // Conservative full opening sweep AABBs. Sample actual geometry/positions
      // at all slider extremes, then expand by a sagitta upper bound. Even if
      // a door is open in this frame, its whole future swept area is excluded.
      const swept:Box3[]=[]
      for(const d of model.doors.filter(d=>d.id.startsWith('EG-'))){
        const previous=d.amount,box=new T.Box3()
        for(const amount of [0,.25,.5,.75,1]){
          model.setOpening(d.id,amount);d.pivot.updateWorldMatrix(true,true)
          box.union(new T.Box3().setFromObject(d.pivot))
        }
        model.setOpening(d.id,previous)
        if(!box.isEmpty()){box.expandByScalar(.07+d.size.x*.025);swept.push(box)}
      }
      model.group.updateMatrixWorld(true)
      const regionAt=(p:Vector3)=>{
        const x=Math.floor((p.x-layout.labels.origin.x)/.10),z=Math.floor((p.z-layout.labels.origin.y)/.10)
        if(x<0||z<0||x>=layout.labels.dims.x||z>=layout.labels.dims.y)return 0
        return layout.labels.bytes[((layout.labels.dims.y+z)*layout.labels.dims.x+x)*4]
      }
      const width=Math.ceil((bounds.max.x-bounds.min.x)/.10)+1,height=Math.ceil((bounds.max.z-bounds.min.z)/.10)+1
      const points: {p:XYZ;ids:number[];weights:number[];support:number}[]=[]
      const ray=new T.Ray(),q=new T.Vector3(),tmp=new T.Vector3()
      let rays=0,rejectedSweep=0,rejectedRoom=0,eligible=0,stencilCoverage=0,meanCandidates=0
      const start=performance.now()
      for(let z=0;z<height;z++)for(let x=0;x<width;x++){
        const p=new T.Vector3(T.MathUtils.lerp(bounds.min.x,bounds.max.x,x/(width-1)),.06,T.MathUtils.lerp(bounds.min.z,bounds.max.z,z/(height-1)))
        if(regionAt(p)!==label)continue
        eligible++
        const [nx,ny,nz]=grid.dims
        const base=p.toArray().map((c,k)=>(c-grid.origin[k])/grid.step)
        const candidates:{i:number,d:number}[]=[]
        for(let oz=-2;oz<=2;oz++)for(let oy=-1;oy<=2;oy++)for(let ox=-2;ox<=2;ox++){
          const gx=Math.floor(base[0])+ox,gy=Math.floor(base[1])+oy,gz=Math.floor(base[2])+oz
          if(gx<0||gy<0||gz<0||gx>=nx||gy>=ny||gz>=nz)continue
          const i=gridIndex(grid,gx,gy,gz);if(grid.labels[i]!==label)continue
          q.fromArray(gridPoint(grid,i));if(q.y>.06+1.15||q.y<.03)continue
          const d=p.distanceTo(q);if(d<=1.35)candidates.push({i,d})
        }
        candidates.sort((a,b)=>a.d-b.d||a.i-b.i)
        const ids:number[]=[],weights:number[]=[]
        for(const c of candidates){
          q.fromArray(gridPoint(grid,c.i));ray.origin.copy(p);ray.direction.subVectors(q,p).normalize()
          let continuous=true
          for(let t=0;t<=c.d;t+=.10)if(regionAt(ray.at(t,tmp))!==label){continuous=false;break}
          if(!continuous){rejectedRoom++;continue}
          if(swept.some(box=>box.containsPoint(p)||!!ray.intersectBox(box,tmp)&&p.distanceTo(tmp)<c.d)){rejectedSweep++;continue}
          rays++
          if(bvh.raycastFirst(ray,T.DoubleSide,.01,c.d-.015))continue
          ids.push(c.i);weights.push((1-c.d/1.36)**2/(.09+c.d*c.d))
          if(ids.length===4)break
        }
        if(ids.length>=2){
          stencilCoverage++;meanCandidates+=ids.length;const sum=weights.reduce((a,b)=>a+b,0);weights.forEach((v,i)=>weights[i]=v/sum)
        }else{ids.length=0;weights.length=0}
        points.push({p:p.toArray(),ids,weights,support:0})
      }
      const stencilMs=performance.now()-start
      bvhGeom.dispose()
      const solver=createProbeSolver(grid,opaque)
      try{
        const states=[]
        for(const scenario of [{hour:13.5,lampMode:'off' as const},{hour:23,lampMode:'on' as const}]){
          const solar=sunPosition(scenario.hour,s.season),up=Math.sin(solar.altitude),daylight=T.MathUtils.smoothstep(up,-.08,.35),sunStrength=up>0?3.7*Math.min(1,up*3):0
          const sunDir:XYZ=[-Math.sin(solar.azimuth)*Math.cos(solar.altitude),up,Math.cos(solar.azimuth)*Math.cos(solar.altitude)]
          const lamps=fixtureState(model,{...s,...scenario},solar.altitude,layout.domains).lamps
          const result=solver.solve({daylight,sunDir,sunStrength,apertures:activeGiApertures(model,layout),lamps,shades:{},dynamic:movingGeometry(model)})
          const selected=stableLocalLampSelection(lamps,1)
          const absolute:number[]=[],relative:number[]=[],directions:number[]=[],support:number[]=[],baselineValues:number[]=[],refinedValues:number[]=[]
          for(const pt of points){
            if(!pt.ids.length)continue
            const base=baseline(grid,result,pt.p,label,selected)
            const refined=reduce(result,pt.ids,pt.weights,pt.p,selected)
            const old=luma(base.rgb),next=luma(refined.rgb)
            absolute.push(Math.abs(next-old));relative.push(Math.abs(next-old)/Math.max(.05,old))
            directions.push(Math.hypot(...base.flow.map((v,k)=>v-refined.flow[k])))
            support.push(base.support);baselineValues.push(old);refinedValues.push(next)
          }
          states.push({hour:scenario.hour,workerRays:result.rays,workerMs:result.milliseconds,valid:stencilCoverage,medianAbs:quantile(absolute,.5),p95Abs:quantile(absolute,.95),p95Relative:quantile(relative,.95),p95Direction:quantile(directions,.95),sparseRaster:support.filter(x=>x<.19).length,baseRange:[quantile(baselineValues,.1),quantile(baselineValues,.9)],refinedRange:[quantile(refinedValues,.1),quantile(refinedValues,.9)]})
        }
        const report={variant:variant||'E3.1',dimensions:[width,height],eligible,stencilCoverage,coverage:stencilCoverage/eligible,meanCandidates:meanCandidates/stencilCoverage,rays,rejectedSweep,rejectedRoom,stencilMs,mappingKiB:width*height*4*8/1024,outputKiB:width*height*4*3/1024,states}
        console.info(JSON.stringify(report));if(process.env.GI_D2_AUDIT_OUTPUT)appendFileSync(process.env.GI_D2_AUDIT_OUTPUT,JSON.stringify(report)+'\n')
        expect(eligible).toBeGreaterThan(50)
        expect(stencilCoverage).toBeGreaterThan(0)
        expect(points.every(p=>p.ids.length<=4&&p.ids.every(i=>grid.labels[i]===label))).toBe(true)
      }finally{solver.dispose()}
    }finally{model.dispose()}
  }finally{vi.unstubAllGlobals()}
},180000)

type Selected={lamp:import('./probes').LampSample;index:number}[]
function reduce(result:ProbeResult,ids:number[],weights:number[],p:XYZ,selected:Selected){
  const rgb=[0,0,0],moment=[0,0,0]
  ids.forEach((i,j)=>{
    const value=[decoded(result.energy[i*4]),decoded(result.energy[i*4+1]),decoded(result.energy[i*4+2])]
    for(let k=0;k<3;k++){
      rgb[k]+=value[k]*weights[j]
      moment[k]+=(result.direction[i*4+k]/127.5-1)*luma(value)*weights[j]
    }
  })
  for(const {lamp,index} of selected){
    const n=result.energy.length/4
    const direct=ids.reduce((sum,id,j)=>sum+decoded(result.lampDirect[index*n+id])*weights[j],0)
    const incoming=lamp.point.map((v,k)=>v-p[k]),length=Math.hypot(...incoming)
    const removed=lamp.rgb.map(v=>v*direct)
    for(let k=0;k<3;k++){
      rgb[k]=Math.max(0,rgb[k]-removed[k]);moment[k]-=incoming[k]/Math.max(.00001,length)*luma(removed)
    }
  }
  return {rgb,flow:moment.map(v=>v/Math.max(.00001,luma(rgb)))}
}
function baseline(grid:Grid,result:ProbeResult,p:XYZ,label:number,selected:Selected){
  const c=p.map((v,k)=>(v-grid.origin[k])/grid.step),floor=c.map(Math.floor),f=c.map((v,k)=>v-floor[k]),[nx,ny,nz]=grid.dims
  const ids:number[]=[],weights:number[]=[]
  for(let dz=0;dz<2;dz++)for(let dy=0;dy<2;dy++)for(let dx=0;dx<2;dx++){
    const x=floor[0]+dx,y=floor[1]+dy,z=floor[2]+dz
    if(x<0||y<0||z<0||x>=nx||y>=ny||z>=nz)continue
    const i=(z*ny+y)*nx+x
    if(result.direction[i*4+3]!==label||!result.energy[i*4+3])continue
    ids.push(i);weights.push((dx?f[0]:1-f[0])*(dy?f[1]:1-f[1])*(dz?f[2]:1-f[2]))
  }
  const support=weights.reduce((a,b)=>a+b,0)
  const mean=[0,1,2].map(k=>decoded(result.roomMean[label*4+k])*.84)
  if(support<.025)return {rgb:mean,flow:[0,0,0],support}
  const out=reduce(result,ids,weights.map(w=>w/support),p,selected)
  const t=Math.max(0,Math.min(1,(support-.025)/(.19-.025))),blend=t*t*(3-2*t)
  return {rgb:out.rgb.map((v,k)=>v*blend+mean[k]*(1-blend)),flow:out.flow.map(v=>v*blend),support}
}

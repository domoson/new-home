import {test,expect,vi} from 'vitest'
import {appendFileSync} from 'node:fs'
import type {XYZ,SurfaceAudit,LampSample,Triangles} from './probes'
const luma=(rgb:number[])=>.2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2]
const q=(xs:number[],p:number)=>xs.slice().sort((a,b)=>a-b)[Math.floor((xs.length-1)*p)]??0

test.each(['','sitznische2'])('D3 actual direct-source surface correction feasibility %s',async variant=>{
 vi.stubGlobal('location',{search:variant?'?variante='+variant:''});vi.resetModules()
 const context=new Proxy({}, {get:(_,key)=>key==='createLinearGradient'||key==='createRadialGradient'?()=>({addColorStop(){}}):key==='createImageData'||key==='getImageData'?(w=1,h=1)=>({data:new Uint8ClampedArray(w*h*4)}):()=>{}})
 vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>context})})
 try{
  const T=await import('three')
  const {initialSettings,sunPosition}=await import('../context')
  const {makeFloor,floorIds}=await import('../model')
  const {buildScene}=await import('../scene')
  const {buildGiLayout,collectOccluders,fixtureState,activeGiApertures,movingGeometry,stableLocalLampSelection}=await import('./realtime')
  const {createProbeSolver}=await import('./probes')
  const s=initialSettings
  const model=buildScene('EG',true,true,true,false,true,{}, {east:s.windows,bathPlan:s.bathPlan,galleryPlan:s.galleryPlan},'shell',s.entryRecess)
  try{
   model.setInteriorCeiling(s.interiorCeiling,s.interiorCeilingOG);model.group.updateMatrixWorld(true)
   const plans=floorIds.map(id=>makeFloor(id,'east',s.windows,s.entryRecess,s.bathPlan,s.galleryPlan))
   const layout=buildGiLayout(model,s,plans,true,true),domain=layout.domains[0],label=domain.regions.get('EG-living')!
   const bounds=new T.Box3(),positions:number[]=[],localAlbedo:number[]=[],pos=new T.Vector3(),table=new T.Box3()
   // Only add actual dining geometry missing from the coarse BVH: chairs,
   // table, bench, their opaque seats and supporting pieces. Never duplicate
   // architectural surfaces, hidden furniture or moving objects.
   domain.group.traverseVisible(o=>{
    if(!(o instanceof T.Mesh)||o instanceof T.InstancedMesh||!/^dining(?:-|$)/.test(o.userData.furniture??'')||!o.layers.isEnabled(0))return
    bounds.union(new T.Box3().setFromObject(o))
    if(o.userData.furniture==='dining')table.union(new T.Box3().setFromObject(o))
    const g=o.geometry,attribute=g.attributes.position,index=g.index,count=index?.count??attribute?.count??0
    const mats=Array.isArray(o.material)?o.material:[o.material]
    const groups=Array.isArray(o.material)?g.groups:[{start:0,count,materialIndex:0}]
    for(const group of groups){
      const mat=mats[group.materialIndex??0]
      if(!mat||!mat.visible||!mat.colorWrite||mat.transparent||mat.opacity<.92)continue
      const start=Math.max(g.drawRange.start,group.start),end=Math.min(g.drawRange.start+g.drawRange.count,group.start+group.count,count)
      for(let i=start;i+2<end;i+=3){for(let j=0;j<3;j++){pos.fromBufferAttribute(attribute,index?.getX(i+j)??i+j).applyMatrix4(o.matrixWorld);positions.push(...pos.toArray())}
        localAlbedo.push(.52,.46,.39)
      }
    }
   })
   expect(bounds.isEmpty()).toBe(false);expect(positions.length).toBeGreaterThan(100)
   bounds.expandByScalar(.26)
   const width=Math.ceil((bounds.max.x-bounds.min.x)/.1)+1,height=Math.ceil((bounds.max.z-bounds.min.z)/.1)+1
   const points:{position:XYZ;region:number}[]=[]
   const underTable:boolean[]=[]
   for(let z=0;z<height;z++)for(let x=0;x<width;x++){
     const px=T.MathUtils.lerp(bounds.min.x,bounds.max.x,x/(width-1)),pz=T.MathUtils.lerp(bounds.min.z,bounds.max.z,z/(height-1))
     const ix=Math.floor((px-layout.labels.origin.x)/.1),iz=Math.floor((pz-layout.labels.origin.y)/.1)
     if(ix<0||iz<0||ix>=layout.labels.dims.x||iz>=layout.labels.dims.y||layout.labels.bytes[((layout.labels.dims.y+iz)*layout.labels.dims.x+ix)*4]!==label)continue
     points.push({position:[px,.055,pz],region:label})
     underTable.push(px>=table.min.x&&px<=table.max.x&&pz>=table.min.z&&pz<=table.max.z)
   }
   const solver=createProbeSolver(layout.grid,collectOccluders(model,layout)),localOccluders:Triangles={positions:new Float32Array(positions),albedo:new Float32Array(localAlbedo)}
   try{
    const states=[]
    for(const scenario of [{hour:13.5,lampMode:'off' as const},{hour:23,lampMode:'on' as const}]){
      const solar=sunPosition(scenario.hour,s.season),up=Math.sin(solar.altitude),daylight=T.MathUtils.smoothstep(up,-.08,.35),sunStrength=up>0?3.7*Math.min(1,up*3):0
      const sunDir:XYZ=[-Math.sin(solar.azimuth)*Math.cos(solar.altitude),up,Math.cos(solar.azimuth)*Math.cos(solar.altitude)]
      const lamps=fixtureState(model,{...s,...scenario},solar.altitude,layout.domains).lamps
      const result=solver.solve({daylight,sunDir,sunStrength,apertures:activeGiApertures(model,layout),lamps,shades:{},dynamic:movingGeometry(model)},{points,localOccluders})
      const audit=result.surfaceAudit!,selected=stableLocalLampSelection(lamps,1)
      const differences:number[]=[],furnitureDifferences:number[]=[],exactDiff:number[]=[],tableShadow:number[]=[],outsideShadow:number[]=[],baseline:number[]=[],corrected:number[]=[],heat:number[]=[]
      let substantial=0,valid=0
      for(let i=0;i<points.length;i++){
       if(audit.support[i]<.19){heat.push(0);continue}
       valid++
       const p=points[i].position,base=receiver(audit,i,'coarse',p,lamps,selected),fine=receiver(audit,i,'fine',p,lamps,selected),actual=receiver(audit,i,'fineWithFurniture',p,lamps,selected)
       const delta=(actual-base)/Math.max(.05,base),directOnly=(fine-base)/Math.max(.05,base),furnitureOnly=(actual-fine)/Math.max(.05,fine)
       heat.push(delta);differences.push(Math.abs(delta));exactDiff.push(Math.abs(directOnly));furnitureDifferences.push(Math.abs(furnitureOnly));baseline.push(base);corrected.push(actual)
       if(Math.abs(delta)>.1)substantial++
       ;(underTable[i]?tableShadow:outsideShadow).push(delta)
      }
      states.push({hour:scenario.hour,valid,rayCount:audit.rays,patchMs:audit.milliseconds,workerMs:result.milliseconds,medianRelative:q(differences,.5),p95Relative:q(differences,.95),p95ExactDirectRelative:q(exactDiff,.95),p95FurnitureOnlyRelative:q(furnitureDifferences,.95),over10percent:substantial/valid,tableMedian:q(tableShadow,.5),tableP10:q(tableShadow,.1),outsideMedian:q(outsideShadow,.5),baseRange:[q(baseline,.1),q(baseline,.9)],correctedRange:[q(corrected,.1),q(corrected,.9)],heat})
    }
    const report={variant:variant||'E3.1',dimensions:[width,height],pointCount:points.length,triangles:positions.length/9,bounds:[bounds.min.x,bounds.min.z,bounds.max.x,bounds.max.z],states}
    console.info(JSON.stringify(report))
    if(process.env.GI_D3_AUDIT_OUTPUT)appendFileSync(process.env.GI_D3_AUDIT_OUTPUT,JSON.stringify(report)+'\n')
    expect(states.every(x=>x.valid>100)).toBe(true)
   }finally{solver.dispose()}
  }finally{model.dispose()}
 }finally{vi.unstubAllGlobals()}
},180000)

function receiver(audit:SurfaceAudit,i:number,key:'coarse'|'fine'|'fineWithFurniture',p:XYZ,lamps:LampSample[],selected:{lamp:LampSample;index:number}[]){
 const energy=audit[key],at=i*6,raw=[0,1,2].map(k=>Math.max(0,energy[at+k]+audit.residual[at+k])),moment=[0,1,2].map(k=>energy[at+3+k]+audit.residual[at+3+k])
 const rgb=raw.map(x=>Math.min(4,x))
 // Like renderer: encoded RGB clamps at 4, while normalized moment derived
 // from the unencoded field before exact selected-GPU-lamp subtraction.
 const flow=moment.map(m=>Math.max(-1,Math.min(1,m/Math.max(.00001,luma(raw)))))
 const m=flow.map(v=>v*luma(rgb))
 const lampDirect=key==='coarse'?audit.coarseLamp:key==='fine'?audit.fineLamp:audit.fineFurnitureLamp
 for(const {lamp,index} of selected){
   const incident=lampDirect[i*lamps.length+index],removed=lamp.rgb.map(v=>v*incident),direction=lamp.point.map((v,k)=>v-p[k]),length=Math.hypot(...direction)
   for(let k=0;k<3;k++){rgb[k]=Math.max(0,rgb[k]-removed[k]);m[k]-=direction[k]/Math.max(.00001,length)*luma(removed)}
 }
 return luma(rgb)*Math.max(.21,Math.min(2.06,1+1.06*Math.max(-1,Math.min(1,m[1]/Math.max(.00001,luma(rgb))))))
}

import {expect,test,vi} from 'vitest'
import * as T from 'three'

test.each(['','sitznische2'])('actual living wall receiver stays on room side with sparse probe support: %s',async variant=>{
  vi.stubGlobal('location',{search:'?variante='+variant})
  vi.resetModules()
  const ctx=new Proxy({}, {get:(_,p)=>p==='createLinearGradient'||p==='createRadialGradient'?()=>({addColorStop(){}}):p==='createImageData'?(w:number,h:number)=>({data:new Uint8ClampedArray(w*h*4)}):p==='getImageData'?()=>({data:new Uint8ClampedArray(4)}):()=>{}})
  vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>ctx})})
  const {initialSettings:s}=await import('../context')
  const {buildScene}=await import('../scene')
  const {floorIds,housePlacement,makeFloor}=await import('../model')
  const {buildGiLayout,collectOccluders,movingGeometry,fixtureState,activeGiApertures,GI_RECEIVER_OFFSETS,GI_ROOM_SUPPORT_RANGE}=await import('./realtime')
  const {createProbeSolver,GI_MAX_ENERGY}=await import('./probes')
  const model=buildScene('EG',true,true,true,false,true,{}, {east:s.windows,bathPlan:s.bathPlan,galleryPlan:s.galleryPlan},'shell',s.entryRecess)
  try {
    model.setInteriorCeiling(s.interiorCeiling,s.interiorCeilingOG)
    const plans=floorIds.map(id=>makeFloor(id,'east',s.windows,s.entryRecess,s.bathPlan,s.galleryPlan))
    const layout=buildGiLayout(model,s,plans,true,true),{grid}=layout
    const solver=createProbeSolver(grid,collectOccluders(model,layout))
    try {
      const lamps=fixtureState(model,{...s,hour:23,lampMode:'on'},-.3,layout.domains).lamps
      const result=solver.solve({daylight:0,sunDir:[0,-1,0],sunStrength:0,apertures:activeGiApertures(model,layout),lamps,shades:{},dynamic:movingGeometry(model)})
      const room=layout.domains[0].regions.get('EG-living')!
      const mean=(result.roomMean[room*4]/255)**2*GI_MAX_ENERGY*.84
      expect(mean).toBeGreaterThan(0)
      function sample(p:T.Vector3,n:T.Vector3){
        const {origin,step,dims,bytes}=layout.labels
        let label=0,q=p.clone()
        for(const offset of GI_RECEIVER_OFFSETS){
          q=p.clone().addScaledVector(n,offset)
          const x=Math.floor((q.x-origin.x)/step),z=Math.floor((q.z-origin.y)/step)
          label=x>=0&&z>=0&&x<dims.x&&z<dims.y?bytes[((dims.y+z)*dims.x+x)*4]:0
          if(label)break
        }
        const g=q.clone().sub(new T.Vector3(...grid.origin)).divideScalar(grid.step),cx=Math.floor(g.x),cy=Math.floor(g.y),cz=Math.floor(g.z),f=g.clone().sub(new T.Vector3(cx,cy,cz))
        let strength=0,energy=0
        for(let z=0;z<2;z++)for(let y=0;y<2;y++)for(let x=0;x<2;x++){
          const px=cx+x,py=cy+y,pz=cz+z
          if(px<0||py<0||pz<0||px>=grid.dims[0]||py>=grid.dims[1]||pz>=grid.dims[2])continue
          const i=((pz*grid.dims[1]+py)*grid.dims[0]+px)*4
          if(result.direction[i+3]!==label||!result.energy[i+3])continue
          const w=(x?f.x:1-f.x)*(y?f.y:1-f.y)*(z?f.z:1-f.z)*result.energy[i+3]/255
          strength+=w;energy+=(result.energy[i]/255)**2*GI_MAX_ENERGY*w
        }
        const support=T.MathUtils.smoothstep(strength,...GI_ROOM_SUPPORT_RANGE)
        return {label,strength,energy:strength?T.MathUtils.lerp(mean,energy/strength,support):mean,weight:result.roomMean[room*4+3]>0?GI_ROOM_SUPPORT_RANGE[1]:strength}
      }
      const walls:T.Mesh[]=[]
      model.group.getObjectByName('house-east')!.traverseVisible(o=>{if(o instanceof T.Mesh&&o.layers.isEnabled(0)&&/^EG-wall-/.test(o.name))walls.push(o)})
      const camera=new T.PerspectiveCamera(60,520/390,.025,90)
      camera.position.set(3.21+housePlacement.x,1.65,6.70+housePlacement.z)
      camera.lookAt(1.72+housePlacement.x,1.20,8.66+housePlacement.z);camera.updateMatrixWorld(true)
      const probes=[]
      // This row crosses the visible sofa/jamb patch in the review camera.
      // Evaluate actual receiving world points, not a detached synthetic box.
      for(let x=225;x<=249;x++){
        const ray=new T.Raycaster();ray.setFromCamera(new T.Vector2(2*x/520-1,1-2*240/390),camera)
        const hit=ray.intersectObjects(walls)[0]
        if(!hit?.face||hit.object.name!=='EG-wall-south')continue
        const n=hit.face.normal.clone().transformDirection(hit.object.matrixWorld)
        const sampleData=sample(hit.point,n)
        expect(sampleData.label).toBe(room)
        probes.push({x,...sampleData})
      }
      expect(probes.length).toBeGreaterThan(5)
      expect(probes.some(p=>p.strength<.19)).toBe(true)
      expect(probes.every(p=>p.weight===GI_ROOM_SUPPORT_RANGE[1])).toBe(true)
      expect(probes.every(p=>Number.isFinite(p.energy)&&p.energy>=0)).toBe(true)
      // No jump at sparse support threshold: all samples receive this room's
      // GI at finite nonnegative energy, rather than reverting to unshaded
      // hemisphere/legacy lighting just above the cutoff.
      for(let i=1;i<probes.length;i++)expect(Math.abs(probes[i].energy-probes[i-1].energy)).toBeLessThan(.12)
    } finally {solver.dispose()}
  } finally {model.dispose();vi.unstubAllGlobals()}
},60000)

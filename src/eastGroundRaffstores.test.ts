import {expect,test,vi} from 'vitest'

test.each(['','sitznische2'])('east ground-floor two new raffstores have real guides, independent overrides and matching GI apertures in %s',async variant=>{
  vi.stubGlobal('location',{search:variant?'?variante='+variant:''});vi.resetModules()
  const ctx=new Proxy({}, {get:(_,key)=>key==='createLinearGradient'||key==='createRadialGradient'?()=>({addColorStop(){}}):key==='createImageData'||key==='getImageData'?(w=1,h=1)=>({data:new Uint8ClampedArray(w*h*4)}):()=>{}})
  vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>ctx})})
  try{
    const T=await import('three')
    const {initialSettings}=await import('./context')
    const {makeFloor,floorIds,wallSolids}=await import('./model')
    const {raffstores}=await import('./raffstore')
    const {buildScene}=await import('./scene')
    const {shadeTargets}=await import('./sunshadeOverrides')
    const {buildGiLayout}=await import('./gi/realtime')
    const {shadeTransmission}=await import('./gi/probes')
    const s={...initialSettings,westHouseView:'detailed' as const}
    const plans=floorIds.map(id=>makeFloor(id,'east',s.windows,s.entryRecess,s.bathPlan,s.galleryPlan))
    const floor=plans.find(f=>f.id==='EG')!
    const ids=['EG-e04-kitchen','EG-e05-living-fixed']
    const details=raffstores(floor),east=details.filter(d=>d.wallId==='east')
    expect(east.map(d=>d.id)).toEqual(ids)
    expect(east.every(d=>d.kind==='raffstore')).toBe(true)
    expect(details.filter(d=>d.wallId==='north').every(d=>d.kind==='roller')).toBe(true)
    expect(details.filter(d=>d.wallId==='south').every(d=>d.kind==='raffstore')).toBe(true)
    const west=raffstores(makeFloor('EG','west',s.west.windows), 'west')
    expect(west.filter(d=>d.wallId==='east').every(d=>d.kind==='roller')).toBe(true)
    for(const d of east){
      expect(d.box.bottom).toBeCloseTo(d.sill+d.height)
      expect(d.box.bottom+d.box.height).toBeLessThanOrEqual(floor.height)
      expect(d.sharedEndGuide).toBe(false)
      for(const solid of floor.walls.flatMap(w=>wallSolids(w,floor.height))){
        const overlap=Math.min(solid.x+solid.width,d.box.x+d.box.width)-Math.max(solid.x,d.box.x)>1e-5&&Math.min(solid.z+solid.depth,d.box.z+d.box.depth)-Math.max(solid.z,d.box.z)>1e-5&&Math.min(solid.bottom+solid.height,d.box.bottom+d.box.height)-Math.max(solid.bottom,d.box.bottom)>1e-5
        expect(overlap,d.id).toBe(false)
      }
    }
    const model=buildScene('EG',true,true,true,false,true,{}, {east:s.windows,west:s.west.windows,bathPlan:s.bathPlan,galleryPlan:s.galleryPlan},s.westHouseView,s.entryRecess)
    try{
      model.group.updateMatrixWorld(true)
      const targets=shadeTargets(model.group,model.doors)
      const [a,b]=ids
      const group=(id:string)=>model.group.getObjectByName(id+'-raffstore')!
      const westGroup=model.group.getObjectByName('house-west')!
      for(const id of ids){
        expect(targets.find(t=>t.id===id)?.kind).toBe('raffstore')
        expect(targets.find(t=>t.id==='west-'+id)?.kind).toBe('roller')
        expect(group(id).getObjectByName(id+'-raffstore-guide-start')).toBeTruthy()
        expect(group(id).getObjectByName(id+'-raffstore-guide-end')).toBeTruthy()
        expect(group(id).getObjectByName(id+'-raffstore-lamellas')).toBeInstanceOf(T.InstancedMesh)
        expect(westGroup.getObjectByName(id+'-roller-slats')).toBeInstanceOf(T.InstancedMesh)
      }
      model.setRaffstores(.25,30,{[a]:{extension:1,tilt:75}})
      expect(group(a).userData).toMatchObject({extension:1,tilt:75})
      expect(group(b).userData).toMatchObject({extension:.25,tilt:30})
      const bounds=new T.Box3().setFromObject(group(a).getObjectByName(a+'-raffstore-lamellas')!)
      const kitchen=east[0]
      expect(bounds.min.y).toBeGreaterThanOrEqual(floor.elevation+kitchen.sill-1e-6)
      expect(bounds.max.y).toBeLessThanOrEqual(floor.elevation+kitchen.sill+kitchen.height+1e-6)
      model.setRaffstores(.5,0)
      const slats=group(b).getObjectByName(b+'-raffstore-lamellas') as InstanceType<typeof T.InstancedMesh>
      const open=slats.instanceMatrix.array.slice()
      model.setRaffstores(.5,75)
      expect(slats.instanceMatrix.array).not.toEqual(open)
      const blade=new T.Matrix4();slats.getMatrixAt(0,blade)
      const outsideEdge=new T.Vector3(0,0,-.04).applyMatrix4(blade).applyMatrix4(slats.matrixWorld)
      const insideEdge=new T.Vector3(0,0,.04).applyMatrix4(blade).applyMatrix4(slats.matrixWorld)
      expect(outsideEdge.x).toBeGreaterThan(insideEdge.x)
      expect(outsideEdge.y).toBeLessThan(insideEdge.y)
      expect(group(a).userData).toMatchObject({extension:.5,tilt:75})
      expect(group(b).userData).toMatchObject({extension:.5,tilt:75})
      const sun=buildGiLayout(model,s,plans,true,true).apertures
      for(const id of ids){
        const samples=sun.filter(a=>a.id===id)
        expect(samples.length).toBeGreaterThan(0)
        expect(samples.every(a=>a.shade==='raffstore')).toBe(true)
        const normal=new T.Vector3(...samples[0].normal)
        expect(shadeTransmission(samples[0],{extension:1,tilt:0},normal)).toBeGreaterThan(.8)
        expect(shadeTransmission(samples[0],{extension:1,tilt:75},normal)).toBeLessThan(.08)
        const partner=sun.filter(a=>a.id==='west-'+id)
        expect(partner.length).toBeGreaterThan(0)
        expect(partner.every(a=>a.shade==='roller')).toBe(true)
      }
    }finally{model.dispose()}
  }finally{vi.unstubAllGlobals()}
},120000)

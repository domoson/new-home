import {expect,test,vi} from 'vitest'
import * as T from 'three'

test.each(['','sitznische2'])('real roof core omits buried slice caps without opening gaps around DFF and ridge: %s',async variant=>{
  vi.stubGlobal('location',{search:'?variante='+variant});vi.resetModules()
  const ctx=new Proxy({}, {get:(_,p)=>p==='createLinearGradient'||p==='createRadialGradient'?()=>({addColorStop(){}}):p==='createImageData'?(w:number,h:number)=>({data:new Uint8ClampedArray(w*h*4)}):p==='getImageData'?()=>({data:new Uint8ClampedArray(4)}):()=>{}})
  vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>ctx})})
  const {initialSettings:s}=await import('./context'),{buildScene}=await import('./scene')
  const {house,houseEnvelope,housePlacement,roofWindowsFor,roofInnerElevation,roofVerticalThickness,roofEdgeDetail}=await import('./model')
  const {pairedRoofOpenings}=await import('./skylightRafter')
  const {roofCoreSlices,buriedRoofCoreFaces}=await import('./roofWindowModel')
  const windows=roofWindowsFor(s.bathPlan),pairs=pairedRoofOpenings(windows)
  const pairedIds=new Set(pairs.flatMap(p=>[p.left.id,p.right.id]))
  const cuts=[...windows.filter(w=>!pairedIds.has(w.id)),...pairs.map(p=>p.bounds)]
  const ridge=house.depth/2
  const slices=roofCoreSlices(houseEnvelope('DG'),cuts,ridge,(roofVerticalThickness-roofEdgeDetail.thickness)/Math.tan(house.pitch*Math.PI/180))
  const model=buildScene('DG',true,true,true,false,true,{}, {east:s.windows,bathPlan:s.bathPlan,galleryPlan:s.galleryPlan},'shell',s.entryRecess)
  const original:T.Mesh[]=[],cores:T.Mesh[]=[]
  try {
    model.group.updateMatrixWorld(true)
    model.group.getObjectByName('house-east')!.traverseVisible(o=>{if(o instanceof T.Mesh&&o.name==='main-roof-core')cores.push(o)})
    expect(cores.length).toBe(slices.length)
    let removed=0
    for(const [i,core] of cores.entries()){
      const part=slices[i],omitted=buriedRoofCoreFaces(part,slices,ridge)
      const groups=core.geometry.groups.map(g=>g.materialIndex)
      expect(groups).toEqual([0,1,2,3,4,5].filter(n=>!omitted.includes(n)))
      // Complete inner/outer roof faces and unmodified physics prism.
      expect(groups).toContain(0);expect(groups).toContain(1)
      expect(core.geometry.getAttribute('position').count).toBe(36)
      removed+=omitted.length
      const geometry=core.geometry.clone();geometry.clearGroups()
      for(let face=0;face<6;face++)geometry.addGroup(face*6,6,face)
      const copy=new T.Mesh(geometry,core.material);copy.matrixAutoUpdate=false;copy.matrix.copy(core.matrixWorld);copy.updateMatrixWorld(true);original.push(copy)
    }
    expect(removed).toBeGreaterThan(20)
    const collisionCore=model.triangles.filter(t=>t.indices.length===36&&t.vertices.length===24&&slices.some(p=>Math.abs(t.vertices[0]-housePlacement.x-p.x)<1e-6&&Math.abs(t.vertices[2]-housePlacement.z-p.innerNorth)<1e-6&&Math.abs(t.vertices[1]-roofInnerElevation(p.innerNorth))<1e-6&&Math.abs(t.vertices[20]-housePlacement.z-p.outerSouth)<1e-6))
    expect(collisionCore).toHaveLength(cores.length)
    // Measure the actual opaque roof at all x cuts and the ridge. Keep
    // real apertures open: a former closed-prism render mesh should have
    // the same first-hit distances for every ray shot from occupied air.
    let hits=0,holes=0
    const xs=[...new Set(slices.flatMap(p=>[p.x,p.x+p.width/2,p.x+p.width]))]
    const zs=[...new Set([ridge,...slices.flatMap(p=>[p.innerNorth,p.innerSouth,(p.innerNorth+p.innerSouth)/2])])]
    for(const baseX of xs)for(const dz of [-.0002,0,.0002])for(const baseZ of zs)for(const dx of [-.0002,.0002]){
      const x=baseX+dx,z=baseZ+dz
      if(x<house.west||x>house.east||z<house.north||z>house.south)continue
      const origin=new T.Vector3(x+housePlacement.x,roofInnerElevation(z)-.20,z+housePlacement.z)
      const ray=new T.Raycaster(origin,new T.Vector3(0,1,0),0,.9)
      const before=ray.intersectObjects(original)[0],after=ray.intersectObjects(cores)[0]
      expect(Boolean(after),`${x.toFixed(5)} / ${z.toFixed(5)}`).toBe(Boolean(before))
      if(before&&after){hits++;expect(after.distance).toBeCloseTo(before.distance,5)}else holes++
    }
    expect(hits).toBeGreaterThan(100);expect(holes).toBeGreaterThan(0)
    // Real DFF opening side is a WHITE exposed face, not a cut-out gap.
    const pair=pairs[0]
    const p=new T.Vector3(pair.bounds.x+.04+housePlacement.x,roofInnerElevation(pair.bounds.z+.40)+.16,pair.bounds.z+.40+housePlacement.z)
    const side=new T.Raycaster(p,new T.Vector3(-1,0,0),0,.1).intersectObjects(cores)[0]
    expect(side).toBeDefined()
    expect(side.face?.materialIndex).toBe(5)
    expect(((side.object as T.Mesh).material as T.MeshStandardMaterial[])[5].color.getHexString()).toBe('f5f5f2')
  }finally{original.forEach(o=>o.geometry.dispose());model.dispose();vi.unstubAllGlobals()}
},60000)

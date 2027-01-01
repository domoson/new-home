import {test,expect,vi} from 'vitest'

test('Sitznische: full model furniture on → off → window edit → on, including mirrored west, uses no ghost GI bodies',async()=>{
  vi.stubGlobal('location',{search:'?variante=sitznische2'})
  vi.resetModules()
  const context=new Proxy({}, {get:(_,key)=>key==='createLinearGradient'||key==='createRadialGradient'?()=>({addColorStop(){}}):key==='createImageData'||key==='getImageData'?(w=1,h=1)=>({data:new Uint8ClampedArray(w*h*4)}):()=>{}})
  vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>context})})
  try{
    const {initialSettings}=await import('../context')
    const {buildScene}=await import('../scene')
    const modelModule=await import('../model')
    const {makeFloor,floorIds}=modelModule
    const {buildGiLayout,collectOccluders,fixtureState}=await import('./realtime')
    const {seatNicheStudy}=await import('../seatNicheStudy')
    expect(seatNicheStudy).toBe(true)
    const settings={...initialSettings,westHouseView:'detailed' as const,lampMode:'on' as const,hour:23}
    const window=settings.windows!['EG-e05-living-fixed']
    const changed={...settings,windows:{...settings.windows,'EG-e05-living-fixed':{...window,width:window.width-.16}}}
    const equalArray=(a:ArrayLike<number>,b:ArrayLike<number>)=>{if(a.length!==b.length)return false;for(let i=0;i<a.length;i++)if(a[i]!==b[i])return false;return true}
    const snapshot=(s:typeof settings,furnished:boolean)=>{
      // This is the actual HouseScene construction: fresh model and plans
      // whenever the furnished prop / window signature changes.
      const model=buildScene('EG',true,true,furnished,false,true,{east:s.entryCanopy,west:s.west.entryCanopy},{east:s.windows,west:s.west.windows,bathPlan:s.bathPlan,galleryPlan:s.galleryPlan},s.westHouseView,s.entryRecess)
      try{
        const floors=floorIds.map(id=>makeFloor(id,'east',s.windows,s.entryRecess,s.bathPlan,s.galleryPlan))
        const originalCounts=floors.map(f=>f.furniture.length)
        model.group.updateMatrixWorld(true)
        const layout=buildGiLayout(model,s,floors,true,furnished)
        expect(layout.domains.map(d=>d.side)).toEqual(['east','west'])
        expect(floors.map(f=>f.furniture.length)).toEqual(originalCounts) // source plans never mutated
        for(const domain of layout.domains){
          const expectedRaw=domain.side==='east'?floors:floors.map(f=>makeFloor(f.id,'west',s.west.windows,false))
          expect(domain.plans.map(f=>f.furniture.length)).toEqual(expectedRaw.map(f=>furnished?f.furniture.length:0))
          const planIds=new Set(expectedRaw.flatMap(f=>f.furniture.map(item=>item.id)))
          let furnitureMeshes=0
          domain.group.traverseVisible(o=>{if(planIds.has(o.userData.furniture))furnitureMeshes++})
          expect(furnitureMeshes>0,domain.side).toBe(furnished&&expectedRaw.some(f=>f.furniture.length>0))
        }
        const geometry=collectOccluders(model,layout)
        const actualVisibleFixtures:string[]=[]
        model.group.traverseVisible(o=>{
          if(o.name.endsWith('-diffuser')&&o.userData.giFixture&&!o.userData.giFixture.exterior)actualVisibleFixtures.push(o.userData.giFixture.id)
        })
        const lamps=fixtureState(model,s,-.3,layout.domains).lamps.map(l=>l.id)
        expect(lamps.sort()).toEqual(actualVisibleFixtures.sort())
        expect(lamps).toContain('DG-hall') // true fixed fixture, even without furnishings
        expect(lamps.includes('EG-sofa-lamp')).toBe(furnished)
        expect(model.group.getObjectByName('EG-outdoor-entry-diffuser')).toBeDefined()
        const actualWall=model.group.getObjectByName('EG-wall-south')
        expect(actualWall).toBeDefined() // architectural receivers stay even when empty
        // Independent manually stripped plan oracle. Bypass the furnished
        // switch (force true) and supply genuinely empty plan source lists,
        // including the mirrored side generated internally by domainsFor.
        // The visible model is still the freshly constructed empty scene,
        // so all its real architectural faces are included in both exports.
        if(!furnished){
          const oracleFloors=floors.map(f=>({...f,furniture:[]}))
          const originalMakeFloor=makeFloor
          const spy=vi.spyOn(modelModule,'makeFloor').mockImplementation((...args)=>({...originalMakeFloor(...args),furniture:[]}))
          try{
            const oracle=buildGiLayout(model,s,oracleFloors,true,true)
            expect(oracle.domains.every(d=>d.plans.every(f=>f.furniture.length===0))).toBe(true)
            const oracleGeometry=collectOccluders(model,oracle)
            expect(equalArray(layout.grid.labels,oracle.grid.labels)).toBe(true)
            expect(equalArray(geometry.positions,oracleGeometry.positions)).toBe(true)
            expect(equalArray(geometry.albedo,oracleGeometry.albedo)).toBe(true)
          }finally{spy.mockRestore()}
          // Demonstrate the original failure mode without changing the model:
          // giving its empty physical scene the unfiltered plans actually
          // removes probe positions and creates phantom shadow triangles.
          const ghost=buildGiLayout(model,s,floors,true,true)
          const ghostGeometry=collectOccluders(model,ghost)
          expect(ghost.grid.labels.filter((v,i)=>v!==layout.grid.labels[i]).length).toBeGreaterThan(0)
          expect(ghostGeometry.positions.length).toBeGreaterThan(geometry.positions.length)
        }
        return {labels:layout.grid.labels,triangleCount:geometry.positions.length/9,
          windowArea:layout.apertures.filter(a=>a.id==='EG-e05-living-fixed').reduce((sum,a)=>sum+a.area,0)}
      }finally{model.dispose()}
    }
    const on=snapshot(settings,true),off=snapshot(settings,false)
    expect(off.labels.filter((v,i)=>v!==on.labels[i]).length).toBeGreaterThan(0)
    expect(off.triangleCount).toBeLessThan(on.triangleCount)
    const editedOff=snapshot(changed,false)
    expect(editedOff.windowArea).toBeLessThan(off.windowArea)
    const editedOn=snapshot(changed,true)
    expect(editedOn.windowArea).toBe(editedOff.windowArea)
    expect(editedOn.labels.filter((v,i)=>v!==editedOff.labels[i]).length).toBeGreaterThan(0)
    expect(editedOn.triangleCount).toBeGreaterThan(editedOff.triangleCount)
    // An east window width edit doesn't move any plan furniture. Restoring
    // furniture should recreate the same occupied probe cells across BOTH
    // domains; no stale empty or phantom position survives.
    expect(equalArray(on.labels,editedOn.labels)).toBe(true)
  }finally{vi.unstubAllGlobals()}
},300000)

// Current west user plan is an empty shell, so the real-model regression
// cannot by itself catch a future accidental unconditional west makeFloor.
// Give the detailed west side one test cabinet and room, build its real
// mirrored mesh, and prove that both occupancy and occlusion disappear.
test('a populated detailed west plan uses exactly the same physical furniture toggle',async()=>{
  vi.stubGlobal('location',{search:'?variante=sitznische2'})
  vi.resetModules()
  const context=new Proxy({}, {get:(_,key)=>key==='createLinearGradient'||key==='createRadialGradient'?()=>({addColorStop(){}}):key==='createImageData'||key==='getImageData'?(w=1,h=1)=>({data:new Uint8ClampedArray(w*h*4)}):()=>{}})
  vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>context})})
  try{
    const {initialSettings}=await import('../context')
    const {buildScene}=await import('../scene')
    const modelModule=await import('../model')
    const originalMakeFloor=modelModule.makeFloor
    const {buildGiLayout,collectOccluders}=await import('./realtime')
    const settings={...initialSettings,westHouseView:'detailed' as const}
    const spy=vi.spyOn(modelModule,'makeFloor').mockImplementation((...args)=>{
      const f=originalMakeFloor(...args)
      if(args[1]!=='west'||f.id!=='EG')return f
      return {...f,
        rooms:[{id:'west-probe-room',name:'Test',parts:[{x:.35,z:.35,width:6.5,depth:9.89}],color:'#fff',note:'',spawn:[4,6]}],
        furniture:[{id:'west-probe-cabinet',kind:'cabinet',x:2,z:2,width:1.6,depth:1.4,height:2}]}
    })
    try{
      const fixtureSnapshot=(furnished:boolean)=>{
        const model=buildScene('EG',false,false,furnished,false,true,{east:false,west:false},{east:settings.windows,west:settings.west.windows,bathPlan:settings.bathPlan,galleryPlan:settings.galleryPlan},'detailed',settings.entryRecess)
        try{
          const layout=buildGiLayout(model,settings,[originalMakeFloor('EG','east',settings.windows,settings.entryRecess,settings.bathPlan,settings.galleryPlan)],true,furnished)
          const west=layout.domains.find(d=>d.side==='west')!
          expect(west.matrix.determinant()).toBeLessThan(0)
          expect(west.plans[0].furniture.length).toBe(furnished?1:0)
          let actualCabinetMeshes=0
          west.group.traverseVisible(o=>{if(o.userData.furniture==='west-probe-cabinet')actualCabinetMeshes++})
          expect(actualCabinetMeshes>0).toBe(furnished)
          const region=west.regions.get('EG-west-probe-room')
          const probes=layout.grid.labels.filter(l=>l===region).length
          const geometry=collectOccluders(model,layout)
          // A cabinet's simplified shadow triangles are all inside the
          // mirrored west half. Ignore east-house and neighbor triangles.
          const worldX=west.matrix.elements[12]
          const threshold=worldX-1
          let westTriangles=0
          for(let i=0;i<geometry.positions.length;i+=9)if(geometry.positions[i]<threshold&&geometry.positions[i+3]<threshold&&geometry.positions[i+6]<threshold)westTriangles++
          return {probes,westTriangles}
        }finally{model.dispose()}
      }
      const on=fixtureSnapshot(true),off=fixtureSnapshot(false)
      expect(off.probes).toBeGreaterThan(on.probes)
      expect(off.westTriangles).toBeLessThan(on.westTriangles)
    }finally{spy.mockRestore()}
  }finally{vi.unstubAllGlobals()}
},120000)

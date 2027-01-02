import { expect,test,vi } from 'vitest'

test.each(['','sitznische2'])('current plan %s: mirrored child windows and matching fixed gallery module',async variant=>{
  vi.resetModules();vi.stubGlobal('location',{search:variant?'?variante='+variant:''})
  try {
    const {initialSettings:s}=await import('./context'),{makeFloor,house,roofHeight}=await import('./model')
    const {frenchBalconySpans,windowPanels,windowMullionStarts,windowGap}=await import('./windowLayout')
    const {windowEditError}=await import('./windowEdits'),{openingLabels}=await import('./openingDimensions')
    const {planObjects}=await import('./measure'),{raffstores,raffstoreDetail}=await import('./raffstore')
    const dg=makeFloor('DG','east',s.windows,s.entryRecess,s.bathPlan,s.galleryPlan)
    const og=makeFloor('OG','east',s.windows,s.entryRecess,s.bathPlan,s.galleryPlan)
    const upper=dg.walls.find(w=>w.id==='east')!,lower=og.walls.find(w=>w.id==='east')!
    const north=upper.openings.find(o=>o.id==='d01-child1-east')!,south=upper.openings.find(o=>o.id==='d02-child2-east')!,gallery=lower.openings.find(o=>o.id==='o03a-gallery-east')!
    for (const o of [north,south]) expect([o.width,o.sill,o.height]).toEqual([1.16,0,2.22])
    expect(south.start).toBe(5.88) // Existing southern design remains unchanged.
    expect(upper.z+north.start).toBeCloseTo(house.depth-(upper.z+south.start+south.width),6)
    expect(windowPanels(north).map(p=>p.fixed)).toEqual([true,false])
    expect(windowPanels(south).map(p=>p.fixed)).toEqual([false,true])
    const nLeaf=windowPanels(north)[1],sLeaf=windowPanels(south)[0]
    expect(nLeaf.hinge).toBe('end');expect(sLeaf.hinge).toBe('start')
    expect(nLeaf.width).toBeCloseTo(sLeaf.width,6)
    expect(nLeaf.width).toBeGreaterThan(.57)
    const nGuard=frenchBalconySpans(north),sGuard=frenchBalconySpans(south)
    expect(nGuard).toEqual([{start:expect.closeTo(.464),width:expect.closeTo(.696)}])
    expect(sGuard).toEqual([{start:0,width:expect.closeTo(.696)}])
    expect([gallery.width,gallery.sill,gallery.height]).toEqual([.494,0,2.22])
    expect(lower.z+gallery.start).toBeCloseTo(upper.z+north.start,6)
    const galleryPanel=windowPanels(gallery)[0],northPanel=windowPanels(north)[0]
    expect(galleryPanel.width).toBeCloseTo(northPanel.width,6)
    expect(lower.z+gallery.start+galleryPanel.start).toBeCloseTo(upper.z+north.start+northPanel.start,6)
    expect(lower.z+gallery.start+galleryPanel.start+galleryPanel.width).toBeCloseTo(upper.z+north.start+windowMullionStarts(north)[0],6)
    expect(windowPanels(gallery).every(p=>p.fixed)).toBe(true)
    expect(frenchBalconySpans(gallery)).toEqual([])
    for(const [f,w,o] of [[dg,upper,north],[dg,upper,south],[og,lower,gallery]] as const) expect(windowEditError(f,w,o),o.id).toBe('')
    for(const o of [north,south]){
      const minRoof=Math.min(roofHeight(upper.z+o.start),roofHeight(upper.z+o.start+o.width))
      expect(minRoof-o.height-raffstoreDetail.boxHeight).toBeGreaterThan(.06)
      expect(raffstores(dg).find(b=>b.id==='DG-'+o.id)?.box.depth).toBeCloseTo(o.width,6)
      // Actual quarter-circle swing remains free of all furniture and room walls.
      const leaf=windowPanels(o).find(p=>!p.fixed)!,sash=leaf.width-2*windowGap
      const pivotX=upper.x+upper.width/2,pivotZ=upper.z+o.start+leaf.start+windowGap+(leaf.hinge==='end'?sash:0)
      for(let r=.05;r<sash;r+=.025)for(let angle=1;angle<=90;angle+=3){
        const x=pivotX-r*Math.sin(angle*Math.PI/180),z=pivotZ+(leaf.hinge==='end'?-1:1)*r*Math.cos(angle*Math.PI/180)
        const blocking=dg.furniture.find(f=>x>f.x&&x<f.x+f.width&&z>f.z&&z<f.z+f.depth)
        expect(blocking?.id).toBeUndefined()
        const partition=dg.walls.find(w=>!['east','west','south','north'].includes(w.id)&&x>w.x&&x<w.x+w.width&&z>w.z&&z<w.z+w.depth)
        expect(partition?.id).toBeUndefined()
      }
    }
    const label=openingLabels(og).find(l=>l.id===gallery.id)!
    expect(label.size).toBe('49,4 × 222 cm');expect(label.title).toBe('Festverglasung')
    expect(planObjects(og,true).some(o=>o.label==='Festverglasung'&&Math.abs(o.depth-.494)<1e-8&&Math.abs(o.z-(lower.z+gallery.start))<1e-8)).toBe(true)
    for(const o of [north,south]) expect(openingLabels(dg).find(l=>l.id===o.id)?.size).toBe('116 × 222 cm')
  }finally{vi.unstubAllGlobals()}
},30000)

test('new standard opens once; named historical window drafts remain selectable',async()=>{
  const {initialSettings:s}=await import('./context')
  const {readStartupDesignStorage,standardRevisionKey,emptyDesignLibrary,savedSnapshot,writeDesignStorage,startupScene}=await import('./sceneDesigns')
  const previous=structuredClone(s),old=previous.windows!
  const fixed={fixed:true,hinge:'start'} as const, turn={fixed:false,hinge:'start'} as const
  old['DG-d01-child1-east']={start:3.676,width:.82,sill:0,height:2.22,windowLayout:{columns:1,split:.5,lowerFixed:0,frenchBalcony:1.05,fields:[turn]}}
  old['OG-o03a-gallery-east']={start:3.676,width:.82,sill:0,height:2.22,windowLayout:{columns:1,split:.5,lowerFixed:0,frenchBalcony:0,fields:[fixed]}}
  const values=new Map<string,string>([[standardRevisionKey,'danish-2027-01-01-v5-nordfenster']])
  const storage={getItem:(k:string)=>values.get(k)??null,setItem:(k:string,v:string)=>values.set(k,v)}
  const legacy=writeDesignStorage(storage,savedSnapshot(emptyDesignLibrary(),'Bisherige Fenster',previous,'previous','2027-01-01T10:00:00Z'))
  const result=readStartupDesignStorage(storage)
  expect(result.error).toBe('');expect(result.library.lastSavedId).toBeNull()
  expect(result.library.designs).toEqual(legacy.designs)
  expect(startupScene(result.library).windows!['OG-o03a-gallery-east'].width).toBe(.494)
  expect(startupScene({...result.library,lastSavedId:'previous'}).windows!['DG-d01-child1-east'].width).toBe(.82)
})


test.each(['','sitznische2'])('current plan %s: kitchen sill rises 15 cm with unchanged common head',async variant=>{
  vi.resetModules();vi.stubGlobal('location',{search:variant?'?variante='+variant:''})
  try {
    const {initialSettings:s}=await import('./context'),{makeFloor}=await import('./model')
    const {windowEditError}=await import('./windowEdits')
    const floor=makeFloor('EG','east',s.windows,s.entryRecess,s.bathPlan,s.galleryPlan)
    const wall=floor.walls.find(w=>w.id==='east')!,kitchen=wall.openings.find(o=>o.id==='e04-kitchen')!,terrace=wall.openings.find(o=>o.id==='e05-living-fixed')!
    expect([kitchen.sill,kitchen.height,kitchen.width]).toEqual([1.35,.87,2.12])
    expect(kitchen.sill+kitchen.height).toBeCloseTo(2.22)
    expect(kitchen.sill+kitchen.height).toBeCloseTo(terrace.sill+terrace.height)
    expect(windowEditError(floor,wall,kitchen)).toBe('')
    expect(kitchen.windowLayout?.fields?.map(f=>f.fixed)).toEqual([true,false])
  }finally{vi.unstubAllGlobals()}
},30000)

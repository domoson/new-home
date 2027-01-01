import { expect, test, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { createElement } from 'react'
import { Box3, Vector3 } from 'three'

const gradient={addColorStop(){}}
const context=new Proxy({}, {get:(_,p)=>p==='createLinearGradient'||p==='createRadialGradient'?()=>gradient:p==='getImageData'?()=>({data:new Uint8ClampedArray(4)}):p==='createImageData'?(w:number,h:number)=>({data:new Uint8ClampedArray(w*h*4)}):()=>{}})

test('all three family variants start with the same asymmetric upper windows, and keep their original terrace composition',async()=>{
  try {
    for(const variant of ['', 'sitznische', 'sitznische2']) {
      vi.resetModules(); vi.stubGlobal('location',{search:variant?'?variante='+variant:''})
      const {initialSettings:s,applyFamilyStudy}=await import('./context')
      const {makeFloor,housePlacement}=await import('./model')
      const {windowPanels,windowMullionStarts,windowJoint,frenchBalconyTop}=await import('./windowLayout')
      const {windowEditError}=await import('./windowEdits')
      const {startupScene,emptyDesignLibrary}=await import('./sceneDesigns')
      const settings=startupScene(emptyDesignLibrary())
      const og=makeFloor('OG','east',settings.windows,s.entryRecess,s.bathPlan,s.galleryPlan)
      const eg=makeFloor('EG','east',settings.windows,s.entryRecess,s.bathPlan,s.galleryPlan)
      const south=eg.walls.find(w=>w.id==='south')!
      const glazing=south.openings.filter(o=>['e06-terrace','e06w-living-south'].includes(o.id))
      const [west,east]=glazing.sort((a,b)=>a.start-b.start)
      expect(west.width+east.width).toBeCloseTo(variant?5:4.30)
      expect(east.start-(west.start+west.width)).toBeCloseTo(variant ? .55 : 0)
      for(const [id,wallId,axis,width,sill,height] of [
        ['o03-study-east','east','z',.62,.90,1.32],
        ['o05-study-south','south','x',.62,.90,1.32],
        ['o04-sleep-south','south','x',1.20,0,2.22],
      ] as const) {
        const wall=og.walls.find(w=>w.id===wallId)!
        expect(wall.axis).toBe(axis)
        const o=wall.openings.find(o=>o.id===id)!
        expect(windowEditError(og,wall,o)).toBe('')
        expect([o.width,o.sill,o.height]).toEqual([1.82,sill,height])
        expect(windowMullionStarts(o).map(c=>c+windowJoint/2)).toEqual([expect.closeTo(width)])
        const p=windowPanels(o)
        expect(p).toHaveLength(2)
        expect(p[0]).toMatchObject({fixed:false,hinge:id==='o03-study-east'?'end':'start'})
        expect(p[1]).toMatchObject({fixed:true})
        expect(p[0].width).toBeCloseTo(width-.11)
        expect(p[1].width).toBeCloseTo(1.82-width-.11)
        expect(frenchBalconyTop(o)).toBe(id==='o04-sleep-south'?1.05:0)
      }
      const FloorPlan=(await import('./FloorPlan')).default
      const markup=renderToStaticMarkup(createElement(FloorPlan,{floor:og,selected:'office',dimensions:true,showCanopy:false,furnished:true,zoom:1,onZoom:()=>{},onSelect:()=>{}}))
      for(const id of ['o03-study-east','o05-study-south','o04-sleep-south']) expect(markup.match(new RegExp('data-window-mullion="'+id+'"','g'))).toHaveLength(1)
      // Historic explicit presets and named windows remain independent from
      // the new default. The north-facing ribbons have the same 54/108 axis.
      const legacy=applyFamilyStudy(s,'daenisch')
      expect(legacy.windows!['OG-o05-study-south'].windowLayout.columns).toBe(3)
      const northEG=eg.walls.find(w=>w.id==='north')!,northOG=og.walls.find(w=>w.id==='north')!
      const hall=northEG.openings.find(o=>o.id==='e03-hall-fixed')!,bath=northOG.openings.find(o=>o.id==='o02-bath')!
      expect([hall.width,hall.sill,hall.height]).toEqual([1.62,1.70,.52])
      expect([bath.width,bath.sill,bath.height]).toEqual([1.62,1.20,1.02])
      expect(northEG.x+hall.start).toBeCloseTo(northOG.x+bath.start,6)
      for(const [floor,wall,o] of [[eg,northEG,hall],[og,northOG,bath]] as const) {
        expect(windowEditError(floor,wall,o)).toBe('')
        expect(windowMullionStarts(o).map(c=>c+windowJoint/2)).toEqual([expect.closeTo(.54)])
        expect(windowPanels(o).map(p=>p.width)).toEqual([expect.closeTo(.43),expect.closeTo(.97)])
      }
      expect(windowPanels(hall).map(p=>p.fixed)).toEqual([true,true])
      expect(windowPanels(bath).map(p=>p.fixed)).toEqual([false,true])
      expect(housePlacement).toBeDefined()
    }
  }finally{vi.unstubAllGlobals()}
},30000)

test('actual 3D mullions and opening leaves match the plans, with clear sweeps past furniture and room walls', async()=>{
  vi.resetModules();vi.stubGlobal('location',{search:'?variante=sitznische2'})
  vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>context})})
  try{
    const {initialSettings:s}=await import('./context')
    const {makeFloor,wallSolids,furnitureVolumes,housePlacement}=await import('./model')
    const {buildScene}=await import('./scene')
    const og=makeFloor('OG','east',s.windows,s.entryRecess,s.bathPlan,s.galleryPlan)
    const scene=buildScene('OG',false,false,true,false,true,{}, {east:s.windows,bathPlan:s.bathPlan,galleryPlan:s.galleryPlan},'shell',s.entryRecess)
    try{
      scene.group.updateMatrixWorld(true)
      expect(scene.doors.some(d=>d.id.startsWith('EG-e03-hall-fixed'))).toBe(false)
      for(const id of ['o03-study-east','o05-study-south','o04-sleep-south','o02-bath']){
        const wall=og.walls.find(w=>w.openings.some(o=>o.id===id))!
        const o=wall.openings.find(o=>o.id===id)!
        const key='OG-'+id, leaf=scene.doors.find(d=>d.id===key)!
        expect(leaf).toBeTruthy()
        expect(leaf.size.x).toBeCloseTo(id==='o04-sleep-south'?1.082:id==='o02-bath'?.422:.502)
        expect(leaf.size.y).toBeCloseTo(o.height-.148)
        expect(scene.doors.filter(d=>d.id.startsWith(key))).toHaveLength(1)
        const mullion=scene.group.getObjectByName(key+'-mullion')!
        expect(mullion).toBeTruthy()
        const center=new Box3().setFromObject(mullion).getCenter(new Vector3())
        const along=wall.axis==='x'?center.x-housePlacement.x-wall.x:center.z-housePlacement.z-wall.z
        expect(along-o.start).toBeCloseTo(id==='o04-sleep-south'?1.20:id==='o02-bath'?.54:.62)
        expect(scene.group.getObjectByName(key+'-mullion-2')).toBeUndefined()
        expect(scene.group.getObjectByName(key+'-fixed-1')).toBeTruthy()
        if(id==='o04-sleep-south') expect(scene.group.getObjectByName(key+'-french-balcony')).toBeTruthy()
        const p=leaf.pivot.getWorldPosition(new Vector3())
        expect((wall.axis==='x'?p.x-housePlacement.x-wall.x:p.z-housePlacement.z-wall.z)-o.start).toBeCloseTo(id==='o03-study-east'?.576:.074)
        const obstacles=[...og.furniture.flatMap(f=>furnitureVolumes(f).map(v=>({...v,id:f.id}))),...og.walls.filter(w=>w!==wall).flatMap(w=>wallSolids(w,og.height))]
        const hits=new Set<string>()
        for(let i=0;i<=45;i++){
          scene.setOpening(key,i/45)
          leaf.pivot.updateWorldMatrix(true,false)
          for(let u=0;u<=40;u++)for(const dz of [-.5,.5]){
            const p=new Vector3(u*leaf.size.x/40,0,dz*leaf.size.z).applyMatrix4(leaf.pivot.matrixWorld)
            const x=p.x-housePlacement.x,z=p.z-housePlacement.z,bottom=p.y-og.elevation
            for(const a of obstacles) if(x>a.x+.001&&x<a.x+a.width-.001&&z>a.z+.001&&z<a.z+a.depth-.001&&a.bottom<bottom+leaf.size.y-.001&&a.bottom+a.height>bottom+.001)hits.add(a.id)
          }
        }
        expect([...hits],id).toEqual([])
        scene.setOpening(key,0)
      }
    }finally{scene.dispose()}
  } finally {vi.unstubAllGlobals()}
},60000)

test('existing named three-field drafts remain saved exactly while the app opens the new standard once',async()=>{
  vi.resetModules();vi.stubGlobal('location',{search:'?variante=sitznische2'})
  try{
    const {initialSettings}=await import('./context')
    const {readStartupDesignStorage,standardRevisionKey,sceneDesignStorageKey,emptyDesignLibrary,savedSnapshot,writeDesignStorage,startupScene}=await import('./sceneDesigns')
    const snapshot=structuredClone(initialSettings), windows=snapshot.windows!
    const fields=[{fixed:true,hinge:'start'},{fixed:false,hinge:'start'},{fixed:true,hinge:'start'}] as const
    for(const id of ['OG-o03-study-east','OG-o05-study-south'])windows[id].windowLayout={columns:3,split:.5,split3:[.46/1.82,1.36/1.82],fields:structuredClone([...fields])}
    windows['OG-o04-sleep-south'].windowLayout={columns:2,split:.5,frenchBalcony:1.05,fields:[{fixed:false,hinge:'start'},{fixed:false,hinge:'end'}]}
    const values=new Map<string,string>([[standardRevisionKey,'danish-2027-01-01-v3']])
    const storage={getItem:(key:string)=>values.get(key)??null,setItem:(key:string,value:string)=>values.set(key,value)}
    const library=writeDesignStorage(storage,savedSnapshot(emptyDesignLibrary(),'Meine bisherige Dreiteilung',snapshot,'old-paar','2027-01-01T10:00:00Z'))
    expect(values.has(sceneDesignStorageKey)).toBe(true)
    const startup=readStartupDesignStorage(storage)
    expect(startup.error).toBe('')
    expect(startup.library.designs).toEqual(library.designs)
    expect(startup.library.lastSavedId).toBeNull()
    expect(startupScene(startup.library).windows!['OG-o05-study-south'].windowLayout.columns).toBe(2)
    expect(startupScene({...startup.library,lastSavedId:'old-paar'}).windows!['OG-o05-study-south'].windowLayout.columns).toBe(3)
  }finally{vi.unstubAllGlobals()}
})

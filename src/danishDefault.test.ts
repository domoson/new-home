import { expect,test } from 'vitest'
import { applyFamilyStudy, danishExterior, danishWindows, finishes, initialSettings, previousStandardAppearance, woodTones } from './context'
import { construction, elevations, makeFloor, timberGroundFloorTop } from './model'
import { readStartupDesignStorage, standardRevisionKey, sceneDesignStorageKey, savedSnapshot, emptyDesignLibrary, startupScene, writeDesignStorage, readDesignStorage } from './sceneDesigns'
import { timberPieces } from './timberCladding'
import { windowMullionStarts, windowPanels } from './windowLayout'
import { buildScene } from './scene'
import { facadeStudyId } from './facadeStudies'

test('Danish default is an authentic selectable palette with EG-only cladding and an open recessed entry',()=>{
 const s=startupScene(emptyDesignLibrary())
 expect(s).toMatchObject(danishExterior)
 expect(s.entryRecess).toBe(true)
 expect(s.entryCanopy).toBe(false)
 expect(s.frameInside).toBe(finishes.frame[0].color)
 expect(s.interiorDoor).toBe(finishes.interiorDoor[1].color)
 expect(s.west).toMatchObject(previousStandardAppearance)
 expect(facadeStudyId(s)).toBe('danish')
 for(const k of ['facade','roof','roofTrim','entryDoor','frame'] as const)expect(finishes[k].some(f=>f.color===s[k])).toBe(true)
 expect(woodTones[s.woodTone].color).toBe('#a6998a')
 const recess=makeFloor('EG','east',s.windows,s.entryRecess).entryRecess!
 expect(recess.width).toBe(.65)
 const pieces=timberPieces(['EG','OG','DG'],s.composition,s.woodProfile,false,'east',s.timber?.windows,s.timber?.areas,s.windows,recess)
 expect(timberGroundFloorTop).toBeCloseTo(elevations.OG-construction.timberFloor,6)
 expect(timberPieces(['OG','DG'],s.composition,s.woodProfile)).toEqual([])
 expect(pieces.length).toBeGreaterThan(0)
 expect(new Set(pieces.map(p=>p.face))).toEqual(new Set(['east','north','south']))
 expect(Math.max(...pieces.flatMap(p=>p.polygon.map(pt=>pt[1])))).toBeCloseTo(timberGroundFloorTop,6)
 expect(pieces.every(p=>p.polygon.every(pt=>pt[1]<=timberGroundFloorTop+1e-8))).toBe(true)
})

test('the previous Danish study retains all seven original window edits, with actual three-field office windows',()=>{
 const s=applyFamilyStudy(startupScene(emptyDesignLibrary()), 'daenisch')
 for (const id of ['EG','OG','DG'] as const) {
   const floor=makeFloor(id,'east',s.windows,s.entryRecess)
   for(const [key,expected] of Object.entries(danishWindows).filter(([idKey])=>idKey.startsWith(id+'-'))){
     const opening=floor.walls.flatMap(w=>w.openings).find(o=>id+'-'+o.id===key)!
     expect(opening).toMatchObject({width:expected.width,height:expected.height,sill:expected.sill})
     const panels=windowPanels(opening)
     expect(panels).toHaveLength(expected.windowLayout.columns)
     if(expected.windowLayout.columns===3){
       expect(windowMullionStarts(opening)).toHaveLength(2)
       expect(panels.every(p=>p.width>.18)).toBe(true)
       expect(panels.filter(p=>!p.fixed)).toHaveLength(1)
     }
   }
 }
 if(!('document' in globalThis)){
   const gradient={addColorStop(){}}
   const context=new Proxy({},{
     get:(_target,prop)=>prop==='createLinearGradient'||prop==='createRadialGradient'?()=>gradient:
       prop==='createImageData'?(width:number,height:number)=>({data:new Uint8ClampedArray(width*height*4)}):
       prop==='getImageData'?()=>({data:new Uint8ClampedArray(4)}):()=>{},
   })
   Object.assign(globalThis,{document:{createElement:()=>({width:0,height:0,getContext:()=>context})}})
 }
 const model=buildScene('EG',false,true,true,false,true,{east:s.entryCanopy,west:s.west.entryCanopy},{east:s.windows,west:s.west.windows},s.westHouseView,s.entryRecess)
 try{
   model.setCladding(s.composition,s.woodTone,s.woodProfile,'east',s.timber)
   expect(model.group.getObjectByName('entry-recess-bench-lift-lid')).toBeTruthy()
   for(const id of ['o03-study-east','o05-study-south']){
     expect(model.group.getObjectByName('OG-'+id+'-mullion')).toBeTruthy()
     expect(model.group.getObjectByName('OG-'+id+'-mullion-2')).toBeTruthy()
   }
   expect(model.group.getObjectByName('EG-e03-hall-fixed-fixed-0')).toBeTruthy()
 }finally{model.dispose()}
},30000)

test('first launch after update returns to new standard without deleting existing browser designs',()=>{
 const map=new Map<string,string>()
 const storage={getItem:(key:string)=>map.get(key)??null,setItem:(key:string,value:string)=>map.set(key,value)}
 const legacy=savedSnapshot(emptyDesignLibrary(),'Eigenes altes Design',{...initialSettings,...previousStandardAppearance,windows:undefined,entryRecess:false},'legacy','2026-12-30T12:00:00Z')
 writeDesignStorage(storage,legacy)
 const first=readStartupDesignStorage(storage)
 expect(first.library.lastSavedId).toBeNull()
 expect(first.library.designs).toEqual(legacy.designs)
 expect(startupScene(first.library).entryRecess).toBe(true)
 expect(map.has(standardRevisionKey)).toBe(true)
 const later=savedSnapshot(first.library,'Meine Wahl',{...initialSettings,frame:'#123456'},'later','2026-12-31T12:00:00Z')
 writeDesignStorage(storage,later)
 expect(readStartupDesignStorage(storage).library.lastSavedId).toBe('later')
 expect(startupScene(readDesignStorage(storage).library).frame).toBe('#123456')
 expect(map.has(sceneDesignStorageKey)).toBe(true)
})

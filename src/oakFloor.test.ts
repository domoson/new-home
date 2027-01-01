import {describe,it,expect,vi} from 'vitest'
import * as T from 'three'
import {gradeOakFloor,oakFloorFinishes,oakFloorIds,oakFloorSkirting} from './oakFloor'
import {interiorSurfaces} from './interiorSurfaces'
import {initialSettings} from './context'
import {readSceneSettings,readOakFloorPreference,writeOakFloorPreference,emptyDesignLibrary,savedSnapshot,parseDesignLibrary,startupScene} from './sceneDesigns'

describe('oak floor finish options',()=>{
  it('grades details, preserving alpha, source and relative reflectance',()=>{
    const source=new Uint8Array([120,94,58,255,170,148,113,255,210,185,148,255])
    const natural=gradeOakFloor(source,'natural')
    expect(natural.pixels).toEqual(source)
    expect(natural.albedo).toEqual([.60,.46,.32])
    const variations=oakFloorIds.slice(1).map(id=>gradeOakFloor(source,id))
    expect(variations.map(a=>a.pixels[4])).toEqual([205,181,141])
    variations.forEach(({pixels})=>{expect(pixels[0]).toBeLessThan(pixels[4]);expect(pixels[4]).toBeLessThan(pixels[8]);expect(pixels[3]).toBe(255)})
    expect(variations[0].albedo[0]).toBeGreaterThan(natural.albedo[0])
    expect(variations[2].albedo[0]).toBeLessThan(natural.albedo[0])
  })
  it('reuses unchanged normal/roughness maps, material and metric UV span, restores natural exactly',()=>{
    const mats:T.Material[]=[],textures:T.Texture[]=[]
    const {oak,tile,setOakFloor}=interiorSurfaces(mats,textures)
    try{
      const material=oak.material,source=material.map,rough=material.roughnessMap,normal=material.normalMap,span={...oak.span},tileMap=tile.material.map
      setOakFloor('white-oiled')
      const graded=material.map
      expect(graded).not.toBe(source)
      expect(material.userData.giOakFloorAlbedo[0]).toBeGreaterThan(.60)
      for(const finish of ['sand-oiled','smoked'] as const){
        setOakFloor(finish);expect(material.map).toBe(graded)
        expect(material.normalMap).toBe(normal);expect(material.roughnessMap).toBe(rough)
        expect(oak.span).toEqual(span);expect(tile.material.map).toBe(tileMap)
      }
      setOakFloor('natural');expect(material.map).toBe(source)
      expect(material.userData.giOakFloorAlbedo).toBeUndefined()
      expect(oakFloorSkirting.natural).toBe('#c8b596')
    }finally{mats.forEach(m=>m.dispose());textures.forEach(t=>t.dispose())}
  })
  it('validates, persists per variant, migrates legacy designs and round-trips named snapshots',()=>{
    const {oakFloor,...legacy}=initialSettings
    expect(readSceneSettings(legacy).oakFloor).toBe('natural')
    expect(()=>readSceneSettings({...legacy,oakFloor:'unknown'})).toThrow()
    const items=new Map<string,string>(), storage={getItem:(k:string)=>items.get(k)??null,setItem:(k:string,v:string)=>{items.set(k,v)}}
    expect(readOakFloorPreference(storage)).toBe('natural')
    for(const {id} of oakFloorFinishes){
      writeOakFloorPreference(storage,id)
      expect(readOakFloorPreference(storage)).toBe(id)
      const lib=savedSnapshot(emptyDesignLibrary(),'Boden',{...initialSettings,oakFloor:id},id,'2027-01-01T00:00:00Z')
      expect(startupScene(parseDesignLibrary(JSON.stringify(lib))).oakFloor).toBe(id)
    }
  })
})

it('changes only the east oak floor and its skirting in the actual detailed duplex model',async()=>{
  const context=new Proxy({}, {get:(_,key)=>key==='createLinearGradient'||key==='createRadialGradient'?()=>({addColorStop(){}}):key==='createImageData'||key==='getImageData'?(w=1,h=1)=>({data:new Uint8ClampedArray(w*h*4)}):()=>{}})
  vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>context})})
  const {buildScene}=await import('./scene')
  const s={...initialSettings,westHouseView:'detailed' as const}
  const model=buildScene('EG',true,true,true,false,true,{}, {east:s.windows,bathPlan:s.bathPlan,galleryPlan:s.galleryPlan},s.westHouseView,s.entryRecess)
  try{
    const west=model.group.getObjectByName('house-west')!
    expect(west).toBeTruthy()
    const floorOf=(group:T.Object3D)=>((group.getObjectByName('EG-slab') as T.Mesh).material as T.MeshStandardMaterial[])[2]
    const east=floorOf(model.group),other=floorOf(west)
    expect(east).not.toBe(other)
    const source=east.map,westMap=other.map
    const others=new Map<T.MeshStandardMaterial,{map:T.Texture|null,color:number}>()
    model.group.traverse(obj=>{
      if(obj instanceof T.Mesh){
        for(const m of (Array.isArray(obj.material)?obj.material:[obj.material])){
          if(m instanceof T.MeshStandardMaterial&&m!==east&&!obj.name.endsWith('oak-skirting'))others.set(m,{map:m.map,color:m.color.getHex()})
        }
      }
    })
    model.setOakFloor('smoked');expect(east.map).not.toBe(source);expect(other.map).toBe(westMap)
    others.forEach((v,m)=>{expect(m.map).toBe(v.map);expect(m.color.getHex()).toBe(v.color)})
    model.setOakFloor('natural');expect(east.map).toBe(source)
  }finally{model.dispose();vi.unstubAllGlobals()}
},60000)

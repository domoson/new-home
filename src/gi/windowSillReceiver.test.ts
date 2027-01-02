import {expect,test,vi} from 'vitest'
import * as T from 'three'
import {sillReceiverAt,sillTableRows,writeSillReceivers} from './sillReceivers'
import {tableRows} from './doorways'

test.each(['','sitznische2'])('floor-height opening reveals receive exactly the adjoining indoor light, not the exterior sill (%s)',async variant=>{
 vi.stubGlobal('location',{search:'?variante='+variant});vi.resetModules()
 const ctx=new Proxy({}, {get:(_,p)=>p==='createLinearGradient'||p==='createRadialGradient'?()=>({addColorStop(){}}):p==='createImageData'?(w:number,h:number)=>({data:new Uint8ClampedArray(w*h*4)}):p==='getImageData'?()=>({data:new Uint8ClampedArray(4)}):()=>{}})
 vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>ctx})})
 const {buildScene}=await import('../scene'),{initialSettings:s}=await import('../context')
 const {buildGiLayout}=await import('./realtime')
 const {floorIds,makeFloor,house,elevations}=await import('../model')
 const {windowSills}=await import('../windowSill')
 const floors=floorIds.map(id=>makeFloor(id,'east',s.windows,s.entryRecess,s.bathPlan,s.galleryPlan))
 const model=buildScene('DG',true,true,true,false,true,{}, {east:s.windows,bathPlan:s.bathPlan,galleryPlan:s.galleryPlan},'shell',s.entryRecess)
 try{
  model.group.updateMatrixWorld(true)
  const root=model.group.getObjectByName('house-east')!,layout=buildGiLayout(model,s,floors,true,true)
  const dg=floors.find(f=>f.id==='DG')!
  const oldLabel=(p:T.Vector3,level:number)=>{const a=layout.labels,i=Math.floor((p.x-a.origin.x)/.1),j=Math.floor((p.z-a.origin.y)/.1);return a.bytes[((level*a.dims.y+j)*a.dims.x+i)*4]}
  const slabs:T.Mesh[]=[];root.traverse(o=>{if(o instanceof T.Mesh&&o.name==='DG-slab')slabs.push(o)})
  // Reproduce the user's exact black strip under both DG east windows: actual
  // floor triangles are opaque oak, but before this correction the room atlas
  // labels neither of the exposed 17.5cm slab strips as indoor.
  const table=new Float32Array(1024*sillTableRows)
  writeSillReceivers(table,layout.sills.entries)
  for(const [id,room] of [['d01-child1-east','child-north'],['d02-child2-east','child-south']] as const){
    const sill=windowSills(dg).find(o=>o.id==='DG-'+id)!
    expect(sill.minX).toBeCloseTo(house.east)
    const expected=layout.domains[0].regions.get('DG-'+room)
    for(const x of [6.86,6.875,6.9,6.925,6.95,6.975,7.0]){
      for(const z of [sill.minZ+.08,(sill.minZ+sill.maxZ)/2,sill.maxZ-.08]){
        const p=root.localToWorld(new T.Vector3(x,elevations.DG+.04,z))
        const hit=new T.Raycaster(p,new T.Vector3(0,-1,0),0,.10).intersectObjects(slabs)[0]!
        expect(hit).toBeDefined()
        const floorMaterial=((hit.object as T.Mesh).material as T.Material[])[hit.face!.materialIndex] as T.MeshStandardMaterial
        expect(floorMaterial.name).toMatch(/Eiche/)
        expect(oldLabel(hit.point,3)).toBe(0)
        const receiver=sillReceiverAt(layout.sills,layout.labels,hit.point.x,hit.point.y,hit.point.z,3)!
        expect(receiver?.region).toBe(expected)
        expect(receiver.point[0]).toBeLessThan(house.east)
        const index=layout.sills.entries.indexOf(receiver.entry)+1
        expect(table[tableRows*1024+4*index+1024+3]).toBe(expected)
      }
    }
    const outside=root.localToWorld(new T.Vector3(7.10,elevations.DG,(sill.minZ+sill.maxZ)/2))
    expect(sillReceiverAt(layout.sills,layout.labels,outside.x,outside.y,outside.z,3)).toBeUndefined()
    const outsideNear=root.localToWorld(new T.Vector3(7.03,elevations.DG,(sill.minZ+sill.maxZ)/2))
    // Same 10cm spatial texel as the inside strip, but geometrically outside
    // the frame: it must NOT inherit the room illumination.
    expect(sillReceiverAt(layout.sills,layout.labels,outsideNear.x,outsideNear.y,outsideNear.z,3)).toBeUndefined()
    const wallMid=root.localToWorld(new T.Vector3(6.95,elevations.DG,sill.minZ-.08))
    expect(sillReceiverAt(layout.sills,layout.labels,wallMid.x,wallMid.y,wallMid.z,3)).toBeUndefined()
  }
  expect(new Set(layout.sills.entries.map(e=>e.level))).toEqual(new Set([1,2,3]))
  for(const e of layout.sills.entries){
    const x=(e.minX+e.maxX)/2,z=(e.minZ+e.maxZ)/2
    expect(sillReceiverAt(layout.sills,layout.labels,x,e.height,z,e.level)?.region,e.id).toBe(e.region)
    expect(sillReceiverAt(layout.sills,layout.labels,x,e.height+.2,z,e.level)).toBeUndefined()
    expect(sillReceiverAt(layout.sills,layout.labels,x-e.inwardX*.25,e.height,z-e.inwardZ*.25,e.level)).toBeUndefined()
  }
 }finally{model.dispose();vi.unstubAllGlobals()}
},60000)

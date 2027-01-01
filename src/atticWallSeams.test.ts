import {expect,test,vi} from 'vitest'
import * as T from 'three'
import {buildScene} from './scene'
import {housePlacement,elevations,house,roofInnerElevation} from './model'
import {initialSettings} from './context'

test('DG party wall ridge split has no coincident interior cap render faces or ray gaps',()=>{
 const ctx=new Proxy({}, {get:(_,p)=>p==='createLinearGradient'||p==='createRadialGradient'?()=>({addColorStop(){}}):p==='createImageData'?(w:number,h:number)=>({data:new Uint8ClampedArray(w*h*4)}):p==='getImageData'?()=>({data:new Uint8ClampedArray(4)}):()=>{}})
 vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>ctx})})
 const s=initialSettings,m=buildScene('DG',true,true,true,false,true,{east:s.entryCanopy,west:s.west.entryCanopy},{east:s.windows,west:s.west.windows,bathPlan:s.bathPlan,galleryPlan:s.galleryPlan},s.westHouseView,s.entryRecess)
 try{
  m.group.updateMatrixWorld(true)
  const west:T.Mesh[]=[]
  m.group.getObjectByName('house-east')!.traverseVisible(o=>{if(o instanceof T.Mesh&&o.name==='DG-wall-west')west.push(o)})
  expect(west).toHaveLength(2)
  west.sort((a,b)=>new T.Box3().setFromObject(a).min.z-new T.Box3().setFromObject(b).min.z)
  const [north,south]=west
  const seamZ=new T.Box3().setFromObject(north).max.z
  expect(seamZ).toBeCloseTo(new T.Box3().setFromObject(south).min.z,6)
  expect(seamZ).toBeCloseTo(house.depth/2+housePlacement.z,6)
  const northGroups=north.geometry.groups.map(g=>g.materialIndex),southGroups=south.geometry.groups.map(g=>g.materialIndex)
  expect(northGroups).not.toContain(3);expect(southGroups).not.toContain(2)
  expect(northGroups).toContain(2);expect(southGroups).toContain(3)
  expect(northGroups).toContain(5);expect(southGroups).toContain(5)
  // Actual geometry hit immediately adjacent to, and precisely at, seam.
  // Samples span the entire visible wall height with the original footprint.
  for(const z of [-.001,-.00001,0,.00001,.001].map(d=>seamZ+d))
   for(let y=elevations.DG+.05;y<roofInnerElevation(house.depth/2)-.08;y+=.06){
    const ray=new T.Raycaster(new T.Vector3(2+housePlacement.x,y,z),new T.Vector3(-1,0,0))
    const hit=ray.intersectObjects(west)[0]
    expect(hit,`wall gap @ ${z},${y}`).toBeDefined()
    expect(hit.point.x-housePlacement.x).toBeCloseTo(.347,5)
    expect(hit.face?.normal.x).toBeCloseTo(1)
   }
  // Existing collision prisms remain closed: each still has all 12 triangles.
  const westCollision=m.triangles.filter(t=>{
    const a=Array.from(t.vertices),xs=a.filter((_,i)=>i%3===0),ys=a.filter((_,i)=>i%3===1),zs=a.filter((_,i)=>i%3===2)
    return Math.max(...xs)-Math.min(...xs)>.346&&Math.max(...xs)-Math.min(...xs)<.348&&Math.min(...ys)>=elevations.DG-.001&&Math.max(...ys)>roofInnerElevation(house.depth/2)-.001&&Math.max(...zs)-Math.min(...zs)>5.29
  })
  expect(westCollision).toHaveLength(2)
  expect(westCollision.every(t=>t.indices.length===36)).toBe(true)
 }finally{m.dispose();vi.unstubAllGlobals()}
},60000)

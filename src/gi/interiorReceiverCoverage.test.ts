import {afterEach,expect,test,vi} from 'vitest'
import * as T from 'three'
import {buildGiLayout} from './realtime'
import {housePlacement,makeFloor} from '../model'
import {initialSettings} from '../context'
import type {SceneModel} from '../scene'

// CPU counterpart of the label atlas used for visible surface sampling.
function roomTexel(layout:ReturnType<typeof buildGiLayout>,worldX:number,worldZ:number,level=3){
  const {origin,step,dims,bytes}=layout.labels
  const i=Math.floor((worldX-origin.x)/step),j=Math.floor((worldZ-origin.y)/step)
  return i>=0&&j>=0&&i<dims.x&&j<dims.y?bytes[((level*dims.y+j)*dims.x+i)*4]:0
}
const at=(layout:ReturnType<typeof buildGiLayout>,x:number,z:number)=>roomTexel(layout,x+housePlacement.x,z+housePlacement.z)

afterEach(()=>vi.unstubAllGlobals())

test('DG parapet caps and ends use the continuous stair/landing label, but bedrooms remain isolated',()=>{
  const group=new T.Group(),east=new T.Group();east.name='house-east';east.position.set(housePlacement.x,0,housePlacement.z);group.add(east)
  const s=initialSettings,plans=makeFloor('DG','east',s.windows,s.entryRecess,s.bathPlan,s.galleryPlan)
  const layout=buildGiLayout({group} as SceneModel,s,[plans],true,true),regions=layout.domains[0].regions
  const stair=regions.get('DG-stairs'),hall=regions.get('DG-hall'),north=regions.get('DG-child-north'),south=regions.get('DG-child-south')
  expect(stair).toBe(hall)
  expect(north).not.toBe(hall);expect(south).not.toBe(hall)
  // Top of the actual half-height plaster walls: no occupied room polygon
  // beneath these narrow caps, but every point is exposed to attic air.
  for(const id of ['dg_stair_mid','dg_stair_return']){
    const w=plans.walls.find(w=>w.id===id)!
    for(let i=1;i<=5;i++)for(let j=1;j<=5;j++){
      const x=w.x+w.width*i/6,z=w.z+w.depth*j/6
      expect(at(layout,x,z),`${id} (${x.toFixed(3)},${z.toFixed(3)})`).toBe(hall)
    }
  }
  expect(at(layout,.8,4.4)).toBe(stair)
  expect(at(layout,3.2,4.9)).toBe(hall)
  expect(at(layout,2,2.4)).toBe(north)
  expect(at(layout,2,7.2)).toBe(south)
})

test.each(['','sitznische2'])('real DFF lining/frames are closed white interior receivers in %s, separate from exterior metal and seal',async(variant)=>{
  vi.stubGlobal('location',{search:'?variante='+variant})
  vi.resetModules()
  const ctx=new Proxy({}, {get:(_,p)=>p==='createLinearGradient'||p==='createRadialGradient'?()=>({addColorStop(){}}):p==='createImageData'?(w:number,h:number)=>({data:new Uint8ClampedArray(w*h*4)}):p==='getImageData'?()=>({data:new Uint8ClampedArray(4)}):()=>{}})
  vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>ctx})})
  const {buildScene}=await import('../scene'),{initialSettings:s}=await import('../context')
  const {buildGiLayout}=await import('./realtime')
  const {makeFloor,elevations,roofInnerElevation,roofWindowsFor}=await import('../model')
  const {seatNicheStudy}=await import('../seatNicheStudy')
  expect(seatNicheStudy).toBe(variant==='sitznische2')
  const model=buildScene('DG',true,true,true,false,true,{east:false},{east:s.windows,bathPlan:s.bathPlan,galleryPlan:s.galleryPlan},'shell',s.entryRecess)
  try {
    model.group.updateMatrixWorld(true)
    const plans=makeFloor('DG','east',s.windows,s.entryRecess,s.bathPlan,s.galleryPlan)
    const layout=buildGiLayout(model,s,[plans],true,true),region=layout.domains[0].regions
    for(const w of roofWindowsFor(s.bathPlan)){
      const north=w.z<5.295
      const fixed=model.group.getObjectByName(w.id+'-fixed-frame')!
      const pane=model.doors.find(d=>d.id===w.id)!.object
      const white=(fixed.getObjectByName(w.id+'-fixed-polyurethane') as T.Mesh).material as T.MeshStandardMaterial
      const alu=(fixed.getObjectByName(w.id+'-fixed-aluminium') as T.Mesh).material as T.MeshStandardMaterial
      const seal=(fixed.getObjectByName(w.id+'-compression-seal') as T.Mesh).material as T.MeshStandardMaterial
      expect(white.userData.giRoofReveal).toBe(true)
      expect(white.color.getHexString()).toBe('f5f5f2')
      expect(alu.userData.giRoofReveal).toBeUndefined()
      expect(seal.userData.giRoofReveal).toBeUndefined()
      expect((pane.material as T.Material).userData.giRoofReveal).toBeUndefined()
      // The window itself sits ABOVE the sloping plaster ceiling. A generic
      // room ray sampled there cannot be valid. The marked interior frame
      // projects to the corresponding occupied bedroom below the opening.
      const centre=fixed.localToWorld(new T.Vector3(w.width/2,0,0))
      const localZ=centre.z-housePlacement.z
      expect(centre.y).toBeGreaterThan(roofInnerElevation(localZ)+.40)
      const projectedY=Math.min(centre.y,roofInnerElevation(localZ)-.12)
      expect(projectedY).toBeGreaterThan(elevations.DG)
      expect(roomTexel(layout,centre.x,centre.z)).toBe(region.get(north?'DG-child-north':'DG-child-south'))
    }
    const cores:T.Mesh[]=[]
    model.group.traverse(o=>{if(o instanceof T.Mesh&&o.name==='main-roof-core')cores.push(o)})
    const lining=cores.flatMap(o=>Array.isArray(o.material)?o.material:[]).filter(m=>m.userData.giRoofReveal)
    expect(lining.length).toBeGreaterThan(0)
    expect(lining.every(m=>(m as T.MeshStandardMaterial).color.getHexString()==='f5f5f2')).toBe(true)
  }finally{model.dispose()}
},60000)

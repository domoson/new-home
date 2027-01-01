import {beforeAll,expect,test,vi} from 'vitest'
import * as THREE from 'three'
import {buildScene} from './scene'
import {roofWindowProfile,roofCoreSlices} from './roofWindowModel'
import {house,houseEnvelope,housePlacement,roofWindowsFor,roofInnerElevation,roofOuterElevation,roofVerticalThickness,roofEdgeDetail,roofPanels} from './model'
import {pairedRoofOpenings} from './skylightRafter'
import {initialSettings} from './context'
import {solarKwFor,solarPanelsFor} from './solarRoof'

beforeAll(()=>{
 const gradient={addColorStop(){}}
 const context=new Proxy({}, {get:(_,p)=>p==='createLinearGradient'||p==='createRadialGradient'?()=>gradient:p==='createImageData'?(w:number,h:number)=>({data:new Uint8ClampedArray(w*h*4)}):p==='getImageData'?()=>({data:new Uint8ClampedArray(4)}):()=>{}})
 vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>context})})
})

test('centre-pivot GGU nominal sash aperture adheres to real profile dimensions',()=>{
 expect(.942-roofWindowProfile.clearWidthDeduction).toBeCloseTo(.763)
 expect(1.398-roofWindowProfile.clearLengthDeduction).toBeCloseTo(1.204)
 expect(.55-roofWindowProfile.clearWidthDeduction).toBeCloseTo(.371)
 expect(.978-roofWindowProfile.clearLengthDeduction).toBeCloseTo(.784)
})

test('actual closed, glazed assemblies seal the complete opening and swing independently without cutting through roof or fixed frame',()=>{
 const s=initialSettings,scene=buildScene('DG',true,true,true,false,true,{east:false},{east:s.windows,bathPlan:s.bathPlan,galleryPlan:s.galleryPlan},'shell',true)
 const windows=roofWindowsFor(s.bathPlan),pair=pairedRoofOpenings(windows)[0]
 const openings=[...windows.filter(w=>w.id!==pair.left.id&&w.id!==pair.right.id),pair.bounds]
 const slices=roofCoreSlices(houseEnvelope('DG'),openings,house.depth/2,(roofVerticalThickness-roofEdgeDetail.thickness)/Math.tan(house.pitch*Math.PI/180))
 const poly=(q:number[],v:number[][])=>v.every((p,i)=>{
  const n=v[(i+1)%v.length],cross=(n[0]-p[0])*(q[1]-p[1])-(n[1]-p[1])*(q[0]-p[0])
  return cross < -.001
 })||v.every((p,i)=>{
  const n=v[(i+1)%v.length],cross=(n[0]-p[0])*(q[1]-p[1])-(n[1]-p[1])*(q[0]-p[0])
  return cross > .001
 })
 try{
  expect(windows).toHaveLength(3);expect(solarPanelsFor(s.bathPlan)).toHaveLength(25);expect(solarKwFor(s.bathPlan)).toBeCloseTo(11.5)
  const core:THREE.Mesh[]=[],skin:THREE.Mesh[]=[]
  scene.group.traverse(o=>{if(o instanceof THREE.Mesh){if(o.name==='main-roof-core')core.push(o);if(o.name==='main-roof-panel')skin.push(o)}})
  for(const w of windows){
   const d=scene.doors.find(d=>d.id===w.id)!,fixed=scene.group.getObjectByName(w.id+'-fixed-frame')!
   expect(d.label).toContain('Schwingfenster')
   expect(fixed).toBeDefined();expect(d.object.userData.glazing).toBe(true)
   const glassSize=new THREE.Box3().setFromBufferAttribute(d.object.geometry.getAttribute('position') as THREE.BufferAttribute).getSize(new THREE.Vector3())
   expect(glassSize.x).toBeCloseTo(w.width-.179);expect(glassSize.y).toBeCloseTo(w.length-.194)
   const frameMat=(fixed.getObjectByName(w.id+'-fixed-polyurethane') as THREE.Mesh).material as THREE.MeshStandardMaterial
   const outerMat=(fixed.getObjectByName(w.id+'-fixed-aluminium') as THREE.Mesh).material as THREE.MeshStandardMaterial
   expect(frameMat.color.getHexString()).toBe('f5f5f2');expect(outerMat.color.getHexString()).toBe('484e51')
   expect(frameMat.customProgramCacheKey()).toContain('roof-inset');expect(outerMat.customProgramCacheKey()).not.toContain('roof-inset')
   scene.setOpening(w.id,0);scene.group.updateMatrixWorld(true)
   const outward=new THREE.Vector3(0,0,-1).transformDirection(fixed.matrixWorld)
   for(const x of [.003,.025,.041,.044,.045,.046,.048,.070,.089,.092,w.width/2,w.width-.092,w.width-.089,w.width-.070,w.width-.048,w.width-.046,w.width-.045,w.width-.044,w.width-.041,w.width-.025,w.width-.003]){
    for(const delta of [.003,.030,.047,.049,.051,.053,.08,.096,w.length/2,w.length-.096,w.length-.08,w.length-.053,w.length-.051,w.length-.049,w.length-.047,w.length-.030,w.length-.003]){
     const y=delta-w.length/2,origin=fixed.localToWorld(new THREE.Vector3(x,y,.245))
     const ray=new THREE.Raycaster(origin,outward,0,1.3)
     const hits=ray.intersectObjects([fixed,d.pivot,...core,...skin],true)
     expect(hits.length,`${w.id} closed gap at ${x},${delta}`).toBeGreaterThan(0)
    }
   }
   const centreRay=new THREE.Raycaster(fixed.localToWorld(new THREE.Vector3(w.width/2,0,.24)),outward,0,1.3)
   expect(centreRay.intersectObjects([fixed,d.pivot,...core,...skin],true)[0].object).toBe(d.object)
   const upper=w.z>house.depth/2?-1:1,head=new THREE.Vector3(w.width/2,upper*(w.length/2-.052),0)
   const old=fixed.worldToLocal(d.pivot.localToWorld(head.clone()))
   for(const amount of [.1,.25,.5,.75,1]){
    expect(scene.setOpening(w.id,amount)).toBe(true);scene.group.updateMatrixWorld(true)
    const moved=fixed.worldToLocal(d.pivot.localToWorld(head.clone()))
    expect(moved.z).toBeGreaterThan(old.z+.025) // the upper sash moves into the room
    expect(moved.z).toBeLessThan(.45)
    // Sample every moving vertex, in the actual 3D assembly, not merely
    // opening bounds. Core and roof tile solids must clear the swept sash.
    for(const child of d.pivot.children){
     if(!(child instanceof THREE.Mesh))continue
     const positions=child.geometry.getAttribute('position')
     for(let i=0;i<positions.count;i++){
      const point=child.localToWorld(new THREE.Vector3().fromBufferAttribute(positions,i))
      const x=point.x-housePlacement.x,z=point.z-housePlacement.z,y=point.y
      const inCore=slices.some(slice=>x>slice.x+.001&&x<slice.x+slice.width-.001&&poly([z,y],[
       [slice.innerNorth,roofInnerElevation(slice.innerNorth)],
       [slice.innerSouth,roofInnerElevation(slice.innerSouth)],
       [slice.outerSouth,roofOuterElevation(slice.outerSouth)-roofEdgeDetail.thickness],
       [slice.outerNorth,roofOuterElevation(slice.outerNorth)-roofEdgeDetail.thickness]
      ]))
      expect(inCore,`${child.name} / angle ${amount} / roof core at ${point.toArray()}`).toBe(false)
      const inSkin=roofPanels(windows).some(part=>x>part.x+.001&&x<part.x+part.width-.001&&z>part.z+.001&&z<part.z+part.depth-.001&&y>roofOuterElevation(z)-roofEdgeDetail.thickness+.002&&y<roofOuterElevation(z)-.002)
      expect(inSkin,`${child.name} / angle ${amount} / roof tile`).toBe(false)
      const local=fixed.worldToLocal(point.clone()),p=roofWindowProfile
      const fixedSolid=local.z>p.bodyFront+.002&&local.z<p.bodyBack-.002&&local.x>0&&local.x<w.width&&Math.abs(local.y)<w.length/2&&(local.x<p.fixedWidthInset-.001||local.x>w.width-p.fixedWidthInset+.001||Math.abs(local.y)>w.length/2-p.fixedLengthInset+.001)
      expect(fixedSolid,`${child.name} / angle ${amount} / fixed frame`).toBe(false)
     }
    }
    for(const other of windows.filter(x=>x.id!==w.id))expect(scene.doors.find(o=>o.id===other.id)?.amount).toBe(0)
   }
   scene.setOpening(w.id,0)
   expect(d.open).toBe(false)
  }
  expect(scene.group.getObjectByName('DG-north-skylight-central-rafter')).toBeUndefined()
  expect(scene.group.getObjectByName('paired-skylight-middle-gutter')).toBeDefined()
  expect(scene.group.getObjectByName('DG-north-stair-skylight')).toBeUndefined()
  // The actual central cover still meets both fixed profiles at roof level.
  const fixed=scene.group.getObjectByName(pair.left.id+'-fixed-frame')!
  const origin=fixed.localToWorld(new THREE.Vector3(pair.left.width+pair.gap.width/2,0,.35))
  const ray = new THREE.Raycaster(origin,new THREE.Vector3(0,0,-1).transformDirection(fixed.matrixWorld),0,.8)
  const hit=ray.intersectObject(scene.group.getObjectByName('paired-skylight-weatherproof-connector')!,true)[0]
  expect(hit.object.name).toBe('paired-skylight-shared-cover')
 } finally {scene.dispose()}
},60000)

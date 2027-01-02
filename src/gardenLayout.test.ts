import {expect,test} from 'vitest'
import {doubleStudyBalance} from './gardenAreas'
import {doubleHousePlates,doublePoint,doubleRoof,eastBins,eastBinContents,eastBinHeight,rectCorners,siteParking,straightPathEnd,straightPathPoint} from './parking'
import {gardenPolygonDistance,designFamilyGarden,plantFootprint} from './familyGarden'
import {boundaryDistance,siteHouseRect,polygonArea} from './context'
import {entranceStepDepth,siteEntrySteps} from './splashStrip'
import {umbrella} from './terraceShade'

test('straight path shares the compact bin apron without intersecting the paving, parking or plants',()=>{
 const p=siteParking[0],cabinet=rectCorners(eastBins).map(([x,z])=>p.binPoint(x,z)),access=p.binAccessOutline.map(([x,z])=>p.binPoint(x,z)),roof=rectCorners(doubleRoof).map(([x,z])=>doublePoint(x,z))
 expect(polygonArea(cabinet)).toBeCloseTo(1.71)
 expect(polygonArea(access)).toBeLessThan(2.6);expect(polygonArea(access)).toBeGreaterThan(1.97)
 const clearance=Math.min(...cabinet.map(c=>boundaryDistance(c,1)));expect(clearance).toBeCloseTo(.05,5)
 expect(eastBinHeight).toBe(1.25)
 expect(gardenPolygonDistance(cabinet,roof)).toBeGreaterThan(.05)
 for(const c of [...cabinet,...access])expect(boundaryDistance(c,1)).toBeGreaterThan(0)
 for(const plate of doubleHousePlates){expect(gardenPolygonDistance(plate,access)).toBeGreaterThan(.05);expect(gardenPolygonDistance(plate,cabinet)).toBeGreaterThan(.05)}
 for(const bin of eastBinContents){expect(bin.x+bin.d).toBeLessThan(eastBins.x+eastBins.width);expect(bin.z+bin.w).toBeLessThan(eastBins.z+eastBins.depth)}
 expect(straightPathPoint(0,-Math.hypot(straightPathEnd[0]-straightPathPoint(0,0)[0],straightPathEnd[1]-straightPathPoint(0,0)[1]))[0]).toBeCloseTo(straightPathEnd[0])
 expect(entranceStepDepth).toBe(.35);expect(siteEntrySteps[0].width).toBe(.35)
 const balance=doubleStudyBalance();expect(balance.full).toBeLessThan(145.15445-.50);expect(balance.platesOnly).toBeLessThan(141.7155-.90)
 const plan=designFamilyGarden(),foundation=rectCorners(siteHouseRect(umbrella.foundation));expect(plan.plants.every(plant=>gardenPolygonDistance(rectCorners(plantFootprint(plant)),foundation)>=.02-1e-8)).toBe(true)
})

test('actual entrance mesh has one 15.5 cm step and no second outside platform',async()=>{
 const T=await import('three'),{buildScene}=await import('./scene')
 const {vi}=await import('vitest')
 const context=new Proxy({}, {get:(_,key)=>key==='createLinearGradient'||key==='createRadialGradient'?()=>({addColorStop(){}}):key==='createImageData'||key==='getImageData'?(w=1,h=1)=>({data:new Uint8ClampedArray(w*h*4)}):()=>{}})
 vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>context})})
 const model=buildScene('EG',true,false,false,false,true,{}, {},'hidden',true)
 try{
  const step=model.group.getObjectByName('entry-step')!;expect(step).toBeDefined()
  expect(model.group.getObjectByName('entry-step-lower')).toBeUndefined()
  const size=new T.Box3().setFromObject(step).getSize(new T.Vector3());expect(size.x).toBeCloseTo(.35);expect(size.y).toBeCloseTo(.155)
 }finally{model.group.traverse(o=>{if(o instanceof T.Mesh)o.geometry.dispose()});vi.unstubAllGlobals()}
})

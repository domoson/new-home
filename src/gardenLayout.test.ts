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
 expect(polygonArea(access)).toBeCloseTo(1.98,1)
 expect(eastBinHeight).toBe(1.25)
 expect(gardenPolygonDistance(cabinet,roof)).toBeGreaterThan(.05)
 for(const c of [...cabinet,...access])expect(boundaryDistance(c,1)).toBeGreaterThan(0)
 for(const plate of doubleHousePlates){expect(gardenPolygonDistance(plate,access)).toBeGreaterThan(.05);expect(gardenPolygonDistance(plate,cabinet)).toBeGreaterThan(.05)}
 for(const bin of eastBinContents){expect(bin.x+bin.d).toBeLessThan(eastBins.x+eastBins.width);expect(bin.z+bin.w).toBeLessThan(eastBins.z+eastBins.depth)}
 expect(straightPathPoint(0,-Math.hypot(straightPathEnd[0]-straightPathPoint(0,0)[0],straightPathEnd[1]-straightPathPoint(0,0)[1]))[0]).toBeCloseTo(straightPathEnd[0])
 expect(entranceStepDepth).toBe(.35);expect(siteEntrySteps[0].width).toBe(.35)
 const balance=doubleStudyBalance();expect(balance.full).toBeLessThan(145.15445-.95);expect(balance.platesOnly).toBeLessThan(141.7155-1.25)
 const plan=designFamilyGarden(),foundation=rectCorners(siteHouseRect(umbrella.foundation));expect(plan.plants.every(plant=>gardenPolygonDistance(rectCorners(plantFootprint(plant)),foundation)>=.02-1e-8)).toBe(true)
})

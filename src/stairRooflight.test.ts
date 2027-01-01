import {expect,test} from 'vitest'
import {roofWindowsFor,makeFloor,roofWindows} from './model'
import {solarPanelsFor,solarCount,solarKwFor} from './solarRoof'
import {openingLabels} from './openingDimensions'
import {roomDaylight} from './roomDaylight'
import {initialSettings} from './context'

test('stair rooflight D05 is removed; the original single north ridge module is restored',()=>{
 for(const plan of ['quer','ost'] as const) {
  expect(roofWindowsFor(plan)).toHaveLength(3)
  expect(roofWindowsFor(plan).some(w=>w.id==='DG-north-stair-skylight')).toBe(false)
  expect(solarPanelsFor(plan).some(p=>p.id==='PV-north-1-2')).toBe(true)
  expect(solarCount('north',plan)).toBe(11)
  expect(solarCount('south',plan)).toBe(14)
  expect(solarKwFor(plan)).toBeCloseTo(11.5)
  const floor=makeFloor('DG','east',initialSettings.windows,true,plan,initialSettings.galleryPlan)
  expect(openingLabels(floor).some(l=>l.id==='DG-north-stair-skylight')).toBe(false)
  expect(roomDaylight('DG','east',initialSettings.windows,plan,true,initialSettings.galleryPlan).find(r=>r.id==='DG-stairs')!.glazing).toBe(0)
 }
 expect(roofWindowsFor()).toBe(roofWindows)
 expect(solarKwFor()).toBeCloseTo(10.58)
})

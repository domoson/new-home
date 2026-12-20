import { expect,test } from 'vitest'
import { roofEnvelope, roofWindows } from './model'
import { roofAreaGap, roofSlopeLength, roofZ, solarCount, solarKw, solarModule, solarPanels, solarRoofWindows } from './solarRoof'
import { initialSettings } from './context'
import { readSceneSettings } from './sceneDesigns'

test('exact EG modules fit on both 35° planes without moving either skylight', () => {
  expect([solarCount('south'),solarCount('north'),solarKw]).toEqual([12,11,10.58])
  expect(roofWindows.map(w=>[w.x,w.z])).toEqual([[4.15,1.615],[2.7,7.828]])
  const roof=roofEnvelope()
  for (const p of solarPanels) {
    expect(p.x - roof.x).toBeGreaterThanOrEqual(.70-1e-8)
    expect(roof.x+roof.width-p.x-p.width).toBeGreaterThan(.70)
    expect(p.t).toBeGreaterThanOrEqual(.50)
    expect(roofSlopeLength(p.side)-p.t-p.length).toBeGreaterThan(.20)
    const z=roofZ(p.side,p.t)
    expect(z).toBeGreaterThan(roof.z)
    expect(z).toBeLessThan(roof.z+roof.depth)
    expect([p.width,p.length].sort()).toEqual([solarModule.width,solarModule.length])
    for(const w of solarRoofWindows.filter(w=>w.side===p.side)) expect(roofAreaGap(p,w)).toBeGreaterThan(.20)
    for(const other of solarPanels.filter(other=>other.side===p.side&&other.id!==p.id)) expect(roofAreaGap(p,other)).toBeGreaterThanOrEqual(.02-1e-8)
  }
})
test('older facade settings default to the PV preview; the visibility toggle can be saved',()=>{
  const {showSolar:_,...older}=initialSettings
  expect(readSceneSettings(older).showSolar).toBe(true)
  expect(readSceneSettings({...older,showSolar:false}).showSolar).toBe(false)
})

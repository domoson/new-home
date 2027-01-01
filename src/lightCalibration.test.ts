import {describe, expect, it} from 'vitest'
import {realtimeExposureForSunAltitude, clampExposureEV, exposureOnlyChanged, physicalSceneSettingsKey} from './lightCalibration'

describe('global visual daytime exposure',()=>{
  it('uses the selected same-camera daytime calibration and preserves existing night exactly',()=>{
    for (const altitude of [-Math.PI/2,-.4,-.01,0,Number.NaN]) expect(realtimeExposureForSunAltitude(altitude)).toBe(.98)
    for (const altitude of [Math.PI/6,Math.PI/3,Math.PI/2]) expect(realtimeExposureForSunAltitude(altitude)).toBeCloseTo(.84,12)
  })
  it('is continuous, bounded and monotonic through dawn and dusk with no room/camera adaptation',()=>{
    let previous=.98
    for(let i=0;i<=600;i++){
      const altitude=i*Math.PI/1800, exposure=realtimeExposureForSunAltitude(altitude)
      expect(exposure).toBeLessThanOrEqual(previous+1e-12)
      expect(exposure).toBeGreaterThanOrEqual(.84-1e-12)
      expect(previous-exposure).toBeLessThan(.001)
      previous=exposure
    }
    expect(Math.abs(realtimeExposureForSunAltitude(.00001)-.98)).toBeLessThan(1e-7)
    expect(Math.abs(realtimeExposureForSunAltitude(Math.PI/6-.00001)-.84)).toBeLessThan(1e-7)
  })
})


describe('render-only EV correction',()=>{
  it('uses the same base calibration and multiplies output by 2^EV within safe slider bounds',()=>{
    expect(clampExposureEV(undefined)).toBe(0)
    expect(clampExposureEV(Number.NaN)).toBe(0)
    expect(clampExposureEV(Infinity)).toBe(0)
    expect(clampExposureEV(-99)).toBe(-1.5)
    expect(clampExposureEV(99)).toBe(1.5)
    expect(clampExposureEV(.63)).toBe(.6)
    expect(realtimeExposureForSunAltitude(Math.PI/3,1)).toBeCloseTo(1.68,12)
    expect(realtimeExposureForSunAltitude(-.5,-1)).toBeCloseTo(.49,12)
    expect(realtimeExposureForSunAltitude(Math.PI/3,100)).toBeCloseTo(.84*2**1.5,12)
    expect(realtimeExposureForSunAltitude(-.5,0)).toBe(.98)
  })
  it('only treats a genuine exposure-only edit as render-only',()=>{
    const base={hour:13.5,lamps:{a:true},exposureEV:0}
    expect(exposureOnlyChanged(base,{...base,exposureEV:1})).toBe(true)
    expect(exposureOnlyChanged(base,{...base,hour:15,exposureEV:1})).toBe(false)
    expect(exposureOnlyChanged(base,{...base,lamps:{a:false},exposureEV:1})).toBe(false)
    expect(physicalSceneSettingsKey(base)).toBe(physicalSceneSettingsKey({...base,exposureEV:-1}))
  })
})

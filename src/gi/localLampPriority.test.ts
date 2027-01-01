import { describe,it,expect } from 'vitest'
import { PerspectiveCamera } from 'three'
import { localLampPriority, stableLocalLampSelection } from './realtime'
import type { LampSample } from './probes'

describe('bounded world-space supplemental shadow selection',()=>{
  const lamp:LampSample={id:'uplight',point:[.7,2.1,-3],direction:[0,1,0],rgb:[1,.8,.6],lumens:1200,radius:.15,beam:130,factor:.6,kind:'uplight'}
  const lamps=[lamp,{...lamp,id:'kitchen',point:[0,2,1] as LampSample['point'],kind:'linear'}, {...lamp,id:'hall',point:[3,5,4] as LampSample['point'],kind:'ceiling'}]
  it('keeps the identical fixtures when walking and turning across storeys',()=>{
    const camera=new PerspectiveCamera(65,1.3,.05,30)
    camera.position.set(0,1.45,0);camera.lookAt(0,1.8,-3);camera.updateMatrixWorld()
    const first=stableLocalLampSelection(lamps,2).map(c=>c.lamp.id)
    camera.position.set(8,7.4,8);camera.lookAt(10,8,2);camera.updateMatrixWorld()
    expect(stableLocalLampSelection(lamps,2).map(c=>c.lamp.id)).toEqual(first)
    expect(first).toEqual(['uplight','kitchen'])
    expect(stableLocalLampSelection(lamps,1).map(c=>c.lamp.id)).toEqual(['uplight'])
  })
  it('never promotes an off lamp or an omnidirectional globe, and reselects only for actual light changes',()=>{
    expect(localLampPriority({...lamp,factor:0})).toBe(0)
    expect(localLampPriority({...lamp,beam:270})).toBe(0)
    expect(stableLocalLampSelection([{...lamps[0],factor:0},...lamps.slice(1)],2).map(c=>c.lamp.id)).toEqual(['kitchen','hall'])
  })
})

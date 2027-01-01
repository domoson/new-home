import { describe,it,expect } from 'vitest'
import { PerspectiveCamera } from 'three'
import { localLampPriority } from './realtime'
import type { LampSample } from './probes'

describe('bounded local shadow selection',()=>{
  const camera=new PerspectiveCamera(65,1.3,.05,30)
  camera.position.set(0,1.45,0);camera.lookAt(0,1.8,-3);camera.updateMatrixWorld()
  const lamp:LampSample={id:'uplight',point:[.7,2.1,-3],direction:[0,1,0],rgb:[1,.8,.6],lumens:1200,radius:.15,beam:130,factor:.6,kind:'uplight'}
  it('ranks a visible room wall washer above a closer fixture behind the camera',()=>{
    const visible=localLampPriority(lamp,camera,true,false)
    const hidden=localLampPriority({...lamp,point:[0,2,1],kind:'linear'},camera,true,false)
    expect(visible).toBeGreaterThan(hidden)
    expect(visible).toBeGreaterThan(localLampPriority(lamp,camera,false,false))
  })
  it('never promotes an off lamp, and keeps selected visible lights stable',()=>{
    expect(localLampPriority({...lamp,factor:0},camera,true,false)).toBe(0)
    expect(localLampPriority({...lamp,beam:270},camera,true,false)).toBe(0)
    expect(localLampPriority(lamp,camera,true,true)).toBeGreaterThan(localLampPriority(lamp,camera,true,false))
  })
})

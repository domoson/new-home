import {expect,test} from 'vitest'
import * as T from 'three'
import {initialSettings as s} from '../context'
import {makeFloor,housePlacement} from '../model'
import type {SceneModel} from '../scene'
import {buildGiLayout} from './realtime'
import {writeDoorways,tableRows} from './doorways'
import {roomRows} from './windowHighlights'
import {createLightCache} from './lightCache'
import type {LightState,ProbeResult} from './probes'

test.each([true,false])('actual door indices respect storey, axis and projected leaf, mobile=%s',mobile=>{
  const group=new T.Group(),east=new T.Group()
  east.name='house-east';east.position.set(housePlacement.x,0,housePlacement.z);group.add(east)
  const floors=(['EG','OG','DG'] as const).map(f=>makeFloor(f,'east',s.windows,s.entryRecess,s.bathPlan,s.galleryPlan))
  const {thresholds,labels,domains}=buildGiLayout({group} as SceneModel,s,floors,mobile,true)
  const rooms=domains[0].regions
  const get=(x:number,z:number,level:number)=>{
    const i=Math.floor((x+east.position.x-labels.origin.x)/labels.step)
    const j=Math.floor((z+east.position.z-labels.origin.y)/labels.step)
    return thresholds.entries[thresholds.indices[(j*labels.dims.x+i)*4+level]-1]
  }
  const south=get(3.19,6.18,3),north=get(3.83,4.4,3)
  expect(south).toMatchObject({id:'DG-child-south',negative:rooms.get('DG-hall'),positive:rooms.get('DG-child-south'),axisX:true})
  expect(north).toMatchObject({id:'DG-child-north',negative:rooms.get('DG-hall'),positive:rooms.get('DG-child-north'),axisX:false})
  expect(get(3.19,6.18,2).id).toBe('OG-bedroom')
  expect(get(3.19,6.18,1)).toBeUndefined()
  expect(thresholds.entries.some(e=>e.id==='EG-entrance'||e.id.includes('window'))).toBe(false)
  const table=new Float32Array(1024*tableRows)
  const at=roomRows*1024+4*(thresholds.entries.indexOf(south)+1)
  for(const amount of [1,.5,0]){
    writeDoorways(table,thresholds.entries,[{id:south.id,amount}])
    const covered=Math.cos(amount*Math.PI/2)
    expect(table[at+2]).toBeCloseTo(south.half*(1-covered),5)
    expect(table[at]).toBeCloseTo(south.x-south.hinge*south.half*covered,5)
    expect(table[at+1024]).toBe(south.negative)
    expect(table[at+1025]).toBe(south.positive)
    expect(table[at+1026]).toBeCloseTo(6.03)
  }
})

test('reuse is limited to identical solver inputs, within one building revision and byte budget',()=>{
  let calls=0
  const run=()=>({energy:new Uint8Array([++calls]),rays:200,milliseconds:90} as ProbeResult)
  const cache=createLightCache(run)
  const light:LightState={daylight:1,sunDir:[0,1,0],sunStrength:1,lamps:[],apertures:[],shades:{},dynamic:{positions:new Float32Array([1]),albedo:new Float32Array([2])}}
  expect(cache(light).cacheHit).toBe(false)
  expect(cache({...light,daylight:0}).cacheHit).toBe(false)
  expect(cache(structuredClone(light))).toMatchObject({cacheHit:true,rays:0})
  expect(calls).toBe(2)
  expect(cache({...light,dynamic:{...light.dynamic,positions:new Float32Array([1.01])}}).cacheHit).toBe(false)
  expect(cache({...light,shades:{blind:{extension:.5,tilt:20}}}).cacheHit).toBe(false)
  expect(cache({...light,daylight:0}).cacheHit).toBe(false)
  const limited=createLightCache(run,1)
  limited(light);expect(limited(light).cacheHit).toBe(false)
  expect(createLightCache(run)(light).cacheHit).toBe(false)
})

import {expect,test} from 'vitest'
import * as T from 'three'
import {roomRows,writePanes,type LightPane} from './windowHighlights'
import type {ApertureSample} from './probes'
import {initialSettings as s,lowSunHours,sunPosition} from '../context'
import {createDaySky,solarVector} from '../daySky'
import {buildGiLayout} from './realtime'
import {makeFloor,housePlacement} from '../model'
import type {SceneModel} from '../scene'

test('sky is camera independent, unpickable and follows dawn through night',()=>{
  const sky=createDaySky()
  for(const season of ['summer','march','winter'] as const){
    for(const hour of [0,8,12,16,22]){
      const solar=sunPosition(hour,season),v=solarVector(solar)
      sky.update(v)
      const ray=sky.mesh.material.uniforms.toSun.value as T.Vector3
      expect(ray.length()).toBeCloseTo(1)
      expect(ray.y).toBeCloseTo(Math.sin(solar.altitude))
      expect(ray.z).toBeCloseTo(Math.cos(solar.azimuth)*Math.cos(solar.altitude))
      if(hour===0)expect(ray.y).toBeLessThan(0)
      if(hour===12)expect(ray.y).toBeGreaterThan(0)
    }
  }
  expect(new T.Raycaster(new T.Vector3(),new T.Vector3(1,0,0)).intersectObject(sky.mesh)).toEqual([])
  expect(sky.mesh.material.depthWrite).toBe(false)
  expect(sky.mesh.castShadow).toBe(false)
  sky.dispose()
})

test('covered panels disappear from top to bottom and removing a source leaves no reflection',()=>{
  const sample:ApertureSample={id:'w',point:[2,1,3],normal:[0,0,1],outside:[2,1,3.2],v:.5,area:2,across:1,height:2,shade:'roller'}
  const p:LightPane={sample,center:new T.Vector3(...sample.point),up:new T.Vector3(0,1,0),width:1,height:1.6,bottom:.2,region:5}
  const a=new Float32Array(roomRows*1024)
  a.fill(.5,0,1024)
  const offset=1024+20
  writePanes(a,[p],[sample],{w:{extension:.5,tilt:0}})
  expect(a[offset+1]).toBeCloseTo(.6)
  expect(a[offset+3]).toBeCloseTo(.5)
  expect(a[offset+1027]).toBeCloseTo(.4)
  expect(a[20]).toBe(.5)
  writePanes(a,[p],[sample],{w:{extension:1,tilt:0}})
  expect(a[offset+3]).toBe(0)
  sample.shade='raffstore'
  writePanes(a,[p],[sample],{w:{extension:1,tilt:0}})
  expect(a[offset+2051]).toBeGreaterThan(0)
  writePanes(a,[p],[sample],{w:{extension:1,tilt:75}})
  expect(a[offset+3]).toBe(0)
  writePanes(a,[p],[sample],{})
  expect(a[offset+3]).toBe(.5)
  writePanes(a,[p],[],{})
  expect(a.subarray(1024).some(Boolean)).toBe(false)
})

test('edited glazing and roof openings carry room-local highlights from the real geometry',()=>{
  const group=new T.Group(),east=new T.Group()
  east.name='house-east';east.position.set(housePlacement.x,0,housePlacement.z);group.add(east)
  const plans=(['EG','OG','DG'] as const).map(f=>makeFloor(f,'east',s.windows,s.entryRecess,s.bathPlan,s.galleryPlan))
  const layout=buildGiLayout({group} as SceneModel,s,plans,false,true)
  const living=layout.domains[0].regions.get('EG-living')
  expect(layout.panes.filter(p=>p.region===living).length).toBeGreaterThanOrEqual(3)
  expect(layout.panes.some(p=>p.sample.shade==='roof-roller')).toBe(true)
  for(const p of layout.panes){
    expect(p.region).toBeGreaterThan(0)
    expect(p.up.dot(new T.Vector3(...p.sample.normal))).toBeCloseTo(0)
    expect(layout.apertures).toContain(p.sample)
  }
})

test('linear fixture highlights use the measured lens, circuit and room',()=>{
  const table=new Float32Array(roomRows*1024)
  const lamp={id:'linear',kind:'linear',point:[2,2,2] as [number,number,number],direction:[0,-1,0] as [number,number,number],
    rgb:[1,.8,.55] as [number,number,number],beam:130,radius:.72,lensWidth:.08,lumens:1200,factor:.7,region:2,
    samples:[1.6,2,2.4].map(z=>({point:[2,2,z] as [number,number,number],weight:1/3,radius:.12}))}
  writePanes(table,[],[],{},[lamp])
  expect(table[1024+8+3]).toBeCloseTo(.72)
  expect(table[2048+8+3]).toBeCloseTo(.04)
  expect(table[4096+8+3]).toBeCloseTo(6.72)
  expect(table[4096+12+3]).toBe(0)
  writePanes(table,[],[],{},[{...lamp,factor:0}])
  expect(table.some(Boolean)).toBe(false)
})

test.each(['winter','march','spring','summer'] as const)('both low-sun presets match actual daylight in %s',season=>{
  const {morning,evening}=lowSunHours(season)
  expect(morning).toBeLessThan(12)
  expect(evening).toBeGreaterThan(12)
  for(const time of [morning,evening]){
    expect(time*4).toBe(Math.round(time*4))
    const direction=sunPosition(time,season)
    expect(Math.abs(direction.altitude*180/Math.PI-5)).toBeLessThan(1.5)
    expect(solarVector(direction).x>0).toBe(time===morning)
  }
})

test('landing blinds do not erase stair light from below, missing floors never add light',async()=>{
  const {roomDaylight}=await import('../roomDaylight')
  const sources=new Map<string,number>()
  const read=()=>roomDaylight('DG','east',s.windows,s.bathPlan,true,s.galleryPlan,new Map(),sources).find(v=>v.id==='DG-stairs')!.strength
  expect(read()).toBe(0)
  for(const id of ['EG','OG'] as const){
    const floor=makeFloor(id,'east',s.windows,true,s.bathPlan,s.galleryPlan)
    for(const wall of floor.walls)for(const opening of wall.openings)sources.set(id+'-'+opening.id,1)
    if(id==='EG')expect(read()).toBeGreaterThan(0)
  }
  const both=read()
  for(const id of sources.keys())if(id.startsWith('OG-'))sources.set(id,0)
  expect(read()).toBeGreaterThan(0)
  expect(read()).toBeLessThan(both)
})

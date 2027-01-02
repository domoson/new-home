import { expect, test } from 'vitest'
import * as THREE from 'three'
import { createRoomLighting, daylightLevels, lightingCircuits } from './lighting'
import {createFixtureModels} from './fixtureModels'
import {initialSettings} from './context'
import {elevations,makeFloor,roofInnerElevation} from './model'
import {buildGiLayout,fixtureState} from './gi/realtime'
import type {SceneModel} from './scene'

test('Die physischen Leuchten aller drei Geschosse reagieren auf Schaltkreise ohne doppelte Lichtquellen',()=>{
  const levels=['EG','OG','DG'] as const
  const plans=levels.map(id=>makeFloor(id,'east',initialSettings.windows,initialSettings.entryRecess,initialSettings.bathPlan,initialSettings.galleryPlan))
  const fixtures=createFixtureModels([...levels],true,0,0,{plans})
  const group=new THREE.Group(),house=new THREE.Group()
  house.name='house-east';house.add(fixtures.group);group.add(house)
  const model={group} as SceneModel
  const old=createRoomLighting([...levels],[])
  try{
    // Do not turn the retired duplicate spot-light rig back on.
    expect(lightingCircuits).toEqual([])
    expect(old.group.children).toHaveLength(0)
    const {domains}=buildGiLayout(model,initialSettings,plans,true,true)
    const on=fixtureState(model,{...initialSettings,lampMode:'on',lights:{}},-.4,domains)
    for(const level of levels){
      const lights=on.fallback.filter(l=>l.floor===level)
      expect(lights.length).toBeGreaterThan(1)
      for(const light of lights){
        const ceiling=level==='DG'?roofInnerElevation(light.z):elevations[level]+3
        expect(light.y).toBeGreaterThan(elevations[level])
        expect(light.y).toBeLessThan(ceiling)
        expect(light.lumens).toBeGreaterThan(0)
      }
    }
    const living=fixtureState(model,{...initialSettings,lampMode:'off',lights:{'EG-living':true}},-.4,domains)
    expect(living.fallback.length).toBeGreaterThan(1)
    expect(living.fallback.every(l=>l.floor==='EG'&&l.room==='living')).toBe(true)
    const off=fixtureState(model,{...initialSettings,lampMode:'off',lights:{}},-.4,domains)
    expect(off.fallback).toEqual([])
    expect(off.lamps.every(l=>l.factor===0)).toBe(true)
  }finally{fixtures.dispose()}
})

test('Kein starkes globales Aufhellen am Tag oder bei Nacht', () => {
  expect(daylightLevels(.8).ambient).toBeCloseTo(.12)
  const night = daylightLevels(-.3)
  expect(night.ambient).toBeLessThan(.04)
  expect(night.sun).toBe(0)
  expect(night.sky).toBe(0)
  expect(night.exterior).toBe(0)
  expect(night.interior).toBe(0)
  expect(daylightLevels(.8).interior).toBe(1)
  expect(daylightLevels(.8, 'global').interior).toBeCloseTo(.62)
  expect(daylightLevels(.8).exterior).toBeCloseTo(.65)
  expect(daylightLevels(.8, 'global').exterior).toBe(0)
  expect(daylightLevels(.8, 'global').ambient).toBeCloseTo(.88)
  expect(daylightLevels(-.3, 'global').ambient).toBeCloseTo(.40)
  expect(daylightLevels(.8, 'global').sky).toBe(0)
})
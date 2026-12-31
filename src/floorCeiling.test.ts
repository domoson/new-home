import { expect,test,vi } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { Box3 } from 'three'
import { initialSettings } from './context'
import { buildScene } from './scene'
import { timberCeilingLevels } from './interiorCeiling'
import SectionView from './SectionView'

test('fresh EG exposed timber, OG flat plaster and DG unchanged in the actual section and 3D',()=>{
 const s=initialSettings
 const markup=renderToStaticMarkup(createElement(SectionView,{floorId:'EG',furnished:false,zoom:1,onZoom:()=>{},windows:s.windows,bathPlan:s.bathPlan,entryRecess:s.entryRecess,drempel:s.dgDrempel,ceilingFinish:s.interiorCeiling,ceilingFinishOG:s.interiorCeilingOG,onCeilingFinish:()=>{}}))
 expect(markup).toContain('data-section-joists="EG"')
 expect(markup).toContain('data-section-bays="EG"')
 expect(markup).not.toContain('data-section-joists="OG"')
 expect(markup).not.toContain('data-section-bays="OG"')
 expect(markup).toContain('data-section-clearance="EG"')
 expect(markup).toContain('data-section-clearance="OG"')
 expect(markup).toContain('DG offen')
 const gradient={addColorStop(){}}
 const context=new Proxy({},{
   get:(_target,prop)=>prop==='createLinearGradient'||prop==='createRadialGradient'?()=>gradient:
    prop==='createImageData'?(width:number,height:number)=>({data:new Uint8ClampedArray(width*height*4)}):
    prop==='getImageData'?()=>({data:new Uint8ClampedArray(4)}):()=>{}
 })
 vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>context})})
 const scene=buildScene('EG',true,true,true,false,true,{east:s.entryCanopy},{east:s.windows,bathPlan:s.bathPlan},'shell',s.entryRecess)
 try {
   const exposed=scene.group.getObjectByName('east-exposed-timber-ceilings')!, plaster=scene.group.getObjectByName('east-plaster-ceilings')!
   const eg=exposed.children.filter(m=>m.userData.ceilingFloor==='EG'),og=exposed.children.filter(m=>m.userData.ceilingFloor==='OG')
   const egPlaster=plaster.children.filter(m=>m.userData.ceilingFloor==='EG'),ogPlaster=plaster.children.filter(m=>m.userData.ceilingFloor==='OG')
   expect(eg.length).toBeGreaterThan(10)
   expect(og.length).toBeGreaterThan(10)
   expect(egPlaster.length).toBeGreaterThan(0)
   expect(ogPlaster.length).toBeGreaterThan(0)
   scene.setInteriorCeiling(s.interiorCeiling,s.interiorCeilingOG)
   expect(exposed.visible).toBe(true)
   expect(plaster.visible).toBe(true)
   expect(eg.every(m=>m.visible&&m.layers.isEnabled(0))).toBe(true)
   expect(og.every(m=>!m.visible&&!m.layers.isEnabled(0))).toBe(true)
   expect(egPlaster.every(m=>!m.visible&&!m.layers.isEnabled(0))).toBe(true)
   expect(ogPlaster.every(m=>m.visible&&m.layers.isEnabled(0))).toBe(true)
   const beam=eg.find(m=>m.name.includes('joist'))!
   expect(new Box3().setFromObject(beam).min.y).toBeCloseTo(timberCeilingLevels('EG')!.beamBottom)
   const bay=eg.find(m=>m.name.includes('bay'))!
   expect(new Box3().setFromObject(bay).min.y).toBeCloseTo(timberCeilingLevels('EG')!.bay)
   expect(new Box3().setFromObject(ogPlaster[0]).min.y).toBeCloseTo(timberCeilingLevels('OG')!.plaster)
   expect(exposed.children.some(m=>m.userData.ceilingFloor==='DG')).toBe(false)
   scene.setInteriorCeiling('plaster','beams-whitewashed')
   expect(eg.every(m=>!m.visible)).toBe(true)
   expect(og.every(m=>m.visible)).toBe(true)
   expect(egPlaster.every(m=>m.visible)).toBe(true)
   expect(ogPlaster.every(m=>!m.visible)).toBe(true)
   // Original one-value API continues to select the same finish on both storeys.
   scene.setInteriorCeiling('beams')
   expect(eg.every(m=>m.visible)).toBe(true)
   expect(og.every(m=>m.visible)).toBe(true)
   expect(plaster.visible).toBe(false)
 } finally { scene.dispose();vi.unstubAllGlobals() }
},60000)

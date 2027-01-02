import {expect,test,vi} from 'vitest'
import {Box3,Mesh,MeshStandardMaterial} from 'three'
import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {atticRafters,ceilingForFloor} from './interiorCeiling'
import {house,roofWindowsFor,roofInnerElevation,roofVerticalThickness,roofEdgeDetail} from './model'
import {pairedRoofOpenings} from './skylightRafter'
import {initialSettings} from './context'
import {buildScene} from './scene'
import {readSceneSettings} from './sceneDesigns'
import {contactStructureKey} from './gi/referenceAtlas'
import SectionView from './SectionView'

const overlap=(a:{x:number,z:number,width:number,depth:number},b:{x:number,z:number,width:number,depth:number})=>a.x+a.width>b.x+1e-8&&a.x<b.x+b.width-1e-8&&a.z+a.depth>b.z+1e-8&&a.z<b.z+b.depth-1e-8

test('roof rafters follow both slopes without crossing single or paired opening and splayed reveals',()=>{
 for(const plan of [undefined,'quer','ost'] as const){
  const windows=roofWindowsFor(plan), rafters=atticRafters(windows), paired=pairedRoofOpenings(windows)
  const splay=(roofVerticalThickness-roofEdgeDetail.thickness)/Math.tan(house.pitch*Math.PI/180)
  expect(rafters.length).toBeGreaterThan(14)
  for(const r of rafters){
   expect(r.x).toBeGreaterThan(house.west);expect(r.x+r.width).toBeLessThan(house.east)
   expect(r.z).toBeGreaterThanOrEqual(house.north-1e-8);expect(r.z+r.depth).toBeLessThanOrEqual(house.south+1e-8)
   expect(r.slope==='north'?r.z+r.depth<=house.depth/2+1e-8:r.z>=house.depth/2-1e-8).toBe(true)
   for(const w of [...windows,...paired.map(p=>p.bounds)]){
    const north=w.z<house.depth/2
    expect(overlap(r,{...w,z:w.z-(north?0:splay),depth:w.depth+splay})).toBe(false)
   }
  }
 }
})

test('DG option is independent, persists and invalidates the contact atlas; section depicts actual rafters',()=>{
 const s=initialSettings, timber={...s,interiorCeilingDG:'beams' as const}
 expect(ceilingForFloor('DG','beams','beams')).toBe('plaster')
 expect(ceilingForFloor('DG','plaster','plaster','beams')).toBe('beams')
 expect(readSceneSettings(s).interiorCeilingDG).toBeUndefined()
 expect(readSceneSettings(timber).interiorCeilingDG).toBe('beams')
 expect(()=>readSceneSettings({...s,interiorCeilingDG:'invalid'})).toThrow()
 expect(contactStructureKey(s)).not.toBe(contactStructureKey(timber))
 const markup=renderToStaticMarkup(createElement(SectionView,{floorId:'DG',furnished:false,zoom:1,onZoom:()=>{},windows:s.windows,bathPlan:s.bathPlan,entryRecess:s.entryRecess,drempel:s.dgDrempel,ceilingFinish:s.interiorCeiling,ceilingFinishOG:s.interiorCeilingOG,ceilingFinishDG:'beams',onCeilingFinish:()=>{}}))
 expect(markup).toContain('section-ceiling-dg');expect(markup).toContain('data-section-rafters="DG"')
})

test('DG real roof lining, timber materials and rafter/fixture clearances toggle independently',()=>{
 const gradient={addColorStop(){}}
 const ctx=new Proxy({},{get:(_target,prop)=>prop==='createLinearGradient'||prop==='createRadialGradient'?()=>gradient:prop==='createImageData'?(w:number,h:number)=>({data:new Uint8ClampedArray(w*h*4)}):prop==='getImageData'?()=>({data:new Uint8ClampedArray(4)}):()=>{}})
 vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>ctx})})
 const s=initialSettings,model=buildScene('DG',true,true,true,false,true,{east:s.entryCanopy},{east:s.windows,bathPlan:s.bathPlan},'shell',s.entryRecess)
 try{
  const group=model.group.getObjectByName('east-exposed-timber-roof')!,cores:Mesh[]=[]
  model.group.traverse(o=>{if(o instanceof Mesh&&o.name==='main-roof-core')cores.push(o)})
  const eastCores=cores.filter(o=>!o.parent?.name.includes('west'));expect(eastCores.length).toBeGreaterThan(0)
  const roof=eastCores.find(o=>Array.isArray(o.material)&&o.material.length===6)!
  const plaster=(roof.material as MeshStandardMaterial[]).slice()
  model.setInteriorCeiling('plaster','plaster','plaster');expect(group.visible).toBe(false)
  for(const finish of ['beams','beams-whitewashed','beams-white'] as const){
   model.setInteriorCeiling('plaster','plaster',finish);model.group.updateMatrixWorld(true)
   expect(group.visible).toBe(true);expect(group.children.length).toBeGreaterThan(14)
   expect(group.children.every(o=>o.visible&&o.layers.isEnabled(0))).toBe(true)
   expect(model.group.getObjectByName('east-exposed-timber-ceilings')?.visible).toBe(false)
   const mats=roof.material as MeshStandardMaterial[];expect(mats[0]).not.toBe(plaster[0]);expect(mats.slice(1)).toEqual(plaster.slice(1));expect(mats[0].map).not.toBeNull()
   for(const beam of group.children){
    const mesh=beam as Mesh,p=mesh.geometry.getAttribute('position');for(let i=0;i<p.count;i++)expect(roofInnerElevation(p.getZ(i))-p.getY(i)).toBeGreaterThanOrEqual(-.0011)
    expect((mesh.material as MeshStandardMaterial).map===null).toBe(finish==='beams-white')
   }
   const rafterBoxes=group.children.map(o=>new Box3().setFromObject(o))
   for(const name of ['DG-north','DG-south','DG-hall']){
    const lamp=model.group.getObjectByName(name+'-physical');expect(lamp).toBeDefined()
    const mount=lamp?.getObjectByName(name+'-ceiling-mount');expect(mount).toBeDefined()
    const box=new Box3().setFromObject(lamp!);expect(rafterBoxes.some(b=>b.intersectsBox(box))).toBe(false)
   }
  }
  model.setInteriorCeiling('beams','plaster','plaster');expect(group.visible).toBe(false);expect(roof.material).toEqual(plaster)
  expect(model.group.getObjectByName('east-exposed-timber-ceilings')?.visible).toBe(true)
 }finally{model.dispose();vi.unstubAllGlobals()}
},60000)

import { beforeAll, expect, test } from 'vitest'
import { Box3, Vector3 } from 'three'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { boundaryDistance, initialSettings } from './context'
import { construction, house, housePlacement, lightWells, makeFloor } from './model'
import { terraceArea, terraceFurniture, terraceMain, terraceOutline, terraceParts, terraceStep, terracePlantBed, westTerraceMain } from './terrace'
import { familyWindows } from './familyWindows'
import { seatNicheSouthWindows } from './seatNicheStudy'
import { windowPanels } from './windowLayout'
import { siteItems } from './sitePlanModel'
import { workZones } from './siteComparison'
import { doubleStudyBalance } from './gardenAreas'
import { buildScene } from './scene'
import FloorPlan from './FloorPlan'
import type { Rect } from './model'

beforeAll(() => {
  if ('document' in globalThis) return
  const gradient = { addColorStop() {} }
  const context = new Proxy({}, { get: (_, prop) => prop === 'createLinearGradient' || prop === 'createRadialGradient' ? () => gradient : prop === 'createImageData' ? (width:number,height:number) => ({data:new Uint8ClampedArray(width*height*4)}) : prop === 'getImageData' ? () => ({data:new Uint8ClampedArray(4)}) : () => {} })
  Object.assign(globalThis,{document:{createElement:()=>({width:0,height:0,getContext:()=>context})}})
})
const overlap=(a:Rect,b:Rect)=>a.x<b.x+b.width-1e-8&&b.x<a.x+a.width-1e-8&&a.z<b.z+b.depth-1e-8&&b.z<a.z+a.depth-1e-8
const contains=(a:Rect,b:Rect)=>b.x>=a.x-1e-8&&b.z>=a.z-1e-8&&b.x+b.width<=a.x+a.width+1e-8&&b.z+b.depth<=a.z+a.depth+1e-8

test('current east deck saves 1.5 m² without changing house, west terrace or step area', () => {
  expect(terraceMain).toEqual({x:2.2,z:10.59,width:5,depth:2.7})
  expect(terraceArea).toBeCloseTo(13.5,8)
  expect(westTerraceMain.depth).toBe(3)
  expect(terraceStep).toEqual({x:7.2,z:12.085,width:.34,depth:1.205})
  expect(terraceStep.x).toBeCloseTo(terraceMain.x+terraceMain.width)
  expect(terraceStep.z+terraceStep.depth).toBeCloseTo(terraceMain.z+terraceMain.depth)
  expect(terracePlantBed.z+terracePlantBed.depth).toBeCloseTo(terraceMain.z+terraceMain.depth)
  const area = Math.abs(terraceOutline.reduce((total, point, index) => {
    const next = terraceOutline[(index + 1) % terraceOutline.length]
    return total + point[0] * next[1] - next[0] * point[1]
  }, 0)) / 2
  expect(area).toBeCloseTo(terraceArea)
  for(const point of terraceOutline) for (const side of [0,1,2,3]) expect(boundaryDistance(point,side)).toBeGreaterThan(0)
  for (const part of terraceParts) for (const obstacle of [{x:0,z:0,width:house.width,depth:house.depth},...lightWells]) expect(overlap(part,obstacle)).toBe(false)
  const site=siteItems.find(i=>i.id==='terrace-east')!
  expect([site.width,site.depth]).toEqual([5,2.7]);expect(site.details).toContain('13,50 m²')
  expect(workZones('detailed').find(z=>z.label==='Westterrasse')!.points[2][1]-workZones('detailed').find(z=>z.label==='Westterrasse')!.points[1][1]).toBeCloseTo(3)
})

test('full 160×80 cm table, four chairs, 35 cm chair pullout and safe routes from both doors to existing step', () => {
  const table=terraceFurniture.find(f=>f.id==='terrace-table')!,chairs=terraceFurniture.filter(f=>f.kind==='chair')
  expect([table.width,table.depth,table.height]).toEqual([.8,1.6,.74])
  expect(chairs).toHaveLength(4)
  const pulled=chairs.map(c=>({...c,x:c.x+(c.x<table.x?-.35:.35)}))
  const lounger=terraceFurniture.find(f=>f.id==='terrace-lounger')!
  expect([lounger.width,lounger.depth,lounger.height]).toEqual([.64,1.48,.86])
  expect(pulled.every(c=>!overlap(c,lounger))).toBe(true)
  expect(!overlap(table,lounger)).toBe(true)
  const occupied=[table,...pulled,lounger]
  expect(occupied.every(f=>contains(terraceMain,f))).toBe(true)
  expect(table.z-terraceMain.z).toBeCloseTo(.8)
  expect(terraceMain.z+terraceMain.depth-table.z-table.depth).toBeCloseTo(.30)
  expect(table.x).toBeLessThan(4.0) // shifted away from the principal east-side passage
  expect(terraceMain.x+terraceMain.width-Math.max(...occupied.map(f=>f.x+f.width))).toBeGreaterThanOrEqual(1)
  // The actual door leaves open inward; the outside landing and 100 cm
  // circulation strip stay free even with all chairs pulled out.
  const landing={x:terraceMain.x,z:terraceMain.z,width:terraceMain.width,depth:.8}
  const eastRoute={x:6.2,z:terraceMain.z,width:1,depth:terraceMain.depth}
  expect(occupied.every(f=>!overlap(f,landing)&&!overlap(f,eastRoute))).toBe(true)
  expect(eastRoute.z+eastRoute.depth).toBeCloseTo(terraceStep.z+terraceStep.depth)
  for(const edits of [familyWindows('paar'),{...familyWindows('paar'),...seatNicheSouthWindows}]) {
    const f=makeFloor('EG','east',edits,true,'quer'),wall=f.walls.find(w=>w.id==='south')!
    const door=wall.openings.find(o=>o.id==='e06-terrace')!,leaf=windowPanels(door).find(p=>!p.fixed)!
    const threshold={x:wall.x+door.start+leaf.start,z:terraceMain.z,width:leaf.width,depth:.8}
    expect(leaf.width).toBeGreaterThan(.95)
    expect(contains(landing,threshold)).toBe(true)
    expect(occupied.every(item=>!overlap(item,threshold))).toBe(true)
  }
})

test('dimensions come from actual 2D plan and named 3D geometry, including the step',()=>{
  const s=initialSettings
  const floor=makeFloor('EG','east',s.windows,s.entryRecess,s.bathPlan)
  const markup=renderToStaticMarkup(createElement(FloorPlan,{floor,selected:'living',dimensions:true,showCanopy:false,furnished:true,zoom:1,onZoom:()=>{},onSelect:()=>{}}))
  expect(markup).toContain('data-terrace="east"');expect(markup).toContain('data-terrace-step="east"')
  expect(markup).toContain('data-furniture="terrace-lounger"');expect(markup).toContain('Kipp-Liegestuhl')
  const model=buildScene('EG',false,true,true,false,true,{east:false},{east:s.windows,bathPlan:s.bathPlan},'hidden',true)
  try {
    model.group.updateMatrixWorld(true)
    const box=(name:string)=>new Box3().setFromObject(model.group.getObjectByName(name)!)
    const deck=box('terrace-base'),step=box('terrace-step'),dims=deck.getSize(new Vector3())
    expect([dims.x,dims.z]).toEqual([expect.closeTo(5),expect.closeTo(2.7)])
    expect(deck.max.z-housePlacement.z).toBeCloseTo(13.29)
    expect(step.max.z).toBeCloseTo(deck.max.z)
    expect(step.min.x).toBeCloseTo(deck.max.x)
    expect(step.max.y).toBeCloseTo(construction.terrain+.17)
    let boards=0;model.group.traverse(o=>{if(o.name==='terrace-board')boards++})
    expect(boards).toBe(18)
    const item=terraceFurniture.find(i=>i.id==='terrace-lounger')!,lounge=box(item.id)
    expect(lounge.min.x).toBeGreaterThan(housePlacement.x+item.x-.001)
    expect(lounge.max.x).toBeLessThan(housePlacement.x+item.x+item.width+.001)
    expect(lounge.min.z).toBeGreaterThan(housePlacement.z+item.z-.001)
    expect(lounge.max.z).toBeLessThan(housePlacement.z+item.z+item.depth+.001)
    expect(lounge.max.y-lounge.min.y).toBeGreaterThan(.80)
    expect(model.group.getObjectByName('terrace-lounger-sling')).toBeDefined()
    expect(model.colliders.some(c=>Math.abs(c.position.x-(housePlacement.x+item.x+item.width/2))<.001&&Math.abs(c.position.z-(housePlacement.z+item.z+item.depth/2))<.001)).toBe(true)
  } finally {model.dispose()}
},60000)

test('conservative site balance decreases the app GRZ I and II for default recessed entry',()=>{
  const current=doubleStudyBalance(true)
  // Pre-terrace-shrink model values recorded using the same balance function.
  // The later 35 cm splash strip additionally reduced secondary area, so
  // only the primary (terrace + house) delta must still equal exactly 1.5 m².
  expect(91.248-current.main).toBeCloseTo(1.5,6)
  expect(147.1343323427539-current.full).toBeGreaterThanOrEqual(1.5-1e-6)
  expect(143.42300250000002-current.platesOnly).toBeGreaterThanOrEqual(1.5-1e-6)
  expect(current.main/305).toBeLessThan(.30)
  expect(current.ratio).toBeGreaterThan(.45)
})

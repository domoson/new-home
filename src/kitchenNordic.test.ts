import { afterAll, beforeAll, expect, test, vi } from 'vitest'
import * as THREE from 'three'
import { buildScene } from './scene'
import { initialSettings } from './context'
import { makeFloor, furnitureVolumes, housePlacement } from './model'
import { livingFurniture } from './livingFurniture'
import { kitchenModules } from './kitchenStorage'
import { buildCoffeeFurniture } from './coffeeStation'

vi.hoisted(()=>vi.stubGlobal('location',{search:'?variante=sitznische2'}))
afterAll(()=>vi.unstubAllGlobals())
beforeAll(()=>{
  if ('document' in globalThis) return
  const gradient={addColorStop(){}}
  const context=new Proxy({}, {get:(_,p)=>p==='createLinearGradient'||p==='createRadialGradient'?()=>gradient:p==='getImageData'?()=>({data:new Uint8ClampedArray(4)}):p==='createImageData'?(w:number,h:number)=>({data:new Uint8ClampedArray(w*h*4)}):()=>{}})
  vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>context})})
})
const s=initialSettings, floor=()=>makeFloor('EG','east',s.windows,s.entryRecess,s.bathPlan,s.galleryPlan)
const color=(o:THREE.Object3D)=>((o as THREE.Mesh).material as THREE.MeshStandardMaterial).color.getHexString()
const box=(o:THREE.Object3D)=>new THREE.Box3().setFromObject(o,true)
const volume=(i:{x:number,z:number,width:number,depth:number,bottom?:number,height:number})=>new THREE.Box3(new THREE.Vector3(i.x,i.bottom??0,i.z),new THREE.Vector3(i.x+i.width,(i.bottom??0)+i.height,i.z+i.depth))
test('actual Sitznische 2 scene renders sage base and peninsula, ivory tall cabinets and slate-blue coffee station',()=>{
  const model=buildScene('EG',true,true,true,false,true,{east:false},{east:s.windows,bathPlan:s.bathPlan,galleryPlan:s.galleryPlan},'shell',s.entryRecess)
  try {
    model.group.updateMatrixWorld(true)
    const scene=model.group, items=floor().furniture
    for(const id of ['kitchen','peninsula'])for(const m of kitchenModules(items.find(i=>i.id===id)!)) {
      const cabinet=scene.getObjectByName('kitchen-module-'+m.id)!
      const body=scene.getObjectByName(m.id+'-base')!
      expect(color(cabinet)).toEqual('84917c')
      expect(color(body)).toEqual('84917c')
    }
    for(const id of ['kitchen-tall-storage-1','kitchen-tall-storage-2','kitchen-tall','fridge','kitchen-tall-storage-3']) {
      expect(color(scene.getObjectByName('kitchen-front-'+id)!)).toEqual('e9e4da')
    }
    const edge=box(scene.getObjectByName('peninsula-oak-end-edge')!)
    const item=items.find(i=>i.id==='peninsula')!
    expect(volume(item).translate(new THREE.Vector3(housePlacement.x,0,housePlacement.z)).expandByScalar(.0001).containsBox(edge)).toBe(true)
    expect(scene.getObjectByName('barstool-seat-kitchen-stool-0')).toBeDefined()
    expect(scene.getObjectByName('barstool-footrest-kitchen-stool-1')).toBeDefined()
  } finally {model.dispose()}
  const station=buildCoffeeFurniture(floor().furniture.find(i=>i.id==='metod-coffee-station')!,0,[])
  expect(color(station.getObjectByName('Linoleumfront')!)).toEqual('566e7a')
})
test('new Danish stools have sculpted 65cm seats, a reachable foot rail and stay entirely within the existing furniture bounds',()=>{
  const f=floor(), peninsula=f.furniture.find(i=>i.id==='peninsula')!, m=new THREE.MeshStandardMaterial()
  const finish={oak:m,legs:m,frame:m,linen:m,moss:m,ochre:m,metal:m}
  const stools=f.furniture.filter(i=>i.id.startsWith('kitchen-stool-'))
  expect(stools).toHaveLength(2)
  for(const item of stools) {
    expect([item.width,item.depth,item.height,item.seatHeight]).toEqual([.43,.4,.68,.65])
    const stool=livingFurniture(item,0,finish);stool.updateMatrixWorld(true)
    expect(volume(item).expandByScalar(.0001).containsBox(box(stool))).toBe(true)
    expect(stool.children.filter(o=>o.name.startsWith('barstool-leg-'))).toHaveLength(4)
    expect(stool.children.filter(o=>o.name.includes('-brace-'))).toHaveLength(3)
    const rail=box(stool.getObjectByName('barstool-footrest-'+item.id)!)
    expect(rail.getCenter(new THREE.Vector3()).y).toBeCloseTo(.265,4)
    const seat=stool.getObjectByName('barstool-seat-'+item.id)!
    const hit=new THREE.Raycaster(new THREE.Vector3(item.x+item.width/2,1.3,item.z+item.depth/2),new THREE.Vector3(0,-1,0)).intersectObject(seat)[0]
    expect(hit.point.y).toBeCloseTo(.65,3)
    // Planning geometry, furniture collider and cabinet bodies have not moved.
    for(const cabinet of furnitureVolumes(peninsula))for(const mesh of stool.children) {
      const size=volume(cabinet).intersect(box(mesh)).getSize(new THREE.Vector3())
      expect(Math.min(size.x,size.y,size.z)).toBeLessThan(.0001)
    }
    expect(furnitureVolumes(item)).toEqual([{x:item.x,z:item.z,width:.43,depth:.4,height:.68,bottom:0}])
    const sibling=stools.find(i=>i!==item)!
    expect(box(stool).intersectsBox(volume(sibling))).toBe(false)
  }
})

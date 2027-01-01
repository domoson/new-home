import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { applyFrameArt, createFrameArtwork, frameArtEnabled, visibleFrameTV } from './frameArt'
import { buildSamsungFrame, isSamsungFrame } from './samsungFrame'
import { makeFloor } from './model'
import { initialSettings } from './context'
import { readSceneSettings } from './sceneDesigns'

describe('The Frame original artwork', () => {
  it('uses a deterministic, textured 16:9 art image with subtle grain and a generous mat', () => {
    const a=createFrameArtwork(), b=createFrameArtwork()
    try {
      expect(a.colorSpace).toBe(THREE.SRGBColorSpace)
      expect(a.image.width/a.image.height).toBeCloseTo(16/9)
      expect(a.image.data).toBe(b.image.data)
      const sample=(x:number,y:number)=>Array.from(a.image.data!.slice((y*a.image.width+x)*4,(y*a.image.width+x)*4+3))
      expect(sample(1,1)).not.toEqual(sample(384,80))
      expect(sample(384,80)).not.toEqual(sample(384,220))
      const [red,green,blue]=sample(8,8)
      expect(red).toBeGreaterThan(green); expect(green).toBeGreaterThan(blue)
    }finally {a.dispose();b.dispose()}
  })
  it('switches individually, dims at night, never creates a lamp or changes GI albedo, and round-trips the saved state', () => {
    const tv=makeFloor('EG').furniture.find(isSamsungFrame)!, materials:THREE.Material[]=[]
    const east=new THREE.Group(),west=new THREE.Group()
    east.name='house-east';west.name='house-west'
    const e=buildSamsungFrame(tv,tv.bottom!,materials),w=buildSamsungFrame(tv,tv.bottom!,materials)
    east.add(e);west.add(w)
    const scene=new THREE.Group();scene.add(east,west)
    const art=(object:THREE.Object3D)=>(object.getObjectByName('The Frame Bildschirm') as THREE.Mesh).material as THREE.MeshStandardMaterial[]
    const light=art(e)[5], other=art(w)[5], albedo=light.color.clone()
    const old=readSceneSettings(initialSettings)
    expect(old.tvArt).toBeUndefined()
    expect(frameArtEnabled(old,'east:'+tv.id)).toBe(true)
    applyFrameArt(scene,old,1)
    expect(light.emissiveIntensity).toBeCloseTo(.88)
    applyFrameArt(scene,old,0)
    expect(light.emissiveIntensity).toBeCloseTo(.27)
    const state=readSceneSettings({...old,tvArt:{['east:'+tv.id]:false,['west:'+tv.id]:true}})
    expect(state.tvArt).toEqual({['east:'+tv.id]:false,['west:'+tv.id]:true})
    applyFrameArt(scene,state,0)
    expect(light.emissiveIntensity).toBe(0)
    expect(other.emissiveIntensity).toBeCloseTo(.27)
    expect(light.color.equals(albedo)).toBe(true)
    expect(light.emissiveMap).toBeInstanceOf(THREE.DataTexture)
    expect(scene.getObjectsByProperty('isLight',true)).toHaveLength(0)
    expect(scene.getObjectByProperty('giFixture',true)).toBeUndefined()
    expect(()=>readSceneSettings({...old,tvArt:{bad:'yes'}})).toThrow()
    let released=false; light.emissiveMap!.addEventListener('dispose',()=>{released=true})
    materials.forEach(m=>m.dispose())
    expect(released).toBe(true)
    scene.traverse(o=>{if(o instanceof THREE.Mesh)o.geometry.dispose()})
  })
  it('the actual front screen, frame and chassis can be clicked; hidden and occluded televisions cannot', () => {
    const tv=makeFloor('EG').furniture.find(isSamsungFrame)!, materials:THREE.Material[]=[]
    const root=buildSamsungFrame(tv,tv.bottom!,materials)
    const house=new THREE.Group();house.name='house-east';house.add(root);house.updateMatrixWorld(true)
    const front=new THREE.Vector3(0,samsungHeight(root),-2).applyMatrix4(root.matrixWorld)
    const target=new THREE.Vector3(0,samsungHeight(root),-.0249).applyMatrix4(root.matrixWorld)
    const ray=new THREE.Raycaster(front,target.clone().sub(front).normalize())
    expect(visibleFrameTV(ray.intersectObject(house,true))).toBe('east:'+tv.id)
    const rail=root.children.find(x=>x.name.startsWith('The Frame Gehrungsleiste'))!
    const testHit=(object:THREE.Object3D,distance:number)=>({object,distance,point:new THREE.Vector3()})
    expect(visibleFrameTV([testHit(rail,2)])).toBe('east:'+tv.id)
    const mesh=new THREE.Mesh(new THREE.BoxGeometry(),new THREE.MeshBasicMaterial())
    expect(visibleFrameTV([testHit(mesh,1),testHit(rail,2)])).toBeUndefined()
    ;(mesh.material as THREE.Material).colorWrite=false
    expect(visibleFrameTV([testHit(mesh,1),testHit(rail,2)])).toBe('east:'+tv.id)
    root.visible=false
    expect(visibleFrameTV([testHit(rail,2)])).toBeUndefined()
    mesh.geometry.dispose();mesh.material.dispose();materials.forEach(m=>m.dispose())
    root.traverse(o=>{if(o instanceof THREE.Mesh)o.geometry.dispose()})
  })
})

function samsungHeight(root:THREE.Object3D) {
  return root.getObjectByName('The Frame Bildschirm')!.position.y
}

import {beforeAll,expect,test,vi} from 'vitest'
import {buildScene} from './scene'
import {createWalker,initializePhysics} from './walk'
import {PerspectiveCamera, Vector3} from 'three'
import {housePlacement} from './model'
import {initialSettings} from './context'
import {readSceneSettings} from './sceneDesigns'
import {clearShadeField,readSunshadeOverrides,setShadeOverride,shadeTargets,shadeValues,shadeIdForHit} from './sunshadeOverrides'

beforeAll(()=>{
 const gradient={addColorStop(){}}
 const context=new Proxy({}, {get:(_,p)=>p==='createLinearGradient'||p==='createRadialGradient'?()=>gradient:p==='createImageData'?(w:number,h:number)=>({data:new Uint8ClampedArray(w*h*4)}):p==='getImageData'?()=>({data:new Uint8ClampedArray(4)}):()=>{}})
 vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>context})})
})

test('global, house and opening levels are independent; resetting a field clears only conflicting overrides',()=>{
 const global={extension:.1,tilt:30}
 let overrides=setShadeOverride(undefined,'house-east','extension',.5)
 overrides=setShadeOverride(overrides,'EG-terrace','extension',.8)
 overrides=setShadeOverride(overrides,'EG-terrace','tilt',60)
 overrides=setShadeOverride(overrides,'west-EG-terrace','extension',.3)
 expect(shadeValues(global,overrides,'EG-terrace','raffstore')).toEqual({extension:.8,tilt:60})
 expect(shadeValues(global,overrides,'EG-terrace','roller')).toEqual({extension:.8,tilt:0})
 expect(shadeValues(global,overrides,'EG-kitchen','roller')).toEqual({extension:.5,tilt:0})
 expect(shadeValues(global,overrides,'west-EG-terrace','raffstore')).toEqual({extension:.3,tilt:30})
 expect(clearShadeField(overrides,'extension','east')).toEqual({'EG-terrace':{tilt:60},'west-EG-terrace':{extension:.3}})
 expect(clearShadeField(overrides,'extension')).toEqual({'EG-terrace':{tilt:60}})
})

test('old saved designs remain valid; new individual values round-trip and reject bad values',()=>{
 const {raffstoreOverrides: unused, ...old}=initialSettings
 expect(readSceneSettings(old).raffstoreOverrides).toBeUndefined()
 const values={'house-west':{extension:.3},'EG-terrace':{extension:.2,tilt:75}}
 expect(readSceneSettings({...old,raffstoreOverrides:values}).raffstoreOverrides).toEqual(values)
 expect(readSunshadeOverrides({foo:{}})).toEqual({})
 expect(()=>readSunshadeOverrides({foo:{tilt:76}})).toThrow()
 expect(()=>readSunshadeOverrides({foo:{extension:NaN}})).toThrow()
 expect(()=>readSunshadeOverrides({foo:{extension:-1}})).toThrow()
})

test('each real roof shutter closes and locks only its own opening in either action order; facade and house state follows real geometry',async()=>{
 const s=initialSettings
 const scene=buildScene('DG',true,true,true,false,true,{east:false},{east:s.windows,west:s.west.windows,bathPlan:s.bathPlan,galleryPlan:s.galleryPlan},'detailed',true)
 try {
  const targets=shadeTargets(scene.group,scene.doors)
  for (const target of targets) {
    const raw=target.id.replace(/^west-/,'')
    const house=scene.group.getObjectByName('house-'+target.house)!
    const blind=house.getObjectByName(raw+(target.kind==='roof-roller'?'-roller':'-raffstore'))!
    expect(shadeIdForHit(blind.children[0])).toBe(target.id)
    if(target.kind==='roof-roller'){
      const fixed=house.getObjectByName(raw+'-fixed-frame')!
      expect(shadeIdForHit(fixed.children[0])).toBe(target.id)
    }else{
      let frame:import('three').Object3D|undefined
      house.traverse(object=>{if(object.userData.windowEdit===raw)frame=object})
      if(frame)expect(shadeIdForHit(frame)).toBe(target.id)
    }
  }
  const roof=targets.filter(t=>t.kind==='roof-roller')
  expect(roof).toHaveLength(3)
  expect(targets.some(t=>t.house==='west')).toBe(true)
  expect(targets.some(t=>t.house==='east')).toBe(true)
  const [a,b,c]=roof.map(t=>t.id)
  for(const id of [a,b,c]) expect(scene.setOpening(id,1)).toBe(true)
  scene.setRaffstores(0,30,{[a]:{extension:.6}})
  expect(scene.doors.find(d=>d.id===a)?.amount).toBe(0)
  for(const id of [b,c]) expect(scene.doors.find(d=>d.id===id)?.amount).toBe(1)
  expect(scene.group.getObjectByName(a+'-roller')?.userData).toMatchObject({extension:.6,tilt:0,raffstore:a})
  expect(scene.setOpening(a,1)).toBe(false)
  await initializePhysics()
  const walker = createWalker(scene,new PerspectiveCamera(),new Vector3(housePlacement.x+3,0,housePlacement.z+6))
  try {
    expect(walker.setOpening(a,1)).toBe(false)
    expect(walker.setOpening(b,.5)).toBe(true)
  } finally { walker.dispose() }
  scene.setRaffstores(0,30,{[b]:{extension:.2}})
  expect(scene.setOpening(a,1)).toBe(true)
  expect(scene.setOpening(b,1)).toBe(false)
  expect(scene.doors.find(d=>d.id===b)?.amount).toBe(0)
  expect(scene.doors.find(d=>d.id===c)?.amount).toBe(1)
  scene.setRaffstores(0,30)
  expect(scene.setOpening(b,1)).toBe(true)
  const west=targets.find(t=>t.house==='west'&&t.kind==='roller')!
  const east=targets.find(t=>t.house==='east'&&t.kind==='raffstore')!
  expect(west).toBeDefined(); expect(east).toBeDefined()
  scene.setRaffstores(0,30,{'house-west':{extension:.3},[east.id]:{extension:.44,tilt:65}})
  const westGroup=scene.group.getObjectByName('house-west')!
  expect(westGroup.getObjectByName(west.id.slice(5)+'-raffstore')?.userData).toMatchObject({extension:.3,tilt:0})
  expect(scene.group.getObjectByName(east.id+'-raffstore')?.userData).toMatchObject({extension:.44,tilt:65})
 } finally {scene.dispose()}
}, 120000)

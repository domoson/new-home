import { expect,test } from 'vitest'
import * as THREE from 'three'
import { createIndirectLighting } from './indirectLighting'

test('Die aktuellen Lichtquellen bleiben in ihren Räumen und lassen sich unabhängig schalten',()=>{
  const rig=createIndirectLighting(['EG','OG'],[])
  const strengthAt=(point:THREE.Vector3)=>Math.max(0,...rig.volumes.map((v,i)=>
    new THREE.Box3(v.min,v.max).containsPoint(point)?rig.uniforms.roomLampSources.value[i].w:0))
  const table=new THREE.Vector3(5,1.3,7)
  const restore=rig.beginPhotoLamps([{floor:'EG',room:'living',x:5,y:1.75,z:7,lumens:1700}])
  expect(strengthAt(table)).toBeGreaterThan(.3)
  expect(strengthAt(new THREE.Vector3(1,1,1))).toBe(0)
  expect(strengthAt(new THREE.Vector3(-5,1,7))).toBe(0)
  expect(strengthAt(new THREE.Vector3(5,4,7))).toBe(0)
  // Simultaneous storeys are valid. A different circuit must leave no EG residue.
  const back=rig.beginPhotoLamps([{floor:'OG',room:'bath',x:5,y:5,z:1,lumens:900}])
  expect(strengthAt(table)).toBe(0)
  expect(rig.volumes.some((v,i)=>v.floor==='OG'&&rig.uniforms.roomLampSources.value[i].w>0)).toBe(true)
  back()
  expect(strengthAt(table)).toBeGreaterThan(.3)
  restore()
  expect(strengthAt(table)).toBe(0)
})

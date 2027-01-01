import { expect,test,vi } from 'vitest'
import * as THREE from 'three'
import { mobilePhotoQuality,mobilePhotoScale,mobilePhotoCanvasRatio,mobilePhotoScheduler } from './mobilePhotoBudget'
import { assertMobilePhotoSceneBudget } from './photoScene'
import { defaultPhotoBackend } from './rasterPhoto'
test('Pixel-class and larger mobile displays never allocate full-res trace targets, even in Fein',()=>{
  expect(defaultPhotoBackend(true)).toBe('beauty')
  for(const [w,h] of [[1344,2992],[806,1772],[1772,806],[720,720],[1080,2440]])for(const high of [false,true]){
    const q=mobilePhotoQuality(high), scale=mobilePhotoScale(w,h,high)
    expect(scale).toBeLessThan(1)
    expect(Math.floor(w*scale)*Math.floor(h*scale)).toBeLessThanOrEqual(q.pixels)
    expect(Math.max(w,h)*scale).toBeLessThanOrEqual(q.edge+.000001)
    expect(q.samples).toBeLessThanOrEqual(12)
    expect(q.bounces).toBeLessThanOrEqual(4)
    expect(q.duration).toBeLessThanOrEqual(30000)
  }
  expect(mobilePhotoCanvasRatio(403,844,2)).toBe(1)
  expect(1000*1200*mobilePhotoCanvasRatio(1000,1200,2)**2).toBeLessThanOrEqual(420001)
})
function gpu() {
  const sync={} as WebGLSync
  let answer=0
  const gl={SYNC_GPU_COMMANDS_COMPLETE:37143 as const,ALREADY_SIGNALED:37146 as const,CONDITION_SATISFIED:37148 as const,WAIT_FAILED:37149 as const,
    fenceSync:vi.fn(()=>sync),flush:vi.fn(),clientWaitSync:vi.fn(()=>answer),deleteSync:vi.fn()}
  return {gl,sync,signal:()=>{answer=37148},fail:()=>{answer=37149},rearm:()=>{answer=0}}
}
test('nonblocking GPU fence and cooldown permit only one trace tile, pause on input',()=>{
  const {gl,signal,rearm}=gpu(), schedule=mobilePhotoScheduler(gl)
  schedule.reset(0);expect(schedule.ready(699)).toBe(false);expect(schedule.ready(700)).toBe(true)
  schedule.submit(700)
  expect(schedule.ready(900)).toBe(false)
  expect(gl.clientWaitSync).toHaveBeenLastCalledWith(expect.anything(),0,0)
  expect(()=>schedule.submit(900)).toThrow('beschäftigt')
  signal();expect(schedule.pending(1000)).toBe(false)
  expect(schedule.ready(1449)).toBe(false)
  expect(schedule.ready(1450)).toBe(true)
  rearm();schedule.submit(1450)
  schedule.reset(1500)
  expect(schedule.pending(1550)).toBe(true)
  signal();expect(schedule.ready(1600)).toBe(false)
  expect(schedule.ready(2199)).toBe(false)
  expect(schedule.ready(2200)).toBe(true)
  schedule.dispose();expect(gl.deleteSync).toHaveBeenCalledTimes(2)
})
test('GPU overload falls back instead of looping, time budget starts at first real sample',()=>{
 const {gl,signal,fail}=gpu(),s=mobilePhotoScheduler(gl)
 s.submit(0,false);expect(s.timedOut(99999,20000)).toBe(false);signal();s.pending(1)
 s.submit(1000);expect(s.timedOut(20999,20000)).toBe(false);expect(s.timedOut(21000,20000)).toBe(true)
 fail();expect(()=>s.pending(2000)).toThrow('Synchronisierung');s.dispose()
 const t=gpu();const slow=mobilePhotoScheduler(t.gl);slow.submit(0)
 expect(()=>slow.pending(3501)).toThrow('GPU zu langsam');slow.dispose()
})
test('heavy instancing is checked before flattening and huge scenes fail without geometry changes',()=>{
  const group=new THREE.Group(),cube=new THREE.BoxGeometry(),material=new THREE.MeshStandardMaterial()
  const mesh=new THREE.InstancedMesh(cube,material,20)
  group.add(mesh);expect(()=>assertMobilePhotoSceneBudget([group])).not.toThrow()
  // Do not really allocate a huge instanced matrix just to test the budget.
  mesh.count=13001
  expect(()=>assertMobilePhotoSceneBudget([group])).toThrow('Speicherbudget')
  expect(group.children).toEqual([mesh])
  mesh.visible=false;expect(()=>assertMobilePhotoSceneBudget([group])).not.toThrow()
  mesh.dispose();cube.dispose();material.dispose()
})

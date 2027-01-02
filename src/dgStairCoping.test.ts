import { expect,it,vi } from 'vitest'
import * as T from 'three'
import { dgStairCoping,dgCopingThickness,dgCopingOverhang,dgStairReturnId } from './dgStairCoping'
import { dgStairGuardHeightAt,dgStairGuardId,dgStairGuardTop } from './dgStairGuard'
import { makeFloor,storeyRise,elevations } from './model'

const walls = makeFloor('DG').walls,mid=walls.find(w=>w.id===dgStairGuardId)!,landing=walls.find(w=>w.id===dgStairReturnId)!
const profile=dgStairGuardTop(mid,storeyRise('OG'),mid.height)
const base=elevations.DG

it('builds one watertight mitred coping around both stair-wall runs at the actual stair pitch',()=>{
  const g=dgStairCoping(mid,landing,profile,base)
  const p=g.getAttribute('position'),uv=g.getAttribute('uv'),edgeCounts=new Map<string,number>(),n=g.getAttribute('normal')
  const pointKey=(i:number)=>[p.getX(i),p.getY(i),p.getZ(i)].map(v=>Math.round(v*1e6)).join(',')
  for(let i=0;i<p.count;i+=3){
    const area=Math.abs((uv.getX(i+1)-uv.getX(i))*(uv.getY(i+2)-uv.getY(i))-(uv.getY(i+1)-uv.getY(i))*(uv.getX(i+2)-uv.getX(i)))
    expect(area).toBeGreaterThan(1e-10)
    expect(Math.hypot(n.getX(i),n.getY(i),n.getZ(i))).toBeCloseTo(1,5)
    for(let j=0;j<3;j++){
      const a=pointKey(i+j),b=pointKey(i+(j+1)%3),k=[a,b].sort().join(':');edgeCounts.set(k,(edgeCounts.get(k)??0)+1)
    }
  }
  expect([...edgeCounts.values()].every(n=>n===2)).toBe(true)
  g.computeBoundingBox()
  expect(g.boundingBox!.min.x).toBeCloseTo(mid.x-dgCopingOverhang,5)
  expect(g.boundingBox!.min.z).toBeCloseTo(mid.z-dgCopingOverhang,5)
  expect(g.boundingBox!.max.x).toBeCloseTo(mid.x+mid.width+dgCopingOverhang,5)
  expect(g.boundingBox!.max.z).toBeCloseTo(landing.z+landing.depth,5)
  expect(g.boundingBox!.max.y).toBeCloseTo(base+1+dgCopingThickness,5)
  const mat=new T.MeshBasicMaterial(),mesh=new T.Mesh(g,mat)
  const ray=(x:number,z:number)=>new T.Raycaster(new T.Vector3(x,base+1.5,z),new T.Vector3(0,-1,0)).intersectObject(mesh)[0]
  for(const x of [1.40,1.8,2.1])expect(ray(x,mid.z+.04)?.point.y).toBeCloseTo(base+dgStairGuardHeightAt(profile,x)+dgCopingThickness,5)
  for(const [x,z] of [[2.55,4.90],[2.508,5.15],[2.62,5.8],[2.52,5.03]])expect(ray(x,z)?.point.y).toBeCloseTo(base+1+dgCopingThickness,5)
  expect(ray(2.2,5.6)).toBeUndefined() // stair opening not filled
  expect(ray(2.658,5.6)?.point.y).toBeCloseTo(base+1+dgCopingThickness,5)
  g.dispose();mat.dispose()
})

it.each(['','sitznische2'])('uses the original stair oak material on the coping in both active variants: %s',async variant=>{
  vi.stubGlobal('location',{search:'?variante='+variant});vi.resetModules()
  const ctx=new Proxy({}, {get:(_,p)=>p==='createLinearGradient'||p==='createRadialGradient'?()=>({addColorStop(){}}):p==='createImageData'?(w:number,h:number)=>({data:new Uint8ClampedArray(w*h*4)}):p==='getImageData'?()=>({data:new Uint8ClampedArray(4)}):()=>{}})
  vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>ctx})})
  const {initialSettings:s}=await import('./context'),{buildScene}=await import('./scene')
  const scene=buildScene('DG',true,true,true,false,true,{}, {east:s.windows,west:s.west.windows,bathPlan:s.bathPlan,galleryPlan:s.galleryPlan},'shell',s.entryRecess)
  try {
    scene.group.updateMatrixWorld(true)
    const root=scene.group.getObjectByName('house-east')!,cap=root.getObjectByName('DG-stair-oak-coping') as T.Mesh
    expect(cap).toBeDefined();expect(cap.castShadow&&cap.receiveShadow&&cap.userData.mirrorOccluder).toBe(true)
    expect(Array.isArray(cap.material)).toBe(true)
    const rail=root.getObjectByName('stair-handrail') as T.Mesh
    expect((cap.material as T.Material[])[0]).toBe(rail.material)
    const vertices=cap.geometry.getAttribute('position')
    const expected=Array.from({length:vertices.count},(_,i)=>root.localToWorld(new T.Vector3(vertices.getX(i),vertices.getY(i),vertices.getZ(i))).toArray()).flat()
    expect(scene.triangles.some(t=>t.vertices.length===expected.length&&t.vertices.every((v,i)=>Math.abs(v-expected[i])<1e-5))).toBe(true)
  }finally{scene.dispose();vi.unstubAllGlobals()}
},60000)

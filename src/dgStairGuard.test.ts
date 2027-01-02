import { describe, expect, it, vi } from 'vitest'
import * as T from 'three'
import { dgStairGuardHeightAt, dgStairGuardPrism, dgStairGuardTop } from './dgStairGuard'
import { makeFloor, storeyRise, elevations } from './model'
import { winderSteps } from './winderStair'

describe('DG stair guard', () => {
  const wall = makeFloor('DG').walls.find(w => w.id === 'dg_stair_mid')!
  const rise = storeyRise('OG'), top = dgStairGuardTop(wall, rise, wall.height)
  it('continues the real straight stair pitch to 1 m at the arrival and leaves the landing top level', () => {
    expect(top).toHaveLength(3)
    expect(top[0][0]).toBe(wall.x)
    expect(top[0][1]).toBeCloseTo(.144, 3)
    expect(top[1]).toEqual([2.534, 1])
    expect(top[2][1]).toBe(1)
    expect((top[1][1] - top[0][1]) / (top[1][0] - top[0][0])).toBeCloseTo(.1875 / .26)
    // Existing horizontal return that protects the landing is untouched.
    const landing = makeFloor('DG').walls.find(w=>w.id==='dg_stair_return')!
    expect(landing.height).toBe(1)
    expect(landing.z).toBeCloseTo(wall.z + wall.depth)
    expect(landing.x + landing.width).toBeCloseTo(wall.x + wall.width)
  })
  it('keeps at least 1 m above every adjacent upper or lower tread', () => {
    for (const step of winderSteps(rise, 'OG')) {
      for (const [x,z] of step.inner) {
        expect(x).toBeGreaterThanOrEqual(wall.x - 1e-8)
        // Both runs and the turn share the guard; check actual nosing heights.
        if (z >= wall.z - 1e-8 && z <= wall.z + wall.depth + .002) {
          expect(rise + dgStairGuardHeightAt(top, x) - step.height).toBeGreaterThanOrEqual(1 - 1e-8)
        }
      }
    }
  })
  it('creates a single closed outward-facing prism and actual slope collision triangles', () => {
    const {vertices, indices} = dgStairGuardPrism(wall,elevations.DG,top)
    const incidence=new Map<string,number>()
    for(let i=0;i<indices.length;i+=3)for(let j=0;j<3;j++) {
      const a=indices[i+j],b=indices[i+(j+1)%3], k=[Math.min(a,b),Math.max(a,b)].join(':')
      incidence.set(k,(incidence.get(k)??0)+1)
    }
    expect([...incidence.values()].every(n=>n===2)).toBe(true)
    const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(vertices,3));g.setIndex(new T.BufferAttribute(indices,1));g.computeVertexNormals()
    const mat=new T.MeshBasicMaterial(),mesh=new T.Mesh(g,mat)
    for(const x of [1.40,1.8,2.1,2.55,2.62]) {
      const ray=new T.Raycaster(new T.Vector3(x,elevations.DG+1.5,wall.z+wall.depth/2),new T.Vector3(0,-1,0))
      expect(ray.intersectObject(mesh)[0]?.point.y).toBeCloseTo(elevations.DG+dgStairGuardHeightAt(top,x),5)
    }
    g.dispose();mat.dispose()
  })
})

it.each(['','sitznische2'])('uses exact sloped render and walking collision in actual layout %s', async variant=>{
  vi.stubGlobal('location',{search:'?variante='+variant});vi.resetModules()
  const ctx=new Proxy({}, {get:(_,p)=>p==='createLinearGradient'||p==='createRadialGradient'?()=>({addColorStop(){}}):p==='createImageData'?(w:number,h:number)=>({data:new Uint8ClampedArray(w*h*4)}):p==='getImageData'?()=>({data:new Uint8ClampedArray(4)}):()=>{}})
  vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>ctx})})
  const {initialSettings:s}=await import('./context'),{buildScene}=await import('./scene')
  const {makeFloor,elevations,storeyRise}=await import('./model')
  const scene=buildScene('DG',true,true,true,false,true,{}, {east:s.windows,west:s.west.windows,bathPlan:s.bathPlan,galleryPlan:s.galleryPlan},'shell',s.entryRecess)
  try {
    scene.group.updateMatrixWorld(true)
    const root=scene.group.getObjectByName('house-east')!,mesh=root.getObjectByName('DG-wall-dg_stair_mid')!
    const wall=makeFloor('DG').walls.find(w=>w.id==='dg_stair_mid')!,top=dgStairGuardTop(wall,storeyRise('OG'),wall.height)
    const expected=dgStairGuardPrism(wall,elevations.DG,top)
    for(let i=0;i<expected.vertices.length;i+=3) {
      const p=root.localToWorld(new T.Vector3(expected.vertices[i],expected.vertices[i+1],expected.vertices[i+2]))
      expected.vertices.set(p.toArray(),i)
    }
    expect(scene.triangles.some(t=>t.vertices.length===expected.vertices.length&&t.vertices.every((v,i)=>Math.abs(v-expected.vertices[i])<1e-5)&&t.indices.every((v,i)=>v===expected.indices[i]))).toBe(true)
    for(const x of [1.40,1.8,2.1,2.55,2.62]) {
      const origin=root.localToWorld(new T.Vector3(x,elevations.DG+1.4,wall.z+wall.depth/2)),ray=new T.Raycaster(origin,new T.Vector3(0,-1,0),0,1.5)
      const hit=ray.intersectObject(mesh,true)[0]
      expect(hit?.point.y).toBeCloseTo(root.localToWorld(new T.Vector3(x,elevations.DG+dgStairGuardHeightAt(top,x),wall.z)).y,5)
    }
  }finally{scene.dispose();vi.unstubAllGlobals()}
},60000)

import {expect,test,vi} from 'vitest'
import {boundaryDistance} from './context'
import {contextVegetation} from './contextVegetation'
import {createSurroundings} from './surroundings'
import * as THREE from 'three'
import {createLeafLobe,createHedge,createShrub} from './outdoorFoliage'
import {metricUV} from './outdoorSurfaces'

const color = ()=>new THREE.MeshStandardMaterial({color:'#546333'})
function triangles(g:THREE.BufferGeometry){return (g.index?.count??g.getAttribute('position').count)/3}
function geometryCheck(g:THREE.BufferGeometry) {
  expect([...g.getAttribute('position').array].every(Number.isFinite)).toBe(true)
  expect(g.getAttribute('color').count).toBe(g.getAttribute('position').count)
  expect([...g.getAttribute('normal').array].every(Number.isFinite)).toBe(true)
}

test('opaque broadleaf lobes are deterministic, irregular and stay inside their registered volume',()=>{
  const a=createLeafLobe(61),b=createLeafLobe(61),c=createLeafLobe(203)
  expect(a.getAttribute('position').array).toEqual(b.getAttribute('position').array)
  expect(a.getAttribute('position').array).not.toEqual(c.getAttribute('position').array)
  geometryCheck(a)
  const p=a.getAttribute('position')
  const radii=Array.from({length:p.count},(_,i)=>new THREE.Vector3().fromBufferAttribute(p,i).length())
  expect(Math.max(...radii)).toBeLessThan(1.00001)
  expect(Math.min(...radii)).toBeLessThan(.65)
  expect(Math.max(...radii)).toBeGreaterThan(.9)
  // Previous foliage used 56 lobes of 180 triangles each; stay below it.
  expect(56*triangles(a)).toBeLessThan(56*180)
  expect(a.index).toBeTruthy()
  expect(a.getAttribute('position').count).toBeLessThan(260)
})

test('hedges and shrubs remain in the exact former planning envelope, fully opaque and shadowed',()=>{
  const block={x:-.225,y:-.18,z:13.05,width:.45,height:1.45,depth:6.25}
  const mesh=createHedge(block,color(),74), shrub=createShrub({...block,width:.55,height:.7,depth:.55},color(),75)
  for(const [object,b] of [[mesh,block],[shrub,{...block,width:.55,height:.7,depth:.55}]] as const) {
    object.updateMatrixWorld(true)
    const bounds=new THREE.Box3().setFromObject(object)
    const lo=new THREE.Vector3(b.x,b.y,b.z),hi=lo.clone().add(new THREE.Vector3(b.width,b.height,b.depth))
    const limit=new THREE.Box3(lo.clone().addScalar(-1e-5),hi.clone().addScalar(1e-5))
    expect(limit.containsBox(bounds)).toBe(true)
    expect(object.material.transparent).toBe(false)
    expect(object.castShadow).toBe(true);expect(object.receiveShadow).toBe(true)
    geometryCheck(object.geometry)
  }
  const bounds=new THREE.Box3().setFromObject(mesh)
  expect(bounds.min.z).toBeCloseTo(block.z,4)
  expect(bounds.max.z).toBeCloseTo(block.z+block.depth,4)
  // A smooth imported normal must agree with triangle winding. Otherwise
  // DoubleSide flips it inward, producing a black hedge under daylight.
  const p=mesh.geometry.getAttribute('position'),n=mesh.geometry.getAttribute('normal')
  for(let i=0;i<Math.ceil(block.depth/.14)*12*6;i+=3){
    const a=new THREE.Vector3().fromBufferAttribute(p,i),b=new THREE.Vector3().fromBufferAttribute(p,i+1),c=new THREE.Vector3().fromBufferAttribute(p,i+2)
    const face=b.sub(a).cross(c.sub(a)).normalize()
    const normal=new THREE.Vector3().fromBufferAttribute(n,i)
    expect(normal.dot(face)).toBeGreaterThan(-.05)
  }
  expect(triangles(mesh.geometry)).toBeLessThan(900*block.depth+1000)
  expect(triangles(shrub.geometry)).toBeLessThan(1400)
})

test('metric neighbor UVs preserve survey vertices and add a real scale even to UV-free roofs',()=>{
  const g=new THREE.BoxGeometry(8,5,10), mesh=new THREE.Mesh(g,color());mesh.position.set(4,2.5,5)
  const original=Array.from(g.getAttribute('position').array)
  metricUV(mesh,1.3,1.3)
  expect(Array.from(g.getAttribute('position').array)).toEqual(original)
  expect(g.getAttribute('uv').count).toBe(g.getAttribute('position').count)
  expect(Math.max(...g.getAttribute('uv').array)).toBeGreaterThan(7)
  g.deleteAttribute('uv');metricUV(mesh,1.28,1.25,true)
  expect(g.getAttribute('uv').count).toBe(g.getAttribute('position').count)
})


test('actual surroundings keep aerial tree positions, terrain bounds and render budget',()=>{
  const gradient={addColorStop(){}}
  const context=new Proxy({}, {get:(_,p)=>p==='createLinearGradient'||p==='createRadialGradient'?()=>gradient:p==='createImageData'?(w:number,h:number)=>({data:new Uint8ClampedArray(w*h*4)}):p==='getImageData'?()=>({data:new Uint8ClampedArray(4)}):()=>{}})
  vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>context})})
  const env=createSurroundings()
  try {
    env.neighborhood.updateMatrixWorld(true);env.garden.updateMatrixWorld(true)
    const trees=env.neighborhood.getObjectByName('context-vegetation')!.children.filter(o=>o.userData.aerialCrown)
    expect(trees.length).toBe(contextVegetation.length)
    for(const spec of contextVegetation) {
      const model=trees.find(o=>o.userData.aerialCrown===spec.id)!
      expect(model.position.x).toBe(spec.center[0]);expect(model.position.z).toBe(spec.center[1])
    }
    let foliageTriangles=0
    env.neighborhood.traverse(o=>{if(o instanceof THREE.InstancedMesh&&o.name==='context-tree-foliage')foliageTriangles+=triangles(o.geometry)*o.count})
    expect(foliageTriangles).toBeLessThan(63*56*180)
    const shrubs=env.garden.children.filter(o=>['division-hedge','terrace-bed-shrub','boundary-shrub'].includes(o.name)) as THREE.Mesh[]
    expect(shrubs.filter(o=>o.name==='division-hedge')).toHaveLength(2)
    expect(shrubs.filter(o=>o.name==='terrace-bed-shrub')).toHaveLength(4)
    for(const o of shrubs){const p=o.geometry.getAttribute('position');for(let i=0;i<p.count;i++){
      const point=new THREE.Vector3().fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld)
      expect(Math.min(...[0,1,2,3].map(side=>boundaryDistance([point.x,point.z],side)))).toBeGreaterThan(-.021)
    }}
    const body=env.neighborhood.getObjectByName('neighbor-8-body') as THREE.Mesh
    expect((body.material as THREE.MeshStandardMaterial).map?.name).toBe('context-mineral-plaster')
    const roof=env.neighborhood.getObjectByName('neighbor-roof') as THREE.Mesh
    expect(roof.geometry.getAttribute('uv').count).toBe(roof.geometry.getAttribute('position').count)
  }finally{env.dispose();vi.unstubAllGlobals()}
},30000)

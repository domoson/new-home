import {expect,test,vi} from 'vitest'
import * as T from 'three'
import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {boundaryDistance,siteBoundary} from './context'
import {construction} from './model'
import {eastFenceStart,fenceEdge,northFenceMeshPitch,northFenceWireDiameter,northFenceHeight,northFencePostHeight} from './boundaryFence'
import {neighbor8,neighbor8GaragePoint,neighbor8RearWall} from './neighbor8'
import {createSurroundings} from './surroundings'
import SitePlan from './SitePlan'
import {applyGardenStyle} from './gardenStyle'

test('2D fence starts precisely where the eastern garage wall ends; north is labeled as existing chain-link',()=>{
 expect(eastFenceStart).toEqual(neighbor8GaragePoint(neighbor8.garage.x,neighbor8.garageFront))
 expect(boundaryDistance(eastFenceStart,1)).toBeCloseTo(0,7)
 expect(eastFenceStart[1]).toBeGreaterThan(neighbor8RearWall.end[1]+7)
 expect(fenceEdge(1)).toEqual([eastFenceStart,siteBoundary[2]])
 expect(fenceEdge(0)).toEqual([siteBoundary[0],siteBoundary[1]])
 const markup=renderToStaticMarkup(createElement(SitePlan,{dimensions:true,zoom:1,selected:'',onSelect:()=>{},onZoom:()=>{}}))
 expect(markup).toContain('Maschendrahtzaun Nord')
 expect(markup).toContain(`M${eastFenceStart} L${siteBoundary[2]}`)
 expect(markup).not.toContain(`M${siteBoundary[1]} L${siteBoundary[2]}`)
})

test('actual 3D open wire fence replaces the north pickets and east pickets only start south of garage',()=>{
 const ctx=new Proxy({}, {get:(_,key)=>key==='createLinearGradient'||key==='createRadialGradient'?()=>({addColorStop(){}}):key==='createImageData'||key==='getImageData'?(w=1,h=1)=>({data:new Uint8ClampedArray(w*h*4)}):()=>{}})
 vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>ctx})})
 const env=createSurroundings()
 try {
  const mesh=env.garden.getObjectByName('north-chain-link-fence') as T.InstancedMesh
  const generic=env.garden.getObjectByName('boundary-fence') as T.InstancedMesh
  expect(mesh).toBeInstanceOf(T.InstancedMesh);expect(mesh.castShadow&&mesh.receiveShadow).toBe(true)
  expect(mesh.userData.gardenLayer).toBe('boundary')
  const [a,b]=fenceEdge(0),len=Math.hypot(b[0]-a[0],b[1]-a[1])
  expect(northFenceMeshPitch).toBeCloseTo(.055)
  expect(mesh.count).toBeLessThan(2*(len+2)/northFenceMeshPitch+len/2+20)
  const mat=new T.Matrix4(),v=new T.Vector3(),q=new T.Quaternion(),scale=new T.Vector3()
  let wires=0,posts=0,eastPosts=0,northPostInterior=0,minEast=Infinity
  for(let i=0;i<mesh.count;i++){
    mesh.getMatrixAt(i,mat);mat.decompose(v,q,scale)
    expect(boundaryDistance([v.x,v.z],0)).toBeCloseTo(0,6)
    if(Math.abs(scale.x-northFenceWireDiameter)<1e-6)wires++
    if(Math.abs(scale.y-northFencePostHeight)<1e-6&&Math.abs(scale.x-.045)<1e-6)posts++
  }
  expect(wires).toBeGreaterThan(2*len/northFenceMeshPitch-15);expect(posts).toBeGreaterThan(5)
  const box=mesh.boundingBox!;expect(box.min.y).toBeCloseTo(construction.terrain,3);expect(box.max.y).toBeCloseTo(construction.terrain+northFencePostHeight,3)
  expect(northFenceHeight).toBeLessThan(northFencePostHeight)
  for(let i=0;i<generic.count;i++){
    generic.getMatrixAt(i,mat);v.setFromMatrixPosition(mat)
    if(Math.abs(boundaryDistance([v.x,v.z],1))<.001){eastPosts++;minEast=Math.min(minEast,v.z);expect(v.z).toBeGreaterThan(eastFenceStart[1])}
    if(Math.abs(boundaryDistance([v.x,v.z],0))<.001&&Math.hypot(v.x-a[0],v.z-a[1])>.05&&Math.hypot(v.x-b[0],v.z-b[1])>.05)northPostInterior++
  }
  expect(northPostInterior).toBe(0);expect(eastPosts).toBeGreaterThan(5);expect(minEast-eastFenceStart[1]).toBeLessThan(.10)
  applyGardenStyle(env.garden,'family');expect(mesh.visible).toBe(true)
  applyGardenStyle(env.garden,'simple');expect(mesh.visible).toBe(true)
 } finally {env.dispose();vi.unstubAllGlobals()}
},120000)

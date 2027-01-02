import {expect,test} from 'vitest'
import {createPathStoneMaterial,createPathStoneMesh,preloadPathStone} from './pathStone'
import { doubleHousePlates } from './parking'
test('stepping slabs preserve existing footprint and finished elevation with thin solid edges',async()=>{
  await preloadPathStone()
  const {material}=createPathStoneMaterial()
  expect(material.roughness).toBeGreaterThan(.9)
  for(const plate of doubleHousePlates){
    const mesh=createPathStoneMesh(plate,-.12,material),g=mesh.geometry
    g.computeBoundingBox();const b=g.boundingBox!
    expect(b.max.y).toBeCloseTo(-.12);expect(b.min.y).toBeCloseTo(-.165)
    expect(b.min.x).toBeCloseTo(Math.min(...plate.map(p=>p[0])))
    expect(b.max.x).toBeCloseTo(Math.max(...plate.map(p=>p[0])))
    expect(b.min.z).toBeCloseTo(Math.min(...plate.map(p=>p[1])))
    expect(b.max.z).toBeCloseTo(Math.max(...plate.map(p=>p[1])))
    expect(g.attributes.uv.count).toBe(g.attributes.position.count)
    g.dispose()
  }
  material.dispose()
})

import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { oakFinishPixels, solidOakTexture, layStairOak, solidOakSpan } from './interiorSurfaces'
import { flatGeometry } from './geometry'
import { stairPrism } from './winderStair'
import { stairSolids, storeyRise } from './model'
import { createIndirectLighting } from './indirectLighting'
import { timberCeilingLevels } from './interiorCeiling'

const average = (rgba: Uint8Array) => {
  const sums = [0,0,0]
  for(let i=0;i<rgba.length;i+=4)for(let k=0;k<3;k++)sums[k]+=rgba[i+k]
  return sums.map(sum=>sum/(rgba.length/4))
}

describe('Natural spruce and oak finish in the ordinary raster model',()=>{
  it('keeps oak warm but non-orange, has physically varied matte material and correct colour space',()=>{
    const floor=oakFinishPixels(384,640),rgb=average(floor.color)
    expect(rgb[0]).toBeGreaterThan(187)
    expect(rgb[0]-rgb[1]).toBeLessThan(24)
    expect(rgb[1]-rgb[2]).toBeLessThan(35)
    expect(floor.roughness.filter((_,i)=>i%4===0).every(v=>v>=159)).toBe(true)
    const maps:THREE.Texture[]=[]
    const solid=solidOakTexture(maps)
    if(!(solid instanceof THREE.DataTexture))throw Error('Expected procedural fallback in node')
    expect(solid.image.width*solid.image.height).toBeLessThan(150_000)
    expect(solid.colorSpace).toBe(THREE.SRGBColorSpace)
    expect(solid.generateMipmaps).toBe(true)
    expect(Math.abs(average(solid.image.data as Uint8Array)[0]-rgb[0])).toBeLessThan(8)
    maps.forEach(map=>map.dispose())
  }, 30_000)
  it('maps every actual winder tread and riser, including both stair runs',()=>{
    for (const id of ['EG','OG'] as const)for(const step of stairSolids(storeyRise(id),id)){
      const p=step.footprint!,prism=stairPrism(p,step.bottom,step.height),g=flatGeometry(prism.vertices,prism.indices)
      layStairOak(g,p,1)
      const uv=g.getAttribute('uv'),normals=g.getAttribute('normal'),positions=g.getAttribute('position')
      expect(uv.count).toBe(positions.count)
      expect([...uv.array].every(Number.isFinite)).toBe(true)
      // Top/bottom grain follows outer–inner axis at the true metric scale.
      const du=p.at(-1)![0]-p[0][0],dv=p.at(-1)![1]-p[0][1],length=Math.hypot(du,dv)
      let min=Infinity,max=-Infinity
      for(let i=0;i<uv.count;i++)if(Math.abs(normals.getY(i))>.7){
        min=Math.min(min,uv.getY(i));max=Math.max(max,uv.getY(i))
      }
      expect((max-min)*solidOakSpan.z).toBeGreaterThanOrEqual(length-.00001)
      g.dispose()
    }
  })
  it('uses the existing window-bounce shader volume all the way to the raised spruce board lining',()=>{
    const model=createIndirectLighting(['EG'],[]),bay=timberCeilingLevels('EG')!.bay
    expect(model.volumes.some(v=>v.id==='EG-living'&&v.max.y>=bay)).toBe(true)
    expect(model.volumes.every(v=>v.max.y<bay+.03)).toBe(true)
  })
})

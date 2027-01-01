import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { oakFinishPixels, solidOakTexture, layStairOak, solidOakSpan, stairOakFinishPixels, createStairOakMaterials, layStairHandrailOak } from './interiorSurfaces'
import { flatGeometry } from './geometry'
import { stairPrism } from './winderStair'
import { elevations, floorSlabs, stair, stairSolids, storeyRise } from './model'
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
  it('uses independent physically sized stair and end-grain maps with compatible linear relief and matte oil roughness',()=>{
    const source=solidOakTexture([])
    const data=(source.image as {data:Uint8Array,width:number,height:number})
    const pixels=stairOakFinishPixels(data.data,data.width,data.height)
    expect(pixels.width).toBe(data.width);expect(pixels.height).toBe(data.height)
    const sd=(rgba:Uint8Array)=>{
      const [m]=average(rgba)
      let sum=0;for(let i=0;i<rgba.length;i+=4)sum+=(rgba[i]-m)**2
      return Math.sqrt(sum/(rgba.length/4))
    }
    expect(sd(pixels.color)/sd(data.data)).toBeCloseTo(.72,1)
    expect(average(pixels.color)[0]).toBeCloseTo(193,0)
    expect(pixels.roughness.filter((_,i)=>i%4===0).every(v=>v>=.53*255&&v<=Math.ceil(.64*255))).toBe(true)
    expect(pixels.normal.filter((_,i)=>i%4===2).every(v=>v>240)).toBe(true)
    expect(new Set(pixels.roughness.filter((_,i)=>i%4===0)).size).toBeGreaterThan(1)
    expect(new Set(pixels.normal.filter((_,i)=>i%4===0)).size).toBeGreaterThan(1)
    const materials:THREE.Material[]=[],textures:THREE.Texture[]=[],finish=createStairOakMaterials(materials,textures)
    expect(materials).toHaveLength(2);expect(textures).toHaveLength(6)
    for(const material of finish.faces){
      expect(material.metalness).toBe(0);expect(material.roughness).toBe(1)
      expect(material.map?.colorSpace).toBe(THREE.SRGBColorSpace)
      expect(material.normalMap?.colorSpace).toBe(THREE.NoColorSpace)
      expect(material.roughnessMap?.colorSpace).toBe(THREE.NoColorSpace)
      expect(material.normalScale.x).toBeLessThan(1)
    }
    expect(finish.body.map).not.toBe(finish.end.map)
    materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());source.dispose()
  },30000)
  it('keeps collider vertices and original winding geometry exactly unchanged; UV area remains nondegenerate on every triangle',()=>{
    for(const floor of ['EG','OG'] as const)for(const step of stairSolids(storeyRise(floor),floor)){
      const footprint=step.footprint!,prism=stairPrism(footprint,step.bottom,step.height),g=flatGeometry(prism.vertices,prism.indices)
      const before=Array.from(g.getAttribute('position').array)
      layStairOak(g,footprint,Number(step.id.split('-').at(-1)),true)
      const pos=g.getAttribute('position'),uv=g.getAttribute('uv')
      expect(Array.from(pos.array)).toEqual(before)
      let count=0
      for(const group of g.groups){
        expect(group.start).toBe(count);expect(group.count%3).toBe(0)
        expect([0,1]).toContain(group.materialIndex)
        count+=group.count
      }
      expect(count).toBe(pos.count)
      expect(g.groups.some(v=>v.materialIndex===1)).toBe(true)
      const cross=new THREE.Vector3(),e1=new THREE.Vector3(),e2=new THREE.Vector3()
      for(let i=0;i<pos.count;i+=3){
        e1.set(pos.getX(i+1)-pos.getX(i),pos.getY(i+1)-pos.getY(i),pos.getZ(i+1)-pos.getZ(i))
        e2.set(pos.getX(i+2)-pos.getX(i),pos.getY(i+2)-pos.getY(i),pos.getZ(i+2)-pos.getZ(i))
        if(cross.crossVectors(e1,e2).lengthSq()<1e-12)continue
        const uvArea=(uv.getX(i+1)-uv.getX(i))*(uv.getY(i+2)-uv.getY(i))-(uv.getY(i+1)-uv.getY(i))*(uv.getX(i+2)-uv.getX(i))
        expect(Math.abs(uvArea),floor+' '+step.id+' triangle '+i/3).toBeGreaterThan(1e-9)
      }
      g.dispose()
    }
    const rail=new THREE.CylinderGeometry(.025,.025,.32,8)
    layStairHandrailOak(rail,.025,.32)
    const uv=rail.getAttribute('uv')
    const values=Array.from({length:uv.count},(_,i)=>uv.getY(i))
    expect(Math.max(...values)-Math.min(...values)).toBeCloseTo(.32/solidOakSpan.z,6)
    rail.dispose()
  })
  it('uses the existing window-bounce shader volume all the way to the raised spruce board lining',()=>{
    const model=createIndirectLighting(['EG'],[]),bay=timberCeilingLevels('EG')!.bay
    const roomVolumes=model.volumes.filter(v=>v.id!=='EG-stairs')
    expect(roomVolumes.some(v=>v.id==='EG-living')).toBe(true)
    for(const v of roomVolumes){
      expect(v.max.y,v.id).toBeGreaterThanOrEqual(bay)
      expect(v.max.y,v.id).toBeLessThan(bay+.03)
    }
    // The true stair opening continues through the upper slab to the landing.
    // A ceiling-clipped ordinary room must not force that air volume dark.
    const stairs=model.volumes.filter(v=>v.id==='EG-stairs')
    expect(stairs).toHaveLength(1)
    const x=stair.x+.5,z=stair.z+.5
    expect(floorSlabs('OG').some(s=>x>s.x&&x<s.x+s.width&&z>s.z&&z<s.z+s.depth)).toBe(false)
    const atLanding=new THREE.Vector3(x,elevations.OG,z)
    expect(model.contains(stairs[0],atLanding)).toBe(true)
    expect(roomVolumes.some(v=>model.contains(v,atLanding))).toBe(false)
    expect(stairs[0].max.y).toBeGreaterThanOrEqual(elevations.OG)
    expect(stairs[0].max.y).toBeLessThan(elevations.OG+.03)
  })
})

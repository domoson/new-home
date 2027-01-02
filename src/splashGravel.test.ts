import {expect,test,vi} from 'vitest'
import * as THREE from 'three'
import {createSplashGravelMaterial,gravelAtlasSize,gravelTileMetres} from './splashGravel'

test('warm mineral aggregate has metric detail, real normal relief and non-colour data maps',()=>{
  vi.stubGlobal('document',{createElement:()=>{
    const canvas={width:0,height:0,pixels:new Uint8ClampedArray(0) as Uint8ClampedArray,getContext:()=>({
      createImageData:(width:number,height:number)=>({data:new Uint8ClampedArray(width*height*4)}),
      putImageData:(image:{data:Uint8ClampedArray})=>{canvas.pixels=image.data},
    })}
    return canvas
  }})
  try{
    const {material,textures}=createSplashGravelMaterial()
    expect(gravelTileMetres).toBe(.64)
    const [albedo,normal,rough]=textures
    expect(material.map).toBe(albedo)
    expect(material.normalMap).toBe(normal)
    expect(material.roughnessMap).toBe(rough)
    expect(albedo.colorSpace).toBe(THREE.SRGBColorSpace)
    for(const map of [normal,rough])expect(map.colorSpace).toBe(THREE.NoColorSpace)
    for(const map of textures){
      expect(map.wrapS).toBe(THREE.RepeatWrapping)
      expect(map.wrapT).toBe(THREE.RepeatWrapping)
      expect(map.image.width).toBe(gravelAtlasSize)
    }
    const a=(albedo.image as unknown as {pixels:Uint8ClampedArray}).pixels,n=(normal.image as unknown as {pixels:Uint8ClampedArray}).pixels
    let warm=0,blue=0,red=0,varied=0,minNormalZ=255
    const shades=new Set<number>()
    for(let i=0;i<a.length;i+=4){
      if(a[i]>a[i+2])warm++
      blue+=a[i+2];red+=a[i]
      shades.add(a[i])
      if(Math.abs(n[i]-128)>12||Math.abs(n[i+1]-128)>12)varied++
      minNormalZ=Math.min(minNormalZ,n[i+2])
    }
    expect(minNormalZ).toBeGreaterThanOrEqual(128)
    expect(warm).toBeGreaterThan(.9*a.length/4)
    expect(red/blue).toBeLessThan(1.25)
    expect(shades.size).toBeGreaterThan(50)
    expect(varied).toBeGreaterThan(.25*a.length/4)
    textures.forEach(t=>t.dispose());material.dispose()
  } finally {vi.unstubAllGlobals()}
})

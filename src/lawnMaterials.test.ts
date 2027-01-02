import {describe,expect,it} from 'vitest'
import * as THREE from 'three'
import {applyLawnFinish,createLawnAtlas,createLawnTextures,lawnTileMetres,lawnTextureSize} from './lawnMaterials'

describe('metric, shaded mown turf',()=>{
  it('creates a deterministic dense atlas with separate relief and muted green pigmentation',()=>{
    const a=createLawnAtlas(),b=createLawnAtlas()
    expect(a.colors.every((v,i)=>v===b.colors[i])).toBe(true);expect(a.relief.every((v,i)=>v===b.relief[i])).toBe(true)
    let r=0,g=0,blue=0,h=0,h2=0,l=0,l2=0,hl=0,n=0,opaque=0
    for(let i=0;i<a.colors.length;i+=4){
      const R=a.colors[i],G=a.colors[i+1],B=a.colors[i+2],H=a.relief[i],L=.21*R+.72*G+.07*B
      r+=R;g+=G;blue+=B;h+=H;h2+=H*H;l+=L;l2+=L*L;hl+=H*L;n++
      opaque+=a.colors[i+3]===255?1:0
    }
    const covariance=hl/n-h*l/(n*n),stdH=Math.sqrt(h2/n-(h/n)**2),stdL=Math.sqrt(l2/n-(l/n)**2)
    expect(opaque).toBe(n)
    expect(g/r).toBeGreaterThan(1.13);expect(g/r).toBeLessThan(1.5)
    expect(g/n).toBeLessThan(130);expect(blue/r).toBeGreaterThan(.5)
    expect(stdH).toBeGreaterThan(12)
    expect(Math.abs(covariance/(stdH*stdL))).toBeLessThan(.95)
  })
  it('uses stable repeating metric maps and mipmaps, no new geometry or shadow pass',()=>{
    const base=createLawnTextures('summer-lawn'), family=createLawnTextures('family-garden-turf',true)
    const m=new THREE.MeshStandardMaterial({color:'#fff'})
    applyLawnFinish(m,base)
    expect(m.map).toBe(base.map);expect(m.bumpMap).toBe(base.bumpMap);expect(m.bumpScale).toBeLessThan(.02)
    expect(m.map?.repeat.x).toBeCloseTo(1/lawnTileMetres);expect(family.map.repeat.x).toBe(1)
    expect(base.map.image.data).toBe(family.map.image.data)
    expect(base.map.source).toBe(family.map.source);expect(base.bumpMap.source).toBe(family.bumpMap.source)
    for(const map of [base.map,base.bumpMap,family.map,family.bumpMap]){
      expect(map.image.width).toBe(lawnTextureSize);expect(map.wrapS).toBe(THREE.RepeatWrapping)
      expect(map.generateMipmaps).toBe(true);expect(map.minFilter).toBe(THREE.LinearMipmapLinearFilter)
    }
    expect(base.map.colorSpace).toBe(THREE.SRGBColorSpace);expect(base.bumpMap.colorSpace).toBe(THREE.NoColorSpace)
    for(const map of [base.map,base.bumpMap,family.map,family.bumpMap])map.dispose()
    m.dispose()
  })
})

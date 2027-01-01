import {expect,test,vi} from 'vitest'
import * as T from 'three'
import {meanTexturePixels,measuredTextureAlbedo,materialReflectance} from './textureAlbedo'
import type {XYZ} from './probes'

const texture=(bytes:number[],colorSpace:T.ColorSpace=T.SRGBColorSpace)=>{const t=new T.DataTexture(new Uint8Array(bytes),bytes.length/4,1,T.RGBAFormat);t.colorSpace=colorSpace;t.needsUpdate=true;return t}
test('measured reflectance averages decoded linear texels, not average sRGB code',()=>{
 const pixels=new Uint8Array([0,0,0,255,255,255,255,255]);expect(meanTexturePixels(pixels,2,1,true)).toEqual([.5,.5,.5]);expect(meanTexturePixels(new Uint8Array(4),1,1,true)).toBeUndefined()
 expect(meanTexturePixels(new Uint8Array([128,64,32,255]),1,1,false)).toEqual([128/255,64/255,32/255])
 const mean=meanTexturePixels(new Uint8Array([128,64,32,255]),1,1,true)!;expect(mean[0]).toBeCloseTo(.21586,4);expect(mean[1]).toBeCloseTo(.051269,4);expect(mean[2]).toBeCloseTo(.01444,4)
})
test('material tint multiplies the measured map exactly once; legacy floor grade is only fallback',()=>{
 const map=texture([128,128,128,255]),m=new T.MeshStandardMaterial({map,color:new T.Color(.5,.7,.9)})
 m.userData.giOakFloorAlbedo=[.60,.46,.32]
 const actual=materialReflectance(m,'EG-slab',true),legacy=materialReflectance(m,'EG-slab',false)
 for(let k=0;k<3;k++)expect(actual[k]).toBeCloseTo(.21586*[.5,.7,.9][k],4)
 expect(legacy[0]).toBeCloseTo(.30);expect(legacy[1]).toBeCloseTo(.322);expect(legacy[2]).toBeCloseTo(.288)
 map.colorSpace=T.NoColorSpace;expect(materialReflectance(m,'EG-slab')).toEqual(legacy)
 map.dispose();m.dispose()
})
test('source/version cache handles same map finish updates, clones and unreadable values',()=>{
 const map=texture([60,80,100,255]),first=measuredTextureAlbedo(map)!
 expect(measuredTextureAlbedo(map)).toBe(first);const clone=map.clone();expect(measuredTextureAlbedo(clone)).toEqual(first)
 ;(map.image.data as Uint8Array).set([200,180,160,255]);map.needsUpdate=true
 const next=measuredTextureAlbedo(map)!;expect(next[0]).toBeGreaterThan(first[0]);expect(measuredTextureAlbedo(clone)).toEqual(next)
 map.colorSpace=T.NoColorSpace;expect(measuredTextureAlbedo(map)).toBeUndefined();map.dispose();clone.dispose()
})
const luminance=(rgb:number[])=>rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722
const decode=(b:number)=>(b/255)**2*4

test.each(['','sitznische2'])('actual house bounce audit: same geometry, source linear means, identical night %s',async variant=>{
 vi.stubGlobal('location',{search:variant?'?variante='+variant:''});vi.resetModules()
 const ctx=new Proxy({}, {get:(_,key)=>key==='createLinearGradient'||key==='createRadialGradient'?()=>({addColorStop(){}}):key==='createImageData'||key==='getImageData'?(w=1,h=1)=>({data:new Uint8ClampedArray(w*h*4)}):()=>{}})
 vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>ctx})})
 try{
  const {initialSettings:s,sunPosition}=await import('../context'),{makeFloor,floorIds}=await import('../model'),{buildScene}=await import('../scene'),{buildGiLayout,collectOccluders,fixtureState,activeGiApertures,movingGeometry}=await import('./realtime'),{createProbeSolver}=await import('./probes')
  const model=buildScene('EG',true,true,true,false,true,{}, {east:s.windows,bathPlan:s.bathPlan,galleryPlan:s.galleryPlan},'shell',s.entryRecess)
  // CPU Node cannot decode the bundled JPEGs. Use one-texel *linear means*
  // independently measured from those actual assets in this transport-only
  // audit. Geometry and positions are still the real model. The real browser
  // comparison reads the original photo pixels and never replaces an image.
  const mapOf=(rgb:XYZ,name:string)=>{const tex=texture([...rgb.map(v=>Math.round(v*255)),255],T.LinearSRGBColorSpace);tex.name=name;return tex}
  const floorPhoto=mapOf([.422,.303,.174],'oak-floor-color actual mean'),beamPhoto=mapOf([.605,.499,.348],'spruce-beam-color actual mean'),liningPhoto=mapOf([.622,.525,.366],'spruce-lining-color actual mean')
  try{
   model.setInteriorCeiling(s.interiorCeiling,s.interiorCeilingOG);model.group.updateMatrixWorld(true)
   const floor=model.group.getObjectByName('EG-slab') as T.Mesh;const floorMat=(floor.material as T.MeshStandardMaterial[])[2];floorMat.map=floorPhoto
   model.group.traverse(o=>{if(o instanceof T.Mesh&&o.material instanceof T.MeshStandardMaterial){if(o.name.includes('-exposed-joist'))o.material.map=beamPhoto;else if(o.name.includes('-exposed-bay-lining'))o.material.map=liningPhoto}})
   const floors=floorIds.map(id=>makeFloor(id,'east',s.windows,s.entryRecess,s.bathPlan,s.galleryPlan)),layout=buildGiLayout(model,s,floors,true,true),legacy=collectOccluders(model,layout,false),measured=collectOccluders(model,layout,true)
   expect(legacy.positions).toEqual(measured.positions);expect(legacy.albedo.length).toBe(measured.albedo.length)
   expect(legacy.albedo.some((v,i)=>Math.abs(v-measured.albedo[i])>.03)).toBe(true)
   const solvers=[createProbeSolver(layout.grid,legacy),createProbeSolver(layout.grid,measured)]
   try{
    const living=layout.domains[0].regions.get('EG-living')!,ids=Array.from(layout.grid.labels).flatMap((label,i)=>label===living?[i]:[])
    expect(ids.length).toBeGreaterThan(10)
    for(const scenario of [{hour:11.25,lampMode:'off' as const},{hour:23,lampMode:'auto' as const}]){
      const solar=sunPosition(scenario.hour,'spring'),up=Math.sin(solar.altitude),daylight=T.MathUtils.smoothstep(up,-.08,.35),sunStrength=up>0?3.7*Math.min(1,up*3):0
      const sunDir:XYZ=[-Math.sin(solar.azimuth)*Math.cos(solar.altitude),up,Math.cos(solar.azimuth)*Math.cos(solar.altitude)]
      const settings={...s,...scenario,season:'spring' as const},lamps=fixtureState(model,settings,solar.altitude,layout.domains).lamps
      const state={daylight,sunDir,sunStrength,apertures:activeGiApertures(model,layout),lamps,shades:{}}
      const a=solvers[0].solve({...state,dynamic:movingGeometry(model,false)}),b=solvers[1].solve({...state,dynamic:movingGeometry(model,true)})
      const relative=ids.map(i=>{const before=luminance(Array.from(a.energy.slice(i*4,i*4+3),decode)),after=luminance(Array.from(b.energy.slice(i*4,i*4+3),decode));return (after-before)/Math.max(.001,before)})
      relative.sort((x,y)=>x-y);console.info('albedo audit',variant||'E3.1',scenario.hour,{probes:ids.length,mean:relative.reduce((x,y)=>x+y,0)/relative.length,p05:relative[Math.floor(.05*relative.length)],p95:relative[Math.floor(.95*relative.length)],changed:relative.filter(x=>Math.abs(x)>.01).length})
      if(scenario.hour===23){expect(a.energy).toEqual(b.energy);expect(a.direction).toEqual(b.direction);expect(a.roomMean).toEqual(b.roomMean);expect(a.lampDirect).toEqual(b.lampDirect)}
      else{expect(relative.some(x=>Math.abs(x)>.005)).toBe(true);expect(a.lampDirect).toEqual(b.lampDirect)}
    }
   }finally{solvers.forEach(s=>s.dispose())}
  }finally{model.dispose();floorPhoto.dispose();beamPhoto.dispose();liningPhoto.dispose()}
 }finally{vi.unstubAllGlobals()}
},120000)

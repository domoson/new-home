import { expect,test } from 'vitest'
import { Box3, DirectionalLight, Vector3 } from 'three'
import type { Mesh, InstancedMesh, MeshStandardMaterial } from 'three'
import { fitSiteSunShadow,siteShadowReceivers,siteShadowCasterBounds } from './sunShadow'
import { solarVector } from './daySky'
import { partner, studySun, sunPosition } from './context'
import { construction, house, housePlacement, roofInnerElevation } from './model'
import { siteBoundary } from './siteSurvey'
import { designFamilyGarden } from './familyGarden'
import type { SceneSettings } from './context'

function siteFits(point:Vector3,sun:DirectionalLight){
  const n=point.clone().project(sun.shadow.camera)
  return Math.abs(n.x)<1&&Math.abs(n.y)<1&&n.z>-1&&n.z<1
}
function oldSun(direction:Vector3,west:boolean){
  const e=housePlacement,ends=[new Vector3(e.x,0,e.z),new Vector3(e.x+house.width,roofInnerElevation(house.depth/2),e.z+house.depth)]
  if(west)ends.push(new Vector3(0,0,e.z+partner.z),new Vector3(-house.width,roofInnerElevation(house.depth/2),e.z+partner.z+house.depth))
  const bounds=new Box3().setFromPoints(ends),center=bounds.getCenter(new Vector3()),span=Math.max(12,bounds.getSize(new Vector3()).length()*.65)
  const sun=new DirectionalLight(),c=sun.shadow.camera
  c.left=-span;c.right=span;c.top=span;c.bottom=-span;c.near=8;c.far=75;c.updateProjectionMatrix()
  sun.target.position.copy(center);sun.position.copy(center).addScaledVector(direction,40)
  sun.target.updateMatrixWorld(true);sun.updateMatrixWorld(true);sun.shadow.updateMatrices(sun)
  return sun
}
const plan=designFamilyGarden()
const lawn=plan.lawn!
const groundPoints=[
 ...siteBoundary.map(([x,z])=>new Vector3(x,construction.terrain,z)),
 ...plan.beds.flatMap(b=>b.points.map(([x,z])=>new Vector3(x,construction.terrain+.007,z))),
 ...[lawn.x,lawn.x+lawn.width].flatMap(x=>[lawn.z,lawn.z+lawn.depth].map(z=>new Vector3(x,construction.terrain+.002,z))),
 ...plan.screens.flatMap(b=>b.points.map(([x,z])=>new Vector3(x,construction.terrain+b.height,z))),
]
test('old indoor GI shadow camera clips the real south bed/lawn; measured site fit contains them',()=>{
 const direction=solarVector(sunPosition(studySun.hour,studySun.season))
 const sun=new DirectionalLight()
 fitSiteSunShadow(sun,direction)
 for(const p of groundPoints)expect(siteFits(p,sun)).toBe(true)
 const old=oldSun(direction,false)
 expect(groundPoints.some(p=>!siteFits(p,old))).toBe(true)
 expect(groundPoints.some(p=>siteFits(p,old))).toBe(true)
 const points=plan.beds.filter(b=>b.kind==='south').flatMap(b=>b.points.map(([x,z])=>new Vector3(x,construction.terrain+.007,z)))
 expect(points.length).toBeGreaterThan(0)
 // The same old frustum also left real south planting uncovered at some
 // daytime solar angles, irrespective of how much light the material takes.
 let clipped=0
 for(let h=6;h<20;h+=.25){
   const solar=sunPosition(h,'summer')
   if(solar.altitude<=0)continue
   const dir=solarVector(solar)
   for(const p of points)if(!siteFits(p,oldSun(dir,false)))clipped++
 }
 expect(clipped).toBeGreaterThan(0)
 console.log('study map sizes', [old.shadow.camera.right-old.shadow.camera.left,old.shadow.camera.top-old.shadow.camera.bottom], '=>',[sun.shadow.camera.right-sun.shadow.camera.left,sun.shadow.camera.top-sun.shadow.camera.bottom], 'south bed summer clippings',clipped)
})
test('all positive-sun quarter-hours keep house, garden, fence and possible long-shadow casters in the same frustum',()=>{
 const sun=new DirectionalLight(),receivers=[...siteShadowReceivers(),...groundPoints]
 const seasons:SceneSettings['season'][]=['march','spring','summer','winter']
 let count=0,maxWidth=0,maxHeight=0,maxDepth=0,low=0
 for(const season of seasons)for(let h=0;h<24;h+=.25){
   const solar=sunPosition(h,season)
   if(solar.altitude<=0)continue
   const d=solarVector(solar)
   fitSiteSunShadow(sun,d)
   count++
   const c=sun.shadow.camera
   maxWidth=Math.max(maxWidth,c.right-c.left);maxHeight=Math.max(maxHeight,c.top-c.bottom);maxDepth=Math.max(maxDepth,c.far-c.near)
   for(const p of receivers)expect(siteFits(p,sun)).toBe(true)
   // At sunrise/evening, a roof/tree on the adjacent street may cast
   // along a long slanted ray into the garden. Clip neither the receiver
   // nor upstream casters within the actual modeled neighborhood.
   if(solar.altitude<.15){
     low++
     for(const p of groundPoints)for(const dist of [15,30,50,70]){
       const caster=p.clone().addScaledVector(d,dist)
       if(siteShadowCasterBounds.containsPoint(caster))
         expect(siteFits(caster,sun)).toBe(true)
     }
   }
 }
 expect(count).toBeGreaterThan(120)
 expect(low).toBeGreaterThan(0)
 expect(maxWidth).toBeLessThanOrEqual(42)
 expect(maxHeight).toBeLessThan(42)
 console.log('survey fit daylight positions',count,'low-angle',low,'max spans',maxWidth,maxHeight,'max depth',maxDepth)
})

test('actual south planting soil, grass and boundary fence receive shadows and enter the fitted camera',async()=>{
 const {vi}=await import('vitest'),T=await import('three')
 const {createSurroundings}=await import('./surroundings')
 const context=new Proxy({}, {get:(_,key)=>key==='createLinearGradient'||key==='createRadialGradient'?()=>({addColorStop(){}}):key==='createImageData'||key==='getImageData'?(w=1,h=1)=>({data:new Uint8ClampedArray(w*h*4)}):()=>{}})
 vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>context})})
 const env=createSurroundings()
 try {
   env.garden.updateMatrixWorld(true)
   env.neighborhood.updateMatrixWorld(true)
   const contextBounds=new T.Box3()
   env.neighborhood.traverse(o=>{if(o instanceof T.Mesh&&o.castShadow)contextBounds.union(new T.Box3().setFromObject(o))})
   // All real neighboring shadow casters fit the conservative depth envelope.
   // Roads/ground only receive light and must not inflate the depth range.
   expect(siteShadowCasterBounds.containsBox(contextBounds)).toBe(true)
   const turf=env.garden.getObjectByName('family-garden-turf') as Mesh
   const soil=env.garden.getObjectByName('family-garden-bed-south-perennials') as Mesh
   const fence=env.garden.getObjectByName('boundary-fence') as InstancedMesh
   for(const o of [turf,soil,fence]){
     expect(o).toBeDefined();expect(o.receiveShadow).toBe(true)
     expect((o.material as MeshStandardMaterial).transparent).toBe(false)
   }
   expect(fence.castShadow).toBe(true)
   const direction=solarVector(sunPosition(studySun.hour,studySun.season)),sun=new DirectionalLight(),old=oldSun(direction,false)
   fitSiteSunShadow(sun,direction)
   const p=new Vector3()
   let clippedSoil=0,clippedTurf=0,clippedFence=0
   for(const mesh of [turf,soil]){
     const pos=mesh.geometry.attributes.position
     for(let i=0;i<pos.count;i++){
       p.fromBufferAttribute(pos,i).applyMatrix4(mesh.matrixWorld)
       expect(siteFits(p,sun)).toBe(true)
       if(!siteFits(p,old)){if(mesh===soil)clippedSoil++;else clippedTurf++}
     }
   }
   const transform=new T.Matrix4()
   for(let i=0;i<fence.count;i++){
     fence.getMatrixAt(i,transform)
     for(const y of [-.5,.5]){
       p.set(0,y,0).applyMatrix4(transform).applyMatrix4(fence.matrixWorld)
       expect(siteFits(p,sun)).toBe(true)
       if(!siteFits(p,old))clippedFence++
     }
   }
   expect(clippedSoil+clippedTurf+clippedFence).toBeGreaterThan(0)
   console.log('actual mesh vertices outside old camera:',{clippedSoil,clippedTurf,clippedFence},'context bounds',contextBounds.min.toArray(),contextBounds.max.toArray())
 }finally{env.dispose();vi.unstubAllGlobals()}
},30_000)

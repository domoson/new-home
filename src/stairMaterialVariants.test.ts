import {expect, test, vi} from 'vitest'
import * as T from 'three'
test('metric oak mapping covers all five actual layout variants',async()=>{
try{
for(const variant of ['', 'sitznische','sitznische2','architekt','architekt2']){
 vi.resetModules();vi.stubGlobal('location',{search:'?variante='+variant})
 const {stairSolids,storeyRise}=await import('./model')
 const {stairPrism}=await import('./winderStair')
 const {flatGeometry}=await import('./geometry')
 const {layStairOak}=await import('./interiorSurfaces')
 let steps=0
 for(const floor of ['EG','OG'] as const)for(const step of stairSolids(storeyRise(floor),floor)){
  steps++
  const prism=stairPrism(step.footprint!,step.bottom,step.height),g=flatGeometry(prism.vertices,prism.indices)
  layStairOak(g,step.footprint!,0,true)
  const pos=g.getAttribute('position'),uv=g.getAttribute('uv')
  expect(g.groups.reduce((acc,v)=>acc+v.count,0)).toBe(pos.count)
  for(let i=0;i<pos.count;i+=3){
   const a=new T.Vector3().fromBufferAttribute(pos,i),b=new T.Vector3().fromBufferAttribute(pos,i+1).sub(a),c=new T.Vector3().fromBufferAttribute(pos,i+2).sub(a)
   if(b.cross(c).lengthSq()<1e-12)continue
   const area=(uv.getX(i+1)-uv.getX(i))*(uv.getY(i+2)-uv.getY(i))-(uv.getY(i+1)-uv.getY(i))*(uv.getX(i+2)-uv.getX(i))
   expect(Math.abs(area),variant+' '+floor+' '+step.id+' triangle '+i/3).toBeGreaterThan(1e-9)
  }
  g.dispose()
 }
 console.log(variant||'standard',steps,'treads checked')
}
}finally{vi.unstubAllGlobals()}
},60000)

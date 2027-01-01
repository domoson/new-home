import { expect } from 'vitest'
import * as THREE from 'three'
import { createFixtureModels } from './fixtureModels'
import { floorSlabs, housePlacement, makeFloor, roofInnerElevation, roofWindowsFor } from './model'
import type { Floor, Rect } from './model'
import { photoRig } from './photoScene'
import type { BathPlan } from './familyWindows'

const supportedIds: Record<string,string> = {
  'DG-north-desk':'child1-desk','DG-south-desk':'child2-desk',
  'DG-north-bed':'child1-nightstand','DG-south-bed':'child2-nightstand',
  'OG-study':'study-desk','OG-bed-n':'nightstand-n','OG-bed-s':'nightstand-s',
}
const inRect=(p:Rect,x:number,z:number)=>x>=p.x-1e-6&&x<=p.x+p.width+1e-6&&z>=p.z-1e-6&&z<=p.z+p.depth+1e-6

export function checkDgFixtureSupport(bathPlan?:BathPlan) {
  const plan=makeFloor('DG','east',{},true,bathPlan)
  const windows=roofWindowsFor(bathPlan)
  const lamps = createFixtureModels(['DG'],true,0,0,{plans:[plan]})
  const unfurnished=createFixtureModels(['DG'],false,0,0,{plans:[plan]})
  try {
    for(const result of [lamps,unfurnished]) {
      const ceiling=result.models.filter(m=>m.spec.type==='pendant'||m.spec.type==='flush')
      expect(ceiling.map(m=>m.spec.id)).toEqual(['DG-north','DG-south','DG-hall'])
      result.group.updateMatrixWorld(true)
      for(const {spec,fixture} of result.models) {
        const roofClearance:number[]=[]
        fixture.traverse(o=>{
          if(!(o instanceof THREE.Mesh))return
          const v=o.geometry.getAttribute('position')
          for(let i=0;i<v.count;i++) {
            const point=new THREE.Vector3().fromBufferAttribute(v,i).applyMatrix4(o.matrixWorld)
            const h=roofInnerElevation(point.z)-point.y
            roofClearance.push(h)
            expect(h,spec.id+' / intersects roof').toBeGreaterThanOrEqual(-1e-5)
          }
        })
        if(ceiling.some(m=>m.spec.id===spec.id)) {
          const mount=fixture.getObjectByName(spec.id+'-ceiling-mount') as THREE.Mesh
          expect(mount).toBeInstanceOf(THREE.Mesh)
          const mountPoints=mount.geometry.getAttribute('position')
          let touches=0
          for(let i=0;i<mountPoints.count;i++) {
            const p=new THREE.Vector3().fromBufferAttribute(mountPoints,i).applyMatrix4(mount.matrixWorld)
            if(Math.abs(roofInnerElevation(p.z)-p.y)<1e-5) touches++
            expect(windows.some(w=>inRect(w,p.x,p.z)),spec.id+' / skylight').toBe(false)
            expect(floorSlabs('DG').some(s=>inRect(s,p.x,p.z)),spec.id+' / stair void').toBe(true)
          }
          expect(touches,spec.id+' / roof contact').toBeGreaterThan(10)
          expect(Math.min(...roofClearance)).toBeCloseTo(0,5)
          const min=new THREE.Box3().setFromObject(fixture).min.y
          expect(min-plan.elevation,spec.id).toBeGreaterThan(2.10-1e-5)
        } else if(spec.wallX!==undefined) {
          const wallMount=fixture.getObjectByName(spec.id+'-wall-mount') as THREE.Mesh
          expect(wallMount,spec.id).toBeInstanceOf(THREE.Mesh)
          const mountBounds=new THREE.Box3().setFromObject(wallMount)
          expect(Math.min(Math.abs(mountBounds.min.x-spec.wallX),Math.abs(mountBounds.max.x-spec.wallX)),spec.id+' / wall contact').toBeLessThan(1e-5)
          expect(plan.walls.some(w=>(Math.abs(w.x-spec.wallX!)<.002||Math.abs(w.x+w.width-spec.wallX!)<.002)&&spec.position[2]>w.z+.05&&spec.position[2]<w.z+w.depth-.05),spec.id+' / real wall').toBe(true)
        } else {
          const support=plan.furniture.find(f=>f.id===supportedIds[spec.id])!
          expect(support,spec.id).toBeDefined()
          const [x,,z]=spec.position
          expect(inRect(support,x,z),spec.id).toBe(true)
          const base=plan.elevation+(support.bottom??0)+support.height
          expect(spec.baseY,spec.id).toBeCloseTo(base,6)
          expect(new THREE.Box3().setFromObject(fixture).min.y,spec.id).toBeCloseTo(base,6)
        }
      }
    }
    const cutaway=createFixtureModels(['DG'],true,0,0,{plans:[plan],ceilingVisible:false})
    try {expect(cutaway.models.every(m=>m.spec.baseY!==undefined||m.spec.wallX!==undefined)).toBe(true);expect(cutaway.models.length).toBeGreaterThan(0)}finally{cutaway.dispose()}
    const photo=photoRig('DG',true,{plans:[plan]})
    try {
      expect(photo.lamps.map(m=>m.spec.id)).toEqual(lamps.models.map(m=>m.spec.id))
      for(const {spec,position} of lamps.models){
        const p=photo.lamps.find(m=>m.spec.id===spec.id)!.position
        expect(p.clone().sub(position).distanceTo(new THREE.Vector3(housePlacement.x,0,housePlacement.z))).toBeLessThan(1e-8)
      }
    }finally{photo.dispose()}
  } finally { lamps.dispose();unfurnished.dispose() }
}

export function checkFurnitureLightSupport(plans:Floor[]) {
  const fixtures=createFixtureModels(null,true,0,0,{plans})
  try{
    const found=(id:string)=>fixtures.models.find(m=>m.spec.id===id)!
    fixtures.setCeiling('beams','plaster')
    // A flat ceiling fixture also needs a real slab above, not a stair void.
    for(const {spec,fixture} of fixtures.models.filter(m=>['EG','OG'].includes(m.spec.floor)&&['flush','pendant','linear-pendant','linear'].includes(m.spec.type))){
      const slabs=floorSlabs(spec.floor==='EG'?'OG':'DG')
      for(const mount of fixture.children.filter(child=>child.name===spec.id+'-ceiling-mount')){
        const box=new THREE.Box3().setFromObject(mount)
        for(const x of [box.min.x,box.max.x])for(const z of [box.min.z,box.max.z])
          expect(slabs.some(s=>inRect(s,x,z)),spec.id+' / ceiling slab').toBe(true)
      }
    }

    for(const [id,supportId] of Object.entries(supportedIds)) {
      const floor=plans.find(f=>f.id===id.split('-')[0])
      const support=floor?.furniture.find(f=>f.id===supportId)
      const model=found(id)
      if(!support){expect(model,id).toBeUndefined();continue}
      expect(model,id).toBeDefined()
      expect(inRect(support,model.spec.position[0],model.spec.position[2]),id).toBe(true)
      expect(model.spec.baseY).toBeCloseTo(floor!.elevation+(support.bottom??0)+support.height,6)
    }
    for (const [id,supportId] of [['EG-coffee-niche','string-pocket-coffee'],['EG-coat-bench','entry-overhead']]) {
      const model=found(id),support=plans.find(p=>p.id==='EG')!.furniture.find(f=>f.id===supportId)
      if(!support){expect(model,id).toBeUndefined();continue}
      expect(model,id).toBeDefined()
      const box=new THREE.Box3().setFromObject(model.fixture)
      expect(box.max.y,id).toBeCloseTo(support.bottom!,5)
      expect(inRect(support,box.min.x,box.min.z),id).toBe(true)
      expect(inRect(support,box.max.x,box.max.z),id).toBe(true)
    }
  }finally{fixtures.dispose()}
}

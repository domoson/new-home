import {expect,test} from 'vitest'
import * as T from 'three'
import {classic500,goalOutside} from './footballGoal'
import {createFootballGoal} from './footballGoalMesh'
import {designFamilyGarden,gardenFootprintInside,gardenPolygonDistance,plantFootprint} from './familyGarden'
import {gardenObstacles} from './gardenAreas'
import {siteHouseEnvelope,siteParcels} from './context'
import {rectCorners} from './parking'
import {construction} from './model'
test('the actual purchased goal fits on the south play-lawn edge, facing north across open lawn, away from the house/terrace',()=>{
  const plan=designFamilyGarden(),goal=plan.footballGoal!,lawn=plan.lawn!,p=rectCorners(goal.rect)
  expect(goal).toBeDefined();expect(goal.faces).toBe('north')
  expect(classic500).toEqual({id:'8916938',clearWidth:1.8,clearHeight:1.2,clearDepth:.9,tubeDiameter:.038})
  expect(gardenFootprintInside(p,rectCorners(lawn),.20)).toBe(true)
  expect(gardenFootprintInside(p,siteParcels.east,.12)).toBe(true)
  expect(goal.rect.z-lawn.z).toBeGreaterThan(4)
  for(const obstacle of [...gardenObstacles,rectCorners(siteHouseEnvelope()), ...plan.beds.map(b=>b.points),...plan.elements.map(e=>rectCorners(e.rect)),...plan.plants.map(p=>rectCorners(plantFootprint(p))),...plan.screens.map(s=>s.points)])
    expect(gardenPolygonDistance(p,obstacle)).toBeGreaterThan(.04)
  expect(goal.rect.z+goal.rect.depth).toBeCloseTo(lawn.z+lawn.depth-.22)
  expect(goal.rect.width).toBeCloseTo(goalOutside.width)
  expect(goal.rect.depth).toBeCloseTo(goalOutside.depth)
  // 45.96m² lawn remains the same; goal is movable and not a paved footprint.
  expect(plan.lawnArea).toBeCloseTo(45.9612657821666,5)
})
test('real round tube body and open polyester net match size and preserve transparency at mobile-friendly complexity',()=>{
  const p=designFamilyGarden().footballGoal!,materials:T.Material[]=[]
  const goal=createFootballGoal(p,construction.terrain,color=>{const m=new T.MeshStandardMaterial({color});materials.push(m);return m})
  goal.updateMatrixWorld(true)
  const bounds=new T.Box3().setFromObject(goal),size=bounds.getSize(new T.Vector3())
  expect(size.x).toBeCloseTo(goalOutside.width,2);expect(size.y).toBeCloseTo(goalOutside.height,2);expect(size.z).toBeCloseTo(goalOutside.depth,2)
  expect(bounds.min.y).toBeCloseTo(construction.terrain,2)
  expect(goal.userData.productId).toBe('8916938')
  expect(goal.children).toHaveLength(3)
  let triangles=0
  for(const child of goal.children){const m=child as T.Mesh;triangles+=(m.geometry.index?.count??m.geometry.attributes.position.count)/3;expect(m.userData.rasterFixture).toBe(true)}
  expect(triangles).toBeLessThan(8000)
  const net=goal.getObjectByName('classic-500-open-polyester-net')!
  // Most rays through the mouth pass entirely through the actual meshes:
  // neither a solid front sheet nor alpha-painted impostor fills the opening.
  let blocked=0
  for(let i=0;i<32;i++)for(let j=0;j<20;j++){
    const origin=new T.Vector3(p.rect.x+.07+(i+.5)*(p.rect.width-.14)/32,construction.terrain+.05+(j+.5)*1.1/20,p.rect.z-.2)
    if(new T.Raycaster(origin,new T.Vector3(0,0,1),0,1.3).intersectObject(net,true).length)blocked++
  }
  expect(blocked).toBeLessThan(180)
  expect(blocked).toBeGreaterThan(5)
  goal.traverse(o=>{if(o instanceof T.Mesh)o.geometry.dispose()});materials.forEach(m=>m.dispose())
})

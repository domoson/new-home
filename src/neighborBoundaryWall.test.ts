import {expect,test,vi} from 'vitest'
import * as THREE from 'three'
import {boundaryDistance} from './context'
import {construction} from './model'
import {neighbor8,neighbor8GaragePoint,neighbor8RearWall,neighbor8RearWallPoint} from './neighbor8'
import {neighborItems,siteItems} from './sitePlanModel'
import {createSurroundings} from './surroundings'

test('existing rear masonry follows the eastern parcel boundary only on the neighbor side; plan is explicitly estimated',()=>{
  const wall=neighbor8RearWall
  expect(wall.length).toBeGreaterThan(4.0);expect(wall.length).toBeLessThan(4.4)
  expect(wall.height+wall.copingHeight).toBeCloseTo(1.565)
  expect(wall.end).toEqual(neighbor8GaragePoint(neighbor8.garage.x,neighbor8.garage.z))
  const item=neighborItems.find(i=>i.id==='neighbor-annex-8-boundary-wall')!
  expect(item).toBeDefined();expect(item.details).toContain('Foto-Schätzung');expect(item.details).toContain('nicht vermessen')
  expect(item.width).toBeCloseTo(wall.thickness,8);expect(item.depth).toBeCloseTo(wall.length,8)
  expect(siteItems.some(i=>i.id===item.id)).toBe(false)
  for(const z of [0,wall.length/2,wall.length])for(const x of [-wall.copingOverhang,wall.thickness+wall.copingOverhang])
    expect(boundaryDistance(neighbor8RearWallPoint(x,z),1)).toBeLessThanOrEqual(-.01999)
})
test('actual neighborhood contains a solid aged block wall with corrugated tile coping and no fictitious double fence',()=>{
  const ctx=new Proxy({}, {get:(_,key)=>key==='createLinearGradient'||key==='createRadialGradient'?()=>({addColorStop(){}}):key==='createImageData'||key==='getImageData'?(w=1,h=1)=>({data:new Uint8ClampedArray(w*h*4)}):()=>{}})
  vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>ctx})})
  const env=createSurroundings()
  const spec=neighbor8RearWall
  try{
    env.neighborhood.updateMatrixWorld(true);env.garden.updateMatrixWorld(true)
    const wall=env.neighborhood.getObjectByName('neighbor-8-rear-boundary-wall')!
    expect(wall).toBeDefined();expect(wall.userData.estimated).toBe(true)
    expect(wall.children).toHaveLength(3)
    const [core,masonry,coping]=wall.children as THREE.Mesh[]
    expect(core.userData.mirrorOccluder).toBe(true)
    expect(wall.children.every(o=>o.castShadow&&o.receiveShadow)).toBe(true)
    expect(masonry.geometry.getAttribute('color').count).toBe(masonry.geometry.getAttribute('position').count)
    const cp=coping.geometry.getAttribute('position')
    coping.geometry.computeBoundingBox()
    expect(coping.geometry.boundingBox!.max.y-coping.geometry.boundingBox!.min.y).toBeGreaterThan(.05)
    expect(cp.count).toBeGreaterThan(1000)
    // All block faces, all end faces and even tile overhang physically stay
    // inside the neighboring portion; no overlap of our lot behind the garage.
    const v=new THREE.Vector3()
    for(const mesh of [core,masonry,coping]) {
      const p=mesh.geometry.getAttribute('position')
      for(let i=0;i<p.count;i++){
        v.fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld)
        expect(boundaryDistance([v.x,v.z],1)).toBeLessThan(-.019)
      }
    }
    const bounds=new THREE.Box3().setFromObject(wall)
    expect(bounds.min.y).toBeCloseTo(construction.terrain,5)
    expect(bounds.max.y-construction.terrain).toBeCloseTo(1.562,2)
    const [x,z]=neighbor8RearWallPoint(spec.thickness*.5,spec.length*.5)
    const direction=new THREE.Vector3(spec.intoNeighbor[0],0,spec.intoNeighbor[1])
    const eye=new THREE.Vector3(x,construction.terrain+.85,z).addScaledVector(direction,-1.2)
    expect(new THREE.Raycaster(eye,direction,0,2).intersectObject(wall,true).length).toBeGreaterThan(0)
    expect(env.colliders.some(c=>Math.abs(c.position.x-x)<1e-6&&Math.abs(c.position.z-z)<1e-6&&Math.abs(c.size.z-spec.length)<1e-6)).toBe(true)
    const fence=env.garden.getObjectByName('boundary-fence') as THREE.InstancedMesh
    const matrix=new THREE.Matrix4()
    for(let i=0;i<fence.count;i++){
      fence.getMatrixAt(i,matrix);v.setFromMatrixPosition(matrix)
      if(Math.abs(boundaryDistance([v.x,v.z],1))<.001&&v.z>=spec.start[1]&&v.z<spec.end[1])
        throw new Error('Second synthetic fence overlaps the existing masonry')
    }
    // The existing neighboring garage remains a separate intact object.
    expect(env.neighborhood.getObjectByName('neighbor-8-garage')).toBeDefined()
    expect(env.garden.getObjectByName('bestand-garage')).toBeUndefined()
  } finally {env.dispose();vi.unstubAllGlobals()}
},120000)

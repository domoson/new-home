import { expect, it } from 'vitest'
import * as THREE from 'three'
import { makeFloor, roomArea, wallSolids } from './model'
import { cleaningDock, cleaningNiche, cleaningNicheId, cleaningRobot } from './cleaningNiche'
import { buildCleaningNiche } from './cleaningNicheMesh'
import { entryTylko } from './tylkoEntryChest'
import { tylkoShelf } from './tylkoShelf'
import { furnitureMeasure } from './measure'

const floor = makeFloor('EG')
const item = floor.furniture.find(f => f.id === cleaningNicheId)!
const wall = (id: string) => floor.walls.find(w => w.id === id)!
const room = (id: string) => floor.rooms.find(r => r.id === id)!

it('fits variant B+ without moving either Tylko, the WC window or the tech room', () => {
  expect(item).toMatchObject({ width: .60, depth: .60 })
  expect(floor.furniture.find(f => f.id === entryTylko.id)).toEqual(entryTylko)
  expect(floor.furniture.find(f => f.id === tylkoShelf.id)).toEqual(tylkoShelf)
  expect(wall('north').openings.find(o => o.id === 'e02-wc')).toMatchObject({ start: expect.closeTo(.302), width: .62 })
  expect(wall('eg_tech_e').openings[0]).toMatchObject({ start: .609, width: expect.closeTo(.885) })
  expect(roomArea(room('entry'), 'EG').floor).toBeCloseTo(9.200,3)
  expect(roomArea(room('wc'), 'EG').floor).toBeCloseTo(2.249,3)
  expect(wall('eg_wc_e').x + wall('eg_wc_e').width).toBeCloseTo(item.x)
  expect(wall('eg_cleaning_cheek').x - item.x).toBeCloseTo(.60)
  expect(furnitureMeasure(item).details).toContain('30 cm')
  const approach = { x: item.x+.03, z: item.z+item.depth+.025, width: item.width-.06, depth: cleaningNiche.serviceDepth-item.depth-.025 }
  const hit = (r: {x:number; z:number; width:number; depth:number}) => approach.x < r.x+r.width && approach.x+approach.width>r.x && approach.z<r.z+r.depth && approach.z+approach.depth>r.z
  expect(floor.walls.flatMap(w => wallSolids(w, floor.height)).filter(s => s.bottom===0).some(hit)).toBe(false)
  expect(floor.furniture.filter(f => f.id !== item.id).some(hit)).toBe(false)
})

it('has a 30 cm open floor slot and independent hinged service/upper fronts', () => {
  const mesh = buildCleaningNiche(item,0,[])
  const [service,upper] = mesh.doors
  mesh.group.updateMatrixWorld(true)
  expect(service.id).toBe('EG-cleaning-service')
  expect(upper.id).toBe('EG-cleaning-upper')
  expect(new THREE.Box3().setFromObject(service.object,true).min.y).toBeCloseTo(.30,5)
  expect(cleaningRobot.height).toBeLessThan(.30)
  expect(cleaningDock.height).toBeGreaterThan(.30)
  const tank = mesh.group.getObjectByName('Wischstation · Wassertank')!
  const p = tank.getWorldPosition(new THREE.Vector3())
  const ray = new THREE.Raycaster(new THREE.Vector3(p.x,p.y,item.z+item.depth+.8),new THREE.Vector3(0,0,-1))
  mesh.group.updateMatrixWorld(true)
  expect(ray.intersectObject(mesh.group,true)[0].object.name).toBe('EG-cleaning-service-leaf')
  service.pivot.rotation.y=1.5*Math.PI
  mesh.group.updateMatrixWorld(true)
  const open = ray.intersectObject(mesh.group,true)
  expect(open.some(h=>h.object===tank)).toBe(true)
  expect(open.some(h=>h.object===service.object)).toBe(false)
  expect(mesh.colliders.every(c => c.position.z+c.size.z/2 < item.z+item.depth)).toBe(true)
})

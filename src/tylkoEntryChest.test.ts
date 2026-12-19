import { expect, it } from 'vitest'
import * as T from 'three'
import { makeFloor } from './model'
import { planObjects } from './measure'
import { buildEntryTylko, entryTylkoId, entryTylkoLabel } from './tylkoEntryChest'

it('matches the ordered envelope and eight fronts above the two floor-level bays', () => {
  const floor = makeFloor('EG')
  const chest = floor.furniture.find(f=>f.id===entryTylkoId)!
  const m=buildEntryTylko(chest,0,[])
  const b=new T.Box3().setFromObject(m,true)
  expect(b.getSize(new T.Vector3()).toArray()).toEqual([expect.closeTo(.86,6),expect.closeTo(1.23,6),expect.closeTo(.40,6)])
  expect(m.children.filter(p=>p.name==='Tylko geschlossene Front')).toHaveLength(8)
  expect(m.children.filter(p=>p.name==='Tylko offenes Fach')).toHaveLength(2)
  expect(planObjects(floor,true).some(f=>f.label===entryTylkoLabel)).toBe(true)
  const wc = floor.walls.find(w=>w.id==='eg_wc_e')!
  const start = wc.z+wc.openings[0].start
  expect(start-b.max.z).toBeCloseTo(.277,3)
  expect(chest.x).toBeGreaterThan(wc.x+wc.width)
  const wardrobe=floor.furniture.find(f=>f.id==='entry-wardrobe')!
  expect(wardrobe.z-b.max.z).toBeCloseTo(1.012, 3)
  expect(chest.x+chest.width).toBeLessThan(wardrobe.x)
})

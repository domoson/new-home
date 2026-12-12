import { expect, test } from 'vitest'
import { area, makeFloor } from './model'
import type { Rect } from './model'

const overlap = (first: Rect, second: Rect) => Math.max(0, Math.min(first.x + first.width, second.x + second.width) - Math.max(first.x, second.x)) * Math.max(0, Math.min(first.z + first.depth, second.z + second.depth) - Math.max(first.z, second.z))

test('Open kitchen has disjoint connected tops and a genuinely free prep rectangle', () => {
  const furniture = makeFloor('EG').furniture
  const tops = furniture.filter(item => item.kind === 'counter')
  expect(area(tops)).toBeCloseTo(3.516)
  for (const [index, top] of tops.entries()) for (const other of tops.slice(index + 1)) expect(overlap(top, other)).toBeCloseTo(0)
  const peninsula = tops.find(item => item.id === 'peninsula')!
  const kitchenPrep = { x: peninsula.x + .45, z: peninsula.z + .04, width: .55, depth: .52 }
  expect(overlap(kitchenPrep, peninsula)).toBeCloseTo(.286)
  for (const obstacle of furniture.filter(item => item.bottom || ['hob', 'sink'].includes(item.kind))) expect(overlap(kitchenPrep, obstacle)).toBeCloseTo(0)
  for (const device of furniture.filter(item => (item.bottom ?? 0) === .92)) expect([...tops, ...furniture.filter(item => item.niche)].some(top => Math.abs(overlap(top, device) - device.width * device.depth) < 1e-8)).toBe(true)
})

test('E3 peninsula joins the window counter without narrowing the stair or dining approach', () => {
  const floor = makeFloor('EG'), furniture = floor.furniture
  const island = furniture.find(item => item.id === 'peninsula')!
  const counter = furniture.find(item => item.id === 'kitchen')!
  const stairWall = floor.walls.find(wall => wall.id === 'eg_stair_s')!
  expect(island).toMatchObject({ width: 2.4, depth: 1 })
  expect(island.x + island.width).toBeCloseTo(counter.x + counter.width)
  expect(island.z).toBeCloseTo(counter.z + counter.depth)
  expect(island.x - stairWall.x - stairWall.width).toBeGreaterThan(1)
  const stools = furniture.filter(item => item.seatHeight)
  expect(stools).toHaveLength(2)
  expect(furniture.find(item => item.id === 'dining')!.z - Math.max(...stools.map(item => item.z + item.depth))).toBeGreaterThan(.9)
  const window = floor.walls.find(wall => wall.id === 'east')!.openings.find(opening => opening.id === 'e04-kitchen')!
  const sink = furniture.find(item => item.id === 'kitchen-sink')!, tapZ = sink.z + sink.depth / 2
  expect(tapZ).toBeGreaterThan(window.start)
  expect(tapZ).toBeLessThan(window.start + window.width * window.windowLayout!.split!)
})
import {expect,test} from 'vitest'
import {Group,Vector3} from 'three'
import {createGardenFootball,matchBall} from './gardenFootball'
import {classic500} from './footballGoal'
import {designFamilyGarden} from './familyGarden'
import {familySizes} from './scalePeople'

test('two physical flights from the same spot, a held save and a top corner goal',()=>{
  const ballRadius=.095
  for(const start of [2.35,7.05]){
    expect(matchBall(start).toArray()).toEqual([0,ballRadius,-3.4])
    const [a,b,c]=[.1,.2,.3].map(d=>matchBall(start+d))
    expect(a.y-2*b.y+c.y).toBeCloseTo(-9.81*.1*.1,5)
    expect(b.z).toBeGreaterThan(a.z)
  }
  expect(matchBall(2.91).distanceTo(matchBall(3.9))).toBeLessThan(.001)
  expect(matchBall(2.91).z).toBeLessThan(-ballRadius)
  const hit=matchBall(7.57)
  expect(hit.z).toBeCloseTo(0)
  for(const clearance of [classic500.clearHeight-hit.y-ballRadius,classic500.clearWidth/2-hit.x-ballRadius]){
    expect(clearance).toBeGreaterThan(0)
    expect(clearance).toBeLessThan(.05)
  }
  expect(matchBall(7.61).z).toBeGreaterThan(ballRadius)
})

test('no dropped ball, abrupt reset or excursion beyond the lawn during the loop',()=>{
  const {footballGoal,lawn}=designFamilyGarden()
  const origin=new Vector3(footballGoal!.rect.x+footballGoal!.rect.width/2,0,footballGoal!.rect.z+.019)
  let previous=matchBall(0)
  for(let i=1;i<=2000;i++){
    const p=matchBall(i/200)
    expect(p.distanceTo(previous)).toBeLessThan(.046)
    expect(p.y).toBeGreaterThanOrEqual(.095-1e-8)
    expect(p.x+origin.x).toBeGreaterThan(lawn!.x+.095)
    expect(p.x+origin.x).toBeLessThan(lawn!.x+lawn!.width-.095)
    expect(p.z+origin.z).toBeGreaterThan(lawn!.z+.095)
    previous=p
  }
  expect(previous.distanceTo(matchBall(0))).toBe(0)
})

test('the goalkeeper and shooter animate without altering shared static poses',()=>{
  const sources=familySizes.map(()=>new Group())
  const match=createGardenFootball(sources,familySizes)
  const [,,striker,keeper,ball]=match.group.children
  match.pose(2.47)
  expect(striker.children[0].children[1].rotation.x).toBeLessThan(-.8)
  match.pose(2.91)
  expect(keeper.position.x).toBeCloseTo(ball.position.x)
  expect(keeper.children[0].children[0].rotation.x).toBeLessThan(-1)
  match.pose(7.57)
  expect(keeper.position.y).toBeGreaterThan(.09)
  expect(keeper.position.x).toBeLessThan(ball.position.x-.4)
  expect(sources.every(s=>!s.children.length)).toBe(true)
  match.dispose()
})

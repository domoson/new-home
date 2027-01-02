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
  const catchPoint=matchBall(2.91)
  expect(catchPoint.x).toBeLessThan(-.65)
  expect(catchPoint.y).toBeGreaterThan(.75)
  expect(matchBall(3.32).y).toBeLessThan(.23)
  expect(matchBall(4.2).y).toBeGreaterThan(.70)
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
  expect(keeper.rotation.z).toBeLessThan(-1)
  expect(keeper.position.y).toBeGreaterThan(.3)
  expect(ball.position.x).toBeLessThan(keeper.position.x-.75)
  expect(keeper.children[0].children[0].rotation.x).toBeLessThan(-1)
  // Follow the centre between the hands throughout the dive, landing and rise.
  const shoulder=keeper.children[0].children[0]
  for(let i=291;i<=420;i++){
    match.pose(i/100)
    match.group.updateMatrixWorld(true)
    const palm=shoulder.children[0].localToWorld(new Vector3(0,-.174,.005))
    expect(palm.distanceTo(ball.position)).toBeLessThan(.16)
  }
  match.pose(7.57)
  expect(keeper.position.y).toBeGreaterThan(.09)
  expect(keeper.position.x).toBeLessThan(ball.position.x-.4)
  expect(sources.every(s=>!s.children.length)).toBe(true)
  match.dispose()
})

test('both run-ups stay on grass and the slowed replay loops independently of frame rate',()=>{
  const {footballGoal,lawn}=designFamilyGarden()
  const front=footballGoal!.rect.z+.019-lawn!.z
  const match=createGardenFootball(familySizes.map(()=>new Group()),familySizes)
  const [,,striker,,ball]=match.group.children
  for(const shot of [2.35,7.05]){
    match.pose(shot-1.23)
    const start=striker.position.clone()
    expect(start.z+front).toBeGreaterThan(.2)
    match.pose(shot)
    expect(striker.position.distanceTo(start)).toBeGreaterThan(2)
    match.group.updateMatrixWorld(true)
    const boot=striker.children[0].children[1].children[0].localToWorld(new Vector3(0,-.235,.112))
    expect(boot.distanceTo(ball.position)).toBeLessThan(.15)
  }
  for(const fps of [10,60]){
    for(let i=0;i<11.1*fps;i++)match.advance(1/fps)
    expect(ball.position.distanceTo(matchBall(0))).toBeLessThan(.001)
  }
  match.dispose()
})

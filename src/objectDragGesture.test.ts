import {describe,expect,it,vi} from 'vitest'
import {createObjectDragGesture,objectHoldMs,type DragTarget} from './objectDragGesture'
const door:DragTarget={id:'door',kind:'opening',label:'Door',value:.2}
const shade:DragTarget={id:'window',kind:'shade',label:'Shade',value:.3}
const point=(x:number,y:number)=>({x,y})
const setup=()=>{
 const activate=vi.fn(),change=vi.fn(),finish=vi.fn()
 const drag=createObjectDragGesture({pick:pts=>pts.length===1?door:shade,travel:()=>200,activate,change,finish})
 return {drag,activate,change,finish}
}
describe('long-press object interaction',()=>{
 it('leaves a quick tap to normal opening toggle',()=>{
  const {drag,activate,change}=setup();drag.start(1,point(10,100),0)
  expect(drag.end(1)).toBe(false);expect(activate).not.toHaveBeenCalled();expect(change).not.toHaveBeenCalled()
 })
 it('leaves early single-finger movement and pinch to navigation',()=>{
  const {drag,activate}=setup();drag.start(1,point(10,100),0)
  expect(drag.move(1,point(10,90),100)).toBe(false)
  expect(drag.activate(800)).toBe(false);drag.end(1)
  drag.start(1,point(10,100),1000);drag.start(2,point(50,100),1020)
  expect(drag.move(2,point(70,100),1100)).toBe(false)
  expect(drag.activate(1600)).toBe(false);expect(activate).not.toHaveBeenCalled()
 })
 it('captures the held door before upward opening, downward closing and release without a tap',()=>{
  const {drag,activate,change,finish}=setup();drag.start(1,point(30,300),0)
  expect(drag.move(1,point(31,301),100)).toBe(true)
  expect(drag.activate(objectHoldMs)).toBe(true);expect(activate).toHaveBeenCalledWith(door)
  expect(drag.move(1,point(30,240),450)).toBe(true);expect(change).toHaveBeenLastCalledWith(door,.5)
  drag.move(1,point(30,400),500);expect(change).toHaveBeenLastCalledWith(door,0)
  drag.move(1,point(30,0),550);expect(change).toHaveBeenLastCalledWith(door,1)
  expect(drag.end(1)).toBe(true);expect(finish).toHaveBeenCalledTimes(1)
 })
 it('two stationary fingers select only the shade; up retracts, down extends; remaining finger never taps',()=>{
  const {drag,activate,change,finish}=setup();drag.start(1,point(10,100),0);drag.start(2,point(70,100),40)
  expect(drag.activate(objectHoldMs)).toBe(false);expect(drag.activate(objectHoldMs+40)).toBe(true)
  expect(activate).toHaveBeenCalledWith(shade)
  drag.move(1,point(10,140),500);drag.move(2,point(70,140),501);expect(change).toHaveBeenLastCalledWith(shade,.5)
  drag.move(1,point(10,60),550);drag.move(2,point(70,60),551);expect(change).toHaveBeenLastCalledWith(shade,.1)
  expect(drag.end(2)).toBe(true);expect(finish).toHaveBeenCalledTimes(1)
  expect(drag.move(1,point(10,20),600)).toBe(true);expect(change).toHaveBeenLastCalledWith(shade,.1)
  expect(drag.end(1)).toBe(true)
 })
 it('never activates after cancellation or on a non-target',()=>{
  const {drag,activate}=setup();drag.start(1,point(10,100),0);expect(drag.end(1,true)).toBe(true);expect(drag.activate(800)).toBe(false)
  const empty=createObjectDragGesture({pick:()=>null,travel:()=>200,activate,change:vi.fn(),finish:vi.fn()})
  empty.start(1,point(10,100),0);expect(empty.activate(800)).toBe(false);expect(empty.move(1,point(10,80),900)).toBe(false)
  expect(activate).not.toHaveBeenCalled()
 })
})

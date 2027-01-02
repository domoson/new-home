import type { WalkPoint } from './walkGestures'

export const objectHoldMs = 400
const slop = 5
type Phase = 'pending' | 'navigation' | 'active' | 'consumed'
export type DragTarget = { id: string; kind: 'opening' | 'shade'; label: string; value: number }
const center = (points: WalkPoint[]) => ({x: points.reduce((v,p)=>v+p.x,0)/points.length, y: points.reduce((v,p)=>v+p.y,0)/points.length})
const clamp = (n: number) => Math.min(1,Math.max(0,n))

// The object gesture competes with the normal walk gesture only until motion
// exceeds the tap slop. Holding still on a real target explicitly claims it.
export function createObjectDragGesture(options: {
  pick: (points: WalkPoint[]) => DragTarget|null
  travel: () => number
  activate: (target: DragTarget) => void
  change: (target: DragTarget, value: number) => void
  finish: () => void
}) {
  const pointers = new Map<number,WalkPoint>()
  let origins = new Map<number,WalkPoint>()
  let phase: Phase = 'pending', target: DragTarget|null = null, started = 0, last = -1
  const clear = () => {
    if (phase === 'active') options.finish()
    pointers.clear(); origins.clear(); target = null; phase = 'pending'; last = -1
  }
  const activate = (now: number) => {
    if (phase !== 'pending' || !target || now-started < objectHoldMs) return false
    phase = 'active'; last = target.value
    options.activate(target)
    return true
  }
  return {
    start(id: number, point: WalkPoint, now: number) {
      if (!pointers.size) { phase = 'pending'; target = null }
      pointers.set(id,point)
      // A third finger or a late extra finger cannot change a captured object.
      if (phase === 'active' || phase === 'consumed') {
        if (phase === 'active') options.finish()
        phase = 'consumed'; return
      }
      if (phase === 'navigation' || pointers.size > 2) {phase='navigation'; return}
      origins=new Map(pointers); started=now
      target=options.pick([...pointers.values()])
    },
    activate,
    move(id: number, point: WalkPoint, now: number) {
      if (!pointers.has(id)) return false
      pointers.set(id,point)
      if (phase==='consumed') return true
      activate(now)
      if (phase==='active' && target) {
        const dy=center([...pointers.values()]).y-center([...origins.values()]).y
        // Up opens the sash/door; up retracts rather than extends a blind.
        const value=Math.round(clamp(target.value + (target.kind==='opening'?-dy:dy)/Math.max(1,options.travel()))*100)/100
        if (value!==last) {last=value; options.change(target,value)}
        return true
      }
      if (phase==='pending' && [...pointers].some(([key,p])=>{const origin=origins.get(key)!;return Math.hypot(p.x-origin.x,p.y-origin.y)>=slop})) phase='navigation'
      return phase==='pending' && !!target
    },
    end(id: number, cancelled=false) {
      if (!pointers.has(id)) return false
      const consumed=phase==='active'||phase==='consumed'
      if (phase==='active') {options.finish();phase='consumed'}
      pointers.delete(id)
      if (!pointers.size) clear()
      // Never re-arm on the remaining finger of a pinch or a cancelled hold.
      else if (!consumed) phase='navigation'
      return consumed||cancelled
    },
    clear,
    active: () => phase==='active'||phase==='consumed',
  }
}

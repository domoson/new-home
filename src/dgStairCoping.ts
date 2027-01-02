import * as T from 'three'
import type { Rect } from './model'
import { dgStairGuardHeightAt, type GuardTopPoint } from './dgStairGuard'
import { solidOakSpan, stairOakEndSpan } from './interiorSurfaces'

export const dgCopingThickness = .03
export const dgCopingOverhang = .008
export const dgStairReturnId = 'dg_stair_return'
type PlanPoint = [number, number]
const same = (a:PlanPoint,b:PlanPoint) => Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1])<1e-8
const key = (p:PlanPoint) => p.map(n=>Math.round(n*1e8)).join(',')

// Clip a convex board face at the piecewise-linear height breaks. Using the
// same partition for both faces ensures a closed perimeter without overlaps.
function clip(poly:PlanPoint[],x:number,greater:boolean):PlanPoint[]{
  const inside=(p:PlanPoint)=>greater?p[0]>=x-1e-9:p[0]<=x+1e-9
  const out:PlanPoint[]=[]
  for(let i=0;i<poly.length;i++){
    const a=poly[i],b=poly[(i+1)%poly.length],ai=inside(a),bi=inside(b)
    if(ai)out.push(a)
    if(ai!==bi)out.push([x,a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0])])
  }
  return out.filter((p,i)=>!same(p,out[(i+out.length-1)%out.length]))
}

/** 30 mm natural-oak coping, 8 mm side overhang. Its mitre passes exactly
 * through the outside and re-entrant corners of the L-shaped footprint. The
 * original slightly wider return overlaps the last ~4 cm of the stair slope:
 * finish the small height transition before the mitre, keeping the visible
 * landing top flush and the lower surface seated continuously on the plaster.
 * No duplicated faces at the junction, no change to wall or stair geometry. */
export function dgStairCoping(mid:Rect,landing:Rect,profile:GuardTopPoint[],base:number){
  const o=dgCopingOverhang,t=dgCopingThickness, x0=mid.x-o,z0=mid.z-o,z1=mid.z+mid.depth+o,
    x1=mid.x+mid.width+o,xi=landing.x-o,z2=landing.z+landing.depth
  const arrival=profile[1][0],height=profile.at(-1)![1]
  const transition=xi-.16
  // Extend the stair pitch across the small unsupported end overhang.
  const pitch=(profile[1][1]-profile[0][1])/(profile[1][0]-profile[0][0])
  const wallY=(x:number)=>x<profile[0][0]?profile[0][1]+(x-profile[0][0])*pitch:dgStairGuardHeightAt(profile,x)
  const topY=(x:number)=>base+t+(x<=transition?wallY(x):x>=xi?height:wallY(transition)+(height-wallY(transition))*(x-transition)/(xi-transition))
  const bottomY=(x:number)=>base+wallY(x)-.0008
  const boards:PlanPoint[][]=[[[x0,z0],[x1,z0],[xi,z1],[x0,z1]],[[xi,z1],[x1,z0],[x1,z2],[xi,z2]]]
  const xs=[x0,transition,xi,arrival,x1].sort((a,b)=>a-b)
  const bins=[{p:[] as number[],u:[] as number[]},{p:[] as number[],u:[] as number[]}]
  const edges=new Map<string,{a:PlanPoint,b:PlanPoint,board:number}>()
  const point=(p:PlanPoint,top:boolean):[number,number,number]=>[p[0],(top?topY:bottomY)(p[0]),p[1]]
  const topUv=(p:PlanPoint,board:number):[number,number]=>board===0
    ? [(p[1]-z0)/solidOakSpan.x+.21,(p[0]-x0)*Math.hypot(1,pitch)/solidOakSpan.z+.37]
    : [(p[0]-xi)/solidOakSpan.x+.58,(p[1]-z0)/solidOakSpan.z+.16]
  const tri=(p:number[][],uv:number[][],mat=0)=>{bins[mat].p.push(...p.flat());bins[mat].u.push(...uv.flat())}
  for(const [board,shape] of boards.entries())for(let j=1;j<xs.length;j++){
    const poly=clip(clip(shape,xs[j-1],true),xs[j],false)
    if(poly.length<3)continue
    const area=poly.reduce((sum,p,i)=>sum+p[0]*poly[(i+1)%poly.length][1]-p[1]*poly[(i+1)%poly.length][0],0)
    if(Math.abs(area)<1e-9)continue
    if(area<0)poly.reverse()
    for(let i=0;i<poly.length;i++){
      const a=poly[i],b=poly[(i+1)%poly.length],k=[key(a),key(b)].sort().join(':')
      if(edges.has(k))edges.delete(k);else edges.set(k,{a,b,board})
    }
    for(const [a,b,c] of T.ShapeUtils.triangulateShape(poly.map(p=>new T.Vector2(...p)),[])){
      const ps=[poly[a],poly[b],poly[c]]
      const ccw=(ps[1][0]-ps[0][0])*(ps[2][1]-ps[0][1])-(ps[1][1]-ps[0][1])*(ps[2][0]-ps[0][0])>0
      if(!ccw)ps.reverse()
      tri([...ps].reverse().map(p=>point(p,true)),[...ps].reverse().map(p=>topUv(p,board)))
      tri(ps.map(p=>point(p,false)),ps.map(p=>topUv(p,board)))
    }
  }
  for(const {a,b,board} of edges.values()){
    const alongX=Math.abs(b[0]-a[0])>Math.abs(b[1]-a[1]),end=board===0?!alongX:alongX
    const p0=point(a,false),p1=point(a,true),p2=point(b,true),p3=point(b,false)
    const uv=(p:number[])=>{
      const h=p[1]-bottomY(p[0]),along=alongX?p[0]-x0:p[2]-z0
      return end?[along/stairOakEndSpan+.21,h/stairOakEndSpan+.42]:[h/solidOakSpan.x+.19,along/solidOakSpan.z+.37]
    }
    tri([p0,p1,p2],[uv(p0),uv(p1),uv(p2)],end?1:0)
    tri([p0,p2,p3],[uv(p0),uv(p2),uv(p3)],end?1:0)
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(bins.flatMap(b=>b.p),3))
  geometry.setAttribute('uv',new T.Float32BufferAttribute(bins.flatMap(b=>b.u),2))
  geometry.addGroup(0,bins[0].p.length/3,0)
  geometry.addGroup(bins[0].p.length/3,bins[1].p.length/3,1)
  geometry.computeVertexNormals()
  return geometry
}

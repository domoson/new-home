import type {Floor} from './model'

export type WindowSill={id:string;minX:number;minZ:number;maxX:number;maxZ:number;inwardX:number;inwardZ:number;height:number}
/** The floor exposed in a full-height facade opening is a room receiver
 * only up to the actual frame plane, not under the outside sill. */
export function windowSills(f:Floor):WindowSill[]{
  const result:WindowSill[]=[]
  for(const w of f.walls){
    const inward=({east:[-1,0],north:[0,1],south:[0,-1],'entry-recess-back':[-1,0],'entry-recess-north':[0,-1],'entry-recess-south':[0,1]} as Record<string,[number,number]>)[w.id]
    if(!inward)continue
    const [ix,iz]=inward,axisX=w.axis==='x',half=(axisX?w.depth:w.width)/2
    for(const o of w.openings){
      if(o.kind==='passage'||o.sill>.025||o.height<.10)continue
      const x=w.x+(axisX?o.start:w.width/2),z=w.z+(axisX?w.depth/2:o.start)
      const innerX=x+ix*half,innerZ=z+iz*half
      result.push({id:f.id+'-'+o.id,minX:Math.min(x,innerX),minZ:Math.min(z,innerZ),maxX:Math.max(x,innerX)+(axisX?o.width:0),maxZ:Math.max(z,innerZ)+(axisX?0:o.width),inwardX:ix,inwardZ:iz,height:f.elevation+o.sill})
    }
  }
  return result
}
export function sillSample(s:WindowSill,x:number,z:number){
  return [s.inwardX>0?s.maxX+.065:s.inwardX<0?s.minX-.065:x,s.inwardZ>0?s.maxZ+.065:s.inwardZ<0?s.minZ-.065:z] as const
}
export const sillContains=(s:WindowSill,x:number,y:number,z:number)=>x>=s.minX-.00001&&x<=s.maxX+.00001&&z>=s.minZ-.00001&&z<=s.maxZ+.00001&&Math.abs(y-s.height)<=.035

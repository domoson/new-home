import { createProbeSolver } from './probes'
import type { Grid, LightState, Triangles, SurfaceAuditRequest } from './probes'
type Init={type:'init';revision:number;grid:Grid;geometry:Triangles;surface?:SurfaceAuditRequest}
type Solve={type:'solve';revision:number;stateRevision:number;state:LightState}
let solver:ReturnType<typeof createProbeSolver>|undefined, currentRevision=0,surface:SurfaceAuditRequest|undefined
const worker=self as unknown as {postMessage:(message:unknown,transfer?:Transferable[])=>void;onmessage:((event:MessageEvent<Init|Solve>)=>void)|null}
worker.onmessage=({data})=>{
  try{
    if(data.type==='init'){
      solver?.dispose();currentRevision=data.revision;solver=createProbeSolver(data.grid,data.geometry);surface=data.surface
      worker.postMessage({type:'ready',revision:currentRevision})
      return
    }
    if(!solver||data.revision!==currentRevision)return
    const result=solver.solve(data.state,surface)
    const transfer:Transferable[]=[result.energy.buffer,result.direction.buffer,result.roomMean.buffer,result.lampDirect.buffer]
    if(result.surfacePatch){const p=result.surfacePatch;transfer.push(p.field.buffer,p.valid.buffer,p.lampDirect.buffer,p.directLuma.buffer)}
    worker.postMessage({type:'result',revision:currentRevision,stateRevision:data.stateRevision,...result},transfer)
  }catch(error){worker.postMessage({type:'error',revision:data.revision,error:error instanceof Error?error.message:String(error)})}
}

import {createLightCache} from './lightCache'
import { createProbeSolver } from './probes'
import type { Grid, LightState, Triangles, SurfaceAuditRequest } from './probes'
type Init={type:'init';revision:number;grid:Grid;geometry:Triangles;surface?:SurfaceAuditRequest}
type Solve={type:'solve';revision:number;stateRevision:number;state:LightState}
let cachedSolve:ReturnType<typeof createLightCache>|undefined
let solver:ReturnType<typeof createProbeSolver>|undefined, currentRevision=0
const worker=self as unknown as {postMessage:(message:unknown,transfer?:Transferable[])=>void;onmessage:((event:MessageEvent<Init|Solve>)=>void)|null}
worker.onmessage=({data})=>{
  try{
    if(data.type==='init'){
      solver?.dispose();currentRevision=data.revision;const current=createProbeSolver(data.grid,data.geometry)
      solver=current
      const surface=data.surface
      cachedSolve=createLightCache(state=>current.solve(state,surface))
      worker.postMessage({type:'ready',revision:currentRevision})
      return
    }
    if(!cachedSolve||data.revision!==currentRevision)return
    const result=cachedSolve(data.state)
    // Structured clone keeps the worker's bounded cache buffers attached.
    worker.postMessage({type:'result',revision:currentRevision,stateRevision:data.stateRevision,...result})
  }catch(error){worker.postMessage({type:'error',revision:data.revision,error:error instanceof Error?error.message:String(error)})}
}

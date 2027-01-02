import type {LightState,ProbeResult,Triangles} from './probes'

// Owned by one worker and one immutable building. Compare the actual moving
// triangles too: identical light controls with a different door, vehicle or
// blind position must never replay an old field. No hashing on the UI thread.
type Entry={key:string;dynamic:Triangles;result:ProbeResult;bytes:number}
function equal(a:Float32Array,b:Float32Array){
  if(a.length!==b.length)return false
  for(let i=0;i<a.length;i++)if(a[i]!==b[i])return false
  return true
}
export function createLightCache(solve:(s:LightState)=>ProbeResult,limit=12*1024*1024){
  const entries:Entry[]=[]
  return (state:LightState)=>{
    const start=performance.now()
    const {dynamic,...sources}=state,key=JSON.stringify(sources)
    const index=entries.findIndex(e=>e.key===key&&equal(e.dynamic.positions,dynamic.positions)&&equal(e.dynamic.albedo,dynamic.albedo))
    if(index>=0){
      const [hit]=entries.splice(index,1)
      entries.unshift(hit)
      return {...hit.result,milliseconds:performance.now()-start,rays:0,cacheHit:true}
    }
    const result=solve(state)
    const buffers=[...Object.values(dynamic),...Object.values(result),...Object.values(result.surfacePatch??{})]
    const bytes=buffers.reduce<number>((total,b)=>total+(ArrayBuffer.isView(b)?b.byteLength:0),2*key.length)
    if(!result.surfaceAudit&&bytes<=limit){
      entries.unshift({key,dynamic,result,bytes})
      while(entries.length>3||entries.reduce((n,e)=>n+e.bytes,0)>limit)entries.pop()
    }
    return {...result,cacheHit:false}
  }
}

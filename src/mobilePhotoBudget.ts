// Mobile path tracing is a bounded still preview, not a continuous benchmark.
// Keep all geometry/lighting; if the full scene is above budget, use WebGL
// Schönrender instead of silently omitting objects.
export const mobilePhotoQuality = (high: boolean) => high
  ? {pixels: 72_000, edge: 540, tiles: 3, bounces: 4, transmission: 4, samples: 12, duration: 30_000}
  : {pixels: 36_000, edge: 360, tiles: 3, bounces: 3, transmission: 3, samples: 8, duration: 20_000}

export function mobilePhotoScale(width:number,height:number,high:boolean) {
  const {pixels,edge}=mobilePhotoQuality(high)
  return Math.min(1,Math.sqrt(pixels/Math.max(1,width*height)),edge/Math.max(1,width,height))
}
export function mobilePhotoCanvasRatio(width:number,height:number,base:number) {
  return Math.min(base,1,Math.sqrt(420_000/Math.max(1,width*height)))
}

// Fence the GPU's queue without ever blocking with gl.finish or a readback.
// A tile cannot be submitted while prior work is still in flight. Once the tile
// finishes, leave a cooling interval at least as long as it took to complete.
export function mobilePhotoScheduler(gl: Pick<WebGL2RenderingContext,'fenceSync'|'flush'|'clientWaitSync'|'deleteSync'|'SYNC_GPU_COMMANDS_COMPLETE'|'ALREADY_SIGNALED'|'CONDITION_SATISFIED'|'WAIT_FAILED'>) {
  let fence:WebGLSync|null=null, submittedAt=0, nextAt=0, startedAt:number|undefined
  const clear=()=>{if(fence){gl.deleteSync(fence);fence=null}}
  const pending=(now:number)=>{
      if(fence) {
        const answer=gl.clientWaitSync(fence,0,0)
        if(answer===gl.WAIT_FAILED) throw new Error('Mobiles Pathtracing: GPU-Synchronisierung fehlgeschlagen')
        if(answer!==gl.ALREADY_SIGNALED && answer!==gl.CONDITION_SATISFIED) {
          if(now-submittedAt>3500) throw new Error('Mobiles Pathtracing: GPU zu langsam')
          return true
        }
        clear()
        // Avoid duty cycles close to 100%, even on a fast GPU.
        nextAt=Math.max(nextAt,now+Math.max(65,Math.min(1000,(now-submittedAt)*1.5)))
      }
      return false
  }
  return {
    reset(now:number) { startedAt=undefined; nextAt=Math.max(nextAt,now+700) },
    pending,
    ready(now:number) { return !pending(now) && now>=nextAt },
    submit(now:number,countWork=true) {
      if(fence) throw new Error('Mobiles Pathtracing: GPU noch beschäftigt')
      if(countWork)startedAt??=now
      fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
      if(!fence)throw new Error('Mobiles Pathtracing: kein GPU-Fence verfügbar')
      submittedAt=now;nextAt=now+120;gl.flush()
    },
    timedOut(now:number,duration:number) {return startedAt!==undefined&&now-startedAt>=duration},
    dispose:clear,
  }
}

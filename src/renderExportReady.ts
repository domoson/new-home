/** Wait for the selected, actually presented light revision without blocking input. */
export type ExportLightState = 'settled' | 'pending' | 'fallback' | 'obsolete'
export type RenderedPng = { blob: Blob; preview: boolean }
export async function awaitExportLight(read: () => ExportLightState, maxMs=8000, pause: (ms:number)=>Promise<void>=ms=>new Promise(resolve=>setTimeout(resolve,ms)), now=()=>performance.now()):Promise<boolean> {
  const deadline=now()+maxMs
  for (;;) {
    const state=read()
    if(state==='obsolete')throw new Error('Die Ansicht hat sich geändert. Bitte erneut exportieren.')
    if(state==='settled')return true
    if(state==='fallback'||now()>=deadline)return false
    await pause(Math.min(50, Math.max(0,deadline-now())))
  }
}

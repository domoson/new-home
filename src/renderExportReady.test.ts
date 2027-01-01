import {describe,it,expect} from 'vitest'
import {awaitExportLight, type ExportLightState} from './renderExportReady'
function clock(){let t=0;return {now:()=>t,pause:async (ms:number)=>{t+=ms}}}
describe('render export readiness',()=>{
 it('waits non-blockingly for the currently presented revision',async()=>{const c=clock();expect(await awaitExportLight(()=>c.now()>=150?'settled':'pending',1000,c.pause,c.now)).toBe(true);expect(c.now()).toBe(150)})
 it('identifies bounded fallback and a permanently pending revision as preview',async()=>{const c=clock();expect(await awaitExportLight(()=> 'pending',125,c.pause,c.now)).toBe(false);expect(c.now()).toBe(125);expect(await awaitExportLight(()=> 'fallback',1000,c.pause,c.now)).toBe(false);expect(c.now()).toBe(125)})
 it('does not export an obsolete replaced model after waiting',async()=>{const c=clock();let state:ExportLightState='pending';await expect(awaitExportLight(()=>state,1000,async ms=>{await c.pause(ms);state='obsolete'},c.now)).rejects.toThrow('Ansicht hat sich geändert')})
})

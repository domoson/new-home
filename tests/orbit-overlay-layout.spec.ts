import {readFileSync} from 'node:fs'
import {expect,test} from '@playwright/test'

// Use the actual overlay styles without waiting for the GPU/house model.
// The full scene-refresh test also checks the real app's mobile controls.
const css=['index.css','App.css','scene-controls.css','siteComparison.css'].map(name=>readFileSync(new URL('../src/'+name,import.meta.url),'utf8')).join('\n')
test('labelled perspective picker has its own slot at compact and wide widths',async({page})=>{
  for(const width of [280,320,360,390,700,701,900,1280]){
    await page.setViewportSize({width,height:844})
    const canvasWidth=width>700?width-256:width
    await page.setContent(`<meta name="viewport" content="width=device-width, initial-scale=1"><style>${css}</style><div class="app" data-view-mode="orbit"><div class="canvas-area" style="position:relative;width:${canvasWidth}px;height:650px;flex:none">
      <button class="window-edit-toggle">✎ <span>Bearbeiten</span></button>
      <div class="orbit-refresh-actions"><button class="icon-button scene-refresh">↻</button></div>
      <div class="e3-view-presets"><button>Südost</button><button>Nordost</button><button>Ostansicht</button><button>Gesamt</button></div>
      <label class="mobile-view-presets"><svg width="17" height="17"></svg><select aria-label="Außenperspektive auswählen"><option value="">Perspektive</option></select><svg width="14" height="14"></svg></label>
      <button class="site-compare-launch"><span>Grundstück vergleichen</span></button>
      <details class="scene-settings"><summary>⚙ <span>Szene</span></summary></details>
    </div></div>`)
    const compact=width<=1100
    const picker=page.locator(compact?'.mobile-view-presets':'.e3-view-presets')
    await expect(picker,`width ${width}`).toBeVisible()
    const result=await page.evaluate(({compact})=>{
      const selector=compact?'.mobile-view-presets':'.e3-view-presets'
      const p=document.querySelector(selector)!.getBoundingClientRect()
      const canvas=document.querySelector('.canvas-area')!.getBoundingClientRect()
      const boxes=['.window-edit-toggle','.orbit-refresh-actions','.scene-settings summary','.site-compare-launch'].map(s=>document.querySelector(s)!.getBoundingClientRect())
      const overlaps=boxes.some(b=>p.left<b.right-.5&&p.right>b.left+.5&&p.top<b.bottom-.5&&p.bottom>b.top+.5)
      const select=document.querySelector<HTMLSelectElement>('.mobile-view-presets select')!
      const style=getComputedStyle(select),ctx=document.createElement('canvas').getContext('2d')!
      ctx.font=style.fontSize+' '+style.fontFamily
      const available=select.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight)
      return {overlaps,within:p.left>=canvas.left&&p.right<=canvas.right,text:select.options[select.selectedIndex].text,available,needed:ctx.measureText('Perspektive').width}
    },{compact})
    expect(result.overlaps,`width ${width}`).toBe(false)
    expect(result.within,`width ${width}`).toBe(true)
    if(compact){expect(result.text).toBe('Perspektive');expect(result.available,`width ${width}`).toBeGreaterThanOrEqual(result.needed)}
  }
})

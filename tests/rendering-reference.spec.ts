// Fixed-camera image/measuring harness for the real, variable HouseScene.
// RENDER_QA_DIR=/absolute/path npm run test:e2e -- tests/rendering-reference.spec.ts --project=desktop
// Set RENDER_QA_CAPTURE=stats on software drivers that cannot read back pixels.
// The baseline captures actual preserved WebGL pixels, not a second renderer.
import { test, expect, type Page } from '@playwright/test'
import { PNG } from 'pngjs'
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { elevations, housePlacement } from '../src/model'

const variant=process.env.RENDER_QA_VARIANT==='e3.1'?'e3.1':'sitznische'
const appURL=(mode:'3d'|'rundgang')=>'/?ansicht='+mode+(variant==='sitznische'?'&variante=sitznische2':'')
const VIEWS = {
  dining: { foot:[6.48,6.37], target:[4.35,1.39,8.55] },
  living: { foot:[3.21,6.70], target:[1.72,1.20,8.66] },
  kitchen: { foot:[3.18,6.82], target:[5.08,1.39,3.80] },
  stairs: { foot:[3.50,4.90], target:[1.25,1.25,4.30] },
  terrace: { foot:[4.70,13.80], target:[4.00,1.80,8.70] },
  utilityDoor: { foot:[3.26,3.15], target:[2.47,1.30,3.16] },
  ogGallery: { foot:[4.76,4.17], target:[6.5,4.50,4.12], floorY:elevations.OG },
  dgHall: { foot:[3.20,4.95], target:[2.15,7.85,5.55], floorY:elevations.DG },
  dgNorth: { foot:[4.75,3.45], target:[1.85,7.40,2.1], floorY:elevations.DG },
} as const
type QaStats = {
  engine:string, ratio:number,drawAt:number, shadowNeedsUpdate:boolean,
  renderCalls:number,triangles:number,textures:number,geometries:number,actualLampMode:string,
  gi?:{ready:boolean,pending:boolean,revision:number,stateRevision:number,settled?:boolean,displayedRevision?:number,blend?:number,localLamps?:string[],lastSolveMs?:number},
  contactAtlas?:{status:string,done:number,samples:number,blend?:number},
  staticBatches?:{pendingBatches:number},
  settled?:boolean,
}
async function stats(page:Page):Promise<QaStats> {
  return page.evaluate(()=>window.__house?.lightStats?.() as any)
}
async function ready(page:Page) {
  // Advances background chunks sooner in software runs. It does NOT skip any
  // calculations or modify lighting; timings are not real-device benchmarks.
  if(process.env.RENDER_QA_REAL_IDLE)return
  await page.addInitScript(()=>{
    window.requestIdleCallback=(cb:IdleRequestCallback)=>window.setTimeout(()=>cb({didTimeout:true,timeRemaining:()=>50}),0)
    window.cancelIdleCallback=id=>window.clearTimeout(id)
  })
}
async function settled(page:Page, revision?:number) {
  await expect.poll(async()=>{
    const s=await stats(page)
    if(!s?.gi || s.gi.pending || !s.gi.ready || s.engine!=='ready' || s.contactAtlas?.status!=='ready' || s.staticBatches?.pendingBatches!==0)return false
    if(revision!==undefined && s.gi.stateRevision<revision)return false
    if(s.settled!==undefined && !s.settled)return false
    if(s.gi.settled!==undefined && (!s.gi.settled || (s.gi.displayedRevision!==undefined&&s.gi.displayedRevision!==s.gi.stateRevision) || (s.gi.blend??1)!==1 || (s.contactAtlas.blend??1)<1))return false
    // Baseline has no displayed-revision or interpolation diagnostic; the old
    // GI and contact atlas both blend for 240 ms. Require quiet real draw time.
    return page.evaluate(()=>performance.now()-(window.__house!.lightStats!().drawAt as number)>350)
  },{timeout:300000,intervals:[300,500,700,1000,1500]}).toBe(true)
  return stats(page)
}
async function pose(page:Page,name:keyof typeof VIEWS) {
  const view=VIEWS[name]
  const before=await stats(page)
  await page.evaluate(({view,offset})=>{
    const house=window.__house!
    house.teleport(view.foot[0]+offset.x,'floorY' in view?view.floorY:0,view.foot[1]+offset.z)
    house.lookAt!(view.target[0]+offset.x,view.target[1],view.target[2]+offset.z)
  },{view,offset:housePlacement})
  // Some walker poses are collision-corrected. Repeat aim after actual draw.
  await expect.poll(async()=> (await stats(page)).drawAt,{timeout:90000}).toBeGreaterThan(before.drawAt)
  const aimed=await stats(page)
  await page.evaluate(({view,offset})=>window.__house!.lookAt!(view.target[0]+offset.x,view.target[1],view.target[2]+offset.z),{view,offset:housePlacement})
  await expect.poll(async()=> (await stats(page)).drawAt,{timeout:90000}).toBeGreaterThan(aimed.drawAt)
  const data=await page.evaluate(()=>({position:window.__house!.position(),view:window.__house!.cameraView!()}))
  console.info('pose',name,JSON.stringify(data))
  return data
}
function pixels(buffer:Buffer) {
  const png=PNG.sync.read(buffer);let sum=0,min=255,max=0,dark=0,bright=0
  for(let i=0;i<png.data.length;i+=4){const l=.2126*png.data[i]+.7152*png.data[i+1]+.0722*png.data[i+2];sum+=l;min=Math.min(min,l);max=Math.max(max,l);if(l<20)dark++;if(l>240)bright++}
  return {width:png.width,height:png.height,meanLuma:sum/(png.width*png.height),minLuma:min,maxLuma:max,darkFraction:dark/(png.width*png.height),brightFraction:bright/(png.width*png.height)}
}
export function imageDifference(a:Buffer,b:Buffer,region={x:0,y:0,w:1,h:1}) {
  const p=PNG.sync.read(a),q=PNG.sync.read(b)
  if(p.width!==q.width || p.height!==q.height)throw Error('Different canvas pixel dimensions')
  let rgb=0,luma=0,n=0
  for(let y=Math.floor(region.y*p.height);y<Math.floor((region.y+region.h)*p.height);y++)for(let x=Math.floor(region.x*p.width);x<Math.floor((region.x+region.w)*p.width);x++){
    const i=4*(y*p.width+x);const dr=q.data[i]-p.data[i],dg=q.data[i+1]-p.data[i+1],db=q.data[i+2]-p.data[i+2];rgb+=Math.abs(dr)+Math.abs(dg)+Math.abs(db);luma+=.2126*dr+.7152*dg+.0722*db;n++
  }return {meanAbsoluteRGB:rgb/(n*3),meanLumaDelta:luma/n,lumaPercentRange:luma/n/255*100,pixels:n}
}
const captureMode=process.env.RENDER_QA_CAPTURE||'read-pixels'
function deadline<T>(promise:Promise<T>,ms:number):Promise<T>{
  let timer:ReturnType<typeof setTimeout>
  return Promise.race([promise,new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(new Error('WebGL framebuffer readback timed out; metadata already saved. Use RENDER_QA_CAPTURE=stats for diagnostics or data-url for alternative capture.')),ms)})]).finally(()=>clearTimeout(timer))
}
async function capture(page:Page,dir:string,name:string,extra:Record<string,unknown>={},mode=captureMode) {
  console.info('capture',name)
  // Persist diagnostics BEFORE GPU readback, even if a software driver stalls.
  const data=await page.evaluate(()=>{
    const canvas=document.querySelector<HTMLCanvasElement>('.scene-container canvas')!
    return {position:window.__house!.position(),camera:window.__house!.cameraView!(),canvas:{width:canvas.width,height:canvas.height,cssWidth:canvas.clientWidth,cssHeight:canvas.clientHeight},stats:window.__house!.lightStats!(),openings:window.__house!.snapshot().openings,sun:window.__house!.snapshot().sun,settings:{variant:location.search,people:window.__house!.people?.(),oak:document.querySelector('.oak-floor-option[aria-pressed=true]')?.getAttribute('aria-label'),furnished:document.querySelector('[aria-label=Möblierung]')?.getAttribute('aria-pressed'),hour:(document.getElementById('sun-hour') as HTMLInputElement)?.value,season:(document.getElementById('sun-season') as HTMLSelectElement)?.value,lamps:(document.getElementById('lamp-mode') as HTMLSelectElement)?.value,extension:(document.getElementById('raffstore-extension') as HTMLInputElement)?.value,tilt:(document.getElementById('raffstore-tilt') as HTMLInputElement)?.value},dpr:devicePixelRatio}
  })
  const meta={...data,...extra,captureMode:mode,stats:data.stats as unknown as QaStats}
  const metadata=path.join(dir,name+'.json')
  await writeFile(metadata,JSON.stringify(meta,null,2))
  if(mode==='stats'){console.info('saved stats only',name);return {buffer:null,meta}}
  // DEV preserveDrawingBuffer:true: these are actual rendered pixels. Avoid
  // Playwright's compositor screenshot (known stall with software WebGL).
  const read=page.evaluate(mode=>{
    const canvas=document.querySelector<HTMLCanvasElement>('.scene-container canvas')!
    if(mode==='read-pixels'){
      const gl=canvas.getContext('webgl2')! // current live context, never a new renderer
      if(gl.getParameter(gl.FRAMEBUFFER_BINDING)!==null)throw Error('Not reading the canvas default framebuffer')
      const pixels=new Uint8Array(canvas.width*canvas.height*4)
      gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
      if(gl.getError()!==gl.NO_ERROR)throw Error('Framebuffer readPixels failed')
      let encoded=''
      for(let i=0;i<pixels.length;i+=0x4000)encoded+=String.fromCharCode(...pixels.subarray(i,i+0x4000))
      return {data:btoa(encoded),width:canvas.width,height:canvas.height,raw:true,stats:window.__house!.lightStats!()}
    }
    return {data:canvas.toDataURL('image/png').split(',')[1],width:canvas.width,height:canvas.height,raw:false,stats:window.__house!.lightStats!()}
  },mode)
  const frame=await deadline(read,Number(process.env.RENDER_QA_READBACK_MS||180000))
  let buffer=Buffer.from(frame.data,'base64')
  if(frame.raw){
    const png=new PNG({width:frame.width,height:frame.height})
    for(let y=0;y<frame.height;y++)buffer.copy(png.data,y*frame.width*4,(frame.height-y-1)*frame.width*4,(frame.height-y)*frame.width*4)
    buffer=PNG.sync.write(png)
  }
  const measure=pixels(buffer)
  expect(measure.maxLuma-measure.minLuma).toBeGreaterThan(15)
  await writeFile(path.join(dir,name+'.png'),buffer)
  const renderedStats=frame.stats as unknown as QaStats
  await writeFile(metadata,JSON.stringify({...meta,pixels:measure,renderedStats},null,2))
  console.info('saved',name,JSON.stringify(measure))
  return {buffer,meta:{...meta,pixels:measure,stats:renderedStats}}
}
function compareFrames(a:Awaited<ReturnType<typeof capture>>,b:Awaited<ReturnType<typeof capture>>,region?:{x:number,y:number,w:number,h:number}){
  return a.buffer&&b.buffer?imageDifference(a.buffer,b.buffer,region):null
}
function verifyCameraReturn(first:Awaited<ReturnType<typeof capture>>,ret:Awaited<ReturnType<typeof capture>>){
  expect(ret.meta.stats.gi?.stateRevision).toEqual(first.meta.stats.gi?.stateRevision)
  expect(ret.meta.stats.gi?.localLamps).toEqual(first.meta.stats.gi?.localLamps)
  expect(ret.meta.canvas).toEqual(first.meta.canvas)
  for(const key of ['x','y','z'] as const)expect(ret.meta.position[key]).toBeCloseTo(first.meta.position[key],3)
  for(const key of ['yaw','pitch','fov'] as const)expect(ret.meta.camera[key]).toBeCloseTo(first.meta.camera[key],4)
  const delta=compareFrames(first,ret)
  if(delta)expect(delta.meanAbsoluteRGB).toBeLessThanOrEqual(1)
  return delta
}
async function setHour(page:Page,hour:'Tag'|'Nacht'|'Abend') {
  const scene=page.locator('.scene-settings'), toggle=scene.locator(':scope > summary')
  if(!(await scene.evaluate(el=>(el as HTMLDetailsElement).open)))await toggle.click()
  const prior=await stats(page)
  await scene.getByRole('button',{name:hour,exact:true}).click()
  await expect(scene.locator('#sun-hour')).toHaveValue(hour==='Tag'?'13.5':hour==='Nacht'?'23':'19')
  await toggle.click()
  console.info('hour',hour)
  await settled(page,(prior.gi?.stateRevision??0)+1)
}
async function setLowSun(page:Page){
  const scene=page.locator('.scene-settings'),toggle=scene.locator(':scope > summary')
  if(!(await scene.evaluate(el=>(el as HTMLDetailsElement).open)))await toggle.click()
  // Summer morning enters the east kitchen/living windows. Verify visibility
  // in the actual frame rather than assuming a shadow from the sun angle.
  let prior=await stats(page)
  await scene.locator('#sun-hour').fill('8')
  await expect(scene.locator('#sun-hour')).toHaveValue('8')
  await settled(page,(prior.gi?.stateRevision??0)+1)
  prior=await stats(page)
  await scene.locator('#lamp-mode').selectOption('off')
  await expect(scene.locator('#lamp-mode')).toHaveValue('off')
  await toggle.click()
  await settled(page,(prior.gi?.stateRevision??0)+1)
}
test('real scene fixed cameras: reference day/night and camera return',async({page},info)=>{
  test.skip(!process.env.RENDER_QA_DIR&&!process.env.RENDER_QA,'Opt-in fixed camera evidence run')
  test.setTimeout(900000)
  const dir=process.env.RENDER_QA_DIR||info.outputPath('references')
  await mkdir(dir,{recursive:true})
  const errors:string[]=[]
  page.on('pageerror',e=>{errors.push(e.message);console.error('page error',e.message)})
  await ready(page)
  const started=Date.now()
  await page.goto(appURL('rundgang'))
  await expect.poll(()=>page.evaluate(()=>window.__house?.mode),{timeout:120000}).toBe('walk')
  console.info('walk loaded',Date.now()-started)
  await settled(page)
  console.info('settled',Date.now()-started,JSON.stringify(await stats(page)))
  await pose(page,'dining')
  await settled(page)
  await capture(page,dir,variant+'-dining-study',{view:'dining',expectedLocal:VIEWS.dining,mode:'march-11:15-auto'})
  await setHour(page,'Tag')
  const day=await capture(page,dir,variant+'-dining-day',{view:'dining',expectedLocal:VIEWS.dining,mode:'summer-13:30-auto'})
  const essential=process.env.RENDER_QA_ESSENTIAL==='1'
  if(!essential){
    for(const n of ['living','kitchen','stairs','terrace'] as const){await pose(page,n);await settled(page);await capture(page,dir,variant+'-'+n+'-day',{view:n,expectedLocal:VIEWS[n]})}
    await pose(page,'dining');await settled(page)
    const ret=await capture(page,dir,variant+'-dining-day-return')
    const delta=verifyCameraReturn(day,ret)
    await writeFile(path.join(dir,'camera-return-day.json'),JSON.stringify({delta,first:day.meta.stats,returned:ret.meta.stats},null,2))

  }
  await setHour(page,'Nacht')
  await pose(page,'dining')
  await settled(page)
  const night=await capture(page,dir,variant+'-dining-night',{view:'dining',expectedLocal:VIEWS.dining,mode:'summer-23:00-auto'})
  if(!essential){
    for(const n of ['living','kitchen'] as const){await pose(page,n);await settled(page);await capture(page,dir,variant+'-'+n+'-night',{view:n,expectedLocal:VIEWS[n]})}
    await pose(page,'dining');await settled(page)
    const ret=await capture(page,dir,variant+'-dining-night-return')
    const delta=verifyCameraReturn(night,ret)
    await writeFile(path.join(dir,'camera-return-night.json'),JSON.stringify({delta,first:night.meta.stats,returned:ret.meta.stats},null,2))

    await setLowSun(page)
    for(const n of ['kitchen','dining'] as const){
      await pose(page,n);await settled(page)
      await capture(page,dir,variant+'-'+n+'-low-sun',{view:n,expectedLocal:VIEWS[n],mode:'summer-08:00-lamps-off'})
    }
  }
  if(process.env.RENDER_QA_AFTER_SMOKE==='1'){
    // Keep the expensive actual renderer alive after PNGs. Move to two rooms
    // and back, then exercise a door in the same live scene with metadata only.
    for(const n of ['living','kitchen','dining'] as const){await pose(page,n);await settled(page)}
    const returned=await capture(page,dir,variant+'-dining-night-return-stats',{},'stats')
    verifyCameraReturn(night,returned)
    const door='EG-tech',first=await moveOpening(page,door,.25)
    const compatible=await stats(page)
    expect(compatible.gi?.ready).toBe(true)
    if(compatible.gi?.pending&&compatible.gi.displayedRevision!==undefined)
      expect(compatible.gi.displayedRevision).toBeLessThanOrEqual(compatible.gi.stateRevision)
    const pending=await capture(page,dir,variant+'-night-local-door-stats',{action:first},'stats')
    const rapid=await page.evaluate(id=>{
      const house=window.__house!
      return [.5,1,.5,0].map(amount=>({amount,actual:house.setOpening!(id,amount),stats:house.lightStats!()}))
    },door)
    for(const step of rapid)expect(step.actual).toBeCloseTo(step.amount,2)
    const final=await settled(page,(await stats(page)).gi?.stateRevision)
    if(final.gi?.displayedRevision!==undefined)expect(final.gi.displayedRevision).toEqual(final.gi.stateRevision)
    const opening=await page.evaluate(id=>window.__house!.snapshot().openings.find(o=>o.id===id),door)
    expect(opening?.amount).toBeCloseTo(0,2)
    await writeFile(path.join(dir,'after-live-stats.json'),JSON.stringify({cameraReturn:{first:night.meta,returned:returned.meta,pixelComparison:false},door:{first,pending:pending.meta,rapid,final,opening}},null,2))
    const upstairs=[]
    for(const n of ['stairs','terrace','ogGallery','dgHall','dgNorth'] as const){
      const actual=await pose(page,n);await settled(page)
      const floor=n.startsWith('dg')?'DG':n.startsWith('og')?'OG':'EG'
      await expect(page.locator('.walk-floor')).toHaveText(floor)
      expect(actual.position.x).toBeCloseTo(VIEWS[n].foot[0]+housePlacement.x,1)
      expect(actual.position.z).toBeCloseTo(VIEWS[n].foot[1]+housePlacement.z,1)
      const mode=process.env.RENDER_QA_UPPER_PNG===n?captureMode:'stats'
      const view=await capture(page,dir,variant+'-'+n+'-night-after-smoke',{view:n,expectedLocal:VIEWS[n],floor},mode)
      expect(view.meta.stats.engine).toBe('ready')
      expect(view.meta.stats.gi?.ready).toBe(true)
      expect(view.meta.stats.gi?.stateRevision).toEqual(final.gi?.stateRevision)
      expect(view.meta.stats.gi?.localLamps).toEqual(final.gi?.localLamps)
      upstairs.push({view:n,floor,meta:view.meta})
    }
    await writeFile(path.join(dir,'after-upper-poses.json'),JSON.stringify(upstairs,null,2))
    console.info('actual app camera return and door stats smoke passed')
  }
  expect(errors).toEqual([])
})

async function waitNewScene(page:Page,mode:'walk'|'orbit'){
  await expect.poll(()=>page.evaluate(expected=>window.__house?.mode===expected&&window.__house!==(window as any).__qaOldHouse,mode),{timeout:180000}).toBe(true)
  return settled(page)
}
async function rememberScene(page:Page){
  await page.evaluate(()=>{(window as any).__qaOldHouse=window.__house})
}

test('rebuild geometry through actual UI: furniture off, edit kitchen window, furniture on',async({page},info)=>{
  test.skip(!process.env.RENDER_QA_DIR&&!process.env.RENDER_QA,'Opt-in rebuild evidence run')
  test.setTimeout(900000)
  const dir=process.env.RENDER_QA_DIR||info.outputPath('references')
  await mkdir(dir,{recursive:true})
  const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message))
  await ready(page)
  await page.goto(appURL('3d'))
  await waitNewScene(page,'orbit')
  const scene=page.locator('.scene-settings'), toggle=scene.locator(':scope > summary')
  const furniture=page.getByRole('button',{name:'Möblierung',exact:true})
  // Exercise the configured West detail path, even if its present plan has no
  // furniture; the independent B1 model oracle exercises real synthetic West.
  await toggle.click()
  await scene.locator('[data-scene-section=grounds] > button').click()
  await rememberScene(page)
  await scene.getByLabel('Nachbar-DHH West').selectOption('detailed')
  await waitNewScene(page,'orbit')
  if(!(await scene.evaluate(el=>(el as HTMLDetailsElement).open)))await toggle.click()
  const grounds=scene.locator('[data-scene-section=grounds] > button')
  if(await grounds.getAttribute('aria-expanded')!=='true')await grounds.click()
  await expect(scene.getByLabel('Nachbar-DHH West')).toHaveValue('detailed')
  await toggle.click()
  const initial=await stats(page)
  await expect(furniture).toHaveAttribute('aria-pressed','true')
  await rememberScene(page)
  await furniture.click()
  await expect(furniture).toHaveAttribute('aria-pressed','false')
  const empty=await waitNewScene(page,'orbit')
  await page.getByRole('button',{name:'Bearbeitungsmodus',exact:true}).click()
  await page.getByRole('button',{name:'Fenster bearbeiten',exact:true}).click()
  const windowEditor=page.getByRole('region',{name:'Fenster bearbeiten',exact:true})
  await windowEditor.getByLabel('Fenster auswählen').selectOption('EG-e04-kitchen')
  await expect(windowEditor.getByLabel('Fenster auswählen')).toHaveValue('EG-e04-kitchen')
  const width=windowEditor.getByLabel('Breite (cm)',{exact:true})
  const oldWidth=Number(await width.inputValue()),newWidth=oldWidth-5
  await rememberScene(page)
  await width.fill(String(newWidth));await width.press('Enter')
  await expect(width).toHaveValue(String(newWidth))
  await expect(windowEditor.getByRole('alert')).toHaveCount(0)
  const editedEmpty=await waitNewScene(page,'orbit')
  await expect(furniture).toHaveAttribute('aria-pressed','false')
  await windowEditor.getByRole('button',{name:'Fenstereditor schließen'}).click()
  await expect(windowEditor).toHaveCount(0)
  await rememberScene(page)
  await furniture.click()
  await expect(furniture).toHaveAttribute('aria-pressed','true')
  const restored=await waitNewScene(page,'orbit')
  await page.getByRole('button',{name:'Bearbeitungsmodus',exact:true}).click()
  await page.getByRole('button',{name:'Fenster bearbeiten',exact:true}).click()
  await windowEditor.getByLabel('Fenster auswählen').selectOption('EG-e04-kitchen')
  await expect(width).toHaveValue(String(newWidth))
  await windowEditor.getByRole('button',{name:'Fenstereditor schließen'}).click()
  await writeFile(path.join(dir,'furniture-window-ui.json'),JSON.stringify({window:'EG-e04-kitchen',oldWidth,newWidth,west:'detailed',initial,empty,editedEmpty,restored,errors},null,2))
  expect(errors).toEqual([])
})

async function moveOpening(page:Page,id:string,amount:number){
  const before=await stats(page)
  const result=await page.evaluate(({id,amount})=>{
    const house=window.__house!,actual=house.setOpening!(id,amount)
    return {actual,opening:house.snapshot().openings.find(o=>o.id===id),stats:house.lightStats!()}
  },{id,amount})
  expect(typeof result.actual).toBe('number')
  expect(result.actual).toBeCloseTo(amount,2)
  await expect.poll(async()=> (await stats(page)).drawAt,{timeout:90000}).toBeGreaterThan(before.drawAt)
  return result
}

test('local opaque door: first changed frame and settled unaffected dining ROI',async({page},info)=>{
  test.skip(!process.env.RENDER_QA_DIR&&!process.env.RENDER_QA,'Opt-in local lighting evidence run')
  test.setTimeout(900000)
  const dir=process.env.RENDER_QA_DIR||info.outputPath('references')
  await mkdir(dir,{recursive:true})
  const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message))
  await ready(page)
  await page.goto(appURL('rundgang'))
  await expect.poll(()=>page.evaluate(()=>window.__house?.mode),{timeout:120000}).toBe('walk')
  await settled(page)
  await setHour(page,'Nacht')
  const id='EG-tech'
  await pose(page,'dining');await settled(page)
  // Tech door is behind this rear-facing view, behind multiple room surfaces.
  // Use normalized ROI inside dining view, no visibility of the moving leaf.
  // Inspect the pixels visually; a >2% change is a diagnostic not proof by itself.
  const roi={x:.72,y:.43,w:.13,h:.16}
  const before=await capture(page,dir,'local-dining-before',{opening:id,roi})
  const first=await moveOpening(page,id,.25)
  const transient=await capture(page,dir,'local-dining-transient',{opening:id,amount:.25,action:first,roi})
  const started=await stats(page)
  await settled(page,started.gi?.stateRevision)
  const after=await capture(page,dir,'local-dining-settled',{opening:id,amount:.25,roi})
  const deltas={transient:compareFrames(before,transient,roi),settled:compareFrames(before,after,roi),wholeTransient:compareFrames(before,transient)}
  await writeFile(path.join(dir,'local-door-deltas.json'),JSON.stringify({roi,deltas,baseline:before.meta.stats,action:transient.meta.stats,settled:after.meta.stats},null,2))
  if(process.env.RENDER_QA_ENFORCE==='1'&&deltas.transient){
    expect(Math.abs(deltas.transient.lumaPercentRange)).toBeLessThanOrEqual(2)
  }
  // Real stepped + reverse movement, including final state guaranteed after
  // successive changes faster than worker solve. Leave door in original pose.
  const sequence=[.50,1,.50,0]
  const movements=[]
  for(const amount of sequence)movements.push(await moveOpening(page,id,amount))
  const last=await stats(page)
  await settled(page,last.gi?.stateRevision)
  const pos=await page.evaluate(id=>window.__house!.snapshot().openings.find(o=>o.id===id),id)
  expect(pos?.amount).toBeCloseTo(0,2)
  expect(movements[0].opening?.tip).not.toEqual(movements[1].opening?.tip)
  for(let i=0;i<3;i++)expect(movements[2].opening!.tip[i]).toBeCloseTo(movements[0].opening!.tip[i],4)
  if(process.env.RENDER_QA_ENFORCE==='1'){
    const final=await stats(page)
    if(final.gi?.displayedRevision!==undefined)expect(final.gi.displayedRevision).toEqual(final.gi.stateRevision)
  }
  const rapid=await page.evaluate(id=>{
    const house=window.__house!
    return [.25,.5,1,.5,0].map(amount=>({amount,actual:house.setOpening!(id,amount),stats:house.lightStats!()}))
  },id)
  for(const step of rapid)expect(step.actual).toBeCloseTo(step.amount,2)
  await settled(page,(await stats(page)).gi?.stateRevision)
  const rapidEnd=await stats(page)
  if(rapidEnd.gi?.displayedRevision!==undefined)expect(rapidEnd.gi.displayedRevision).toEqual(rapidEnd.gi.stateRevision)
  await writeFile(path.join(dir,'local-door-rapid.json'),JSON.stringify({rapid,rapidEnd},null,2))
  // Same actual leaf, now from a near camera facing the affected region.
  await pose(page,'utilityDoor');await settled(page)
  const affectedBefore=await capture(page,dir,'local-utility-before',{opening:id})
  const finalOpen=await moveOpening(page,id,1)
  const affectedTransient=await capture(page,dir,'local-utility-transient',{opening:id,action:finalOpen})
  await settled(page,(await stats(page)).gi?.stateRevision)
  const affectedAfter=await capture(page,dir,'local-utility-settled',{opening:id})
  const affected={transient:compareFrames(affectedBefore,affectedTransient),settled:compareFrames(affectedBefore,affectedAfter)}
  await writeFile(path.join(dir,'local-utility-deltas.json'),JSON.stringify({affected,movements,finalOpen},null,2))
  await moveOpening(page,id,0);await settled(page)
  expect(errors).toEqual([])
})

import { test, expect } from '@playwright/test'
import { PNG } from 'pngjs'
import { housePlacement } from '../src/model'

const mean = (buf:Buffer) => {
 const p=PNG.sync.read(buf);let sum=0;for(let i=0;i<p.data.length;i+=4)sum+=p.data[i]*.2126+p.data[i+1]*.7152+p.data[i+2]*.0722
 return sum/(p.width*p.height)
}
const variation = (a:Buffer,b:Buffer) => {
 const x=PNG.sync.read(a),y=PNG.sync.read(b);if(x.width!==y.width||x.height!==y.height)return 255
 let sum=0;for(let i=0;i<x.data.length;i+=4)sum+=Math.abs(x.data[i]-y.data[i])+Math.abs(x.data[i+1]-y.data[i+1])+Math.abs(x.data[i+2]-y.data[i+2])
 return sum/(x.width*x.height*3)
}
test('single live renderer preserves continuous door movement, walking and automatic light controls',async({page},info)=>{
 test.setTimeout(600000)
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto('/?variante=sitznische2&ansicht=rundgang')
 await expect.poll(()=>page.evaluate(()=>window.__house?.mode),{timeout:120000}).toBe('walk')
 const canvas=page.locator('.scene-container canvas')
 await expect(canvas).toHaveCount(1)
 const doorId='EG-e06-terrace'
 const move=async(x:number,z:number,yaw:number)=>page.evaluate(({x,z,yaw,offset})=>{window.__house!.teleport(x+offset.x,0,z+offset.z);window.__house!.look(yaw)},{x,z,yaw,offset:housePlacement})
 await move(5.85,9.7,Math.PI)
 const state=()=>page.evaluate(id=>window.__house!.snapshot().openings.find(o=>o.id===id)!,doorId)
 const pos=()=>page.evaluate(()=>window.__house!.position())
 const initial=await pos()
 const check=async(amount:number)=>{
   const reached=await page.evaluate(({id,amount})=>(window.__house as any).setOpening(id,amount),{id:doorId,amount})
   expect(reached===true || (typeof reached==='number' && Math.abs(reached-amount)<.011)).toBe(true)
   return state()
 }
 const closed=await check(0)
 const quarter=await check(.25),half=await check(.5),back=await check(.25),opened=await check(1)
 expect(variationOfTip(closed.tip,quarter.tip)).toBeGreaterThan(.005)
 expect(variationOfTip(half.tip,back.tip)).toBeGreaterThan(.005)
 expect(variationOfTip(quarter.tip,back.tip)).toBeLessThan(.005)
 expect(variationOfTip(opened.tip,closed.tip)).toBeGreaterThan(.2)
 const after=await pos();expect(Math.hypot(after.x-initial.x,after.z-initial.z)).toBeLessThan(.03)
 // Walk through open terrace aperture (not a teleport through the wall).
 await move(4.68,9.65,Math.PI)
 await page.keyboard.down('KeyW')
 try{await expect.poll(async()=> (await pos()).z,{timeout:90000}).toBeGreaterThan(10.73+housePlacement.z)}finally{await page.keyboard.up('KeyW')}
 await page.evaluate(()=>window.__house!.look(0));await page.keyboard.down('KeyW')
 try{await expect.poll(async()=> (await pos()).z,{timeout:90000}).toBeLessThan(9.86+housePlacement.z)}finally{await page.keyboard.up('KeyW')}
 // Return to a clear dining camera; keep same perspective throughout the lighting check.
 await move(6.48,6.37,Math.atan2(6.48-4.35,6.37-8.55))
 const scene=page.locator('.scene-settings'),toggle=scene.locator(':scope > summary')
 await toggle.click();await scene.getByRole('button',{name:'Tag',exact:true}).click()
 await expect(page.getByLabel('Renderqualität')).toHaveCount(0)
 const settings=scene.locator('[data-scene-section=light] > button')
 await settings.click()
 const extension=page.locator('#raffstore-extension'), tilt=page.locator('#raffstore-tilt')
 await extension.fill('0');await tilt.fill('0')
 await toggle.click()
 const clear=await canvas.screenshot({path:info.outputPath('day-shades-up.png'),timeout:90000})
 await toggle.click();await expect(settings).toHaveAttribute('aria-expanded','true');await extension.fill('0.5');await tilt.fill('45');await toggle.click()
 const halfShade=await canvas.screenshot({path:info.outputPath('day-shades-half.png'),timeout:90000})
 expect(variation(clear,halfShade)).toBeGreaterThan(.2)
 await toggle.click();await expect(settings).toHaveAttribute('aria-expanded','true');await extension.fill('1');await tilt.fill('75');await toggle.click()
 const darkShade=await canvas.screenshot({path:info.outputPath('day-shades-down.png'),timeout:90000})
 expect(variation(halfShade,darkShade)).toBeGreaterThan(.2)
 await toggle.click();await scene.getByRole('button',{name:'Nacht',exact:true}).click();await page.locator('#lamp-mode').selectOption('off');await toggle.click()
 const nightOff=await canvas.screenshot({path:info.outputPath('night-lamps-off.png'),timeout:90000})
 await toggle.click();await page.locator('#lamp-mode').selectOption('on');await toggle.click()
 const nightOn=await canvas.screenshot({path:info.outputPath('night-lamps-on.png'),timeout:90000})
 expect(mean(nightOn)).toBeGreaterThan(mean(nightOff)+3)
 expect(errors).toEqual([])
})
function variationOfTip(a:number[],b:number[]){return Math.hypot(...a.map((v,i)=>v-b[i]))}

import { test,expect } from '@playwright/test'
import { housePlacement } from '../src/model'

test('tapping a physical lamp switches only that lamp and tapping again restores it',async({page},info)=>{
 test.setTimeout(600000)
 await page.goto('/?variante=sitznische2&ansicht=rundgang')
 await expect.poll(()=>page.evaluate(()=>window.__house?.mode),{timeout:120000}).toBe('walk')
 const id='EG-pendant-1',other='EG-kitchen-peninsula'
 const get=async(id:string)=>page.evaluate(id=>window.__house!.lamp!(id)!,id)
 const canvas=page.locator('.scene-container canvas')
 await expect(canvas).toBeVisible()
 await page.evaluate(({x,z})=>window.__house!.teleport(6.48+x,0,6.37+z),housePlacement)
 const {point}=await get(id)
 await page.evaluate(([x,y,z])=>window.__house!.lookAt!(x,y,z),point)
 const bounds=(await canvas.boundingBox())!
 // The render loop updates the walk camera matrices asynchronously.
 await expect.poll(async()=>{const {screen}=await get(id);return Math.hypot(screen.x-bounds.x-bounds.width/2,screen.y-bounds.y-bounds.height/2)},{timeout:120000}).toBeLessThan(3)
 await expect.poll(async()=> (await get(id)).emissive).toBe(0)
 const click=async()=>{
  const {screen}=await get(id)
  if(info.project.name==='mobile')await page.touchscreen.tap(screen.x,screen.y)
  else await page.mouse.click(screen.x,screen.y)
 }
 await click()
 await expect.poll(async()=> (await get(id)).emissive,{timeout:60000}).toBeGreaterThan(1)
 expect((await get(other)).emissive).toBe(0)
 await click()
 await expect.poll(async()=> (await get(id)).emissive,{timeout:60000}).toBe(0)
 expect((await get(other)).emissive).toBe(0)
})

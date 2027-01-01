import { test,expect } from '@playwright/test'

// Use the actual walk canvas and pointer event path, not a direct TV toggle.
test('The Frame art mode can be switched on and off with the usual walk controls',async({page},info)=>{
  test.setTimeout(300000)
  await page.goto('/?variante=sitznische2&ansicht=rundgang')
  await expect.poll(()=>page.evaluate(()=>window.__house?.mode),{timeout:120000}).toBe('walk')
  const get=()=>page.evaluate(()=>window.__house!.frameTV!()!)
  const canvas=page.locator('.scene-container canvas')
  await expect(canvas).toBeVisible()
  const tv=await get()
  expect(tv.emissive).toBeGreaterThan(0)
  await page.evaluate(({point,front})=>{
    window.__house!.teleport(point[0]+front[0]*.90,0,point[2]+front[2]*.90)
    window.__house!.lookAt!(point[0],point[1],point[2])
  },tv)
  const bounds=(await canvas.boundingBox())!
  await expect.poll(async()=>{const {screen}=await get();return Math.hypot(screen.x-bounds.x-bounds.width/2,screen.y-bounds.y-bounds.height/2)},{timeout:120000}).toBeLessThan(3)
  const click=async()=>{
    const {screen}=await get()
    if(info.project.name==='mobile')await page.touchscreen.tap(screen.x,screen.y)
    else await page.mouse.click(screen.x,screen.y)
  }
  await click()
  await expect.poll(async()=>(await get()).emissive,{timeout:60000}).toBe(0)
  await click()
  await expect.poll(async()=>(await get()).emissive,{timeout:60000}).toBeGreaterThan(0)
})

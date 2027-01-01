import {test,expect} from '@playwright/test'

for(const variant of ['', 'sitznische2'])test('oak floor finish picker persists without moving the camera '+(variant||'E3.1'),async({page},info)=>{
  test.setTimeout(300_000)
  const url='/?ansicht=rundgang'+(variant?'&variante='+variant:'')
  const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message))
  await page.goto(url)
  await expect.poll(()=>page.evaluate(()=>window.__house?.mode),{timeout:120_000}).toBe('walk')
  const camera=await page.evaluate(()=>window.__house!.cameraView!())
  const canvas=page.locator('.scene-container canvas')
  await expect(canvas).toBeVisible()
  const toggle=page.locator('.scene-settings > summary')
  const open=async()=>{
    await toggle.click()
    await page.locator('[data-scene-section="interior"] > button').click()
    await expect(page.getByRole('group',{name:'Eichendielen Oberfläche'})).toBeVisible()
  }
  await open()
  const picks=page.locator('.oak-floor-option')
  await expect(picks).toHaveCount(4)
  await expect.poll(()=>picks.locator('img').evaluateAll(imgs=>imgs.every(x=>(x as HTMLImageElement).naturalWidth>0))).toBe(true)
  await expect(picks.first()).toHaveAttribute('aria-pressed','true')
  await expect.poll(()=>page.locator('.settings-body').evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true)
  for(const name of ['Eiche weiß geölt','Eiche sand geölt','Eiche geräuchert']){
    const option=page.getByRole('button',{name,exact:true})
    await option.click()
    await expect(option).toHaveAttribute('aria-pressed','true')
  }
  const after=await page.evaluate(()=>window.__house!.cameraView!())
  expect(after).toEqual(camera)
  await page.locator('.settings-body').getByRole('button',{name:'Szeneneinstellungen schließen'}).click()
  await page.reload()
  await expect.poll(()=>page.evaluate(()=>window.__house?.mode),{timeout:120_000}).toBe('walk')
  await open()
  await expect(page.getByRole('button',{name:'Eiche geräuchert',exact:true})).toHaveAttribute('aria-pressed','true')
  expect(errors).toEqual([])
  await page.screenshot({path:info.outputPath('oak-floor-picker.png')})
})

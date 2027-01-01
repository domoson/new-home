import {expect,test,type Page} from '@playwright/test'

async function openSlider(page:Page){
  const menu=page.locator('.scene-settings'),summary=menu.locator(':scope > summary'),light=menu.locator('[data-scene-section="light"] > button')
  if(!(await menu.evaluate((el:HTMLDetailsElement)=>el.open)))await summary.click()
  if(await light.getAttribute('aria-expanded')!=='true')await light.click()
  const slider=menu.getByRole('slider',{name:'Belichtung',exact:true});await expect(slider).toBeVisible();return slider
}
async function stats(page:Page){return page.evaluate(()=>window.__house?.lightStats?.() as any)}
async function settled(page:Page){await expect.poll(async()=>{const s=await stats(page);return s?.gi?.settled===true&&!s.gi.pending},{timeout:180000}).toBe(true);return stats(page)}

test('one EV slider adjusts only displayed exposure; preference survives reload and 3D mode',async({page})=>{
  test.setTimeout(600000)
  const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message))
  await page.goto('/?variante=sitznische2&ansicht=rundgang')
  await expect.poll(()=>page.evaluate(()=>window.__house?.mode),{timeout:120000}).toBe('walk')
  const before=await settled(page),slider=await openSlider(page)
  await expect(slider).toHaveValue('0');await expect(slider).toHaveAttribute('aria-valuetext','0 EV · automatisch')
  await slider.fill('1');await expect(slider).toHaveValue('1');await expect(slider).toHaveAttribute('aria-valuetext','+1,0 EV')
  await expect.poll(async()=> (await stats(page))?.exposure).toBeCloseTo(before.exposure*2,8)
  await expect.poll(async()=> (await stats(page))?.drawAt,{timeout:60000}).toBeGreaterThan(before.drawAt)
  const after=await stats(page)
  expect(after.gi.stateRevision).toBe(before.gi.stateRevision)
  expect(after.gi.revision).toBe(before.gi.revision)
  expect(after.gi.localLamps).toEqual(before.gi.localLamps)
  expect(after.gi.pending).toBe(false)
  await page.reload();await expect.poll(()=>page.evaluate(()=>window.__house?.mode),{timeout:120000}).toBe('walk')
  await expect(await openSlider(page)).toHaveValue('1')
  await page.getByRole('button',{name:'3D',exact:true}).click()
  await expect.poll(()=>page.evaluate(()=>window.__house?.mode),{timeout:120000}).toBe('orbit')
  await expect(await openSlider(page)).toHaveValue('1')
  await page.getByRole('button',{name:'Belichtung zurücksetzen'}).click()
  await expect(page.getByRole('slider',{name:'Belichtung',exact:true})).toHaveValue('0')
  expect(errors).toEqual([])
})

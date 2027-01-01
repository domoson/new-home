import {expect,test} from '@playwright/test'
test('east fixed and kitchen windows have individually tiltable raffstores in app',async({page})=>{
  test.setTimeout(300_000)
  const errors:string[]=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.goto('/?variante=sitznische2')
  const ids=['EG-e04-kitchen','EG-e05-living-fixed']
  for(const id of ids)await expect(page.locator('[data-raffstore="'+id+'"]')).toHaveAttribute('data-sunshade-kind','raffstore')
  console.info('2D shade kind verified')
  await page.getByRole('button',{name:'3D',exact:true}).click()
  const toggle=page.locator('.scene-settings > summary')
  await expect(toggle).toBeVisible({timeout:120_000})
  await toggle.click()
  await page.locator('[data-scene-section="light"] > button').click()
  const target=page.locator('#raffstore-target'),extension=page.locator('#raffstore-extension'),tilt=page.locator('#raffstore-tilt')
  for(const id of ids)await expect(target.locator('option[value="'+id+'"]')).toContainText('Raffstore',{timeout:120_000})
  console.info('3D target list verified')
  await target.selectOption(ids[0]);await extension.fill('0.75');await tilt.fill('60')
  await expect(tilt).toHaveValue('60')
  await target.selectOption(ids[1]);await expect(extension).toHaveValue('0');await expect(tilt).toHaveValue('30')
  await extension.fill('0.4');await tilt.fill('15')
  await target.selectOption(ids[0]);await expect(extension).toHaveValue('0.75');await expect(tilt).toHaveValue('60')
  await target.selectOption('');await tilt.fill('45')
  for(const id of ids){await target.selectOption(id);await expect(tilt).toHaveValue('45')}
  await expect(extension).toHaveValue('0.4')
  expect(errors).toEqual([])
})

import {test,expect} from '@playwright/test'

test('terrace shade is selectable under Garten & Umgebung and persists through view switches and reload',async({page})=>{
  test.setTimeout(180_000)
  await page.goto('/?variante=sitznische2&ansicht=3d')
  const scene=page.locator('.scene-settings')
  const toggle=scene.locator(':scope > summary')
  await expect(toggle).toBeVisible({timeout:90000});await toggle.click()
  await scene.locator('[data-scene-section=grounds] > button').click()
  const shade=scene.getByLabel('Beschattung',{exact:true})
  await expect(shade).toHaveValue('none')
  for(const option of ['umbrella','awning','sail','pergola']){
    await shade.selectOption(option)
    await expect(shade).toHaveValue(option)
    await expect(scene.getByText('Keine zusätzliche Fläche',{exact:false})).toBeVisible()
  }
  await page.keyboard.press('Escape')
  await page.getByRole('button',{name:'2D',exact:true}).click()
  await expect(page.locator('[data-terrace-shade-plan=pergola]')).toBeVisible()
  await expect(page.locator('[data-shade-support]')).toHaveCount(2)
  await page.reload()
  // The URL opens 3D again; the selected option is not cleared.
  await expect(toggle).toBeVisible({timeout:90000});await toggle.click()
  await scene.locator('[data-scene-section=grounds] > button').click()
  await expect(shade).toHaveValue('pergola');await shade.selectOption('none')
  await page.keyboard.press('Escape')
  await page.getByRole('button',{name:'2D',exact:true}).click()
  await expect(page.locator('[data-terrace-shade-plan]')).toHaveCount(0)
})

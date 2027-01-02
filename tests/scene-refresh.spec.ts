import { test, expect } from '@playwright/test'

test('explicit refresh rebuilds the scene and light in both views without losing unsaved options', async ({page}) => {
  test.setTimeout(480_000)
  const errors: string[] = []
  page.on('pageerror', e => errors.push(e.message))
  await page.goto('/?variante=sitznische2&ansicht=rundgang')
  const refresh = page.getByRole('button', {name:'Raummodell und Licht neu berechnen'})
  const canvas = page.locator('.scene-container canvas')
  const ready = async () => {
    await expect(refresh).toBeVisible({timeout:120_000})
    await page.waitForFunction(() => !!window.__house?.lightStats?.().gi, null, {timeout:180_000})
    await expect(canvas).toHaveAttribute('data-realtime-lighting','ready',{timeout:180_000})
    await expect(canvas).toHaveCount(1)
  }
  await ready()
  await expect(page.getByRole('button',{name:'Mausblick'})).toBeVisible()
  await expect(page.getByRole('button',{name:'Tür öffnen oder schließen',exact:true})).toHaveCount(0)
  await expect(page.getByRole('button',{name:'Zoom zurücksetzen',exact:true})).toHaveCount(0)
  const settings = page.getByLabel('Szeneneinstellungen',{exact:true})
  const close = page.getByRole('button',{name:'Szeneneinstellungen schließen'})
  const interior = page.getByRole('button',{name:/Innenmaterialien/})
  const ceiling = page.getByLabel('Deckenoberfläche · EG',{exact:true})
  const stairs = page.locator('fieldset').filter({has:page.getByText('Eichentreppe',{exact:true})}).locator('select')
  const doorColor = page.getByRole('button',{name:'Innentüren Hellgrau',exact:true})
  await settings.click()
  await interior.click()
  await ceiling.selectOption('beams-whitewashed')
  await doorColor.click()
  // The stair construction causes its own full geometry update, so apply last.
  await stairs.selectOption('white')
  await ready()
  // The scene menu is recreated when the geometry rebuilds; open it again.
  if ((await page.locator('.scene-settings').getAttribute('open')) === null) await settings.click()
  await page.getByLabel('Licht · Haus Ost').selectOption('on')
  await close.click()
  const verifyInterior = async () => {
    await settings.click()
    if (!(await ceiling.isVisible())) await interior.click()
    await expect(ceiling).toHaveValue('beams-whitewashed')
    await expect(stairs).toHaveValue('white')
    await expect(doorColor).toHaveAttribute('aria-pressed','true')
    await expect(page.getByLabel('Licht · Haus Ost')).toHaveValue('on')
    await close.click()
  }
  const restart = async () => {
    const priorCanvas = (await canvas.elementHandle())!
    const priorScene = await page.evaluateHandle(() => window.__house!)
    await refresh.click()
    await ready()
    expect(await page.evaluate(({priorScene,priorCanvas}) =>
      window.__house !== priorScene &&
      document.querySelector('.scene-container canvas') !== priorCanvas &&
      !priorCanvas.isConnected, {priorScene,priorCanvas})).toBe(true)
    expect(await page.evaluate(() => window.__house!.lightStats!().actualLampMode)).toBe('on')
    await priorScene.dispose()
    await priorCanvas?.dispose()
  }
  await restart()
  await verifyInterior()
  const orbit = page.locator('.mode-tabs button').filter({hasText:'3D'})
  await orbit.click()
  await page.waitForFunction(() => window.__house?.mode === 'orbit')
  await ready()
  await expect(page.getByRole('button',{name:'Mausblick'})).toHaveCount(0)
  // Mobile edit, refresh and perspective controls must not overlap.
  if (page.viewportSize()!.width <= 700) {
    const edit = (await page.getByRole('button',{name:'Bearbeitungsmodus'}).boundingBox())!
    const reload = (await refresh.boundingBox())!
    const presets = (await page.getByLabel('Außenperspektive auswählen').boundingBox())!
    expect(edit.x + edit.width).toBeLessThanOrEqual(reload.x)
    expect(reload.x + reload.width).toBeLessThanOrEqual(presets.x)
  }
  await restart()
  await page.getByRole('button',{name:'Rundgang',exact:true}).click()
  await page.waitForFunction(() => window.__house?.mode === 'walk')
  await ready()
  await verifyInterior()
  expect(errors).toEqual([])
})

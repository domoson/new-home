import { expect, test } from '@playwright/test'

test('Familie lädt erst bei Bedarf, lässt sich anhalten und wechselt das Stockwerk', async ({ page }) => {
  test.setTimeout(180000)
  const errors: string[] = []
  const downloads: number[] = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('response', r => { if (r.url().endsWith('/family/family.glb')) downloads.push(r.status()) })
  await page.goto('/')
  await page.getByRole('button', { name: 'EG', exact: true }).click()
  await page.getByRole('button', { name: '3D', exact: true }).click()
  await page.locator('.scene-settings summary').click()
  const visible = page.getByRole('checkbox', { name: 'Personen', exact: true })
  const moving = page.getByRole('checkbox', { name: 'Dezente Bewegung', exact: true })
  await expect(visible).not.toBeChecked()
  await expect(moving).toBeDisabled()
  expect(downloads).toEqual([])
  await visible.check()
  const state = () => page.evaluate(() => window.__house?.people?.())
  await expect.poll(async () => (await state())?.loaded).toBe(4)
  expect(downloads).toEqual([200])
  await moving.check()
  const first = (await state())?.turns
  await expect.poll(async () => (await state())?.turns).not.toEqual(first)
  await moving.uncheck()
  const stationary = (await state())?.turns
  await page.locator('.scene-settings summary').click()
  await page.waitForTimeout(300)
  expect((await state())?.turns).toEqual(stationary)
  await page.getByRole('button', { name: 'OG', exact: true }).click()
  await expect.poll(async () => (await state())?.floor).toBe('OG')
  await expect.poll(async () => (await state())?.loaded).toBe(4)
  await page.locator('.scene-settings summary').click()
  await expect(moving).not.toBeChecked()
  await visible.uncheck()
  await expect.poll(async () => (await state())?.visible).toBe(false)
  expect(errors).toEqual([])
})

test('Reduzierte Bewegung hält alle Figuren in Ruhe', async ({ page }) => {
  test.setTimeout(90000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await page.getByRole('button', { name: '3D', exact: true }).click()
  await page.locator('.scene-settings summary').click()
  await page.getByRole('checkbox', { name: 'Personen', exact: true }).check()
  await page.getByRole('checkbox', { name: 'Dezente Bewegung', exact: true }).check()
  const state = () => page.evaluate(() => window.__house?.people?.())
  await expect.poll(async () => (await state())?.loaded).toBe(4)
  const before = (await state())?.turns
  await page.locator('.scene-settings summary').click()
  await page.waitForTimeout(430)
  expect((await state())?.turns).toEqual(before)
})

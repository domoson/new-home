import { expect, test } from '@playwright/test'

test('E3.1: bodentiefe Südfront in Grundriss, 3D und Rundgang', async ({ page }) => {
  const pageErrors: string[] = []
  page.on('pageerror', error => pageErrors.push(error.message))
  await page.goto('/')
  await page.getByRole('button', { name: 'EG', exact: true }).click()
  const plan = page.getByRole('img', { name: 'Grundriss Erdgeschoss' })
  const fixed = plan.locator('[data-opening="e06w-living-south"]')
  const door = plan.locator('[data-opening="e06-terrace"]')
  await expect(fixed.locator('rect').first()).toHaveAttribute('width', '1.09')
  await expect(door.locator('rect').first()).toHaveAttribute('width', '3.03')
  await expect(door.locator('[data-terrace-swing]')).toHaveCount(1)
  expect(await fixed.evaluate(el => (el as SVGGElement).transform.baseVal.getItem(0).matrix.e)).toBeCloseTo(2.58, 5)
  expect(await door.evaluate(el => (el as SVGGElement).transform.baseVal.getItem(0).matrix.e)).toBeCloseTo(3.67, 5)

  await page.getByRole('button', { name: '3D', exact: true }).click()
  await page.getByRole('button', { name: 'Bearbeitungsmodus' }).click({ timeout: 45000 })
  await page.getByRole('button', { name: 'Fenster bearbeiten', exact: true }).click()
  const editor = page.getByRole('region', { name: 'Fenster bearbeiten', exact: true })
  const chooser = editor.getByRole('combobox', { name: /Fenster ausw/ })
  await chooser.selectOption('EG-e06w-living-south')
  await expect(editor.getByRole('spinbutton', { name: /^Breite/ })).toHaveValue('109')
  await chooser.selectOption('EG-e06-terrace')
  await expect(editor.getByRole('spinbutton', { name: /^Breite/ })).toHaveValue('303')
  await expect(editor.getByRole('button', { name: /Fensterfl.gel 1/ })).toBeVisible()

  await page.getByRole('button', { name: 'Rundgang', exact: true }).click()
  await expect.poll(() => page.evaluate(() => window.__house?.mode), { timeout: 45000 }).toBe('walk')
  expect(await page.evaluate(() => window.__house?.snapshot().openings.filter(opening => opening.id.startsWith('EG-e06')).map(opening => opening.id))).toEqual(['EG-e06-terrace'])
  expect(pageErrors).toEqual([])
})

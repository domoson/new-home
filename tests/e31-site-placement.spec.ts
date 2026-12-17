import { expect, test } from '@playwright/test'

test('Außenanlagen zeigt den EG-Abstandsplan für Ost und Modellannahmen separat für West', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto('/')
  await page.getByRole('button', { name: 'Außenanlagen', exact: true }).click()
  const plan = page.getByRole('img', { name: 'Außenanlagenplan' })
  await plan.locator('[data-site-object="house-east"]').focus()
  await page.keyboard.press('Enter')
  const east = plan.locator('[data-setbacks="east"]')
  await expect(east.locator('[data-setback-face]')).toHaveCount(3)
  await expect(east.locator('[data-setback-face="north"]')).toHaveAttribute('data-maximum', '3.27')
  await expect(east.locator('[data-setback-face="gable"]')).toHaveAttribute('data-maximum', '4.27')
  await expect(page.getByText('Nordwestecke bis Nordgrenze', { exact: false })).toContainText('3,35 m')
  await plan.locator('[data-site-object="house-west"]').focus()
  await page.keyboard.press('Enter')
  const west = plan.locator('[data-setbacks="west"]')
  await expect(west.locator('[data-setback-face="return-south"]')).toHaveCount(1)
  await expect(page.getByText('ART. 6 BAYBO · MODELLANNAHME')).toBeVisible()
  expect(errors).toEqual([])
})

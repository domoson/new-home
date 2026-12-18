import { expect, test } from '@playwright/test'

test('Außenanlagen uses the five-point cadastral contour and the equal split', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto('/')
  await page.getByRole('button', { name: 'Außenanlagen', exact: true }).click()
  const plan = page.getByRole('img', { name: 'Außenanlagenplan' })
  const contour = await plan.locator('[data-survey-boundary]').getAttribute('points')
  expect(contour?.trim().split(/\s+/)).toHaveLength(5)
  await expect(plan.locator('[data-survey-division="50:50"]')).toHaveCount(1)
  await expect(plan.getByRole('button', { name: /^Zaun / }).last()).toHaveAccessibleName(/2,696 m/)
  await expect(page.getByText('Je Hälfte · exakt 50 %')).toHaveCount(1)
  expect(errors).toEqual([])
})

test('Baufeld opens the aerial comparison in the adjusted site frame', async ({ page }) => {
  test.setTimeout(120000)
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto('/')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await button('Außenanlagen').click()
  await button('3D').click()
  await button('Bestand vergleichen').click({ timeout: 85000 })
  await expect(button('Altbestand')).toHaveAttribute('aria-pressed', 'true')
  await button('Baufeld').click()
  await page.getByRole('checkbox', { name: 'Luftbild einblenden' }).check()
  await expect(page.getByRole('link', { name: /13.06.2025/ })).toBeVisible({ timeout: 20000 })
  await button('Neubau').click()
  await expect(button('Neubau')).toHaveAttribute('aria-pressed', 'true')
  expect(errors).toEqual([])
})

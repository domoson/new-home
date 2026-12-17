import { expect, test } from '@playwright/test'

test('Außenanlagen schaltet Gartenflächen mit Gesamt und Frei um', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto('/')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await expect(button('Gartenflächen')).toHaveCount(0)
  await button('Außenanlagen').click()
  const plan = page.getByRole('img', { name: 'Außenanlagenplan' })
  const panel = page.getByRole('region', { name: 'Gartenflächen eurer Osthälfte' })
  await button('Gartenflächen').click()
  await expect(panel).toBeVisible()
  await expect(panel.getByRole('row')).toHaveCount(5)
  await expect(plan.locator('[data-garden-zone]')).toHaveCount(3)
  for (const zone of ['south', 'east', 'north']) {
    const values = await panel.locator(`[data-garden-areas="${zone}"] td`).allTextContents()
    const parse = (value: string) => Number.parseFloat(value.replace(',', '.'))
    expect(parse(values[0])).toBeGreaterThan(parse(values[1]))
  }
  await expect(button('Frei')).toHaveAttribute('aria-pressed', 'true')
  await expect(plan.locator('[data-garden-layer="net"] mask')).toHaveCount(1)
  await button('Gesamt').click()
  await expect(plan.locator('[data-garden-layer="gross"]')).toHaveCount(1)
  await expect(plan.locator('[data-garden-layer="gross"] mask')).toHaveCount(0)
  await expect(button('Gesamt')).toHaveAttribute('aria-pressed', 'true')
  if (process.env.GARDEN_PREVIEW) await page.screenshot({ path: `${process.env.GARDEN_PREVIEW}/garten-${test.info().project.name}.png` })
  await button('Maßband').click()
  await expect(panel).toHaveCount(0)
  await expect(plan.locator('[data-garden-layer]')).toHaveCount(0)
  expect(errors).toEqual([])
})

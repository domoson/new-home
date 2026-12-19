import { expect, test } from '@playwright/test'

test('E3.1 DG shows the incoming OG flight and its matching slab opening', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'DG', exact: true }).click()
  const plan = page.getByRole('img', { name: 'Grundriss Dachgeschoss' })
  const stair = plan.locator('[data-stair="half-turn-winder"]')
  await expect(stair).toHaveAttribute('data-stair-source', 'OG')
  await expect(stair.locator('[data-step]')).toHaveCount(15)
  await expect(stair.locator('[data-hidden-step="true"]')).toHaveCount(0)
  await expect(stair.locator('[data-step="step-15"]')).toHaveAttribute('points', /2\.534,3\.901/)
  for (const [part, edge] of [[1, 2.534], [2, 2.499]]) {
    const opening = stair.locator(`[data-stair-opening="${part}"]`)
    const end = Number(await opening.getAttribute('x')) + Number(await opening.getAttribute('width'))
    expect(end).toBeCloseTo(edge, 5)
  }
})

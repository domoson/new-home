import { expect, test } from '@playwright/test'

test('east utility rooms show source, exact size, and contract status separately', async ({ page }) => {
  await page.goto('/')
  const openSidebarIfMobile = async () => {
    const toggle = page.locator('.mobile-room-toggle')
    if (await toggle.isVisible() && !await page.locator('.sidebar.is-open').count()) await toggle.click()
  }
  await openSidebarIfMobile()
  await page.getByRole('button', { name: /Technik.*Zubehör/ }).click()
  await openSidebarIfMobile()
  await page.getByText('Geräte, Maße und Angebotsstatus').click()
  const equipment = page.locator('.utility-equipment')
  await expect(equipment.getByText('Viessmann Vitocal 250-A · Inneneinheit IDU-A')).toBeVisible()
  await expect(equipment.getByText('45 × 36 × 92 cm · Modell im Angebot')).toBeVisible()
  await expect(page.locator('[data-furniture="vitocell-tank"]')).toHaveCount(1)
  await expect(page.locator('[data-furniture="battery-inverter"]')).toHaveCount(0)

  if (await page.locator('.sidebar.is-open').count()) await page.locator('.mobile-room-toggle').click()
  await page.getByRole('button', { name: 'OG', exact: true }).click()
  // The detail element may stay open when React preserves it across floors.
  await openSidebarIfMobile()
  await page.getByRole('button', { name: /Technik \/ HWR/ }).click()
  await openSidebarIfMobile()
  if (!await equipment.evaluate(e => (e as HTMLDetailsElement).open)) await equipment.locator('summary').click()
  await expect(equipment.getByText('83,7 × 59,9 × 77,7 cm · Option im Angebot')).toBeVisible()
  await expect(equipment.getByText('kein Gerät im Angebot', {exact:false})).toHaveCount(2)
  await expect(page.locator('[data-furniture="kwl-unit"]')).toHaveCount(1)
  await expect(page.locator('[data-furniture="dryer"]')).toHaveCount(1)
})

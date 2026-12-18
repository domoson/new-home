import { expect, test } from '@playwright/test'

test('DG shows the open roof in the floor plan, both sections and the walkthrough', async ({ page }) => {
  test.setTimeout(150_000)
  await page.goto('/')
  await page.getByRole('button', { name: 'DG', exact: true }).click()
  await expect(page.locator('[data-roof-window]')).toHaveCount(2)
  await page.getByRole('button', { name: 'Querschnitt', exact: true }).click()
  const section = page.getByRole('img', { name: 'Gebäudeschnitt Nord–Süd' })
  await expect(section).toContainText('DG offen')
  await expect(section).toContainText('bis 3,747 m')
  await expect(section.locator('[data-attic-ceiling]')).toHaveCount(0)

  await page.locator('#section-axis').selectOption('EW')
  const slider = page.locator('#section-position')
  await slider.fill('5.3')
  const transverse = page.getByRole('img', { name: 'Gebäudeschnitt West–Ost' })
  await expect(transverse).toContainText('DG lichte Höhe 3,743 m')
  await slider.fill('2')
  await expect(transverse).toContainText('DG lichte Höhe 1,442 m')

  await page.getByRole('button', { name: '3D', exact: true }).click()
  await expect(page.locator('canvas')).toBeVisible({ timeout: 60_000 })
  await page.getByRole('button', { name: 'Rundgang', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Rundgang', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('canvas')).toBeVisible({ timeout: 60_000 })
})

test('there is no false ceiling or light gap above the east room divider', async ({ page }) => {
  await page.goto('/')
  const result = await page.evaluate(async () => {
    const THREE = await import('/node_modules/.vite/deps/three.js')
    const { buildScene } = await import('/src/scene.ts')
    const { elevations, housePlacement, roofInnerElevation } = await import('/src/model.ts')
    const model = buildScene('DG', true, true, false, false, true, {}, {}, 'detailed')
    const east = model.group.getObjectByName('house-east')!
    const west = model.group.getObjectByName('house-west')!
    const heights = [4.6, 6].map(z => {
      const ray = new THREE.Raycaster(new THREE.Vector3(5.3 + housePlacement.x, elevations.DG + 1.6, z + housePlacement.z), new THREE.Vector3(0, 1, 0))
      const [hit] = ray.intersectObjects(east.children, true)
      return { object: hit?.object.name, difference: (hit?.point.y ?? 0) - roofInnerElevation(z) }
    })
    const towardDivider = new THREE.Raycaster(new THREE.Vector3(5.3 + housePlacement.x, elevations.DG + 3.2, 4.9 + housePlacement.z), new THREE.Vector3(0, 0, 1), 0, .7)
    const divider = towardDivider.intersectObjects(east.children, true)[0]?.object.name
    const westPanels = west.children.filter(object => object.name === 'attic-ceiling').length
    model.dispose()
    return { heights, divider, westPanels }
  })
  for (const height of result.heights) {
    expect(height.object).toBe('main-roof-core')
    expect(Math.abs(height.difference)).toBeLessThan(.005)
  }
  expect(result.divider).toBe('DG-wall-dg_child_separator')
  expect(result.westPanels).toBe(3)
})

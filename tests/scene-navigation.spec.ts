import { test, expect } from '@playwright/test'

type LightRevision = { revision: number; stateRevision: number }

test('orbit, walk, rooms and floors share the live scene', async ({page}) => {
  test.setTimeout(480_000)
  const errors: string[] = []
  page.on('pageerror', e => errors.push(e.message))
  await page.goto('/?variante=sitznische2&ansicht=3d')
  await page.waitForFunction(() => !!window.__house?.lightStats?.().gi, null, {timeout: 240_000})
  const canvas = await page.locator('.scene-container canvas').elementHandle()
  const scene = await page.evaluateHandle(() => window.__house!)
  const door = 'EG-e06-terrace'
  const start = await page.evaluate(id => {
    const h = window.__house!
    const opening = h.setOpening!(id, .6)
    const {revision,stateRevision} = h.lightStats!().gi as LightRevision
    return { position: h.position(), opening, revision, stateRevision }
  }, door)
  expect(start.opening).toBeCloseTo(.6)
  const walk = page.getByRole('button', {name:'Rundgang', exact:true})
  const orbit = page.locator('.mode-tabs button').filter({hasText:'3D'})
  const floor = (id: string) => page.locator('.floor-tabs button').filter({hasText:id})
  const waitMode = (mode: string) => page.waitForFunction(m => window.__house?.mode === m, mode, {timeout:120_000})
  await walk.click()
  await waitMode('walk')
  for (const [id,y] of [['OG',3.03],['EG',0],['DG',6.03]] as const) {
    await floor(id).click()
    await expect.poll(() => page.evaluate(() => window.__house?.position().y), {timeout:60_000}).toBeCloseTo(y+.9, 1)
  }
  const north = await page.evaluate(() => window.__house!.position().z)
  await page.locator('.room-row').filter({hasText:/Kind.*Süd/}).evaluate(el => (el as HTMLElement).click(), undefined, {timeout: 30000})
  await expect.poll(() => page.evaluate(() => window.__house!.position().z), {timeout:60_000}).toBeGreaterThan(north + 1)
  const saved = await page.evaluate(() => {
    window.__house!.look(1.23)
    return window.__house!.position()
  })
  await orbit.click()
  await waitMode('orbit')
  const outside = await page.evaluate(() => window.__house!.position())
  for (const axis of ['x','y','z'] as const) expect(outside[axis]).toBeCloseTo(start.position[axis])
  await walk.click()
  await waitMode('walk')
  const result = await page.evaluate(({scene,canvas,door}) => {
    const h = window.__house!
    const {revision,stateRevision} = h.lightStats!().gi as LightRevision
    return { sameScene: scene === h, sameCanvas: canvas === document.querySelector('.scene-container canvas'),
      position: h.position(), yaw: h.cameraView!().yaw, amount: h.snapshot().openings.find(o => o.id === door)?.amount,
      revision, stateRevision }
  }, {scene,canvas,door})
  expect(result.sameScene && result.sameCanvas).toBe(true)
  expect(result.amount).toBeCloseTo(.6)
  expect(result.revision).toBe(start.revision)
  expect(result.stateRevision).toBe(start.stateRevision)
  expect(result.yaw).toBeCloseTo(1.23)
  for (const axis of ['x','y','z'] as const) expect(result.position[axis]).toBeCloseTo(saved[axis], 1)
  expect(errors).toEqual([])
})

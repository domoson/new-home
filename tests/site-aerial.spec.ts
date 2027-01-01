import { expect, test } from '@playwright/test'
import { PNG } from 'pngjs'

test('Amtliches Luftbild legen, Stärke ändern, Plan und Luftbild separat ansehen', async ({page},info) => {
  const pattern = '**/*buckenhof-dop20-20250613*.jpg*'
  const errors: string[] = []
  page.on('pageerror', e => errors.push(e.message))
  await page.route(pattern, route => route.abort(), { times: 1 })
  let aerialRequests = 0
  page.on('request', request => { if (request.url().includes('buckenhof-dop20-20250613')) aerialRequests++ })
  await page.goto('/')
  const button = (name: string) => page.getByRole('button',{name,exact:true})
  await button('Außenanlagen').click()
  await button('3D').click()
  await button('Bestand vergleichen').click({timeout:45000})
  await button('Baufeld').click()
  await button('Von oben').click()
  const layer = page.getByRole('checkbox',{name:'Luftbild einblenden'})
  const canvas = page.locator('.scene-container canvas').first()
  async function capture(label: string) {
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true)))))
    const shot = await canvas.screenshot({path: process.env.AERIAL_PREVIEW ? process.env.AERIAL_PREVIEW + '/' + info.project.name + '-' + label + '.png' : undefined})
    return PNG.sync.read(shot)
  }
  expect(aerialRequests).toBe(0)
  await layer.check()
  await expect(page.getByText('Luftbild konnte nicht geladen werden.',{exact:false})).toBeVisible()
  await expect(page.getByRole('slider',{name:/Prüfpuffer/})).toBeVisible()
  await layer.uncheck()
  const without = await capture('standard')
  await layer.check()
  await expect(page.getByRole('link',{name:/13.06.2025/})).toBeVisible()
  const withPhoto = await capture('luftbild')
  let changed = 0
  for (let y=Math.floor(withPhoto.height*.49);y<withPhoto.height*.75;y++) {
    for (let x=Math.floor(withPhoto.width*.35);x<withPhoto.width*.65;x++) {
      const i = (y*withPhoto.width+x)*4
      if (Math.abs(withPhoto.data[i]-without.data[i])+Math.abs(withPhoto.data[i+1]-without.data[i+1])+Math.abs(withPhoto.data[i+2]-without.data[i+2]) > 48) changed++
    }
  }
  expect(changed).toBeGreaterThan(800)
  const strength = page.getByRole('slider',{name:/Luftbildstärke/})
  await strength.press('ArrowRight')
  await expect(page.getByText('90 %',{exact:true})).toBeVisible()
  await page.getByRole('checkbox',{name:'Plan und Kronen zeigen'}).uncheck()
  await expect(page.getByRole('slider',{name:/Prüfpuffer/})).toHaveCount(0)
  await capture('nur-luftbild')
  await button('Neubau').click()
  await expect(layer).toHaveCount(0)
  await button('Baufeld').click()
  await expect(layer).toBeChecked()
  await expect(strength).toHaveValue('90')
  await layer.uncheck()
  await expect(page.getByRole('slider',{name:/Prüfpuffer/})).toBeVisible()
  await button('Vergleich schließen').click()
  await expect(button('Bearbeitungsmodus')).toBeVisible()
  expect(errors).toEqual([])
})

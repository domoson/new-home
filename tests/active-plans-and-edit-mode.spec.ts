import {test, expect} from '@playwright/test'

test('only E3.1 and approved Sitznische are offered; archived URLs cannot load retired floorplans', async ({page}) => {
  for (const [link,expected,variant,storageKey] of [
    ['/?variante=sitznische2','Sitznische','sitznische2','grundriss.eg-holzhaus-e3-sitznische2.scene-designs.v1'],
    ['/?variante=sitznische','Sitznische','sitznische2','grundriss.eg-holzhaus-e3-sitznische2.scene-designs.v1'],
    ['/?variante=architekt&geschoss=OG','E3.1',null,'grundriss.eg-holzhaus-e3.scene-designs.v2'],
    ['/?variante=architekt2','E3.1',null,'grundriss.eg-holzhaus-e3.scene-designs.v2'],
  ] as const) {
    await page.goto(link)
    await expect(page.locator('.mobile-design-select option')).toHaveText(['E3.1','Sitznische'])
    await expect(page.locator('.version-select option')).toHaveText(['E3.1','Sitznische'])
    await expect(page.locator('.design-variants a')).toHaveText(['E3.1','Sitznische'])
    await expect(page.locator('.design-variants [aria-current=page]')).toHaveText(expected)
    expect(new URL(page.url()).searchParams.get('variante')).toBe(variant)
    const actual=await page.evaluate(async () => {
      const studies=await import('/src/seatNicheStudy.ts')
      const architect=await import('/src/architectStair.ts')
      const store=await import('/src/sceneDesigns.ts')
      return {variant:studies.seatNicheVariantId, frameless:studies.framelessSeatNicheStudy, architect:architect.architectStudy,key:store.sceneDesignStorageKey}
    })
    expect(actual).toEqual({variant,frameless:variant==='sitznische2',architect:false,key:storageKey})
  }
  await page.goto('/')
  const select=page.locator('.mobile-design-select:visible,.version-select:visible')
  await select.selectOption('sitznische2')
  await expect(page).toHaveURL(/variante=sitznische2/)
  await expect(page.locator('.design-variants [aria-current=page]')).toHaveText('Sitznische')
  await select.selectOption('latest')
  await expect(page.locator('.design-variants [aria-current=page]')).toHaveText('E3.1')
})

test('normal canvas tap never activates facade editor; menu explicitly switches exclusive editing modes',async({page},info)=>{
  test.setTimeout(480_000)
  await page.goto('/?ansicht=3d')
  const toggle=page.getByRole('button',{name:'Bearbeitungsmodus',exact:true})
  await expect(toggle).toBeVisible({timeout:120_000})
  await expect(toggle).toHaveAttribute('aria-pressed','false')
  if(info.project.name==='mobile')await page.getByLabel('Außenperspektive auswählen').selectOption('east')
  else await page.getByRole('button',{name:'Ostansicht',exact:true}).click()
  await page.waitForFunction(()=>!!window.__house?.facadePoint)
  // Wait for the camera controls and canvas to reach the selected perspective.
  // Choose an actually hit-tested solid patch rather than a window or an
  // accidentally obscured target; every point is a real scene projection.
  const findPatch=()=>page.evaluate(()=>{
    for(const floor of ['DG','OG','EG'] as const)for(const along of [50,25,75])for(const height of [30,65]){
      const target=window.__house!.facadePoint!('east','east',floor,along,height)
      if(target?.pick?.house==='east'&&target.pick.face==='east'&&document.elementFromPoint(target.x,target.y)?.tagName==='CANVAS')return target
    }
    return null
  })
  const tap=async()=>{
    await expect.poll(findPatch,{timeout:60_000}).not.toBeNull()
    const point=(await findPatch())!
    if(info.project.name==='mobile')await page.touchscreen.tap(point.x,point.y)
    else await page.mouse.click(point.x,point.y)
  }
  const facade=page.getByRole('region',{name:'Fassadenbereich',exact:true})
  const windows=page.getByRole('region',{name:'Fenster bearbeiten',exact:true})
  await tap()
  await expect(facade).toHaveCount(0)
  await expect(toggle).toHaveAttribute('aria-pressed','false')
  expect(await page.evaluate(()=>window.__house!.facadeHandles!())).toEqual([])
  await toggle.click()
  await expect(page.getByRole('group',{name:'Bearbeitungsmodus wählen'})).toBeVisible()
  await page.getByRole('button',{name:'Fassade bearbeiten',exact:true}).click()
  await expect(toggle).toHaveAttribute('aria-pressed','true')
  await tap()
  await expect(facade).toBeVisible()
  await expect(windows).toHaveCount(0)
  await toggle.click()
  await page.getByRole('button',{name:'Fenster bearbeiten',exact:true}).click()
  await expect(windows).toBeVisible()
  await expect(facade).toHaveCount(0)
  await toggle.click()
  await page.getByRole('button',{name:'Bearbeitung beenden',exact:true}).click()
  await expect(toggle).toHaveAttribute('aria-pressed','false')
  await expect(windows).toHaveCount(0)
  await expect(facade).toHaveCount(0)
  await page.keyboard.press('Escape')
  expect(await page.evaluate(()=>window.__house!.facadeHandles!())).toEqual([])
})

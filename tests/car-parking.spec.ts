import { expect,test } from '@playwright/test'
import type {ParkingId} from '../src/parkingPaths'

test('both cars can be parked individually from the scene menu',async({page})=>{
  test.setTimeout(150000)
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.goto('/')
  await page.getByRole('button',{name:'Außenanlagen',exact:true}).click()
  await page.getByRole('button',{name:'3D',exact:true}).click()
  const menu=page.getByLabel('Szeneneinstellungen',{exact:true})
  const pose=(id:ParkingId)=>page.evaluate(car=>window.__house?.vehicle?.(car)?.position,id)
  const move=async (name:string)=>{
    await menu.click()
    await page.getByRole('button',{name,exact:true}).click()
  }
  await expect.poll(()=>pose('parallel'),{timeout:80000}).toBeTruthy()
  const blue=await pose('carport'), red=await pose('parallel')
  await move('Rot · Querplatz')
  await expect.poll(()=>pose('parallel')).not.toEqual(red)
  expect(await pose('carport')).toEqual(blue)
  const redOut=await pose('parallel')
  await move('Blau · Carport')
  await expect.poll(()=>pose('carport')).not.toEqual(blue)
  expect(await pose('parallel')).toEqual(redOut)
  await move('Rot · Querplatz')
  await expect.poll(()=>pose('parallel')).toEqual(red)
  await move('Blau · Carport')
  await expect.poll(()=>pose('carport')).toEqual(blue)
})

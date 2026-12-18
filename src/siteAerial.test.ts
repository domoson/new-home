import { describe, expect, it } from 'vitest'
import { siteBoundary } from './context'
import { aerialBounds, aerialPlacement, utmToSite } from './siteAerial'

describe('Buckenhof: DOP20 in the same site frame as the stock model', () => {
  it('matches the independent UTM parcel controls within 12 cm in the app frame', () => {
    const controls = [[648365.823,5495115.198], [648385.607,5495121.261], [648392.588,5495096.738], [648365.508,5495089.491]] as const
    controls.forEach(([e,n],i) => {
      const [x,z] = utmToSite(e,n)
      expect(Math.hypot(x-siteBoundary[i][0],z-siteBoundary[i][1])).toBeLessThan(.12)
    })
  })
  it('maps all four pixel edges north-up and includes the complete site', () => {
    const [a,b,c,d,e,f] = aerialPlacement()
    const { west, east, north, south } = aerialBounds
    expect([e,f]).toEqual(utmToSite(west,north))
    expect([e+a,f+b]).toEqual(utmToSite(east,north).map(value => expect.closeTo(value, 12)))
    expect([e+c,f+d]).toEqual(utmToSite(west,south).map(value => expect.closeTo(value, 12)))
    expect(Math.hypot(e+a+c-utmToSite(east,south)[0],f+b+d-utmToSite(east,south)[1])).toBeLessThan(1e-10)
    const det = a*d-b*c
    expect(det).toBeGreaterThan(2000)
    for (const [x,z] of siteBoundary) {
      const u = (d*(x-e)-c*(z-f))/det, v = (a*(z-f)-b*(x-e))/det
      expect(Math.min(u,1-u,v,1-v)).toBeGreaterThan(.04)
    }
  })
})

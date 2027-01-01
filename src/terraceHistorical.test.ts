import { afterEach, expect, test, vi } from 'vitest'
afterEach(()=>vi.unstubAllGlobals())
for(const [query,depth] of [['?variante=architekt',3],['?variante=architekt2',3],['?variante=doppelcarport',2.26],['?studie=B',3]] as const) {
  test('historical terrace remains unchanged: '+query, async()=>{
    vi.resetModules()
    vi.stubGlobal('location',{search:query})
    const t=await import('./terrace')
    expect(t.compactTerrace).toBe(false)
    expect(t.terraceMain.depth).toBe(depth)
    expect(t.terraceArea).toBeCloseTo(5*depth)
  })
}

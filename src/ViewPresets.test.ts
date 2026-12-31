import {expect,test} from 'vitest'
import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {ExteriorViewPresets,LivingViewPresets} from './ViewPresets'
import SiteComparisonPanel from './SiteComparisonPanel'

test('all four exterior camera commands occur once in each accessible desktop/mobile selector',()=>{
 const html=renderToStaticMarkup(createElement(ExteriorViewPresets,{onView:()=>{}}))
 expect(html).toContain('aria-label="Außenperspektive auswählen"')
 expect(html).toContain('aria-label="E3 Perspektiven"')
 expect(html).toContain('class="mobile-view-presets"')
 expect(html.match(/<button\b/g)).toHaveLength(4)
 for(const id of ['se','ne','east','site'])expect(html).toContain(`<option value="${id}"`)
})
test('architect living views remain available, plus an accessible compact comparison launcher',()=>{
 const html=renderToStaticMarkup(createElement(LivingViewPresets,{views:['Sofa','Küche'],onView:()=>{}}))
 expect(html).toContain('aria-label="Blick im Erdgeschoss auswählen"')
 expect(html).toContain('class="mobile-view-presets mobile-living-presets"')
 expect(html).toContain('<option value="Sofa"')
 expect(html).toContain('<option value="Küche"')
 const comparison=renderToStaticMarkup(createElement(SiteComparisonPanel,{value:null,west:'shell',aerialStatus:'idle',onChange:()=>{},onView:()=>{}}))
 expect(comparison).toContain('aria-label="Bestand vergleichen"')
 expect(comparison).toContain('<span>Bestand vergleichen</span>')
})

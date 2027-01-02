import { terraceShadeLayout, terraceShadeOptions } from './terraceShade'
import type { TerraceShade } from './terraceShade'

export default function TerraceShadePlan({shade='none'}:{shade?:TerraceShade}){
  const layout=terraceShadeLayout(shade)
  if(!layout)return null
  return <g data-terrace-shade-plan={shade} pointerEvents="none">
    <title>{`${terraceShadeOptions.find(option=>option.id===shade)?.name} · ${shade==='umbrella'?'Bodenhülse im Beet; Fundamentfläche nur schematisch; Deck unverändert.':'Beschattungsstudie, Grundfläche unverändert.'} GRZ-Prüfung bei festen Bauteilen offen.`}</title>
    <polygon points={layout.outline.map(p=>p.join(',')).join(' ')} fill="none" stroke="#60756b" strokeWidth=".025" strokeDasharray=".09 .055"/>
    {layout.foundation && <rect data-shade-foundation="true" x={layout.foundation.x} y={layout.foundation.z} width={layout.foundation.width} height={layout.foundation.depth} fill="none" stroke="#60756b" strokeWidth=".018" strokeDasharray=".04 .035"><title>Schematische unterirdische Fundamentreserve; Abmessungen nach Schirmhersteller, Boden und Windlast.</title></rect>}
    {layout.supports.map(p=><rect data-shade-support={p.id} key={p.id} x={p.x} y={p.z} width={p.width} height={p.depth} rx=".02" fill="#828578" fillOpacity=".70" stroke="#495e52" strokeWidth=".018"/>)}
  </g>
}

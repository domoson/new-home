import TerraceShadePlan from './TerraceShadePlan'
import type { TerraceShade } from './terraceShade'
import { seatNicheStudy, framelessSeatNicheStudy } from './seatNicheStudy'
import { crossShower as q } from './crossShower'
import { architectStudy, architectV2 } from './architectStair'
import {doubleStudy} from './doubleStudy'
import { guestWcClearances, guestWcGuidance, guestWcLedge } from './guestWcPlanning'
import { cleaningNiche as robotNiche, cleaningNicheId, cleaningNicheLabel, cleaningNicheDetails, cleaningDock, cleaningRobot } from './cleaningNiche'
import { sofaSeating } from './livingSofaLayout'
import { entryTylkoId, entryTylkoLabel, entryTylkoDetails, entryTylkoColor } from './tylkoEntryChest'
import { cookitDetails, cookitLabel, isBoschCookit } from './boschCookit'
import { coffeeDetails } from './coffeeStation'
import { isTesoroLowboard, tesoroDescription, tesoroLabel } from './tesoroLowboard'
import { isSamsungFrame, samsungFrameDescription, samsungFrameLabel } from './samsungFrame'
import { tylkoId, tylkoSize } from './tylkoShelf'
import { useState } from 'react'
import type { PointerEvent } from 'react'
import { Ruler, Trash2, X } from 'lucide-react'
import type { Floor, Furniture, Wall } from './model'
import { entryShoeScraper, entryStorageBench } from './entryRecess'
import { atticLivingArea, basement, basementEnvelope, construction, entryCanopy, house, houseEnvelope, format, heightLine, lightWellBars, lightWells, roofWindowsFor, roomArea, stairFor, stairInnerWall, stairOpeningPartsFor, stairSolids, storeyRise } from './model'
import { stairWalkingLine } from './winderStair'
import { contains, distance, metres, planObjects, snapPoint } from './measure'
import type { Measurable, PlanPoint } from './measure'
import { outdoorHeatPump, terraceArea, terraceFurniture, terraceMain, terraceOutline, terraceStep, compactTerrace } from './terrace'
import { e3ReserveBath } from './egHolzhausE3'
import { partner } from './context'
import { partyRoom } from './partyRoomData'
import { kitchenModules, moduleFront } from './kitchenStorage'
import { frenchBalconyDetail, frenchBalconySpans, outwardSign, windowMullionStarts, windowPanels } from './windowLayout'
import { raffstores } from './raffstore'
import { openingDimensions, openingLabels } from './openingDimensions'
import { usePlanGestures } from './planGestures'
import { equipmentDetails, equipmentStatus } from './utilityPlan'

function SofaSeats({ item }: { item: Furniture }) {
  const { width, depth } = item
  const { left, right, seats, pitch } = sofaSeating(item, width)
  return <>
    {left > 0 && <rect x=".014" y=".10" width={left - .022} height={depth - .14} rx=".035" fill="#a19889" />}
    {right > 0 && <rect x={width - right + .008} y=".10" width={right - .022} height={depth - .14} rx=".035" fill="#a19889" />}
    {Array.from({ length: seats }, (_, index) => {
      const x = left + index * pitch + .012
      return <g key={index} data-sofa-seat={index + 1}>
        <rect x={x} y=".038" width={pitch - .024} height=".17" rx=".043" fill="#a39b8d" />
        <rect x={x} y=".228" width={pitch - .024} height={depth - .25} rx=".05" fill="#c6bcac" />
      </g>
    })}
  </>
}

function Furnishing({ item }: { item: Furniture }) {
  const { x, z, width, depth, kind } = item
  const equipment = equipmentDetails(item.id)
  if (equipment) {
    const { status, tag, deviceSize } = equipment
    const suspended = (item.bottom ?? 0) > .10
    const compact = width < .24 || depth < .24
    return <g data-furniture={item.id} data-equipment={status} transform={`translate(${x} ${z})`}>
      <title>{equipment.title} · {deviceSize} · {equipmentStatus(equipment)}</title>
      {item.id === 'vitocell-tank' || item.id === 'expansion-vessel'
        ? <ellipse cx={width / 2} cy={depth / 2} rx={width / 2} ry={Math.min(width, depth) / 2} fill="#eef5f1" stroke="#647970" strokeWidth=".018" />
        : <rect width={width} height={depth} rx={compact ? .012 : .026} fill={status === 'pvExample' ? '#e3eaf5' : status === 'optional' ? '#e5eee8' : '#f6f7f4'} stroke="#647970" strokeWidth=".018" strokeDasharray={suspended ? '.04 .024' : undefined} />}
      {!compact && <text x={width / 2} y={depth / 2 + .035} textAnchor="middle" fill="#43594d" fontSize=".13">{tag}</text>}
    </g>
  }
  if (item.id === cleaningNicheId) return <g data-furniture={item.id} transform={`translate(${x} ${z})`} strokeWidth=".014">
    <title>{cleaningNicheLabel} · {cleaningNicheDetails}</title>
    <rect width={width} height={depth} fill="#ece1ce" stroke="#95866c" strokeDasharray=".04 .025" />
    <rect x={cleaningDock.x} y={cleaningDock.z} width={cleaningDock.width} height={cleaningDock.depth} rx=".035" fill="#f3f5ef" stroke="#74837a" />
    <circle cx={cleaningRobot.x} cy={cleaningRobot.z} r={cleaningRobot.diameter/2} fill="#f8faf5" stroke="#74837a" />
    <path d={`M${width/2} ${depth-.04} V${robotNiche.serviceDepth-.04} m-.065 -.07 l.065 .07 .065 -.07`} stroke="#5c866e" strokeDasharray=".045 .028" fill="none" />
  </g>
  if (item.id === entryTylkoId) return <g data-furniture={item.id} transform={`translate(${x} ${z})`}>
    <title>{entryTylkoLabel} · {entryTylkoDetails}</title>
    <rect width={width} height={depth} rx=".009" fill={entryTylkoColor} stroke="#3b3d40" strokeWidth=".011" />
    <path d={`M.027 ${depth - .027} H${width - .027} M${width / 2} ${depth - .027} V${depth}`} stroke="#a1a0a0" strokeWidth=".012" fill="none" />
  </g>
  if (isBoschCookit(item)) return <g data-furniture={item.id} transform={`translate(${x} ${z})`} stroke="#5d6668" strokeWidth=".011">
    <title>{cookitLabel} · {cookitDetails}</title>
    <rect width={width} height={depth} rx=".055" fill="#eceae4" />
    <circle cx={width - .170} cy={depth / 2} r=".125" fill="#b9bec2" />
    <rect x=".027" y=".088" width=".066" height=".166" rx=".016" fill="#303338" />
  </g>
  const coffee = coffeeDetails(item.id)
  if (coffee) return <g data-furniture={item.id} transform={`translate(${x} ${z})`} stroke="#5d6668" strokeWidth=".011">
    <title>{coffee.label} · {coffee.details}</title>
    <rect width={width} height={depth} rx=".009" strokeDasharray={item.id === 'string-pocket-coffee' ? '.036 .022' : undefined} fill={item.id === 'string-pocket-coffee' ? '#526675' : item.kind === 'cabinet' ? '#b6beba' : item.kind === 'espresso' ? '#e2e4e6' : '#30353a'} />
    {item.kind === 'cabinet' && <path d={`M${width - .027} .02 V${depth - .02} M${width - .027} .42 H${width}`} fill="none" />}
    {item.kind === 'espresso' && <path d={`M${width - .04} ${depth / 2} h.09`} strokeWidth=".023" />}
  </g>
  if (isTesoroLowboard(item)) return <g data-furniture={item.id} transform={`translate(${x} ${z})`} stroke="#876948" strokeWidth=".013">
    <title>{tesoroLabel} · {tesoroDescription}</title>
    <rect width={width} height={depth} rx=".015" fill="#c6a677" />
    <path d={item.angle === Math.PI / 2 ? `M.027 0 V${depth} M0 ${depth/3} H.027 M0 ${depth*2/3} H.027` : `M0 .027 H${width} M${width / 3} 0 V.027 M${width * 2 / 3} 0 V.027`} fill="none" />
  </g>
  if (isSamsungFrame(item)) return <g data-furniture={item.id} transform={`translate(${x} ${z})`}>
    <title>{samsungFrameLabel} · {samsungFrameDescription}</title>
    <rect width={width} height={depth} rx=".003" fill="#343a3b" stroke="#f3f1ec" strokeWidth=".009" />
  </g>
  if (item.id === tylkoId) return <g data-furniture={item.id} transform={`translate(${x} ${z})`} stroke="#777d73" strokeWidth=".015">
    <title>Tylko-Regal · {tylkoSize.width * 100} × {tylkoSize.height * 100} × {tylkoSize.depth * 100} cm (B × H × T)</title>
    <rect width={width} height={depth} rx=".01" fill="#f3f0e7" />
    {[1, 2, 3].map(col => <path key={col} d={item.front==='south' ? `M${width * col / 4} 0 V${depth}` : `M0 ${depth * col / 4} H${width}`} />)}
    <path d={item.front==='south' ? `M.025 ${depth-.025} H${width-.025}` : `M${width - .025} .025 V${depth - .025}`} stroke="#b09a79" strokeWidth=".023" />
  </g>
  if (['guest-mirror-cabinet', 'guest-linen-cabinet', 'guest-towel-radiator'].includes(item.id)) return <g data-furniture={item.id}>
    <title>{item.id === 'guest-mirror-cabinet' ? 'Spiegelschrank · 36 × 13,5 cm' : item.id === 'guest-linen-cabinet' ? 'Hängeschrank · 56 × 18 cm' : 'Handtuchheizkörper · 40 × 10 cm'}</title>
    <rect x={x} y={z} width={width} height={depth} rx=".012" fill={item.id === 'guest-linen-cabinet' ? '#e5d4b8' : '#c6d9d8'} stroke="#667b74" strokeWidth=".012" strokeDasharray=".035 .025" />
  </g>
  if (item.id === 'bath-shower-seat') return <g data-furniture={item.id} transform={`translate(${x} ${z})`}>
    <title>Gefliester Duschsitz · 108 × 42 cm · Sitzhöhe 47 cm</title>
    <rect width={width} height={depth} rx=".015" fill="#c8bfb0" stroke="#847763" strokeWidth=".015" />
    <text x={width/2} y={depth/2} transform={`rotate(-90 ${width/2} ${depth/2})`} textAnchor="middle" dominantBaseline="middle" fontSize=".115" fill="#625e55">Sitzbank</text>
  </g>
  if (item.showerLayout === 'cross-seat') return <g data-furniture={item.id} data-concealed-fittings="true" transform={`translate(${x} ${z})`}>
    <title>Querdusche · 170 × 108 cm · 45 cm Wandausladung · Armaturen und Haltegriff an der Südwand</title>
    <rect width={width} height={depth} fill="#edf1ed" stroke="#777d73" strokeWidth=".014" strokeDasharray=".04 .025"/>
    <rect data-shower-drain="true" x={q.drain.x-q.drain.width/2} y={(depth-q.drain.length)/2} width={q.drain.width} height={q.drain.length} rx=".007" fill="#abb7b5" stroke="#697772" strokeWidth=".009" />
    <path d={`M${q.rain.x} ${depth} V${depth-q.rain.projection}`} stroke="#716557" strokeWidth=".025" />
    <circle data-shower-rain-head="true" cx={q.rain.x} cy={depth-q.rain.projection} r={q.rain.radius} fill="#cfdbd8" fillOpacity=".42" stroke="#687b76" strokeWidth=".012" strokeDasharray=".035 .025"/>
    <rect data-shower-mixer="true" x={q.mixer.x-.10} y={depth-.025} width=".205" height=".025" fill="#716557" rx=".005" />
    <circle data-shower-handset="true" cx={q.hand.x} cy={depth-.095} r=".039" fill="#b9cccc" stroke="#716557" strokeWidth=".012" />
    <path data-shower-grab="true" d={`M${q.grab.start} ${depth} v-${q.grab.projection} H${q.grab.end} V${depth}`} stroke="#716557" strokeWidth=".025" fill="none" />
  </g>
  if (item.id === 'bath-towel-radiator') return <g data-furniture={item.id}><rect x={x} y={z} width={width} height={depth} rx=".015" fill="#e1e3dc" stroke="#847763" strokeWidth=".012" /></g>
  if (kind === 'mirror') return <g data-furniture={item.id}><title>Ganzkörperspiegel</title><rect x={x} y={z} width={width} height={depth} rx=".008" fill="#c6d9d8" stroke="#766452" strokeWidth=".012" /></g>
  if (item.id === entryStorageBench.id) return <g data-furniture={item.id} transform={`translate(${x} ${z})`}><title>Lärchen-Truhensitzbank · 60 × 38 × 45 cm · wettergeschützter Stauraum</title><rect width={width} height={depth} rx=".008" fill="#b39d7f" stroke="#786a57" strokeWidth=".015" />{Array.from({ length: 5 }, (_, i) => <path key={i} d={`M${(i+1)*width/6} .015 V${depth-.015}`} stroke="#887a65" strokeWidth=".009"/>)}<path d={`M.04 .035 H${width-.04}`} stroke="#6f6354" strokeWidth=".012"/></g>
  if (item.id === 'entry-shoe-bench') return <g data-furniture={item.id} transform={`translate(${x} ${z})`} stroke="#777d73" strokeWidth=".015"><rect width={width} height={depth} fill="#d3bb94" /><rect x=".016" y=".012" width={width - .032} height={depth - .052} rx=".035" fill="#cec4b4" /></g>
  if (item.id === 'entry-hook-panel') return <g data-furniture={item.id} transform={`translate(${x} ${z})`} stroke="#68766e" strokeWidth=".015"><rect y={depth - .03} width={width} height=".03" fill="#d3bb94" />{Array.from({ length: 5 }, (_, i) => <path key={i} d={`M${(i + .5) * width / 5} ${depth - .03} V.01 h.018`} fill="none" />)}</g>
  if (item.id === 'entry-overhead') return <g data-furniture={item.id} transform={`translate(${x} ${z})`} fill="none" stroke="#777d73" strokeWidth=".012" strokeDasharray=".05 .035"><rect width={width} height={depth} /></g>
  if (kind === 'coat-rack') return <g data-furniture={item.id} data-coat-hooks="true" transform={`translate(${x} ${z})`} stroke="#68766e" strokeWidth=".018"><rect width={width} height=".025" fill="#d3bb94" />{Array.from({ length: 7 }, (_, index) => <path key={index} d={`M${.15 + index * (width - .3) / 6} .025 v${depth - .025} h.035`} fill="none" />)}</g>
  if (item.id === 'kitchen-upper') return <g data-furniture={item.id} transform={`translate(${x} ${z})`} fill="none" stroke="#527d74" strokeWidth=".018" strokeDasharray=".05 .025"><rect width={width} height={depth} />{[1, 2].map(panel => <path key={panel} d={`M${panel * width / 3} 0 V${depth}`} />)}</g>
  if (kind === 'espresso' && item.angle === Math.PI / 2) return <g transform={`translate(${x + width} ${z}) rotate(90)`}><Furnishing item={{ ...item, x: 0, z: 0, width: depth, depth: width, angle: 0 }} /></g>
  if (kind === 'espresso' && item.angle === Math.PI) return <g transform={`translate(${x + width} ${z + depth}) rotate(180)`}><Furnishing item={{ ...item, x: 0, z: 0, angle: 0 }} /></g>
  if ((kind === 'wc' || kind === 'sink') && item.angle === Math.PI / 2) return <g transform={`translate(${x + width} ${z}) rotate(90)`}><Furnishing item={{ ...item, x: 0, z: 0, width: depth, depth: width, angle: 0 }} /></g>
  if (kind === 'cabinet' && item.angle === -Math.PI) return <g transform={`translate(${x + width} ${z}) scale(-1 1)`}><Furnishing item={{ ...item, x: 0, z: 0, angle: Math.PI }} /></g>
  if (kind === 'bed' && item.angle === Math.PI / 2) return <g transform={`translate(${x + width} ${z}) rotate(90)`}><Furnishing item={{ ...item, x: 0, z: 0, width: depth, depth: width, angle: 0 }} /></g>
  if (kind === 'bed' && item.angle === -Math.PI / 2) return <g data-bed-head="west" transform={`translate(${x} ${z + depth}) rotate(-90)`}><Furnishing item={{ ...item, x: 0, z: 0, width: depth, depth: width, angle: 0 }} /></g>
  if (kind === 'bed' && item.angle === Math.PI) return <g data-bed-head="south" transform={`translate(${x + width} ${z + depth}) rotate(180)`}><Furnishing item={{ ...item, x: 0, z: 0, angle: 0 }} /></g>
  if (item.id === 'terrace-lounger') return <g data-furniture={item.id} transform={`translate(${x} ${z})`} stroke="#9e886e" strokeWidth=".025"><title>Kipp-Liegestuhl · Stoffbespannung und Holzgestell</title><rect width={width} height={depth} rx=".035" fill="#c7b598"/><rect x=".065" y=".04" width={width-.13} height={depth-.08} rx=".025" fill={item.color}/><path d={`M .065 ${depth*.39} H ${width-.065} M .065 ${depth*.73} H ${width-.065}`} stroke="#7f8674" strokeWidth=".012"/></g>
  if (kind === 'sofa' && item.angle === Math.PI / 2) return <g transform={`translate(${x + width} ${z}) rotate(90)`}><Furnishing item={{ ...item, x: 0, z: 0, width: depth, depth: width, angle: 0 }} /></g>
  if (kind === 'sofa' && item.angle === -Math.PI / 2) return <g data-furniture-part={item.id} transform={`translate(${x} ${z + depth}) rotate(-90)`}><Furnishing item={{ ...item, x: 0, z: 0, width: depth, depth: width, angle: 0 }} /></g>
  if (kind === 'sofa' && item.angle === Math.PI) return <g data-sofa-back="south" transform={`translate(${x + width} ${z + depth}) rotate(180)`}><Furnishing item={{ ...item, x: 0, z: 0, angle: 0 }} /></g>
  if (['sink', 'wc', 'shower'].includes(kind) && item.angle === -Math.PI / 2) return <g transform={`translate(${x} ${z + depth}) rotate(-90)`}><Furnishing item={{ ...item, x: 0, z: 0, width: depth, depth: width, angle: 0 }} /></g>
  if (['sink', 'wc', 'shower'].includes(kind) && item.angle === Math.PI) return <g transform={`translate(${x + width} ${z + depth}) rotate(180)`}><Furnishing item={{ ...item, x: 0, z: 0, angle: 0 }} /></g>
  return <g data-furniture={item.id} data-concealed-fittings={item.concealedFittings || undefined} transform={`translate(${x} ${z})`} stroke="#777d73" strokeWidth=".018" fill={item.color ?? (kitchenModules(item).length ? '#ebede7' : ['fridge', 'kitchen-tall'].includes(item.id) ? '#cfdcd5' : kind === 'cabinet' || kind === 'counter' ? '#d3bb94' : kind === 'plant' ? '#93a88b' : '#faf9f5')}>
    {kind === 'wc' ? <path d={`M.04 0 H${width-.04} Q${width} 0 ${width} .05 V${depth-width/2} a${width/2} ${width/2} 0 0 1 ${-width} 0 V.05 Q0 0 .04 0 Z`} /> : (kind === 'table' || kind === 'machine') && item.shape === 'round' ? <circle data-round-table={item.id} cx={width / 2} cy={depth / 2} r={width / 2} /> : kind === 'table' && item.shape === 'oval' ? <ellipse cx={width / 2} cy={depth / 2} rx={width / 2} ry={depth / 2} /> : <rect width={width} height={depth} rx={['sofa', 'bed', 'bath', 'chair'].includes(kind) ? .08 : .015} />}
    {kind === 'chair' && (item.seatHeight ? <g data-barstool={item.id}><rect x=".055" y=".055" width={width - .11} height={depth - .11} rx=".06" fill="#c5b08b" /><path d={`M.06 ${depth / 2} H${width - .06}`} /></g> : <rect data-chair-back={item.id} x={item.angle && item.angle !== Math.PI && item.angle > 0 ? width - .065 : 0} y={item.angle === Math.PI ? depth - .065 : 0} width={item.angle && item.angle !== Math.PI ? .065 : width} height={item.angle && item.angle !== Math.PI ? depth : .065} fill="#b09a79" />)}
    {item.baseInset && <rect data-legroom={item.id} x={item.baseInset.west} y="0" width={width - item.baseInset.west} height={depth - item.baseInset.south} fill="none" strokeDasharray=".05 .025" />}
    {item.niche && <rect data-cabinet-niche={item.id} x=".025" y=".025" width={width - .05} height={depth - .025} fill="#edf0e8" strokeDasharray=".04 .025" />}
    {kind === 'bed' && <><path d={`M .04 .5 H ${width - .04}`} /><rect x=".09" y=".1" width={width > 1.3 ? width / 2 - .16 : width - .18} height=".3" rx=".04" />{width > 1.3 && <rect x={width / 2 + .04} y=".1" width={width / 2 - .16} height=".3" rx=".04" />}<rect x=".05" y=".6" width={width - .1} height={depth - .68} fill="#d4dcd2" rx=".03" /></>}
    {kind === 'sofa' && (item.sofaLayout ? <SofaSeats item={item} /> : <><rect x=".09" y=".05" width={width - .18} height=".18" fill="#d0d7c9" /><path d={`M ${width / 3} .25 V ${depth - .08} M ${width * 2 / 3} .25 V ${depth - .08}`} /><rect x=".08" y=".32" width=".35" height=".35" rx=".05" fill="#b9c8b0" /></>)}
    {item.id==='bath-vanity' && width===1.60 ? <>
      <rect x=".18" y=".07" width="1.24" height={depth-.14} rx=".06" fill="#e0eeee" />
      {[-.35,.35].map(offset=><path key={offset} d={`M${width/2+offset} .01v.16`} stroke="#716557" strokeWidth=".028" />)}
      <circle cx={width/2} cy={depth/2} r=".024" fill="#aebbb8" />
    </> : (kind === 'sink' || kind === 'bath') && <><rect x={item.id === 'bath-vanity' ? (width - .72) / 2 : .07} y=".07" width={item.id === 'bath-vanity' ? .72 : width - .14} height={depth - .14} rx=".08" fill="#e0eeee" />{item.id !== 'kitchen-sink' && <circle cx={width * (kind === 'bath' ? .78 : .5)} cy={depth / 2} r=".024" fill="#aebbb8" />}</>}
    {item.id === 'guest-sink' && <><title>Handwaschbecken mit Eichenunterschrank · 39 × 29 cm</title><path d={`M .015 ${depth-.022} H${width-.015}`} stroke="#a98861" strokeWidth=".021" /></>}
    {kind === 'wc' && <ellipse cx={width / 2} cy={depth * .6} rx={width * .32} ry={depth * .27} fill="#f1f3ef" />}
    {kind === 'shower' && <rect x={width * .135} y=".08" width={width * .73} height=".04" rx=".012" fill="#b9cccc" />}
    {item.concealedFittings && !(item.id==='bath-vanity' && width===1.60) && <g transform={kind === 'bath' ? `translate(${width*.28} 0)` : undefined} fill="#b9cccc" ><rect x={width / 2 - .08} y="0" width=".16" height=".025" />{kind !== 'wc' && <path d={`M${width / 2} 0 V.2`} strokeWidth=".025" />}</g>}
    {kind === 'desk' && <rect x={width * .3} y={depth * .25} width={width * .45} height={depth * .45} fill="#687b7b" />}
    {kind === 'hob' && <g fill="#384441" stroke="#afbeb6"><rect width={width} height={depth} />{[width > depth ? .18 : .14, width - (width > depth ? .18 : .14)].flatMap(east => [width > depth ? .14 : .18, depth - (width > depth ? .14 : .18)].map(south => <circle key={`${east}-${south}`} cx={east} cy={south} r=".095" />))}</g>}
    {kind === 'espresso' && <g fill="#63726e"><rect x=".025" y=".025" width={width - .05} height={depth * .55} /><path d={`M${width / 2} ${depth * .5} V${depth}`} strokeWidth=".035" /></g>}
    {kind === 'cabinet' && !['entry-chest', 'entry-wardrobe-extra'].includes(item.id) && <path d={item.legHeight && item.front === 'east' ? `M0 ${depth / 2} H${width}` : item.id === 'wardrobe' && item.angle === Math.PI ? `M0 .025 H${width} M${width / 2} 0 V${depth}` : item.angle === Math.PI ? `M0 ${depth / 2} H${width} M${width - .03} 0 V${depth}` : `M${width / 2} 0 V${depth}`} stroke="#b09a79" />}
    {item.front && <path data-cabinet-front={item.front} d={item.front === 'north' ? `M.02 .025 H${width - .02}` : item.front === 'south' ? `M.02 ${depth - .025} H${width - .02}` : item.front === 'east' ? `M${width - .025} .02 V${depth - .02}` : `M.025 .02 V${depth - .02}`} strokeWidth=".035" />}
    {(item.id === 'fridge' || item.id.startsWith('kitchen-tall')) && <text data-tall-cabinet={item.id} x={width / 2} y={depth / 2 + .06} textAnchor="middle" fontSize=".2" fill="#334b41" stroke="none">H</text>}
    {kitchenModules(item).map(module => { const front = moduleFront(module); return <g key={module.id} data-kitchen-module={module.id} data-front={module.front} fill="none" stroke="#a68e6c" strokeWidth=".01"><rect x={module.x - x} y={module.z - z} width={module.width} height={module.depth} strokeDasharray=".04 .025" /><rect x={front.x - x} y={front.z - z} width={front.width} height={front.depth} fill="#a68e6c" />{module.use === 'dishwasher' && <path d={`M${module.x - x + .08} ${module.z - z + .1} h.4 v.4 h-.4 Z m.07 .12 h.26 m-.26 .13 h.26`} />}</g> })}
    {kind === 'bench' && (Math.abs(item.angle ?? 0) === Math.PI / 2 ? <rect data-bench-back={item.angle! < 0 ? 'north' : 'south'} x="0" y={item.angle! < 0 ? 0 : depth - .08} width={width} height=".08" fill="#9eae98" /> : <rect x={seatNicheStudy && item.front==='east' ? 0 : width - .08} y="0" width=".08" height={depth} fill="#9eae98" />)}
    {kind==='bench' && framelessSeatNicheStudy && item.id==='dining-bench' && Array.from({length:3},(_,i)=><path key={i} d={`M0 ${depth*(i+1)/4} h.08`} stroke="#f0f3ed" strokeWidth=".012" />)}
    {['fridge', 'kitchen-tall', 'pantry-cabinet'].includes(item.id) && !item.angle && <path data-tall-front="south" d={`M.02 ${depth - .025} H${width - .02}`} strokeWidth=".035" />}
    {kind === 'bookcase' && <path d={width > depth ? `M${width / 3} 0 V${depth} M${width * 2 / 3} 0 V${depth}` : `M0 ${depth / 3} H${width} M0 ${depth * 2 / 3} H${width}`} />}
    {kind === 'plant' && <><circle cx={width / 2} cy={depth / 2} r={width * .46} /><path d={`M0 0 L${width} ${depth} M0 ${depth} L${width} 0`} /></>}
    {item.id === 'toaster' ? <g stroke="#384441" strokeWidth=".025"><path d={`M.045 .075 H${width - .045} M.045 .145 H${width - .045}`} /></g> : item.id === 'sodastream' ? <g fill="#93b8b8"><rect x=".04" y=".025" width={width - .08} height=".06" /><circle cx={width / 2} cy=".17" r=".045" /></g> : item.id === 'cookit' ? <g fill="#bfcaca"><circle cx=".29" cy={depth / 2} r=".145" /><circle cx=".29" cy={depth / 2} r=".06" fill="#53675f" /><rect x=".025" y=".16" width=".06" height=".18" fill="#53675f" /></g> : kind === 'machine' && <circle cx={width / 2} cy={depth / 2} r={Math.min(width, depth) * .3} fill="#c5d1d1" />}
  </g>
}

function OpeningDimensionChain({ wall }: { wall: Wall }) {
  if (!wall.openings.length) return null
  const segments = openingDimensions(wall)
  const length = wall.axis === 'x' ? wall.width : wall.depth
  const north = wall.id === 'north'
  const south = wall.id === 'south'
  const transform = north ? `translate(${wall.x} ${wall.z - .3})` : south ? `translate(${wall.x} ${wall.z + wall.depth + .25})` : `translate(${wall.x + wall.width + .3} ${wall.z}) rotate(90)`
  const wallEdge = north ? .3 : south ? -.25 : -.3
  const metre = (value: number) => value.toFixed(2)
  return <g data-opening-dimensions={wall.id} transform={transform} pointerEvents="none" stroke="#667262" strokeWidth=".013" fill="#43554b">
    <path d={`M0 ${wallEdge} V0 H${length} V${wallEdge}`} fill="none" />
    {[0, ...segments.map(segment => segment.end)].map((point, index) => <path key={index} data-dimension-tick="true" d={`M${point - .045} .045 l.09 -.09`} fill="none" strokeWidth=".02" />)}
    {segments.map((segment, index) => {
      const width = segment.end - segment.start
      const fontSize = width < .4 ? .105 : width < .6 ? .12 : .145
      const center = (segment.start + segment.end) / 2
      return <g key={index} data-dimension-segment={segment.kind}>
        <text x={center} y="-.055" fontSize={fontSize} textAnchor="middle" stroke="#f9fbf6" strokeWidth=".035" paintOrder="stroke">{metre(width)}</text>
      </g>
    })}
  </g>
}

function GuestWcClearanceOverlay({ floor }: { floor: Floor }) {
  const layout = guestWcClearances(floor)
  if (!layout) return null
  const roomEast = layout.bounds.x + layout.bounds.width
  const cm = (metres: number) => Math.round(metres * 100)
  return <g data-guest-wc-clearances="true" pointerEvents="none">
    <title>Bewegungsflächen (Breite × Tiefe) und seitliche Abstände (cm). Geberit-Planungsrichtwerte für den Wohnungsbau.</title>
    <text x={layout.bounds.x+.07} y={guestWcLedge.north+.122} fill="#fcfbf3" fontSize=".080" fontWeight="650">Vorwand ≈ 18 cm</text>
    {([
      { id: 'toilet', zone: layout.wc, color: '#356d67', textX: layout.wc.x + .155, textZ: layout.wc.z + .29 },
      { id: 'basin', zone: layout.basin, color: '#51678a', textX: layout.basin.x + .35, textZ: layout.basin.z + .20 },
    ] as const).map(({ id, zone, color, textX, textZ }) =>
      <g key={id} data-wc-clearance={id}>
        <rect x={zone.x} y={zone.z} width={Math.min(zone.width, roomEast - zone.x)} height={zone.depth}
          fill={color} fillOpacity=".10" stroke={color} strokeWidth=".016" strokeDasharray=".055 .035" rx=".022" />
        <text x={textX} y={textZ} textAnchor="middle" fill={color} fontSize=".089" fontWeight="650"
          stroke="#f9fbf6" strokeWidth=".022" paintOrder="stroke">{cm(zone.width)} × {cm(zone.depth)}</text>
      </g>)}
    {layout.lateralEdges.map(({ start, end, z }) => {
      const color = end - start + .00001 < guestWcGuidance.lateral ? '#986339' : '#526b64'
      return <g key={start} data-wc-lateral-clearance={cm(end - start)} stroke={color} fill={color}>
        <path d={`M${start} ${z-.024} v.048 M${end} ${z-.024} v.048 M${start} ${z} H${end}`} strokeWidth=".012" />
        <text x={(start+end)/2} y={z+.105} textAnchor="middle" stroke="none" fontSize=".080" fontWeight="650">{cm(end-start)}</text>
      </g>
    })}
  </g>
}

export default function FloorPlan({ floor, selected, onSelect, dimensions, furnished, zoom, onZoom, showCanopy = false, terraceShade = 'none' }: { floor: Floor; selected: string; onSelect: (id: string) => void; dimensions: boolean; furnished: boolean; zoom: number; onZoom: (zoom: number) => void; showCanopy?: boolean; terraceShade?: TerraceShade }) {
  const envelope = houseEnvelope(floor.id)
  const cellar = basementEnvelope()
  const planEnvelope = floor.id === 'KG' ? cellar : envelope
  const clearWest = floor.id === 'KG' ? basement.west : house.west
  const clearEast = floor.id === 'KG' ? basement.east : house.east
  const clearNorth = floor.id === 'KG' ? basement.north : house.north
  const clearSouth = floor.id === 'KG' ? basement.south : floor.id === 'EG' ? envelope.depth - construction.southWallEG : house.south
  const unexcavatedX = cellar.x + cellar.width
  const unexcavatedWidth = envelope.x + envelope.width - unexcavatedX
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [measuring, setMeasuring] = useState(false)
  const [origin, setOrigin] = useState<PlanPoint | null>(null)
  const [cursor, setCursor] = useState<PlanPoint | null>(null)
  const [lines, setLines] = useState<{ start: PlanPoint; end: PlanPoint }[]>([])
  const [hover, setHover] = useState<{ object: Measurable; left: number; top: number } | null>(null)
  const viewCenter = { x: house.width / 2 + (dimensions ? .65 : 0), y: house.depth / 2 + (dimensions ? .8 : architectStudy ? .15 : 0) }
  const gestures = usePlanGestures(zoom, onZoom, viewCenter, pan, setPan, !measuring)
  const objects = planObjects(floor, furnished)
  const location = (event: PointerEvent<SVGSVGElement>) => {
    const matrix = event.currentTarget.getScreenCTM()!
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse())
    return snapPoint({ x: point.x, z: point.y }, measuring ? objects : [], 8 / Math.hypot(matrix.a, matrix.b), origin ?? undefined, event.shiftKey)
  }
  const move = (event: PointerEvent<SVGSVGElement>) => {
    const point = location(event); setCursor(point)
    if (gestures.pointerMove(event)) { setHover(null); return }
    const object = objects.findLast(object => contains(object, point))
    setHover(!measuring && object ? { object, left: Math.max(8, Math.min(event.clientX + 16, window.innerWidth - 276)), top: Math.max(8, Math.min(event.clientY + 18, window.innerHeight - 126)) } : null)
  }
  const labels: Record<string, [number, number]> = Object.fromEntries(floor.rooms.map(room => [room.id, room.spawn]))
  const viewWidth = (dimensions ? 12.2 : architectStudy ? 8.5 : 10.2) / zoom
  const viewHeight = (house.depth + (dimensions ? architectStudy ? 8.5 : 7.4 : 2.6)) / zoom
  const core = stairFor()
  const flight = floor.id === 'DG' ? 'OG' : floor.id
  const flightRise = storeyRise(flight)
  const atticCut = architectStudy && floor.id === 'DG'
  const path = stairWalkingLine(flightRise, flight)
  const walkingLine = atticCut ? path.slice(5) : path
  const beyondPlanCut = (height: number) => floor.id !== 'DG' && height > flightRise / 2
  const arrowEnd = walkingLine.at(-1)!, arrowBefore = walkingLine.at(-2)!
  const arrowAngle = Math.atan2(arrowEnd[2] - arrowBefore[2], arrowEnd[0] - arrowBefore[0]) * 180 / Math.PI
  return <><div className="measure-tools"><button className={`icon-button ${measuring ? 'on' : ''}`} aria-label="Maßband" title="Maßband: zwei Punkte setzen; Shift für waagerecht/senkrecht" aria-pressed={measuring} onClick={() => { setMeasuring(!measuring); setOrigin(null); setHover(null) }}><Ruler size={19} /></button><button className="icon-button" aria-label="Messungen löschen" title="Messungen löschen" disabled={!lines.length && !origin} onClick={() => { setLines([]); setOrigin(null) }}><Trash2 size={18} /></button>{origin && <button className="icon-button" aria-label="Messung abbrechen" title="Messung abbrechen (Escape)" onClick={() => setOrigin(null)}><X size={18} /></button>}</div><svg xmlns="http://www.w3.org/2000/svg" className="floor-plan" role="img" tabIndex={0} aria-label={`Grundriss ${floor.name}`} viewBox={`${viewCenter.x - viewWidth / 2 - pan.x} ${viewCenter.y - viewHeight / 2 - pan.y} ${viewWidth} ${viewHeight}`} onPointerDown={event => {
    event.currentTarget.focus()
    if (measuring) { const point = location(event); setCursor(point); if (origin) { if (distance(origin, point) > .001) setLines([...lines, { start: origin, end: point }]); setOrigin(null) } else setOrigin(point); return }
    move(event)
    gestures.pointerDown(event)
  }} onClickCapture={event => { if (measuring) event.stopPropagation(); else gestures.clickCapture(event) }} onPointerMove={move} onPointerLeave={() => setHover(null)} onPointerUp={gestures.pointerUp} onPointerCancel={gestures.pointerUp} onKeyDown={event => { if (event.key === 'Escape') { setOrigin(null); setHover(null) } if (event.key === 'Delete') { setLines([]); setOrigin(null) } }} style={{ fontFamily: 'IBM Plex Sans, sans-serif', touchAction: 'none', cursor: measuring ? 'crosshair' : 'grab' }}>
    <defs><pattern id="terrace-plan" width="5" height=".15" patternUnits="userSpaceOnUse"><rect width="5" height=".144" fill="#c8ad80" /><path d="M0 .03 H5 M0 .09 H5" stroke="#b49c77" strokeWidth=".005" /></pattern><pattern id="closed-eaves" width=".18" height=".18" patternUnits="userSpaceOnUse"><rect width=".18" height=".18" fill="#e4e6e4" /><path d="M0 .18 L.18 0" stroke="#c5cbc6" strokeWidth=".018" /></pattern><pattern id="unexcavated-plan" width=".24" height=".24" patternUnits="userSpaceOnUse"><rect width=".24" height=".24" fill="#eef1eb" /><path d="M0 .24 L.24 0" stroke="#d3dad0" strokeWidth=".015" /></pattern></defs>
    {floor.id !== 'KG' && <g data-west-shell="true" pointerEvents="none">
      <rect x={partner.x} y={partner.z} width={partner.width} height={partner.depth} fill="#f3f4f1" stroke="#b3b9b0" strokeWidth=".018" />
      <text x="-.4" y={partner.z + partner.depth / 2} transform={`rotate(-90 -.4 ${partner.z + partner.depth / 2})`} fontSize=".14" fill="#727a70" textAnchor="middle">KOMMUNWAND · NACHBAR-DHH WEST</text>
    </g>}
    {floor.id === 'EG' && <g data-outdoor-heatpump="true" pointerEvents="none"><rect x={outdoorHeatPump.pad.x} y={outdoorHeatPump.pad.z} width={outdoorHeatPump.pad.width} height={outdoorHeatPump.pad.depth} fill="#dfe4e1" stroke="#8b9691" strokeWidth=".02" /><rect x={outdoorHeatPump.unit.x} y={outdoorHeatPump.unit.z} width={outdoorHeatPump.unit.width} height={outdoorHeatPump.unit.depth} fill="#f7f9f7" stroke="#64746f" strokeWidth=".02" /><text x={outdoorHeatPump.unit.x + outdoorHeatPump.unit.width / 2} y={outdoorHeatPump.unit.z + outdoorHeatPump.unit.depth / 2 + .04} textAnchor="middle" fontSize=".125" fill="#43554b">Außengerät</text></g>}
    {floor.id === 'EG' && terraceArea > 0 && <g><polygon data-terrace="east" points={terraceOutline.map(point => point.join(',')).join(' ')} fill="url(#terrace-plan)" />{!doubleStudy && <rect data-terrace-step="east" x={terraceStep.x} y={terraceStep.z} width={terraceStep.width} height={terraceStep.depth} fill="url(#terrace-plan)" stroke="#9a825c" strokeWidth=".015" />}<text x={terraceMain.x+terraceMain.width/2} y={terraceMain.z+(compactTerrace ? .33 : terraceMain.depth-.26)} textAnchor="middle" fontSize=".18" fill="#4b3c27">Terrasse · {format(terraceArea)} m²</text>{furnished && terraceFurniture.map(item => <Furnishing key={item.id} item={item} />)}<TerraceShadePlan shade={terraceShade}/></g>}
    {floor.id === 'KG' && unexcavatedWidth > .1 && <g data-unexcavated-area="true"><rect x={unexcavatedX} y={envelope.z} width={unexcavatedWidth} height={envelope.depth} fill="url(#unexcavated-plan)" stroke="#929e90" strokeWidth=".02" strokeDasharray=".12 .07" /><g pointerEvents="none" fill="#5d6b5e" textAnchor="middle"><text x={unexcavatedX + unexcavatedWidth / 2} y={envelope.z + envelope.depth / 2 - .22} fontSize=".135" fontWeight="600">Nicht unterkellert</text><text x={unexcavatedX + unexcavatedWidth / 2} y={envelope.z + envelope.depth / 2 + .02} fontSize=".115">EG-Bodenplatte darüber</text><text x={unexcavatedX + unexcavatedWidth / 2} y={envelope.z + envelope.depth / 2 + .24} fontSize=".11" fill="#6d7b6e">~5,6–7,0 m zur Garage Ost</text></g></g>}
    {floor.id === 'KG' && unexcavatedWidth <= .1 && <rect data-eg-overhang="true" x={envelope.x} y={envelope.z} width={envelope.width} height={envelope.depth} fill="none" stroke="#929e90" strokeWidth=".018" strokeDasharray=".1 .06" pointerEvents="none" />}
    {floor.id === 'KG' && <g fill="#e2e7e3" stroke="#8b9b90" strokeWidth=".025">{lightWells.map((well, wellIndex) => <g key={`${well.x}-${well.z}`}><rect data-light-well="true" x={well.x} y={well.z} width={well.width} height={well.depth} />{lightWellBars(well).map((bar, index) => <rect key={index} data-light-well-bar={wellIndex} x={bar.x} y={bar.z} width={bar.width} height={bar.depth} fill="#8b9b90" stroke="none" />)}</g>)}</g>}
    <rect data-house-envelope="true" x={planEnvelope.x} y={planEnvelope.z} width={planEnvelope.width} height={planEnvelope.depth} fill="#fff" />
    {floor.entryRecess && <g data-entry-recess="true" pointerEvents="none">
      <rect x={floor.entryRecess.x} y={floor.entryRecess.z} width={floor.entryRecess.width} height={floor.entryRecess.depth} fill="#d8d1c4" stroke="#958571" strokeWidth=".018" strokeDasharray=".07 .04" />
      {Array.from({ length: 5 }, (_, i) => <line key={i} x1={floor.entryRecess!.x} y1={floor.entryRecess!.z + (i + 1) * floor.entryRecess!.depth / 6} x2={floor.entryRecess!.x + floor.entryRecess!.width} y2={floor.entryRecess!.z + (i + 1) * floor.entryRecess!.depth / 6} stroke="#b6a896" strokeWidth=".012" />)}
      <text x={floor.entryRecess.x + floor.entryRecess.width / 2} y={floor.entryRecess.z - .09} fontSize=".12" fontWeight="600" textAnchor="middle" fill="#655441">65 cm</text>
      <rect data-entry-scraper="true" x={entryShoeScraper.x} y={entryShoeScraper.z} width={entryShoeScraper.width} height={entryShoeScraper.depth} fill="#777d78" stroke="#555a55" strokeWidth=".012" />
      <title>65 cm tief, 2,20 m breit, Nordecke offen; Diele ca. 7,9 m², Truhensitzbank an Südlaibung.</title>
    </g>}
    {floor.id === 'DG' && floor.walls.filter(wall => wall.id.startsWith('knee-')).map(wall => { const start = wall.id === 'knee-north' ? house.north : wall.z + wall.depth; const end = wall.id === 'knee-north' ? wall.z : house.south; return <rect key={wall.id} data-closed-eaves="true" x={wall.x} y={start} width={wall.width} height={end - start} fill="url(#closed-eaves)" pointerEvents="none" /> })}
    {floor.rooms.map(room => <g key={room.id} onClick={() => onSelect(room.id)} style={{ cursor: 'pointer' }}>{room.parts.map((part, index) => part.footprint ? <polygon key={index} points={part.footprint.map(point => point.join(',')).join(' ')} fill={room.color} opacity={selected === room.id ? 1 : .65} /> : <rect key={index} x={part.x} y={part.z} width={part.width} height={part.depth} fill={room.color} opacity={selected === room.id ? 1 : .65} />)}</g>)}
    {floor.rooms.flatMap(room => (room.tileParts ?? []).map((part, index) => <rect key={`${room.id}-${index}`} data-entry-tiles="true" x={part.x} y={part.z} width={part.width} height={part.depth} fill="#e7e4d9" fillOpacity=".65" stroke="#bab8ac" strokeWidth=".012" pointerEvents="none" />))}
    <g data-stair="half-turn-winder" data-stair-source={flight} clipPath={atticCut ? 'url(#visible-stair)' : undefined}>
      {atticCut && <defs><clipPath id="visible-stair">{stairOpeningPartsFor('DG').map((part,i) =>
        <rect key={i} x={part.x} y={part.z} width={part.width} height={part.depth}/>)}
        <rect x="1.928" y="2.8" width=".43" height="1" />
      </clipPath></defs>}
      {stairOpeningPartsFor(floor.id).map((part, index) => <rect key={index} data-stair-opening={index} x={part.x} y={part.z} width={part.width} height={part.depth} fill={architectStudy && floor.id === 'EG' && index !== 2 ? 'none' : '#f4f0e8'} />)}
      {stairSolids(flightRise, flight).map(solid => {
        const hidden = beyondPlanCut(solid.bottom + solid.height)
        return <polygon key={solid.id} data-step={solid.id} data-hidden-step={hidden} points={solid.footprint!.map(point => point.join(',')).join(' ')} fill={hidden ? 'none' : '#e6d1af'} stroke="#aa9473" strokeWidth=".016" strokeDasharray={hidden ? '.09 .06' : undefined} opacity={hidden ? .4 : 1} />
      })}
      {walkingLine.slice(1).map((point, index) => { const previous = walkingLine[index], hidden = beyondPlanCut((previous[1] + point[1]) / 2); return <line key={index} data-stair-direction={hidden ? 'hidden' : 'visible'} x1={previous[0]} y1={previous[2]} x2={point[0]} y2={point[2]} stroke="#746e61" strokeWidth=".025" strokeDasharray={hidden ? '.09 .06' : undefined} opacity={hidden ? .45 : 1} /> })}
      <circle data-stair-start="true" cx={walkingLine[0][0]} cy={walkingLine[0][2]} r=".065" fill="none" stroke="#746e61" strokeWidth=".025" />
      <path d="M-.18 -.1 L0 0 L-.18 .1" transform={`translate(${arrowEnd[0]} ${arrowEnd[2]}) rotate(${arrowAngle})`} fill="none" stroke="#746e61" strokeWidth=".025" opacity={beyondPlanCut(arrowEnd[1]) ? .45 : 1} />
      {stairInnerWall(storeyRise(floor.id)).map(wall => <rect key={wall.id} data-stair-center-wall="true" x={wall.x} y={wall.z} width={wall.width} height={wall.depth} fill="#647064" />)}
      <text x={core.x + (atticCut ? .53 : architectStudy ? .90 : 1.35)} y={core.end - (architectStudy ? .17 : .22)} textAnchor="middle" fontSize=".12" fill="#655f51">{floor.id === 'DG' ? '↑ von OG' : `↑ ${floor.id === 'EG' ? 'OG' : 'DG'} (${core.risers} STG)`}</text>
    </g>
    {floor.walls.map(wall => <g key={wall.id} data-wall={wall.id}>{wall.footprint ? <polygon data-angled-wall={wall.id} points={wall.footprint.map(point => point.join(',')).join(' ')} fill={wall.openings.length ? '#f7f8f4' : '#647064'} stroke="#647064" strokeWidth=".012" /> : <rect x={wall.x} y={wall.z} width={wall.width} height={wall.depth} fill={wall.id==='og_bath_glass' ? '#4e9b9d' : (['west', 'east', 'north', 'south'].includes(wall.id) || wall.id.startsWith('entry-recess-')) ? '#424a43' : '#647064'} />}{(wall.footprint ? [] : wall.openings).map(opening => {
      const east = wall.x + (wall.axis === 'x' ? opening.start : 0), south = wall.z + (wall.axis === 'z' ? opening.start : 0)
      const jamb = opening.frame ?? 0, leafWidth = opening.width - 2 * jamb
      if (opening.infill === 'aluminium') return <g key={opening.id} data-opening={opening.id} data-opening-infill="aluminium"><rect x={east} y={south} width={wall.axis === 'x' ? opening.width : wall.width} height={wall.axis === 'z' ? opening.width : wall.depth} fill="#bcbdb7" stroke="#687b7b" strokeWidth=".018" /></g>
      if (opening.glazed) return <g key={opening.id} data-opening={opening.id} data-glass-door="true" transform={`translate(${east} ${south}) ${wall.axis === 'z' ? 'rotate(90)' : ''}`}>
        <rect x="0" y={wall.axis === 'z' ? -wall.width : 0} width={opening.width} height={wall.axis === 'z' ? wall.width : wall.depth} fill="#d8e8ea" />
        <g transform={`translate(${opening.hinge === 'end' ? opening.width - jamb : jamb} ${wall.axis === 'z' ? -wall.width / 2 : wall.depth / 2}) scale(${opening.hinge === 'end' ? -1 : 1} 1)`} stroke="#739d9e" fill="none">
          <path d={`M0 0 H${leafWidth}`} strokeWidth=".018" />
          <path d={`M0 0 V${-leafWidth} A${leafWidth} ${leafWidth} 0 0 1 ${leafWidth} 0`} strokeWidth=".012" strokeDasharray=".04 .025" />
        </g>
      </g>
      return <g key={opening.id} data-opening={opening.id} transform={`translate(${east} ${south}) ${wall.axis === 'z' ? 'rotate(90)' : ''}`}><rect x="0" y={wall.axis === 'z' ? -wall.width : 0} width={opening.width} height={wall.axis === 'z' ? wall.width : wall.depth} fill={opening.kind === 'window' ? '#dbe9e8' : '#f7f8f4'} />{!!jamb && [0, opening.width - jamb].map(start => <rect key={start} data-door-frame="true" x={start} y={wall.axis === 'z' ? -wall.width : 0} width={jamb} height={wall.axis === 'z' ? wall.width : wall.depth} fill="#a89b84" />)}{opening.kind === 'passage' ? null : opening.kind === 'window' ? <><path d={`M0 ${wall.axis === 'z' ? -wall.width / 2 : wall.depth / 2} H${opening.width}`} stroke="#739d9e" strokeWidth=".025" />{seatNicheStudy && wall.id==='south' && ['e06w-living-south','e06-terrace'].includes(opening.id) && <path d={`M${opening.width*(opening.windowLayout?.split??.5)} 0 V${wall.depth}`} stroke="#739d9e" strokeWidth=".018" /> }{wall.id === 'south' && opening.id === 'e06w-living-south' && <path d={`M${opening.start > (wall.openings.find(o=>o.id==='e06-terrace')?.start ?? Infinity) ? 0 : opening.width} 0 V${wall.depth}`} stroke="#739d9e" strokeWidth=".018" />}{wall.id === 'south' && opening.id === 'e06-terrace' && windowPanels(opening).filter(panel => !panel.fixed && opening.sill === 0 && panel.bottom < .15).map(panel => {
        const reverse = panel.hinge === 'end'
        const hinge = panel.start + (reverse ? panel.width : 0)
        return <g key={panel.column} data-terrace-swing="true" transform={`translate(${hinge} ${wall.depth / 2}) scale(${reverse ? -1 : 1} 1)`} fill="none" stroke="#739d9e"><path d={`M0 0 V${-panel.width}`} strokeWidth=".018" /><path d={`M0 ${-panel.width} A${panel.width} ${panel.width} 0 0 1 ${panel.width} 0`} strokeWidth=".012" strokeDasharray=".04 .025" /></g>
      })}{dimensions && opening.id !== 'e06-terrace' && !opening.cornerGlazing && ['north', 'south', 'west', 'east'].includes(wall.id) && windowPanels(opening).filter(panel => !panel.fixed && panel.width > .04).map(panel => {
        const reverse = panel.hinge === 'end'
        const hinge = panel.start + (reverse ? panel.width : 0)
        const center = wall.axis === 'z' ? -wall.width / 2 : wall.depth / 2
        const inward = wall.axis === 'z' ? outwardSign(wall.id) : -outwardSign(wall.id)
        return <g key={panel.column} data-window-swing={opening.id} transform={`translate(${hinge} ${center}) scale(${reverse ? -1 : 1} ${-inward})`} stroke="#739d9e" fill="none" pointerEvents="none"><path d={`M0 0 V${-panel.width}`} strokeWidth=".015" /><path d={`M0 ${-panel.width} A${panel.width} ${panel.width} 0 0 1 ${panel.width} 0`} strokeWidth=".012" strokeDasharray=".04 .025" /></g>
      })}{frenchBalconySpans(opening).map(span => {
        const { offset, profile, profileDepth, inset } = frenchBalconyDetail
        const line = (wall.axis === 'z' ? -wall.width / 2 : wall.depth / 2) + (wall.axis === 'z' ? -1 : 1) * outwardSign(wall.id) * offset
        const end = span.start + span.width
        return <g key={span.start} data-french-balcony={opening.id} pointerEvents="none"><path d={`M${span.start + inset + profile} ${line} H${end - inset - profile}`} stroke="#5f9a8a" strokeWidth=".017" />{[span.start + inset, end - inset - profile].map(start => <rect key={start} x={start} y={line - profileDepth / 2} width={profile} height={profileDepth} fill="#526963" />)}</g>
      })}</> : opening.id === 'terrace' ? <g data-sliding-pane="inner" stroke="#739d9e" strokeWidth=".025" fill="none"><path d={`M0 .06 H${opening.width * 2} M${opening.width} -.02 v.16 M.2 -.12 h.9 l-.15 -.08 m.15 .08 l-.15 .08`} /></g> : <g stroke="#7b8979" strokeWidth=".018" fill="none" transform={`${opening.hinge === 'end' ? `translate(${opening.width - jamb} 0) scale(-1 1)` : `translate(${jamb} 0)`} ${['store-north', 'parents-entry-south'].includes(wall.id) !== (opening.swing === 'reverse') ? 'scale(1 -1)' : ''}`}><path d={`M0 0 V${-leafWidth} A${leafWidth} ${leafWidth} 0 0 1 ${leafWidth} 0`} /></g>}</g>
    })}</g>)}
    {floor.walls.flatMap(wall => wall.openings.filter(opening => opening.cornerGlazing).map(opening => {
      const east = wall.x + (wall.axis === 'x' ? opening.start : wall.width / 2)
      const south = wall.z + (wall.axis === 'z' ? opening.start : wall.depth / 2)
      const length = (wall.axis === 'x' ? wall.width : wall.depth) - opening.start + (wall.axis === 'x' ? construction.exteriorWall / 2 : -construction.exteriorWall / 2)
      return <g key={opening.id} data-corner-glazing={opening.id} stroke="#739d9e" strokeWidth=".04">{wall.axis === 'z' && <rect x={wall.x} y={south} width={wall.width} height={wall.depth - opening.start} fill="#dbe9e8" stroke="none" />}<line x1={east} y1={south} x2={east + (wall.axis === 'x' ? length : 0)} y2={south + (wall.axis === 'z' ? length : 0)} />{wall.axis === 'z' && <rect data-corner-coupling="true" x={east - .04} y={south + length - .04} width=".08" height=".08" fill="#526963" stroke="none" />}</g>
    }))}
    {floor.walls.flatMap(wall => wall.openings.filter(opening => opening.kind === 'window').flatMap(opening => windowMullionStarts(opening).map((start,i) => {
      const east = wall.x + (wall.axis === 'x' ? opening.start + start : wall.width / 2 - .04)
      const south = wall.z + (wall.axis === 'z' ? opening.start + start : wall.depth / 2 - .04)
      return <rect key={`${wall.id}-${opening.id}-${i}`} data-window-mullion={opening.id} x={east} y={south} width={wall.axis === 'x' ? .06 : .08} height={wall.axis === 'x' ? .08 : .06} fill="#739d9e" />
    })))}
      <g pointerEvents="none" fill="none" stroke="#756f65" strokeWidth=".016">{raffstores(floor).map(blind => <g key={blind.id} data-raffstore={blind.id} data-sunshade-kind={blind.kind}><rect data-raffstore-box="true" x={blind.box.x} y={blind.box.z} width={blind.box.width} height={blind.box.depth} strokeDasharray=".05 .035" /><path d={`M${blind.x} ${blind.z} ${blind.axis === 'x' ? `h${blind.width}` : `v${blind.width}`}`} /></g>)}</g>
    {floor.id === 'EG' && showCanopy && (() => { const canopy = entryCanopy(floor); return <g data-entry-canopy="true" pointerEvents="none" stroke="#8a6b48" strokeWidth=".018"><rect x={canopy.x} y={canopy.z} width={canopy.width} height={canopy.depth} fill="none" strokeDasharray=".08 .04" /><rect x={canopy.x} y={canopy.z} width={canopy.width} height={canopy.sideThickness} fill="#c8a87e" /></g> })()}
    {!architectStudy && !floor.bathPlan && floor.id === 'DG' && <g data-reserve-bath="true" pointerEvents="none" fill="none" stroke="#6d827c"><rect x={e3ReserveBath.x} y={e3ReserveBath.z} width={e3ReserveBath.width} height={e3ReserveBath.depth} strokeWidth=".02" strokeDasharray=".1 .07" /><path d="M2.75 3.861 V4.72 A.86 .86 0 0 0 3.61 3.861" strokeWidth=".016" strokeDasharray=".07 .05" /><text x={e3ReserveBath.x + e3ReserveBath.width / 2} y={e3ReserveBath.z + .38} textAnchor="middle" fontSize=".135" fill="#526963" stroke="none">mögl. Badezimmer (Reserve)</text></g>}
    {dimensions && <GuestWcClearanceOverlay floor={floor} />}
    {furnished && <g pointerEvents="none">{floor.furniture.map(item => <Furnishing key={item.id} item={item} />)}</g>}
    {seatNicheStudy && dimensions && floor.id==='EG' && furnished && <g data-seat-niche-clearances="true" pointerEvents="none" stroke="#69877b" strokeWidth=".014" textAnchor="middle" fill="#47675b" fontSize=".105">
      <path d="M1.12 6.70 V7.35 M1.07 6.70 H1.17 M1.07 7.35 H1.17" />
      <text x="1.30" y="7.055" stroke="none">65 cm</text>
      <path d="M2.75 6.90 H3.65 M2.75 6.85 V6.95 M3.65 6.85 V6.95" />
      <text x="3.20" y="6.84" stroke="none">90 cm</text>
      <path d={framelessSeatNicheStudy ? "M3.55 9.22 V10.239 M3.49 9.22 H3.61 M3.49 10.239 H3.61" : "M3.55 9.09 V10.239 M3.49 9.09 H3.61 M3.49 10.239 H3.61"} />
      <text x="3.76" y={framelessSeatNicheStudy?9.76:9.70} stroke="none">{framelessSeatNicheStudy?'102 cm':'115 cm'}</text>
      {framelessSeatNicheStudy && <g data-frameless-bench-dimensions="true"><path d="M4.12 7.06 V9.16 M4.07 7.06 H4.17 M4.07 9.16 H4.17" /><text x="4.04" y="8.11" transform="rotate(-90 4.04 8.11)" stroke="none" >210 cm</text></g>}
      <path d="M5.61 8.36 H6.85 M5.61 8.31 V8.41 M6.85 8.31 V8.41" />
      <text x="6.23" y="8.30" stroke="none">124 cm</text>
      <path d="M2.26 8.34 H3.20 M2.26 8.29 V8.39 M3.20 8.29 V8.39" />
      <text x="2.73" y="8.28" stroke="none">94 cm</text>
    </g>}

    {architectStudy && !architectV2 && floor.id === 'EG' && <g pointerEvents="none" textAnchor="middle" fill="#534d41" fontSize=".15" fontWeight="500">
      <text x="5.31" y="4.65">Küche</text><text x="2.01" y="7.8">Wohnen</text><text x="4.92" y="7.24">Essen</text>
    </g>}
    {architectV2 && floor.id==='EG' && furnished && <g pointerEvents="none" textAnchor="middle" fontSize=".145" fill="#556753">
      <text x="5.64" y="3.79">Küche</text><text x="2.16" y="7.40">Wohnen</text><text x="4.85" y="9.63">Essen</text>
      <path d="M5.25 2.15 H4.65 V3.76 H3.25 V6.34 H2.32" stroke="#718a76" strokeWidth=".025" strokeDasharray=".09 .07" fill="none" opacity=".8"/>
      <path d="M2.43 6.24 L2.29 6.34 2.43 6.44" stroke="#718a76" strokeWidth=".025" fill="none"/>
      <text x="3.20" y="5.50" fontSize=".13" transform="rotate(-90 3.20 5.50)">direkter Treppenzugang</text>
    </g>}
    {floor.id === 'DG' && <g pointerEvents="none">{[1, 2].flatMap(height => [heightLine(height), house.depth - heightLine(height)].map(south => <g key={`${height}-${south}`}><line x1={house.west} x2={house.east} y1={south} y2={south} stroke="#608c94" strokeDasharray=".09 .06" strokeWidth=".022" /><text x={house.width - .25} y={south + .04} fontSize=".13" fill="#60818c">{height} m</text></g>))}<line x1={house.west} x2={house.east} y1={house.depth / 2} y2={house.depth / 2} stroke="#a4aaa1" strokeWidth=".012" strokeDasharray=".25 .05" /></g>}
    {(dimensions || architectStudy) && floor.rooms.map(room => {
      if (floor.id === 'EG' && room.id === 'wc' && guestWcClearances(floor)) {
        const part = room.parts[0], x = part.x+part.width-.30, z = part.z+part.depth-.27
        return <g key={room.id} data-room-label={room.id} onClick={() => onSelect(room.id)} style={{ cursor: 'pointer' }}>
          <rect x={x-.267} y={z-.178} width=".534" height=".29" rx=".033" fill="#f9fbf6" />
          <text x={x} y={z-.063} textAnchor="middle" fontSize=".084" fill="#334b41">{room.name}</text>
          <text x={x} y={z+.057} textAnchor="middle" fontSize=".104" fontWeight="650" fill="#294c40">{format(roomArea(room, floor.id).floor)} m²</text>
        </g>
      }
      const adjusted: Record<string, [number, number]> = { wc:[3.15,1.80], living:[2.68,7.035], pantry:[2.625,4.52], 'child-north':[4.92,4.60] }
      const point = (architectStudy && !architectV2 && adjusted[room.id]) || labels[room.id] || room.spawn
      const compact = ['wc', 'entry', 'hall', 'pantry'].includes(room.id)
      const showsWoflv = floor.id === 'KG' || floor.id === 'DG'
      const areas = roomArea(room, floor.id)
      const woflvArea = floor.id === 'KG' ? areas.living : atticLivingArea(room)
      const labelWidth = architectStudy ? Math.min(2.05, Math.max(.80, room.name.length * .103 + .13, showsWoflv ? 1.22 : 0)) : floor.id === 'OG' && room.id === 'hall' ? 1.52 : compact ? showsWoflv ? 1.4 : .82 : 1.9
      return <g key={room.id} data-room-label={room.id} onClick={() => onSelect(room.id)} style={{ cursor: 'pointer' }}>
        <rect x={point[0] - labelWidth / 2} y={point[1] - (showsWoflv ? .36 : .25)} width={labelWidth} height={showsWoflv ? '.84' : '.56'} rx=".04" fill="#f9fbf6" opacity=".91" />
        <text x={point[0]} y={point[1] - (showsWoflv ? .17 : .04)} textAnchor="middle" fontSize={architectStudy ? room.id === 'living' ? .149 : compact ? .13 : .16 : compact ? '.105' : '.145'} fontWeight="500" fill="#334b41">{room.name}</text>
        <text x={point[0]} y={point[1] + (showsWoflv ? .02 : .18)} textAnchor="middle" fontSize={showsWoflv ? '.14' : '.155'} fontWeight="600" fill="#294c40">{format(areas.floor)} m²</text>
        {showsWoflv && <text x={point[0]} y={point[1] + .27} textAnchor="middle" fontSize=".12" fontWeight="500" fill="#526963">WoFlV* {format(woflvArea)} m²</text>}
      </g>
    })}
    {dimensions && <><g stroke="#8a9588" strokeWidth=".014" fill="#667262">
      <path data-total-width="true" d={`M${planEnvelope.x} ${envelope.z - .25} V${envelope.z - .85} M${planEnvelope.x + planEnvelope.width} ${envelope.z - .25} V${envelope.z - .85} M${planEnvelope.x} ${envelope.z - .65} H${planEnvelope.x + planEnvelope.width}`} />
      <text data-total-width-label="true" x={planEnvelope.x + planEnvelope.width / 2} y={envelope.z - .79} textAnchor="middle" fontSize=".2" stroke="none">{planEnvelope.width.toLocaleString('de-DE', { minimumFractionDigits: 2 })} m</text>
      {floor.id === 'KG' && unexcavatedWidth > .1 && <><path data-east-setback-width="true" d={`M${envelope.x + envelope.width} ${envelope.z - .25} V${envelope.z - .85} M${unexcavatedX} ${envelope.z - .65} H${envelope.x + envelope.width}`} strokeDasharray=".08 .05" /><text x={unexcavatedX + unexcavatedWidth / 2} y={envelope.z - .79} textAnchor="middle" fontSize=".155" stroke="none">+{unexcavatedWidth.toLocaleString('de-DE', { minimumFractionDigits: 2 })} m Ost frei</text></>}
      <path data-total-depth="true" d={`M${envelope.x + envelope.width + .3} ${planEnvelope.z} H${envelope.x + envelope.width + .95} M${envelope.x + envelope.width + .3} ${planEnvelope.z + planEnvelope.depth} H${envelope.x + envelope.width + .95} M${envelope.x + envelope.width + .7} ${planEnvelope.z} V${planEnvelope.z + planEnvelope.depth}`} />
      <text x={envelope.x + envelope.width + 1} y={planEnvelope.z + planEnvelope.depth / 2} textAnchor="middle" fontSize=".2" stroke="none" transform={`rotate(90 ${envelope.x + envelope.width + 1} ${planEnvelope.z + planEnvelope.depth / 2})`}>{planEnvelope.depth.toLocaleString('de-DE', { minimumFractionDigits: 2 })} m</text>
      <path d={`M${clearWest} ${house.depth + .5} v.45 M${clearEast} ${house.depth + .5} v.45 M${clearWest} ${house.depth + .8} H${clearEast}`} /><text x={(clearWest + clearEast) / 2} y={house.depth + .73} fontSize=".14" textAnchor="middle" stroke="none">{(clearEast - clearWest).toLocaleString('de-DE', { minimumFractionDigits: 3 })} m lichte Breite</text>
      <path data-clear-depth="true" d={`M${envelope.x - .55} ${clearNorth} h-.45 M${envelope.x - .55} ${clearSouth} h-.45 M${envelope.x - .85} ${clearNorth} V${clearSouth}`} />
      <text data-clear-depth-label="true" x={envelope.x - .92} y={(clearNorth + clearSouth) / 2} fontSize=".14" textAnchor="middle" stroke="none" transform={`rotate(-90 ${envelope.x - .92} ${(clearNorth + clearSouth) / 2})`}>{(clearSouth - clearNorth).toLocaleString('de-DE', { minimumFractionDigits: 3 })} m lichte Länge</text>
    </g>{floor.walls.filter(wall => ['north', 'east', 'south', 'west'].includes(wall.id)).map(wall => <OpeningDimensionChain key={wall.id} wall={wall} />)}</>}
    {floor.id === 'KG' && furnished && floor.furniture.some(item => item.id === 'party-sofa') && <g data-party-room="true" pointerEvents="none"><circle cx={partyRoom.x} cy={partyRoom.z} r={partyRoom.radius} fill="#dce8e8" stroke="#697f85" strokeWidth=".025" /></g>}
    {floor.id === 'DG' && roofWindowsFor(floor.bathPlan).map(window => <rect key={window.id} data-roof-window={window.id} x={window.x} y={window.z} width={window.width} height={window.depth} fill="#d6edee" fillOpacity=".35" stroke="#42858c" strokeDasharray=".06 .04" strokeWidth=".025" pointerEvents="none" />)}
    {dimensions && <g data-opening-labels="true" pointerEvents="none">{openingLabels(floor).map(label => {
      const east = label.side === 'east'
      const x = east ? envelope.x + envelope.width + 1.3 : label.id === 'service' ? -.24 : label.x
      const z = architectStudy
        ? east ? label.id === 'entrance-fixed' ? .60 : label.z
          : label.side === 'north' ? -2.02 : house.depth + (floor.id === 'EG' ? 3.32 : 1.35)
        : east ? Math.max(.35, label.z) : label.side === 'north' ? (floor.id === 'EG' ? -3.15 : -1.65) : house.depth + 1.35
      const endZ = east ? z + .16 : label.side === 'north' ? z + .45 : z - .14
      return <g key={label.id} data-opening-label={label.id}>
        <path data-opening-leader={label.id} d={`M${label.x} ${label.z} L${east ? x - .12 : x} ${endZ}`} stroke="#42858c" strokeWidth=".014" fill="none" />
        <circle cx={label.x} cy={label.z} r=".04" fill="#42858c" />
        <text data-opening-label-text={label.id} x={x} y={z} textAnchor={east ? 'start' : 'middle'} fontSize={architectStudy ? .168 : .19} fill="#294c40" stroke="#f9fbf6" strokeWidth=".055" paintOrder="stroke"><tspan x={x} fontWeight="600">{label.title}</tspan><tspan x={x} dy=".26">{label.size}</tspan>{label.execution.map((line, index) => <tspan key={index} data-opening-execution={label.id} x={x} dy=".25" fontSize={architectStudy ? .135 : .155}>{line}</tspan>)}{label.detail && <tspan x={x} dy=".25" fontSize={architectStudy ? .135 : .155}>{label.detail}</tspan>}</text>
      </g>
    })}</g>}
    {hover && <g pointerEvents="none" stroke="#227d80" strokeWidth=".025" fill="none"><rect x={hover.object.x} y={hover.object.z} width={hover.object.width} height={hover.object.depth} /><path d={`M${hover.object.x} ${hover.object.z - .12} h${hover.object.width} M${hover.object.x - .12} ${hover.object.z} v${hover.object.depth}`} /><text x={hover.object.x + hover.object.width / 2} y={hover.object.z - .19} fill="#195c60" stroke="#fff" strokeWidth=".055" paintOrder="stroke" textAnchor="middle" fontSize=".16">{metres(hover.object.width)}</text><text x={hover.object.x - .2} y={hover.object.z + hover.object.depth / 2} fill="#195c60" stroke="#fff" strokeWidth=".055" paintOrder="stroke" textAnchor="end" fontSize=".16">{metres(hover.object.depth)}</text></g>}
    <g className="measurement-lines" pointerEvents="none">{[...lines, ...(origin && cursor ? [{ start: origin, end: cursor }] : [])].map(({start, end}, index) => <g key={index}><line x1={start.x} y1={start.z} x2={end.x} y2={end.z} stroke="#b44736" strokeWidth=".028" strokeDasharray={index === lines.length ? '.08 .04' : undefined} />{[start, end].map((point, pointIndex) => <circle key={pointIndex} cx={point.x} cy={point.z} r=".045" fill="#b44736" />)}<text data-measurement={index < lines.length ? 'saved' : 'preview'} x={(start.x + end.x) / 2} y={(start.z + end.z) / 2 - .12} fontSize=".19" textAnchor="middle" fill="#913b2d" stroke="#fff" strokeWidth=".075" paintOrder="stroke">{metres(distance(start, end))}</text></g>)}</g>
  </svg>{hover && <div className="measure-tooltip" role="tooltip" style={{left: hover.left, top: hover.top}}><strong>{hover.object.label}</strong><span>{metres(hover.object.width)} × {metres(hover.object.depth)}</span><span>{hover.object.details}</span></div>}</>
}

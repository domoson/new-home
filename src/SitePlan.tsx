import TerraceShadePlan from './TerraceShadePlan'
import type { TerraceShade } from './terraceShade'
import {doubleCarport,doubleBikes} from './doubleStudy'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import { MapPinned, Ruler, Sprout, Trash2 } from 'lucide-react'
import { boundaryDistance, boundaryZ, partnerEnvelope, siteBasementEnvelope, siteBoundary, siteHouseRect, siteDivision, siteHouseEnvelope, siteParcels } from './context'
import { sitePlanSetbacks } from './setbacks'
import { GardenAreaLayer, GardenAreaPanel } from './GardenAreaView'
import type { GardenDisplay } from './GardenAreaView'
import { usePlanGestures } from './planGestures'
import { distance, metres } from './measure'
import type { PlanPoint } from './measure'
import { doubleSharedPassage, doubleRearOpening, doublePoint, doubleGapEast, doubleRoof, doubleHousePlates, doubleScreens, doubleStorageCabinet, eastBikeRacks, eastBinContents, eastCarportTimber, eastDrivewayEntrance, parkingEntrance, rectCorners, siteParking } from './parking'
import { neighborItems, siteItems } from './sitePlanModel'
import type { SiteItem } from './sitePlanModel'
import { neighborhoodParcels, neighborhoodRoads } from './neighborhoodLayout'
import { siteEntrySteps, siteLightWells, splashStripParts } from './splashStrip'
import { entryRecessStudy, entryStorageBench } from './entryRecess'
import { house, housePlacement } from './model'
import {designFamilyGarden} from './familyGarden'
import type {GardenStyle} from './gardenStyle'
import {fenceEdge,northFenceColor} from './boundaryFence'

type Point = [number, number]

const lineLength = (start: Point, end: Point) => Math.hypot(end[0] - start[0], end[1] - start[1])
const fenceSegments: { start: Point; end: Point; side: number }[] = []
for (let side = 0; side < siteBoundary.length; side++) {
  const [start,end]=fenceEdge(side)
  if (side !== 2) { fenceSegments.push({ start, end, side }); continue }
  const edges = [start[0], end[0], ...(doubleCarport?[doublePoint(0,6)[0],doublePoint(doubleRoof.width,6)[0]]:[eastDrivewayEntrance[0]]), ...siteParking.flatMap(({ side, carport, open, point, streetZ }) => {
    if (side === 'east') return []
    const xs = [carport.x, carport.x + carport.width, open.x, open.x + open.width].map(x => point(x, streetZ(x))[0])
    return [Math.min(...xs) - .1, Math.max(...xs) + .1]
  })].sort((first, second) => first - second)
  for (let index = 1; index < edges.length; index++) if (!parkingEntrance((edges[index - 1] + edges[index]) / 2)) fenceSegments.push({ start: [edges[index - 1], boundaryZ(edges[index - 1], 2)], end: [edges[index], boundaryZ(edges[index], 2)], side })
}

function Dimension({ start, end, offset = 0, label, labelSize = .34 }: { start: Point; end: Point; offset?: number; label?: string; labelSize?: number }) {
  const length = lineLength(start, end), normal: Point = [-(end[1] - start[1]) / length, (end[0] - start[0]) / length]
  const first: Point = [start[0] + normal[0] * offset, start[1] + normal[1] * offset], last: Point = [end[0] + normal[0] * offset, end[1] + normal[1] * offset]
  const center: Point = [(first[0] + last[0]) / 2, (first[1] + last[1]) / 2]
  let angle = Math.atan2(end[1] - start[1], end[0] - start[0]) * 180 / Math.PI
  if (angle > 90 || angle < -90) angle += 180
  return <g className="site-dimension" pointerEvents="none" stroke="#52665e" strokeWidth=".025" fill="none">
    <path d={`M${start} L${first} L${last} L${end}`} />
    {[first, last].map((point, index) => <circle key={index} cx={point[0]} cy={point[1]} r=".055" fill="#52665e" />)}
    <text x={center[0]} y={center[1] - labelSize * .4} transform={`rotate(${angle} ${center})`} textAnchor="middle" fill="#344f45" stroke="#f7f9f3" strokeWidth={labelSize * .32} paintOrder="stroke" fontSize={labelSize}>{label ?? metres(length)}</text>
  </g>
}

export default function SitePlan({ dimensions, zoom, selected, onSelect, onZoom, entryRecess = false, terraceShade = 'none', gardenStyle = 'simple' }: { dimensions: boolean; zoom: number; selected: string; onSelect: (item: SiteItem) => void; onZoom: (zoom: number) => void; entryRecess?: boolean; terraceShade?: TerraceShade; gardenStyle?: GardenStyle }) {
  const goal=useMemo(()=>gardenStyle==='family'?designFamilyGarden().footballGoal:undefined,[gardenStyle])
  const svgRef = useRef<SVGSVGElement>(null)
  const [setbackLabelSize, setSetbackLabelSize] = useState(.34)
  const [pan, setPan] = useState({ x: 0, z: 0 })
  const [overview, setOverview] = useState(false)
  const [gardenOpen, setGardenOpen] = useState(false)
  const [gardenDisplay, setGardenDisplay] = useState<GardenDisplay>('net')
  const gardenPanelId = useId()
  const [measuring, setMeasuring] = useState(false)
  const [origin, setOrigin] = useState<PlanPoint | null>(null)
  const [cursor, setCursor] = useState<PlanPoint | null>(null)
  const [lines, setLines] = useState<{ start: PlanPoint; end: PlanPoint }[]>([])
  const gestures = usePlanGestures(zoom, onZoom, { x: 0, y: 10 }, { x: pan.x, y: pan.z }, point => setPan({ x: point.x, z: point.y }), !measuring)
  const selectedHouse = selected === 'house-east' ? 'east' : selected === 'house-west' ? 'west' : null
  const setbacks = selectedHouse && !gardenOpen ? sitePlanSetbacks(selectedHouse) : null
  const location = (event: PointerEvent<SVGSVGElement>) => {
    const matrix = event.currentTarget.getScreenCTM()!
    const position = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse())
    let point = { x: position.x, z: position.y }
    if (event.shiftKey && origin) return Math.abs(point.x - origin.x) > Math.abs(point.z - origin.z) ? { x: point.x, z: origin.z } : { x: origin.x, z: point.z }
    let minimum = 8 / Math.hypot(matrix.a, matrix.b)
    const basementCorners = (['east', 'west'] as const).flatMap(side => rectCorners(siteBasementEnvelope(side)))
    for (const [x, z] of [...siteBoundary, ...siteDivision, ...siteItems.flatMap(item => item.points), ...basementCorners, ...neighborItems.flatMap(item => item.points), ...neighborhoodParcels.flatMap(parcel => parcel.points), ...(setbacks?.faces.flatMap(face => face.points) ?? [])]) {
      const gap = distance(point, { x, z })
      if (gap < minimum) { minimum = gap; point = { x, z } }
    }
    return point
  }
  const width = (overview ? 112 : 35) / zoom, height = (overview ? 108 : 34) / zoom
  useEffect(() => {
    const svg = svgRef.current!
    const update = () => {
      const matrix = svg.getScreenCTM()
      if (matrix) setSetbackLabelSize(Math.max(.34, 11 / Math.hypot(matrix.a, matrix.b)))
    }
    const observer = new ResizeObserver(update)
    observer.observe(svg); update()
    return () => observer.disconnect()
  }, [width, height])
  return <>
    <div className="measure-tools"><button className={`icon-button ${measuring ? 'on' : ''}`} aria-label="Maßband" title="Maßband" aria-pressed={measuring} onClick={() => { setMeasuring(!measuring); setOrigin(null); if (!measuring) setGardenOpen(false) }}><Ruler size={19} /></button><button className="icon-button" aria-label="Messungen löschen" title="Messungen löschen" disabled={!lines.length && !origin} onClick={() => { setLines([]); setOrigin(null) }}><Trash2 size={18} /></button><button className={`icon-button ${overview ? 'on' : ''}`} aria-label="Nachbarschaft einpassen" title="Nachbarschaft einpassen" aria-pressed={overview} onClick={() => { setOverview(!overview); setPan({ x: 0, z: 0 }) }}><MapPinned size={19} /></button><button className={`icon-button garden-area-toggle ${gardenOpen ? 'on' : ''}`} aria-expanded={gardenOpen} aria-controls={gardenOpen ? gardenPanelId : undefined} onClick={() => { setGardenOpen(!gardenOpen); if (!gardenOpen) { setMeasuring(false); setOrigin(null) } }}><Sprout size={16} aria-hidden="true" />Gartenflächen</button></div>
    {gardenOpen && <GardenAreaPanel id={gardenPanelId} display={gardenDisplay} onDisplay={setGardenDisplay} />}
    <svg ref={svgRef} xmlns="http://www.w3.org/2000/svg" className={`floor-plan site-plan ${gardenOpen ? 'site-plan-garden' : ''}`} role="img" aria-label="Außenanlagenplan" tabIndex={0} viewBox={`${-width / 2 - pan.x} ${10 - height / 2 - pan.z} ${width} ${height}`} style={{ fontFamily: 'IBM Plex Sans, sans-serif', touchAction: 'none', cursor: measuring ? 'crosshair' : 'grab' }} onPointerDown={event => {
      event.currentTarget.focus()
      if (measuring) { const point = location(event); if (origin) { if (distance(origin, point) > .01) setLines([...lines, { start: origin, end: point }]); setOrigin(null) } else setOrigin(point); return }
      gestures.pointerDown(event)
    }} onPointerMove={event => { if (!gestures.pointerMove(event)) setCursor(location(event)) }} onClickCapture={event => { if (measuring) event.stopPropagation(); else gestures.clickCapture(event) }} onPointerUp={gestures.pointerUp} onPointerCancel={gestures.pointerUp} onKeyDown={event => { if (event.key === 'Escape') setOrigin(null); if (event.key === 'Delete') { setLines([]); setOrigin(null) } }}>
      <defs><pattern id="site-grass" width=".6" height=".6" patternUnits="userSpaceOnUse"><rect width=".6" height=".6" fill="#edf2e5" /><circle cx=".3" cy=".3" r=".018" fill="#aabb9a" /></pattern></defs>
      <g data-neighborhood-plan="true">
        {neighborhoodParcels.map(parcel => <polygon key={parcel.id} points={parcel.points.map(point => point.join(',')).join(' ')} fill="#e6ebdf" stroke="#a1ad9b" strokeWidth=".07" />)}
        {neighborhoodRoads.map(road => <polygon key={road.id} points={[...road.north, ...road.south.toReversed()].map(point => point.join(',')).join(' ')} fill="#f6f7f3" stroke="#b8c1b5" strokeWidth=".06" />)}
        {neighborItems.map(item => <g key={item.id} data-neighbor-object={item.id} role="button" tabIndex={0} aria-label={`${item.name}: ${item.details}`} onClick={() => { if (!measuring) onSelect(item) }} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onSelect(item) } }}>
          <title>{item.name}: {item.details}</title>
          <polygon points={item.points.map(point => point.join(',')).join(' ')} fill={item.id==='path-double-east'?'#9eb99a':item.color} fillOpacity={item.id==='path-double-east'?.25:1} stroke={selected === item.id ? '#247d7a' : item.estimatedRoof ? '#577c86' : '#899687'} strokeWidth={selected === item.id ? 2 : item.estimatedRoof ? 1.2 : .7} strokeDasharray={item.estimatedRoof ? '4 3' : undefined} vectorEffect="non-scaling-stroke" />
          {!item.id.includes('annex') && <text x={item.points.reduce((sum, point) => sum + point[0], 0) / 4} y={item.points.reduce((sum, point) => sum + point[1], 0) / 4} textAnchor="middle" fontSize={overview ? 1.15 : .55} fill="#51614f" pointerEvents="none">{item.name}</text>}
        </g>)}
        {overview && <text x="-12" y="-30" textAnchor="middle" fontSize="1.25" fill="#607068">Hallerstraße</text>}
      </g>
      <polygon data-survey-boundary="true" points={siteBoundary.map(point => point.join(',')).join(' ')} fill="url(#site-grass)" stroke="#9da995" strokeWidth=".05"><title>Flurstück 74 · aus der Katasterkarte rekonstruiert, nicht vermessen</title></polygon>
      <path d={`M${siteBoundary[3]} L${siteBoundary[2]}`} stroke="#d3d8d2" strokeWidth=".12" />
      <text x="0" y="25" textAnchor="middle" fontSize={overview ? 1.25 : .5} fill="#607068">An der Röth</text>
      <path data-survey-division="50:50" d={`M${siteDivision[0]} L0,${Math.min(siteHouseEnvelope().z, partnerEnvelope().z)} M0,${Math.max(siteHouseEnvelope().z + siteHouseEnvelope().depth, partnerEnvelope().z + partnerEnvelope().depth)} L${siteDivision[1]}`} stroke="#618364" strokeWidth=".10" strokeDasharray=".27 .14"><title>Vorgeschlagene 50:50-Teilung, parallel zur Verbindung der Grenzmitten</title></path>
      <g data-splash-strip="true">
        <title>Traufstreifen: 35 cm naturgrauer Splitt, Lichtschächte ausgespart</title>
        <defs><pattern id="site-gravel" width=".16" height=".16" patternUnits="userSpaceOnUse"><rect width=".16" height=".16" fill="#b1aaa0" /><circle cx=".04" cy=".05" r=".018" fill="#8d857b" /><circle cx=".12" cy=".13" r=".014" fill="#cbc3b7" /></pattern></defs>
        <path d={splashStripParts.map(part => `M${part.x},${part.z}h${part.width}v${part.depth}h${-part.width}Z`).join(' ')} fill="url(#site-gravel)" />
      </g>
      <g fill="#e2e4df" stroke="#8b938d" strokeWidth=".025">
        {siteEntrySteps.map((part, index) => <rect key={`step-${index}`} x={part.x} y={part.z} width={part.width} height={part.depth} />)}
        {siteLightWells.map((well, index) => <g key={index} data-site-light-well="true"><title>Lichtschacht</title><rect x={well.x} y={well.z} width={well.width} height={well.depth} />{Array.from({ length: 7 }, (_, bar) => well.width >= well.depth ? <line key={bar} x1={well.x} x2={well.x + well.width} y1={well.z + (bar + 1) * well.depth / 8} y2={well.z + (bar + 1) * well.depth / 8} /> : <line key={bar} x1={well.x + (bar + 1) * well.width / 8} x2={well.x + (bar + 1) * well.width / 8} y1={well.z} y2={well.z + well.depth} />)}</g>)}
      </g>
      {siteItems.map(item => <g key={item.id} data-site-object={item.id} role="button" tabIndex={0} aria-label={`${item.name}: ${item.details}`} onClick={() => { if (!measuring) onSelect(item) }} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onSelect(item) } }}>
        <title>{item.name}: {item.details}</title>
        <polygon points={item.points.map(point => point.join(',')).join(' ')} fill={item.id==='path-double-east'?'#9eb99a':item.color} fillOpacity={item.id==='path-double-east'?.25:1} stroke={selected === item.id ? '#247d7a' : '#718276'} strokeWidth={selected === item.id ? 2 : .7} vectorEffect="non-scaling-stroke" />
        {!item.id.startsWith('approach') && !item.id.startsWith('path') && !item.id.startsWith('access') && <text x={item.points.reduce((sum, point) => sum + point[0], 0) / item.points.length} y={item.points.reduce((sum, point) => sum + point[1], 0) / item.points.length} textAnchor="middle" fontSize={item.id.startsWith('bins') || item.id === 'bikes-east' ? '.26' : '.38'} fill="#314f42" pointerEvents="none">{item.name}</text>}
        {dimensions && item.width && item.depth && !item.id.startsWith('access') && item.id !== 'bikes-east' && <><Dimension start={(item.dimensionPoints ?? item.points)[0]} end={(item.dimensionPoints ?? item.points)[1]} offset={item.id.startsWith('bins') ? -.22 : .55} /><Dimension start={(item.dimensionPoints ?? item.points)[1]} end={(item.dimensionPoints ?? item.points)[2]} offset={.35} /></>}
        {dimensions && item.id==='path-double-east' && <Dimension start={item.points[0]} end={item.points[1]} />}
        {dimensions && item.id.startsWith('path') && item.id!=='path-double-east' && <Dimension start={[(item.points[0][0] + item.points[3][0]) / 2, (item.points[0][1] + item.points[3][1]) / 2]} end={[(item.points[1][0] + item.points[2][0]) / 2, (item.points[1][1] + item.points[2][1]) / 2]} label="0,90 m" />}
      </g>)}
      <g transform={`translate(${housePlacement.x} ${housePlacement.z})`}><TerraceShadePlan shade={terraceShade}/></g>
      {entryRecess && (() => {
        const niche = siteHouseRect({ x: house.width - entryRecessStudy.depth, z: entryRecessStudy.north, width: entryRecessStudy.depth, depth: entryRecessStudy.south - entryRecessStudy.north })
        const bench = siteHouseRect(entryStorageBench)
        return <g data-site-entry-recess="true" pointerEvents="none">
          <title>Überdachte Außennische im EG · OG bleibt vollständig erhalten; kein zusätzlicher GRZ-Abzug</title>
          <rect x={niche.x} y={niche.z} width={niche.width} height={niche.depth} fill="#d8d1c4" stroke="#958571" strokeWidth=".025" strokeDasharray=".09 .04"/>
          <rect x={bench.x} y={bench.z} width={bench.width} height={bench.depth} fill="#b39d7f" stroke="#786a57" strokeWidth=".022"/>
        </g>
      })()}
      {doubleCarport && doubleHousePlates.map((plate,i)=><polygon key={i} data-house-path-plate="true" points={plate.map(p=>p.join(',')).join(' ')} fill="#d2d1c5" stroke="#969c8d" strokeWidth=".018" pointerEvents="none"/>)}
      {siteParking.map(({ side, carport, covered, bins, binPoint, gardenEdge, point, streetZ, open }) => <g key={side}>
        {(side === 'west' ? [covered, open] : []).flatMap((rectangle, index) => [rectangle.width / 2 - .95, rectangle.width / 2 + .5].map(offset => <polygon key={`${index}-${offset}`} points={[[rectangle.x + offset, rectangle.z + rectangle.depth], [rectangle.x + offset + .45, rectangle.z + rectangle.depth], [rectangle.x + offset + .45, streetZ(rectangle.x + offset + .45)], [rectangle.x + offset, streetZ(rectangle.x + offset)]].map(([x, z]) => point(x, z).join(',')).join(' ')} fill="#d8dfcd" stroke="#b1bba6" strokeWidth=".02" pointerEvents="none" />))}
        {side==='east' && doubleCarport && <>
          {[covered,open].map((r,i)=><polygon key={i} data-double-bay={i} points={rectCorners(r).map(([x,z])=>point(x,z).join(',')).join(' ')} fill="none" stroke="#698478" strokeWidth=".028" strokeDasharray=".13 .10" pointerEvents="none"/>)}
          {doubleBikes && <polygon data-shared-throughway="true" points={rectCorners(doubleSharedPassage).map(([x,z])=>point(x,z).join(',')).join(' ')} fill="#a1beaf" fillOpacity=".24" stroke="#698478" strokeWidth=".022" strokeDasharray=".10 .07" pointerEvents="none"/>}
          {doubleBikes && <text x={point(3.15,3.8)[0]} y={point(3.15,3.8)[1]} textAnchor="middle" fill="#284c3b" fontSize=".19" transform={`rotate(-90 ${point(3.15,3.8).join(" ")})`}>Weg in Bucht 2</text>}
          {dimensions && <Dimension start={point(doubleRearOpening.from,0)} end={point(doubleRearOpening.to,0)} offset={-.20} label={`${(doubleRearOpening.to-doubleRearOpening.from).toFixed(2).replace('.',',')} m offen`} />}
          <text x={point(1.40,3.8)[0]} y={point(1.40,3.8)[1]} textAnchor="middle" fill="#284c3b" fontSize=".23">Pkw 1</text>
          <text x={point(3.80,3.8)[0]} y={point(3.80,3.8)[1]} textAnchor="middle" fill="#284c3b" fontSize=".23">{doubleBikes?'Rad / Gerät':'Pkw 2'}</text>
          {doubleBikes && <polygon data-equipment-cabinet='true' points={rectCorners(doubleStorageCabinet).map(([x,z])=>point(x,z).join(',')).join(' ')} fill='#b9a17b' stroke='#7c6347' strokeWidth='.025'/>}
          {dimensions && <text x={point(doubleRoof.width-.44,.14)[0]} y={point(doubleRoof.width-.44,.14)[1]-.30} textAnchor="end" fill="#284c3b" fontSize=".21">{(doubleGapEast*100).toFixed(0)} cm Ost</text>}
        </>}
        {side === 'west' ? <path d={`M${point(carport.x, carport.z)} L${point(carport.x + carport.width, carport.z)}`} stroke="#55624b" strokeWidth=".12" /> :
          (doubleCarport ? doubleScreens : eastCarportTimber.screens).map(line => <path key={line.id} data-carport-screen={line.id} d={`M${point(line.x,line.z)} L${point(line.x+(line.axis==='x' ? line.span : 0),line.z+(line.axis==='z' ? line.span : 0))}`} stroke="#8c704e" strokeWidth=".115" strokeDasharray=".055 .035" pointerEvents="none" />)}
        {side === 'west' && <path d={`M${point(gardenEdge, carport.z + .16)} L${point(gardenEdge, carport.z + carport.depth - .16)}`} stroke="#55624b" strokeWidth=".06" strokeDasharray=".06 .04" pointerEvents="none" />}
        {side === 'east' ? <>
          {eastBinContents.map(bin => <polygon key={bin.id} data-bin-volume={bin.vol} points={rectCorners({ x: bin.x, z: bin.z, width: bin.d, depth: bin.w }).map(([x,z]) => binPoint(x,z).join(',')).join(' ')} fill={bin.color} opacity=".86" pointerEvents="none" />)}
          {(!doubleCarport || doubleBikes ? eastBikeRacks : []).map((bike,index) => <g key={index} data-bike-plan="true" pointerEvents="none">
            <path d={`M${point(bike.x,bike.z-.24)} L${point(bike.x,bike.z+bike.wheelbase+.24)} M${point(bike.x-.20,bike.z+.88)} L${point(bike.x+.20,bike.z+.88)}`} fill="none" stroke={bike.color} strokeWidth=".065" strokeLinecap="round" />
          </g>)}
        </> : [0,1,2].map(index => <polygon key={index} points={rectCorners({ x: bins.x+.075+index*.75, z: bins.z+.04, width: .6, depth: .75 }).map(([x,z]) => point(x,z).join(',')).join(' ')} fill={['#71805d','#565c59','#4f7586'][index]} opacity=".82" pointerEvents="none" />)}
        {dimensions && (() => {
          const corners = rectCorners(carport).map(([x, z]) => point(x, z)), start = corners.reduce((best, corner) => boundaryDistance(corner, 2) < boundaryDistance(best, 2) ? corner : best)
          const south = siteBoundary[2], west = siteBoundary[3], length = lineLength(south, west), gap = boundaryDistance(start, 2)
          const end: Point = [start[0] + (west[1] - south[1]) / length * gap, start[1] - (west[0] - south[0]) / length * gap]
          return <Dimension start={start} end={end} />
        })()}
      </g>)}
      {fenceSegments.map(({ start, end, side }, index) => <g key={index} role="button" tabIndex={0} data-boundary-fence-side={side} aria-label={`${side===0?'Maschendrahtzaun Nord':'Zaun '+(index+1)}: ${metres(lineLength(start,end))}`} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); event.currentTarget.dispatchEvent(new MouseEvent('click', { bubbles: true })) } }} onClick={() => { if (!measuring) onSelect({ id: `fence-${index}`, name: side===0?'Maschendrahtzaun Nord':`Zaun ${index+1}`, points: [start,end], color: side===0?northFenceColor:'#52665e', details: `${metres(lineLength(start,end))} Länge · 1,00 m Höhe, Pfosten 1,12 m${side===0?' · verzinkt, Bestand (Höhe geschätzt)':''}` }) }}>
        <title>{side===0?'Maschendrahtzaun Nord':'Zaun'}: {metres(lineLength(start,end))}</title><path d={`M${start} L${end}`} stroke={side===0?northFenceColor:"#52665e"} strokeWidth={side===0?".045":".1"} strokeDasharray={side===0?".075 .045":".16 .07"} />
        {dimensions && !setbacks && lineLength(start, end) > .5 && <Dimension start={start} end={end} offset={side === 2 ? .7 : -.8} label={`Zaun ${metres(lineLength(start, end))}`} />}
      </g>)}
      {goal && <g data-site-football-goal="true" pointerEvents="none">
        <title>KIPSTA Classic 500 M · 1,80 × 1,20 m; Toröffnung zur Spielwiese</title>
        <rect x={goal.rect.x} y={goal.rect.z} width={goal.rect.width} height={goal.rect.depth} fill="#f3f5ef" fillOpacity=".30" stroke="#828c88" strokeWidth=".038"/>
        <path d={`M${goal.rect.x},${goal.rect.z}h${goal.rect.width}`} stroke="#2846ac" strokeWidth=".045"/>
        {Array.from({length:5},(_,i)=><line key={i} x1={goal.rect.x+goal.rect.width*(i+1)/6} x2={goal.rect.x+goal.rect.width*(i+1)/6} y1={goal.rect.z+goal.rect.depth*.36} y2={goal.rect.z+goal.rect.depth} stroke="#828c88" strokeWidth=".018" strokeDasharray=".05 .05"/>)}
      </g>}
      {gardenOpen && <GardenAreaLayer display={gardenDisplay} />}
      {setbacks && selectedHouse && <g data-setbacks={selectedHouse} pointerEvents="none" role="group" aria-label={selectedHouse === 'east' ? 'Abstandsflächen laut EG-Entwurf' : 'Abstandsflächen West, Modellannahme'}>
        <title>{selectedHouse === 'east' ? 'EG-Beiblatt zum E3, Lage aus E3.1: 3,27 m an den Traufen, bis 4,27 m am Ostgiebel. Keine eingezeichnete Fläche an der Trennwand. Nicht mit einem Genehmigungsnachweis gleichzusetzen.' : 'Vorläufiges Modell des Westhauses: 0,4 H, mindestens 3 m, freies Versatzstück vorsorglich mitgerechnet. Kein Genehmigungsnachweis.'} Rot: außerhalb der in der App dargestellten Grundstückshälfte.</title>
        {selectedHouse === 'east' && dimensions && <Dimension start={[siteHouseEnvelope().x, boundaryZ(siteHouseEnvelope().x, 0)]} end={[siteHouseEnvelope().x, siteHouseEnvelope().z]} offset={-.8} labelSize={setbackLabelSize} />}
        <defs><mask id="setback-outside" maskUnits="userSpaceOnUse" x={-10000} y={-10000} width={20000} height={20000}><rect x={-10000} y={-10000} width={20000} height={20000} fill="white" /><polygon points={siteParcels[selectedHouse].map(point => point.join(',')).join(' ')} fill="black" /></mask><pattern id="setback-hatch" width=".35" height=".35" patternUnits="userSpaceOnUse"><path d="M0 .35 L.35 0" stroke="#ad3e32" strokeWidth=".035" /></pattern></defs>
        {setbacks.faces.map(face => <g key={face.id} data-setback-face={face.id} data-minimum={face.minimum} data-maximum={face.maximum}>
          <title>{face.name}: {metres(face.minimum)}{face.maximum > face.minimum && ` bis ${metres(face.maximum)}`} · {selectedHouse === 'east' ? 'EG-Entwurf' : 'Modellannahme'}</title>
          <polygon data-setback-area="true" points={face.points.map(point => point.join(',')).join(' ')} fill="#208c91" fillOpacity=".17" stroke="#167c82" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
          <g mask="url(#setback-outside)" data-setback-overflow="true"><polygon points={face.points.map(point => point.join(',')).join(' ')} fill="#c94f3e" fillOpacity=".25" /><polygon points={face.points.map(point => point.join(',')).join(' ')} fill="url(#setback-hatch)" stroke="#ad3e32" strokeWidth="2" vectorEffect="non-scaling-stroke" /></g>
          {dimensions && !face.id.startsWith('return') && (() => {
            const index = face.outer.reduce((best, point, candidate) => lineLength(face.wall[candidate], point) > lineLength(face.wall[best], face.outer[best]) ? candidate : best, 0)
            const start: Point = face.id === 'gable' ? face.wall[index] : [(face.wall[0][0] + face.wall.at(-1)![0]) / 2, face.wall[0][1]]
            const end: Point = face.id === 'gable' ? face.outer[index] : [start[0], face.outer[0][1]]
            return <Dimension start={start} end={end} labelSize={setbackLabelSize} label={`${face.id === 'gable' ? 'max. ' : ''}${metres(face.maximum)}`} />
          })()}
        </g>)}
        {setbacks.sharedWall.length > 0 && <path data-setback-shared="true" d={`M${setbacks.sharedWall[0]} L${setbacks.sharedWall[1]}`} fill="none" stroke="#167c82" strokeWidth="2" vectorEffect="non-scaling-stroke" strokeDasharray="5 4"><title>Gemeinsame Wand: zulässige Grenzbebauung angenommen, rechtlich ungeprüft</title></path>}
      </g>}
      <g className="measurement-lines">{[...lines, ...(origin && cursor ? [{ start: origin, end: cursor }] : [])].map(({ start, end }, index) => <g key={index}><line x1={start.x} y1={start.z} x2={end.x} y2={end.z} stroke="#af493a" strokeWidth=".05" /><text data-measurement={index < lines.length ? 'saved' : 'preview'} x={(start.x + end.x) / 2} y={(start.z + end.z) / 2 - .18} fill="#9b3729" stroke="#fff" strokeWidth=".12" paintOrder="stroke" fontSize=".42" textAnchor="middle">{metres(distance(start, end))}</text></g>)}</g>
    </svg>
  </>
}
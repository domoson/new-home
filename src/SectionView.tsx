import { architectStudy, architectV2 } from './architectStair'
import { useState } from 'react'
import { Ruler, Trash2 } from 'lucide-react'
import { dgSectionLevels, showDrempelWall, atticRidgeHeight, atticWallProfile, ceilingHeight, construction, e3DatumOffset, elevations, frostSkirtDepth, frostSkirts, house, houseEnvelope, floorIds, floorSlabs, makeFloor, ridgeElevations, roofInnerElevation, roofOuterElevation, roofPanels, roofVerticalThickness, roofWindowsFor, slabThickness, stairFor, stairGuards, stairInnerWall, stairSolids, storeyRise, wallSolids } from './model'
import type { DrempelVisibility, FloorId, Rect, WindowEdits } from './model'
import { distance, furnitureName, metres } from './measure'
import type { PlanPoint } from './measure'
import { sectionSpan } from './section'
import { dgStairGuardHeightAt, dgStairGuardId, dgStairGuardTop } from './dgStairGuard'
import type { SectionAxis } from './section'
import { usePlanGestures } from './planGestures'
import { atticRafters, atticRafterVertical, ceilingBeams, ceilingFinishes, ceilingForFloor, ceilingPerimeter, clipCeilingRect, isTimberCeiling, timberCeilingLevels } from './interiorCeiling'
import type { CeilingFinish } from './interiorCeiling'

export default function SectionView({ furnished, zoom, floorId, onZoom, windows, entryRecess, bathPlan, galleryPlan, drempel, ceilingFinish, ceilingFinishOG, ceilingFinishDG, onCeilingFinish }: { furnished: boolean; zoom: number; floorId: FloorId; onZoom: (zoom: number) => void; windows?: WindowEdits; bathPlan?: import('./familyWindows').BathPlan; galleryPlan?: import('./galleryLayout').GalleryPlan; entryRecess?: boolean; drempel: DrempelVisibility; ceilingFinish: CeilingFinish; ceilingFinishOG?: CeilingFinish; ceilingFinishDG?: CeilingFinish; onCeilingFinish: (floor:'EG'|'OG'|'DG',finish: CeilingFinish) => void }) {
  const [axis, setAxis] = useState<SectionAxis>('NS')
  const [position, setPosition] = useState(.9)
  const [heightProbe, setHeightProbe] = useState<number | null>(null)
  const [measuring, setMeasuring] = useState(false)
  const [origin, setOrigin] = useState<PlanPoint | null>(null)
  const [cursor, setCursor] = useState<PlanPoint | null>(null)
  const [lines, setLines] = useState<{ start: PlanPoint; end: PlanPoint }[]>([])
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const length = axis === 'NS' ? houseEnvelope().depth : houseEnvelope().width
  const gestures = usePlanGestures(zoom, onZoom, { x: length / 2, y: -3.3 }, pan, setPan, !measuring)
  const roofTop = roofInnerElevation
  const span = (bounds: Rect) => sectionSpan(bounds, axis, position)
  const block = (bounds: Rect, bottom: number, height: number, color: string, label: string, key: string) => {
    const interval = span(bounds)
    if (!interval || height <= 0) return null
    return <rect key={key} x={interval[0]} y={-bottom - height} width={interval[1] - interval[0]} height={height} fill={color} stroke="#657269" strokeWidth=".012"><title>{label}: {metres(interval[1] - interval[0])} × {metres(height)}; Unterkante {metres(bottom)} / Oberkante {metres(bottom + height)}</title></rect>
  }
  const finishFor = (id:FloorId) => ceilingForFloor(id,ceilingFinish,ceilingFinishOG,ceilingFinishDG)
  const timberCeiling = isTimberCeiling(finishFor('EG')) || isTimberCeiling(finishFor('OG')) || isTimberCeiling(finishFor('DG'))
  const width = (length + (timberCeiling ? 5.6 : 4.6)) / zoom, height = 17 / zoom
  const core = stairFor()
  const pointAt = (svg: SVGSVGElement, clientX: number, clientY: number, lock: boolean): PlanPoint => {
    const point = new DOMPoint(clientX, clientY).matrixTransform(svg.getScreenCTM()!.inverse())
    if (lock && origin) return Math.abs(point.x - origin.x) > Math.abs(point.y - origin.z) ? { x: point.x, z: origin.z } : { x: origin.x, z: point.y }
    return { x: point.x, z: point.y }
  }
  return <><div className="section-measure-tools"><button className={`icon-button ${measuring ? 'on' : ''}`} aria-label="Maßband im Schnitt" aria-pressed={measuring} title="Maßband: zwei Punkte setzen; Shift sperrt die Achse" onClick={() => { setMeasuring(!measuring); setOrigin(null); setHeightProbe(null) }}><Ruler size={19} /></button><button className="icon-button" aria-label="Schnittmessungen löschen" title="Schnittmessungen löschen" disabled={!lines.length && !origin} onClick={() => { setLines([]); setOrigin(null) }}><Trash2 size={18} /></button></div><div className="section-options"><label htmlFor="section-axis">Schnittachse</label><select id="section-axis" value={axis} onChange={event => { const next = event.target.value as SectionAxis; setAxis(next); setPosition(next === 'NS' ? .9 : core.z + .5); setHeightProbe(null); setLines([]); setOrigin(null) }}><option value="NS">A–A · Nord–Süd</option><option value="EW">B–B · West–Ost</option></select><label htmlFor="section-position">{axis === 'NS' ? 'Abstand von West' : 'Abstand von Nord'} <output>{metres(position)}</output></label><input id="section-position" type="range" min=".05" max={axis === 'NS' ? house.width - .05 : house.depth - .05} step=".05" value={position} onChange={event => { setPosition(Number(event.target.value)); setLines([]); setOrigin(null) }} /><label htmlFor="section-ceiling">Innendecke · EG</label><select id="section-ceiling" value={finishFor('EG')} onChange={event => onCeilingFinish('EG',event.target.value as CeilingFinish)}>{ceilingFinishes.map(finish => <option key={finish.id} value={finish.id}>{finish.label}</option>)}</select><label htmlFor="section-ceiling-og">Innendecke · OG</label><select id="section-ceiling-og" value={finishFor('OG')} onChange={event => onCeilingFinish('OG',event.target.value as CeilingFinish)}>{ceilingFinishes.map(finish => <option key={finish.id} value={finish.id}>{finish.label}</option>)}</select><label htmlFor="section-ceiling-dg">Dachschrägen · DG</label><select id="section-ceiling-dg" value={finishFor('DG')} onChange={event => onCeilingFinish('DG',event.target.value as CeilingFinish)}>{ceilingFinishes.map(finish => <option key={finish.id} value={finish.id}>{finish.label}</option>)}</select></div>
    <svg className="floor-plan section-view" role="img" tabIndex={0} aria-label={`Gebäudeschnitt ${axis === 'NS' ? 'Nord–Süd' : 'West–Ost'}`} viewBox={`${length / 2 - width / 2 - pan.x} ${-3.3 - height / 2 - pan.y} ${width} ${height}`} onPointerMove={event => { if (gestures.pointerMove(event)) { setHeightProbe(null); return } const point = pointAt(event.currentTarget, event.clientX, event.clientY, event.shiftKey); setCursor(point); setHeightProbe(!measuring && point.x >= .365 && point.x <= length - .365 ? point.x : null) }} onPointerDown={event => { event.currentTarget.focus(); if (!measuring) { gestures.pointerDown(event); return } const point = pointAt(event.currentTarget, event.clientX, event.clientY, event.shiftKey); setCursor(point); if (origin) { if (distance(origin, point) > .001) setLines([...lines, { start: origin, end: point }]); setOrigin(null) } else setOrigin(point) }} onPointerUp={gestures.pointerUp} onPointerCancel={gestures.pointerUp} onClickCapture={event => { if (measuring) event.stopPropagation(); else gestures.clickCapture(event) }} onKeyDown={event => { if (event.key === 'Escape') setOrigin(null); if (event.key === 'Delete') { setLines([]); setOrigin(null) } }} onPointerLeave={() => setHeightProbe(null)} style={{cursor: measuring ? 'crosshair' : 'grab', touchAction: 'none'}}>
      <line data-terrain="assumed" x1="-.8" x2={length + .6} y1={-construction.terrain} y2={-construction.terrain} stroke="#84967c" strokeWidth=".04"><title>OK Gelände / Urgelände angenommen, nicht vermessen: {metres(construction.terrain)}</title></line>
      <text x={length / 2} y={-construction.terrain + .36} fontSize=".28" textAnchor="middle" fill="#496044">OK Gelände / Urgelände {metres(construction.terrain)} · Annahme</text>
      {frostSkirts().map((skirt, index) => block(skirt, construction.terrain - frostSkirtDepth, frostSkirtDepth, '#7c887f', 'Frostschürze nicht unterkellerter Ostbereich (Annahme)', `frost-skirt-${index}`))}
      {floorIds.map(id => {
        const floor = makeFloor(id, 'east', windows, entryRecess, bathPlan, galleryPlan), base = floor.elevation
        const lower: FloorId = id === 'OG' ? 'EG' : id === 'DG' ? 'OG' : 'KG'
        const levels = isTimberCeiling(finishFor(lower)) ? timberCeilingLevels(lower) : undefined
        const current = isTimberCeiling(finishFor(id)) ? timberCeilingLevels(id) : undefined
        const ceilingSwatch = ceilingFinishes.find(finish=>finish.id===finishFor(lower))!
        return <g key={id} opacity={id === floorId ? 1 : .82}>
          {floorSlabs(id).flatMap((slab, index) => {
            const bottom = levels?.bay ?? base - slabThickness(id)
            const pack = block(slab, bottom, base - bottom, '#69766c', `${id} Deckenpaket`, `${id}-slab-${index}`)
            return [pack, ...(levels ? ceilingPerimeter(slab).map((edge, edgeIndex) => block(edge, levels.plaster, bottom - levels.plaster, '#9eaaa0', 'Deckenrand', `${id}-rim-${index}-${edgeIndex}`)) : [])]
          })}
          {levels && <g data-section-bays={lower}>{floorSlabs(id).flatMap(slab => clipCeilingRect(slab, { x: house.west, z: house.north, width: house.east - house.west, depth: house.south - house.north })).map((lining, index) => {
            const interval = span(lining)
            return interval && <line key={index} x1={interval[0]} x2={interval[1]} y1={-levels.bay} y2={-levels.bay} stroke={ceilingSwatch.bay} strokeWidth=".027"><title>Brettschalung im Feld · {ceilingSwatch.label}</title></line>
          })}</g>}
          {levels && <g data-section-joists={lower}>{ceilingBeams(lower).map((beam, i) => block(beam, beam.bottom, beam.top - beam.bottom, ceilingSwatch.beam, 'Sichtbalken', `${id}-beam-${i}`))}</g>}
          {current && floor.walls.filter(wall => !['east', 'west', 'north', 'south'].includes(wall.id)).flatMap(wall =>
            floorSlabs(current.upper).flatMap(slab => clipCeilingRect(wall, slab)).map((cap, i) => block(cap, current.plaster, current.bay - current.plaster, '#9eaaa0', 'Wandanschluss', `${id}-cap-${wall.id}-${i}`)))}
          {floor.walls.filter(wall => id !== 'DG' || showDrempelWall(wall.id, drempel)).flatMap(wall => wallSolids(wall, id === 'DG' ? atticRidgeHeight : floor.height).flatMap((solid, index) => {
            const interval = span(solid); if (!interval) return []
            if (id === 'DG' && wall.id === dgStairGuardId) {
              const top = dgStairGuardTop(wall, storeyRise('OG'), wall.height)
              const profile = axis === 'EW' ? top : interval.map(x => [x, dgStairGuardHeightAt(top, position)])
              const points = `${interval[0]},${-base} ${interval[1]},${-base} ${[...profile].reverse().map(([x,h]) => `${x},${-base-h}`).join(' ')}`
              return [<polygon key={`${wall.id}-${index}`} data-section-wall={`${id}-${wall.id}`} points={points} fill="#9eaaa0" stroke="#536358" strokeWidth=".015"><title>DG Treppenmittelwand · der Treppensteigung folgend</title></polygon>]
            }
            const low = base + solid.bottom, high = solid.bottom + solid.height
            const level = id === 'DG' ? Math.min(high, ceilingHeight(position)) : high
            const pieces = id === 'DG' && axis === 'NS'
              ? atticWallProfile(interval[0], interval[1], solid.bottom, high)
              : level > solid.bottom ? [{ z0: interval[0], z1: interval[1], heights: [level, level] }] : []
            if (!pieces.length) return []
            const start = pieces[0].z0, end = pieces[pieces.length - 1].z1
            const profile = [...pieces].reverse().map(({ z1, heights }) => `${z1},${-base - heights[1]}`)
            profile.push(`${start},${-base - pieces[0].heights[0]}`)
            const maxHeight = Math.max(...pieces.flatMap(piece => piece.heights))
            return [<polygon key={`${wall.id}-${index}`} data-section-wall={`${id}-${wall.id}`} points={`${start},${-low} ${end},${-low} ${profile.join(' ')}`} fill="#9eaaa0" stroke="#536358" strokeWidth=".015"><title>{id} Wand; Höhe bis {metres(maxHeight)}</title></polygon>]
          }))}
          {id !== 'DG' && stairSolids(storeyRise(id), id).map(solid => block(solid, base + solid.bottom, solid.height, '#c7ab7f', `${id} ${solid.id.startsWith('landing') ? 'Podest' : 'Stufe'}`, `${id}-${solid.id}`))}
          {(id === 'DG' ? stairGuards(0) : stairInnerWall(storeyRise(id))).map(solid => block(solid, base + solid.bottom, solid.height, '#9eaaa0', `${id} Treppenmittelwand`, `${id}-${solid.id}`))}
          {furnished && floor.furniture.map(item => block(item, base + (item.bottom ?? 0), item.height, '#d6dfd0', furnitureName(item), `${id}-${item.id}`))}
          <line x1="-.6" x2={length + .15} y1={-base} y2={-base} stroke="#8da49c" strokeWidth=".01" strokeDasharray=".12 .06" />
          <text x="-.2" y={-base - .1} textAnchor="end" fontSize=".36" fill="#2c4a3b">{id} FFB<tspan x="-.2" dy=".42">+{metres(base + e3DatumOffset)}</tspan></text>
          {id !== 'DG' && <g stroke="#577c7b" strokeWidth=".018" fill="#315f60">
            <path d={`M${length + .28} ${-base} h.18 m-.09 0 v${-(current ? current.beamBottom - base : floor.height)} m-.09 0 h.18`} />
            <text data-section-clearance={id} x={length + .55} y={-base - floor.height / 2} fontSize={current ? ".29" : ".44"} stroke="none">{current ? <>
              {metres(current.beamBottom - base)} UK Balken<tspan x={length + .55} dy=".38">{metres(current.bay - base)} im Feld</tspan>
            </> : metres(floor.height)}</text>
          </g>}
        </g>
      })}
      {roofPanels(roofWindowsFor(bathPlan)).map((panel, index) => { const interval = span(panel); if (!interval) return null; const first = roofTop(axis === 'NS' ? interval[0] : position), last = roofTop(axis === 'NS' ? interval[1] : position), thickness = roofVerticalThickness; return <polygon key={index} points={`${interval[0]},${-first} ${interval[1]},${-last} ${interval[1]},${-last - thickness} ${interval[0]},${-first - thickness}`} fill="#52605c" stroke="#36463e" strokeWidth=".02"><title>Dachpaket {metres(construction.roofNormal)} normal / {metres(thickness)} vertikal</title></polygon> })}
      {isTimberCeiling(finishFor('DG')) && <g data-section-rafters="DG">{atticRafters(roofWindowsFor(bathPlan)).map((beam,index)=>{const interval=span(beam);if(!interval)return null;const a=roofTop(axis==='NS'?interval[0]:position),b=roofTop(axis==='NS'?interval[1]:position),swatch=ceilingFinishes.find(f=>f.id===finishFor('DG'))!;return <polygon key={index} points={`${interval[0]},${-a} ${interval[1]},${-b} ${interval[1]},${-b+atticRafterVertical} ${interval[0]},${-a+atticRafterVertical}`} fill={swatch.beam} stroke="#8f806b" strokeWidth=".008"><title>Sichtbarer Sparren, ca. 10 cm normal zur Schräge · Modellannahme</title></polygon>})}</g>}
      {axis === 'NS' ? <circle data-ridge-cap="true" cx={house.depth / 2} cy={-ridgeElevations.roofSurface} r={Math.max(.04, construction.ridgeCapAllowance)} fill="#52605c"><title>Firstabschluss +10,49 m (über RFB EG)</title></circle> : Math.abs(position - house.depth / 2) <= .05 && <rect x="-.1" y={-ridgeElevations.roofSurface - .04} width={house.width + .2} height={.08} fill="#52605c" />}
      {roofWindowsFor(bathPlan).map(window => { const interval = span(window); if (!interval) return null; return <line key={window.id} x1={interval[0]} y1={-roofTop(axis === 'NS' ? interval[0] : position) - roofVerticalThickness - .055} x2={interval[1]} y2={-roofTop(axis === 'NS' ? interval[1] : position) - roofVerticalThickness - .055} stroke="#459fa9" strokeWidth=".045"><title>{window.name}</title></line> })}
      <text x={length / 2} y="3.65" fontSize=".38" textAnchor="middle" fill="#3a6155">{axis === 'NS' ? 'A–A · Nord → Süd' : 'B–B · West → Ost'} · {metres(length)}</text>
      <text x={length / 2} y="-11.25" fontSize=".34" textAnchor="middle" fill="#3a6155">First außen +{metres(ridgeElevations.outside + e3DatumOffset)} (über RFB EG)<tspan x={length / 2} dy=".42">Traufe Dachoberkante +{metres(roofOuterElevation(0) + e3DatumOffset)}</tspan><tspan x={length / 2} dy=".42">First über Gelände (-0,15 m) {metres(ridgeElevations.outside - construction.terrain)}</tspan></text>
      <text x={length / 2} y="4.1" fontSize=".3" textAnchor="middle" fill="#738178">{architectV2 ? 'Architekt 2 · Offen' : architectStudy ? 'Architektenentwurf' : 'EG Holzhaus · Entwurf E3.1 (14.12.2026)'} · Bodenplatte ohne Keller · RFB EG ±0,00 / FFB EG +0,16 m</text>
      <text x={length / 2} y="4.5" fontSize=".3" textAnchor="middle" fill="#738178">{house.pitch}° · DG: {metres(dgSectionLevels.floorBuildUp)} Aufbau · {metres(dgSectionLevels.rafterKneeFromRoughFloor)} ab RFB / {metres(dgSectionLevels.rafterKneeFromFinishedFloor)} ab FFB bis UK Sparren</text>
      {axis === 'NS' && <g fill="#315f60" stroke="#577c7b" strokeWidth=".015"><path d={`M0 ${-roofOuterElevation(0)} h-.6`} /><text x="-.65" y={-roofOuterElevation(0) - .08} fontSize=".28" textAnchor="end" stroke="none">+{metres(roofOuterElevation(0) + e3DatumOffset)}<title>Traufkante Dachoberkante (+6,78 m über RFB EG)</title></text><path d={`M${house.north} ${-elevations.DG} h.18 m-.09 0 v${-house.knee} m-.09 0 h.18`} /><text x={house.north + .28} y={-elevations.DG - .17} fontSize=".25" stroke="none">{metres(house.knee)}</text></g>}
      {axis === 'NS' && <text x={length / 2} y="4.88" fontSize=".28" textAnchor="middle" fill="#738178">Lichte Höhe an der Außenwand im Modell: {metres(house.knee)} · fertige Dachbekleidung angenommen</text>}
      {axis === 'NS' && <text x={length + .28} y={-elevations.DG - atticRidgeHeight / 2} fontSize=".32" fill="#315f60">DG offen<tspan x={length + .28} dy=".38">bis {metres(atticRidgeHeight)}</tspan></text>}
      {axis === 'EW' && <text x={length / 2} y={-elevations.DG - ceilingHeight(position) / 2} fontSize=".32" textAnchor="middle" fill="#315f60">DG lichte Höhe {metres(ceilingHeight(position))}{isTimberCeiling(finishFor('DG'))?' im Feld':''}</text>}
      {heightProbe !== null && <g pointerEvents="none"><line x1={heightProbe} x2={heightProbe} y1={-elevations.DG} y2={-elevations.DG - ceilingHeight(axis === 'NS' ? heightProbe : position)} stroke="#b44736" strokeWidth=".025" /><text x={heightProbe} y={-elevations.DG - ceilingHeight(axis === 'NS' ? heightProbe : position) / 2} textAnchor="middle" fontSize=".4" fill="#a23f31" stroke="#fff" strokeWidth=".07" paintOrder="stroke">{metres(ceilingHeight(axis === 'NS' ? heightProbe : position))}</text></g>}
      <g pointerEvents="none">{[...lines, ...(origin && cursor ? [{start: origin, end: cursor}] : [])].map(({start, end}, index) => <g key={index}><line x1={start.x} y1={start.z} x2={end.x} y2={end.z} stroke="#b44736" strokeWidth=".03" />{[start, end].map((point, pointIndex) => <circle key={pointIndex} cx={point.x} cy={point.z} r=".04" fill="#b44736" />)}<text data-section-measurement={index < lines.length ? 'saved' : 'preview'} x={(start.x + end.x) / 2} y={(start.z + end.z) / 2 - .12} textAnchor="middle" fontSize=".4" fill="#a23f31" stroke="#fff" strokeWidth=".07" paintOrder="stroke">{metres(distance(start, end))}</text></g>)}</g>
    </svg></>
}
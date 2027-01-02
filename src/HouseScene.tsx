import {createRoomDetail} from './gi/roomDetail'
import {createDaySky,solarVector} from './daySky'
import {fitSiteSunShadow} from './sunShadow'
import {applyGardenStyle,gardenStyleFor,gardenStyleOptions,gardenStylePatch,type GardenStyle} from './gardenStyle'
import { INTERIOR_SKY_GAIN, realtimeExposureForSunAltitude, exposureOnlyChanged, clampExposureEV, EXPOSURE_EV_MIN, EXPOSURE_EV_MAX, EXPOSURE_EV_STEP } from './lightCalibration'
import { createWindowReflections } from './windowReflection'
import {oakFloorFinishes,oakFloorPreview} from './oakFloor'
import {SunshadeControls} from './SunshadeControls'
import {shadeTargets, shadeValues, setShadeOverride, shadeIdForHit, type SunshadeTarget} from './sunshadeOverrides'
import {createObjectDragGesture, objectHoldMs, type DragTarget} from './objectDragGesture'
import { solarCount, solarKwFor } from './solarRoof'
import { architectStudy, architectV2 } from './architectStair'
import { lazy, Suspense, useEffect, useId, useImperativeHandle, useRef, useState } from 'react'
import type { ReactNode, RefObject } from 'react'
import SceneDesignControls from './SceneDesignControls'
import type { SceneDesignControlsProps } from './SceneDesignControls'
import WindowEditor from './WindowEditor'
import type { WindowTarget } from './WindowEditor'
import { dragWindow, editableWindow } from './windowEdits'
import * as Slider from '@radix-ui/react-slider'
import { canvasPng } from './exportImage'
import { awaitExportLight, type RenderedPng } from './renderExportReady'
import { anchorWalkZoom, createWalkGesture, walkDefaultFov, zoomFov } from './walkGestures'
import type { WalkView } from './walkGestures'
import { BrickWall, ChevronDown, Columns3, Copy, House, MousePointer2, PanelsTopLeft, Plus, RotateCcw, Settings2, Sun, Trash2, X } from 'lucide-react'
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js'
import { elevations, floorIds, houseEnvelope, housePlacement, makeFloor } from './model'
import type { FloorId, WindowEdit } from './model'
import { buildScene } from './scene'
import { supportsTerraceShade, terraceShadeOptions } from './terraceShade'
import type { TerraceShade } from './terraceShade'
import { parkingVehicleNames } from './parkingPaths'
import type { ParkingId } from './parkingPaths'
import { isMobileMirrorDevice, readMirrorPreference, saveMirrorPreference } from './planarMirror'
import { changedCamera, createRealtimeFallback, realtimePixelRatio } from './realtimeView'
import { fixtureLightFactor, fixtureRoom, fixtureSwitchKey, visibleLamp, visibleElectricalSwitch, toggleWallCircuit } from './lampSwitches'
import { applyFrameArt, frameArtEnabled, visibleFrameTV } from './frameArt'
import type { createRealtimeGi } from './gi/realtime'
import type { createContactAtlas } from './gi/referenceAtlas'
import type { createStaticBatches } from './gi/staticBatch'
import { createBeautyContacts } from './beautyLighting'
import type { RealtimeViewPose } from './variantView'
import { createScalePeople, familySizes } from './scalePeople'
import { daylightLevels } from './lighting'
import { createOutdoorLighting } from './outdoorLighting'
import { facadeCompositions, finishes, initialSettings, siteBoundary, studySun, lowSunHours, sunPosition, woodProfiles, woodTones } from './context'
import { applyFacadeStudy, facadeStudies, facadeStudyAppearance, facadeStudyById, facadeStudyId } from './facadeStudies'
import type { FacadeStudyAppearance } from './facadeStudies'
import { ceilingFinishes } from './interiorCeiling'
import { preloadPhotographicWood } from './woodPhotos'
import { preloadPathStone } from './pathStone'
import type { FacadeComposition, HouseAppearance, SceneSettings, WestHouseView, WoodProfile } from './context'
import { timberAreaExtent, timberPresetAreas } from './timberCladding'
import type { TimberArea, WindowTimber, WoodSurface } from './timberCladding'
import './scene-controls.css'
import SiteComparisonPanel from './SiteComparisonPanel'
import { ExteriorViewPresets, LivingViewPresets } from './ViewPresets'
import type { ComparisonView } from './SiteComparisonPanel'
import type { SiteComparison } from './siteComparison'
import { createSiteComparison } from './siteComparisonScene'
import type { AerialStatus } from './siteAerial'

const TimberComparison = lazy(() => import('./TimberComparison'))

type House = 'east' | 'west'
type FacadeHandle = 'from' | 'to' | 'bottom' | 'top' | 'move'
type FacadePick = { house: House; face: TimberArea['face']; floor: TimberArea['floor']; along: number; height: number }
type FacadeTarget = FacadePick & { overlay: boolean }
type FacadeFrame = { house: House; face: TimberArea['face']; floor: TimberArea['floor']; profile: WoodProfile; area?: TimberArea; window?: WindowTarget }
type SceneDebug = { frameTV?: () => {point:number[];front:number[];screen:{x:number;y:number};emissive:number}|null; lamp?: (id:string) => {point:number[];screen:{x:number;y:number};emissive:number}|null; drempel?: () => Record<'north' | 'south', boolean>; people?: () => { visible: boolean; positions: number[][]; loaded?: number; turns?: number[]; floor?: FloorId }; vehicle?: (id?: ParkingId) => { position: number[]; screen: number[] } | null; position: () => { x: number; y: number; z: number }; cameraView?: () => WalkView; teleport: (x: number, y: number, z: number) => void; look: (yaw: number) => void; lookAt?: (x:number,y:number,z:number)=>void; setOpening?: (id:string,amount:number)=>number|false; lightStats?: ()=>Record<string,unknown>; door: (id?: string) => boolean; mode: string; meshes: number; snapshot: () => { openings: { id: string; open: boolean; amount: number; rotation: number[]; tip: number[] }[]; sun: number[]; slabs: { name: string; colors: string[]; maps: boolean[] }[]; site: boolean }; facadePoint?: (house: House, face: TimberArea['face'], floor: TimberArea['floor'], along: number, height: number, offset?: number) => { x: number; y: number; pick: FacadePick | null } | null; facadeHandles?: () => { kind: FacadeHandle; x: number; y: number }[] }
declare global { interface Window { __house?: SceneDebug } }

const fullWood = (area: TimberArea) => area.enabled !== false && area.material === 'wood' && area.from === 0 && area.to === 100 && area.bottom === 0 && area.top === 100
function cellState(areas: TimberArea[], face: TimberArea['face'], floor: TimberArea['floor']) {
  const cell = areas.filter(area => area.face === face && area.floor === floor && area.enabled !== false)
  const full = cell.some(fullWood) && !cell.some(area => area.material === 'plaster')
  return { full, partial: !full && cell.some(area => area.material === 'wood') }
}
function setCellAreas(areas: TimberArea[], face: TimberArea['face'], floor: TimberArea['floor'], checked: boolean): { areas: TimberArea[]; added?: TimberArea } {
  const remaining = areas.filter(area => area.face !== face || area.floor !== floor)
  if (!checked) return { areas: remaining }
  const added: TimberArea = { id: crypto.randomUUID(), face, floor, from: 0, to: 100, bottom: 0, top: 100, material: 'wood' }
  return { areas: [...remaining, added], added }
}
function facadeLocal(face: TimberArea['face'], along: number, height: number, offset = 0) {
  const envelope = houseEnvelope()
  return face === 'east' ? new THREE.Vector3(envelope.x + envelope.width + offset, height, along) : new THREE.Vector3(along, height, face === 'north' ? envelope.z - offset : envelope.z + envelope.depth + offset)
}
function dragFacadeArea(kind: FacadeHandle, area: TimberArea, start: { along: number; height: number }, point: { along: number; height: number }): Partial<TimberArea> {
  const round = (value: number) => Math.round(value * 10) / 10, clamp = THREE.MathUtils.clamp
  if (kind === 'from') return { from: round(clamp(point.along, 0, area.to - 1)) }
  if (kind === 'to') return { to: round(clamp(point.along, area.from + 1, 100)) }
  if (kind === 'bottom') return { bottom: round(clamp(point.height, 0, area.top - 1)) }
  if (kind === 'top') return { top: round(clamp(point.height, area.bottom + 1, 100)) }
  const along = clamp(point.along - start.along, -area.from, 100 - area.to), height = clamp(point.height - start.height, -area.bottom, 100 - area.top)
  return { from: round(area.from + along), to: round(area.to + along), bottom: round(area.bottom + height), top: round(area.top + height) }
}

function AreaRanges({ area, onChange, prefix = '' }: { area: TimberArea; onChange: (patch: Partial<TimberArea>) => void; prefix?: string }) {
  const id = useId()
  return <div className="timber-area-ranges">{([
    { name: 'Horizontal', orientation: 'horizontal', keys: ['from', 'to'], labels: ['Beginn', 'Ende'] },
    { name: 'Vertikal', orientation: 'vertical', keys: ['bottom', 'top'], labels: ['Unterkante', 'Oberkante'] },
  ] as const).map(axis => <div className="timber-area-range" key={axis.orientation}>
    <div className="timber-range-heading"><span id={`${id}-${axis.orientation}`}>{axis.name}</span><output aria-live="off">{Number(area[axis.keys[0]].toFixed(1))} – {Number(area[axis.keys[1]].toFixed(1))} %</output></div>
    <Slider.Root className="timber-range" orientation={axis.orientation} aria-labelledby={`${id}-${axis.orientation}`} min={0} max={100} step={.1} minStepsBetweenThumbs={1} value={[area[axis.keys[0]], area[axis.keys[1]]]} onValueChange={([start, end]) => onChange({ [axis.keys[0]]: start, [axis.keys[1]]: end })}>
      <Slider.Track className="timber-range-track"><Slider.Range className="timber-range-selection" /></Slider.Track>
      {axis.keys.map((key, index) => <Slider.Thumb className="timber-range-thumb" key={key} aria-label={`${prefix}${axis.name} ${axis.labels[index]}`} aria-valuetext={`${Number(area[key].toFixed(1))} %`} />)}
    </Slider.Root>
  </div>)}</div>
}

function FacadeOverlay({ panelRef, target, areas, template, selectedId, onSelect, onAreas, onClose }: { panelRef: RefObject<HTMLElement | null>; target: FacadeTarget; areas: TimberArea[]; template?: string; selectedId: string; onSelect: (area?: TimberArea) => void; onAreas: (areas: TimberArea[]) => void; onClose: () => void }) {
  const cell = areas.filter(area => area.face === target.face && area.floor === target.floor)
  const selected = cell.find(area => area.id === selectedId)
  const { full, partial } = cellState(areas, target.face, target.floor)
  const faceName = target.face === 'north' ? 'Nordseite' : target.face === 'south' ? 'Südseite' : target.house === 'east' ? 'Ostgiebel' : 'Westgiebel'
  const edit = (patch: Partial<TimberArea>) => { if (selected) onAreas(areas.map(area => area.id === selected.id ? { ...area, ...patch } : area)) }
  const add = (material: TimberArea['material']) => {
    const width = material === 'wood' ? 30 : 20, height = material === 'wood' ? 100 : 30
    const from = Math.round(THREE.MathUtils.clamp(target.along - width / 2, 0, 100 - width) * 10) / 10
    const bottom = material === 'wood' ? 0 : Math.round(THREE.MathUtils.clamp(target.height - height / 2, 0, 100 - height) * 10) / 10
    const area: TimberArea = { id: crypto.randomUUID(), face: target.face, floor: target.floor, material, from, to: from + width, bottom, top: bottom + height }
    onAreas([...areas, area]); onSelect(area)
  }
  return <section ref={panelRef} className="facade-overlay" aria-label="Fassadenbereich">
    <header><strong>{target.house === 'east' ? 'Haus Ost' : 'Haus West'} · {faceName} · {target.floor}</strong><button className="icon-button" aria-label="Fassadenbereich schließen" title="Schließen" onClick={onClose}><X size={16} /></button></header>
    {template && <p className="facade-overlay-note">Vorlage „{template}“ wird beim Bearbeiten als freie Holzflächen übernommen.</p>}
    <label className="check-setting"><input type="checkbox" checked={full} ref={input => { if (input) input.indeterminate = partial }} onChange={event => { const result = setCellAreas(areas, target.face, target.floor, event.target.checked); onAreas(result.areas); onSelect(result.added) }} />Ganze Fläche in Holz</label>
    {cell.length > 0 && <div className="facade-overlay-areas" role="group" aria-label="Bereiche">{cell.map((area, index) => <button key={area.id} aria-pressed={area.id === selected?.id} onClick={() => onSelect(area)}>{area.material === 'wood' ? 'Holz' : 'Putz'} {index + 1}{area.enabled === false ? ' · aus' : ''}</button>)}</div>}
    <div className="timber-area-actions"><button onClick={() => add('wood')}><Plus size={14} />Holz hier</button><button onClick={() => add('plaster')}><Plus size={14} />Putz hier</button></div>
    {selected ? <>
      <AreaRanges area={selected} onChange={edit} prefix="Bereich " />
      <div className="facade-overlay-row"><select aria-label="Bereich Material" value={selected.material} onChange={event => edit({ material: event.target.value as TimberArea['material'] })}><option value="wood">Holz</option><option value="plaster">Putz / Ausschnitt</option></select><button className="icon-button" aria-label="Bereich löschen" title="Bereich löschen" onClick={() => { onAreas(areas.filter(area => area.id !== selected.id)); onSelect() }}><Trash2 size={16} /></button></div>
      <p className="facade-overlay-hint">Ränder und Mittelpunkt im 3D-Modell ziehen.</p>
    </> : <p className="facade-overlay-hint">Bereich auswählen oder hinzufügen.</p>}
  </section>
}

function TimberCoverageEditor({ areas, onChange, house, selectedId, onSelect }: { areas: TimberArea[]; onChange: (areas: TimberArea[]) => void; house: House; selectedId: string; onSelect: (area?: TimberArea) => void }) {
  const selected = areas.find(area => area.id === selectedId) ?? areas[0]
  const faces: { id: TimberArea['face']; name: string }[] = [{ id: 'north', name: 'Nord' }, { id: 'east', name: house === 'east' ? 'Ost' : 'West' }, { id: 'south', name: 'Süd' }]
  const levels = ['DG', 'OG', 'EG'] as const
  const setCell = (face: TimberArea['face'], floor: TimberArea['floor'], checked: boolean) => {
    const result = setCellAreas(areas, face, floor, checked)
    onChange(result.areas)
    if (result.added) onSelect(result.added)
  }
  const addArea = (material: TimberArea['material'], duplicate = false) => {
    const id = crypto.randomUUID()
    const area: TimberArea = duplicate && selected ? { ...selected, id } : { id, face: selected?.face ?? 'east', floor: selected?.floor ?? 'OG', material, from: 25, to: 75, bottom: 0, top: 100 }
    onChange([...areas, area]); onSelect(area)
  }
  const editArea = (patch: Partial<TimberArea>) => onChange(areas.map(area => area.id === selected?.id ? { ...area, ...patch } : area))
  return <div className="timber-coverage">
    <div className="timber-coverage-grid" role="group" aria-label="Holz nach Seite und Geschoss">
      <span />{faces.map(face => <strong key={face.id}>{face.name}</strong>)}
      {levels.map(floor => <div className="timber-coverage-row" key={floor}><strong>{floor}</strong>{faces.map(face => {
        const { full, partial } = cellState(areas, face.id, floor)
        return <label key={face.id} className={partial ? 'partial' : ''} title={`${face.name} · ${floor}`}><input type="checkbox" aria-label={`Holz ${face.name} ${floor}`} checked={full} ref={input => { if (input) input.indeterminate = partial }} onChange={event => setCell(face.id, floor, event.target.checked)} /></label>
      })}</div>)}
    </div>
    <div className="timber-area-actions"><button onClick={() => addArea('wood')}><Plus size={15} />Holzfläche</button><button onClick={() => addArea('plaster')}><Plus size={15} />Putzausschnitt</button></div>
    {selected ? <>
      <label htmlFor="timber-area">Fläche</label><select id="timber-area" value={selected.id} onChange={event => onSelect(areas.find(area => area.id === event.target.value))}>{areas.map((area, index) => <option key={area.id} value={area.id}>{index + 1} · {area.material === 'wood' ? 'Holz' : 'Putz'} · {faces.find(face => face.id === area.face)?.name} · {area.floor}</option>)}</select>
      <div className="timber-area-toolbar"><label className="check-setting"><input type="checkbox" checked={selected.enabled !== false} onChange={event => editArea({ enabled: event.target.checked })} />Fläche aktiv</label><button className="icon-button" aria-label="Fläche duplizieren" title="Fläche duplizieren" onClick={() => addArea(selected.material, true)}><Copy size={16} /></button><button className="icon-button" aria-label="Fläche löschen" title="Fläche löschen" onClick={() => onChange(areas.filter(area => area.id !== selected.id))}><Trash2 size={16} /></button></div>
      <div className="timber-area-fields"><label>Seite<select aria-label="Fläche Seite" value={selected.face} onChange={event => editArea({ face: event.target.value as TimberArea['face'] })}>{faces.map(face => <option key={face.id} value={face.id}>{face.name}</option>)}</select></label><label>Geschoss<select aria-label="Fläche Geschoss" value={selected.floor} onChange={event => editArea({ floor: event.target.value as TimberArea['floor'] })}>{levels.map(floor => <option key={floor}>{floor}</option>)}</select></label></div>
      <label htmlFor="timber-area-material">Material</label><select id="timber-area-material" value={selected.material} onChange={event => editArea({ material: event.target.value as TimberArea['material'] })}><option value="wood">Holz</option><option value="plaster">Putz / Ausschnitt</option></select>
      <AreaRanges area={selected} onChange={editArea} />
    </> : <output className="timber-coverage-empty">Keine Holzflächen</output>}
  </div>
}

function SceneSettingsGroup({ id, title, description, active, onChange, children }: { id: string; title: string; description: string; active: string | null; onChange: (id: string | null) => void; children: ReactNode }) {
  const panel = useId()
  const opened = active === id
  return <section className="scene-settings-group" data-scene-section={id}>
    <button type="button" className="scene-section-toggle" aria-expanded={opened} aria-controls={panel} onClick={event => {
      onChange(opened ? null : id)
      if (!opened) {
        const button = event.currentTarget
        const body = button.closest<HTMLElement>('.settings-body')
        // Bring the chosen section below the sticky header, not below the viewport.
        requestAnimationFrame(() => { if (body && button.isConnected) body.scrollTop += button.getBoundingClientRect().top - body.getBoundingClientRect().top - (body.querySelector<HTMLElement>('.scene-menu-header')?.offsetHeight ?? 0) })
      }
    }}>
      <span><strong>{title}</strong><small>{description}</small></span><ChevronDown size={16} aria-hidden="true" />
    </button>
    <div className="scene-section-content" id={panel} hidden={!opened} aria-label={title} role="region">{children}</div>
  </section>
}

function Joystick({ onMove }: { onMove: (x: number, y: number) => void }) {
  const activePointerId = useRef<number | null>(null)
  const baseRef = useRef<HTMLDivElement>(null)
  const knobRef = useRef<HTMLDivElement>(null)

  const updatePosition = (clientX: number, clientY: number) => {
    if (!baseRef.current) return
    const rect = baseRef.current.getBoundingClientRect()
    const centerX = rect.left + rect.width / 2
    const centerY = rect.top + rect.height / 2
    const dx = clientX - centerX
    const dy = clientY - centerY

    const knobWidth = knobRef.current ? knobRef.current.offsetWidth : 44
    const maxRadius = Math.max(10, (rect.width - knobWidth) / 2)
    const distance = Math.hypot(dx, dy)
    const clampedDistance = Math.min(distance, maxRadius)
    const angle = Math.atan2(dy, dx)

    const knobX = Math.cos(angle) * clampedDistance
    const knobY = Math.sin(angle) * clampedDistance

    if (knobRef.current) {
      knobRef.current.style.transform = `translate(${knobX}px, ${knobY}px)`
    }

    if (clampedDistance < 3) {
      onMove(0, 0)
      return
    }

    const normX = knobX / maxRadius
    const normY = -knobY / maxRadius
    onMove(normX, normY)
  }

  const reset = () => {
    if (knobRef.current) {
      knobRef.current.style.transform = 'translate(0px, 0px)'
    }
    onMove(0, 0)
  }

  return (
    <div
      ref={baseRef}
      className="joystick-base"
      aria-label="Virtueller Joystick zum Gehen"
      role="group"
      onPointerDown={event => {
        event.stopPropagation()
        activePointerId.current = event.pointerId
        event.currentTarget.setPointerCapture(event.pointerId)
        updatePosition(event.clientX, event.clientY)
      }}
      onPointerMove={event => {
        if (activePointerId.current === event.pointerId) {
          updatePosition(event.clientX, event.clientY)
        }
      }}
      onPointerUp={event => {
        if (activePointerId.current === event.pointerId) {
          activePointerId.current = null
          reset()
        }
      }}
      onPointerCancel={event => {
        if (activePointerId.current === event.pointerId) {
          activePointerId.current = null
          reset()
        }
      }}
    >
      <div className="joystick-ring" />
      <div className="joystick-arrow joystick-arrow-up" />
      <div className="joystick-arrow joystick-arrow-down" />
      <div className="joystick-arrow joystick-arrow-left" />
      <div className="joystick-arrow joystick-arrow-right" />
      <div ref={knobRef} className="joystick-knob" />
    </div>
  )
}

// Standing points are on the clear side of the furniture, in house coordinates.
const livingViews = {
  Wohnen: [1.71, 9.79, -.22, -.16],
  Küche: [4.93, 3.19, -2.94, -.16],
  Essplatz: [5.96, 9.78, .36, -.17],
} as const
type LivingView = keyof typeof livingViews
const feedbackViews: Record<LivingView, [number,number,number,number]> = {
  Wohnen:[2.78,9.82,.25,-.11],
  Küche:[5.54,6.83,.08,-.13],
  Essplatz:[6.20,9.78,.40,-.13],
}
// In portrait the HWR door would otherwise fill the frame. Look diagonally
// across the lounge so the reading bench and the turn of the stair stay visible.
const portraitViews: Record<LivingView, [number, number, number, number]> = {
  Wohnen: [2.91, 9.84, .45, -.18],
  Küche: [4.93, 3.19, -2.86, -.20],
  Essplatz: [5.96, 9.78, .22, -.23],
}

export default function HouseScene({ floorId, mode, furnished, roof, cutWalls, selected, reset, settings, onSettings, priorFacadeStudy, captureImage, captureView, carryView, designs }: { floorId: FloorId; mode: 'orbit' | 'walk'; furnished: boolean; roof: boolean; cutWalls: boolean; selected: string; reset: number; settings: SceneSettings; onSettings: (settings: SceneSettings) => void; priorFacadeStudy: RefObject<{ designId: string; appearance: FacadeStudyAppearance } | null>; captureImage: RefObject<(() => Promise<RenderedPng>) | null>; captureView?: RefObject<(() => RealtimeViewPose) | null>; carryView?:RefObject<RealtimeViewPose|null>; designs: Omit<SceneDesignControlsProps, 'settings' | 'onSettings'> }) {
  const container = useRef<HTMLDivElement>(null)
  const lightStatus=useRef<HTMLDivElement>(null)
  const commands = useRef<{ captureImage: () => Promise<RenderedPng>; key: (key: string, down: boolean) => void; move: (x: number, y: number) => void; door: (id?: string) => boolean; opening: (id: string, amount: number) => void; lock: () => void; resetZoom: () => void; home: () => void; livingView: (name: LivingView) => void; facade: () => void; presetView: (preset: 'se' | 'ne' | 'east' | 'site') => void; settings: (value: SceneSettings) => void; reflections: (enabled: boolean) => void; park: (id: ParkingId) => void; facadeFrame: (frame: FacadeFrame | null) => void; viewInset: (pixels: number) => void } | null>(null)
  const [stairFinish,setStairFinish]=useState<'oak'|'white'>(()=>{try{return localStorage.getItem('stairFinish')==='white'?'white':'oak'}catch{return 'oak'}})
  const [mirrorReflections, setMirrorReflections] = useState(readMirrorPreference)
  const latestReflections = useRef(mirrorReflections)
  const changeReflections = (enabled: boolean) => {
    latestReflections.current = enabled
    setMirrorReflections(enabled)
    saveMirrorPreference(enabled)
    commands.current?.reflections(enabled)
  }
  const settingsMenu = useRef<HTMLDetailsElement>(null)
  const editMenuRef = useRef<HTMLDivElement>(null)
  // A menu close is not navigation. Keep the chosen accordion and the scroll
  // offset separately for ordinary and facade-editing context.
  const [settingsSections, setSettingsSections] = useState<Record<'normal' | 'facade', string | null>>({ normal: null, facade: null })
  const settingsScroll = useRef({ normal: 0, facade: 0 })
  const closeSettingsMenu = (restoreFocus = false) => {
    const menu = settingsMenu.current
    if (!menu) return
    menu.open = false
    if (restoreFocus) menu.querySelector('summary')?.focus()
  }
  useEffect(() => {
    const dismiss = (event: PointerEvent) => {
      const menu = settingsMenu.current
      const editingFacadeOnCanvas = event.target instanceof Element && !!event.target.closest('.scene-container') && editMenuRef.current?.dataset.editMode === 'facade' && !!menu?.querySelector('[data-scene-section=technical] [aria-expanded=true]')
      if (menu?.open && !menu.contains(event.target as Node) && !editingFacadeOnCanvas) menu.open = false
    }
    const escape = (event: KeyboardEvent) => {
      const menu = settingsMenu.current
      if (event.key === 'Escape' && menu?.open) {
        menu.open = false
        menu.querySelector('summary')?.focus()
      }
    }
    document.addEventListener('pointerdown', dismiss, true)
    document.addEventListener('keydown', escape)
    return () => { document.removeEventListener('pointerdown', dismiss, true); document.removeEventListener('keydown', escape) }
  }, [])
  const [compareTimber, setCompareTimber] = useState(false)
  const [sunshadeTargets, setSunshadeTargets] = useState<SunshadeTarget[]>([])
  const [objectDragHint,setObjectDragHint]=useState<{label:string;value:number}|null>(null)
  const [comparison,setComparison] = useState<SiteComparison | null>(null)
  const [aerialStatus, setAerialStatus] = useState<AerialStatus>('idle')
  const comparisonRef = useRef<SiteComparison | null>(null)
  const compareCommands = useRef<{ apply: (next: SiteComparison | null) => void; view: (view: ComparisonView) => void } | null>(null)
  useEffect(() => { comparisonRef.current = comparison; compareCommands.current?.apply(comparison) },[comparison])
  const facadeEditing = useRef<{ active: boolean; pick: (pick: FacadePick) => void; drag: (house: House, id: string, patch: Partial<TimberArea>) => void } | null>(null)
  const windowEditing = useRef<{ active: boolean; pick: (target: WindowTarget) => void; drag: (target: WindowTarget, area: TimberArea, kind: FacadeHandle) => void } | null>(null)
  const savedView = useRef<{ identity: string; position: THREE.Vector3; target: THREE.Vector3; walkView?: WalkView; feet?: THREE.Vector3; windows: string; openings: { id: string; amount: number }[] } | null>(null)
  const focusWindow = useRef<((target: WindowTarget) => void) | null>(null)
  const [editMode, setEditMode] = useState<'none' | 'windows' | 'facade'>('none')
  const [editMenuOpen, setEditMenuOpen] = useState(false)
  const editingWindows = editMode === 'windows', editingFacade = editMode === 'facade'
  const settingsContext = editingFacade ? 'facade' : 'normal'
  const activeSettingsSection = settingsSections[settingsContext]
  const setActiveSettingsSection = (section: string | null) => setSettingsSections(previous => ({ ...previous, [settingsContext]: section }))
  const [windowTarget, setWindowTarget] = useState<WindowTarget | null>(null), [windowError, setWindowError] = useState('')
  const viewIdentity = JSON.stringify([floorId, mode, furnished, roof, cutWalls, selected, reset, settings.entryCanopy, settings.west.entryCanopy, settings.westHouseView])
  const requestedView = useRef({ floorId, mode, selected, reset, roof, viewIdentity })
  type ViewRequest = typeof requestedView.current
  const navigate = useRef<((next: ViewRequest) => void) | null>(null)
  const [preparingWalk, setPreparingWalk] = useState(false)
  const windowSignature = JSON.stringify([settings.windows, settings.west.windows])
  const frameRef = useRef<FacadeFrame | null>(null), insetRef = useRef(0), overlayRef = useRef<HTMLElement>(null)
  useImperativeHandle(captureImage, () => async () => {
    if (!commands.current) throw new Error('Die Ansicht ist noch nicht bereit. Bitte erneut versuchen.')
    return commands.current.captureImage()
  }, [])
  const mobileDevice = isMobileMirrorDevice()
  const [familyStatus, setFamilyStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [realtimeStatus, setRealtimeStatus] = useState<'loading' | 'ready' | 'fallback'>('loading')
  const latestSettings = useRef(settings)
  const [materialHouse, setMaterialHouse] = useState<'east' | 'west'>('east')
  const [facadeTarget, setFacadeTarget] = useState<FacadeTarget | null>(null)
  const [selectedAreas, setSelectedAreas] = useState<Record<House, string>>({ east: '', west: '' })
  const chooseEditMode = (next: typeof editMode, closeSceneMenu = true) => {
    setEditMode(next)
    setEditMenuOpen(false)
    setWindowTarget(null)
    setWindowError('')
    setFacadeTarget(null)
    if (closeSceneMenu) closeSettingsMenu()
  }
  useEffect(() => {
    const dismiss = (event: PointerEvent) => {
      if (!editMenuRef.current?.contains(event.target as Node)) setEditMenuOpen(false)
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setEditMenuOpen(false)
      setEditMode('none'); setFacadeTarget(null); setWindowTarget(null); setWindowError('')
    }
    document.addEventListener('pointerdown', dismiss, true)
    document.addEventListener('keydown', escape)
    return () => { document.removeEventListener('pointerdown', dismiss, true); document.removeEventListener('keydown', escape) }
  }, [])
  const [error, setError] = useState(''), [loading, setLoading] = useState(true), [currentFloor, setCurrentFloor] = useState<string>(floorId)
  // Restart the actual renderer lifecycle, not just the camera. The React
  // component (including unsaved appearance and interaction settings) stays
  // mounted; the previous scene, light workers, physics and GPU resources do not.
  const [sceneGeneration, setSceneGeneration] = useState(0)
  const refreshScene = () => {
    closeSettingsMenu()
    setLoading(true)
    setError('')
    if (lightStatus.current) lightStatus.current.hidden = true
    setSceneGeneration(generation => generation + 1)
  }
  useEffect(() => { latestSettings.current = settings; commands.current?.settings(settings) }, [settings])
  useEffect(() => {
    const previous = requestedView.current
    const next = { floorId, mode, selected, reset, roof, viewIdentity }
    requestedView.current = next
    if (mode !== previous.mode || floorId !== previous.floorId || selected !== previous.selected || reset !== previous.reset) {
      chooseEditMode('none')
      setComparison(null)
      setCompareTimber(false)
    }
    navigate.current?.(next)
  }, [floorId, mode, selected, reset, roof, viewIdentity])
  useEffect(() => {
    const host = container.current!
    let cancelled = false, cleanup: (() => void) | undefined
    const start = async () => {
      setError(''); setPreparingWalk(false); setObjectDragHint(null); setLoading(true); setRealtimeStatus('loading')
      const loadPhysics = async () => {
        const physics = await import('./walk')
        await physics.initializePhysics()
        return physics
      }
      await Promise.all([preloadPhotographicWood(),preloadPathStone()])
      if (cancelled) return
      let physics = requestedView.current.mode === 'walk' ? await loadPhysics() : null
      if (cancelled) return
      // All input handlers and the render loop read the same live view. Navigation
      // while assets were loading is included even before navigate is installed.
      let { floorId, mode, selected, reset, roof, viewIdentity } = requestedView.current
      setCurrentFloor(floorId)
      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: import.meta.env.DEV })
      renderer.setPixelRatio(realtimePixelRatio(host.clientWidth,host.clientHeight,devicePixelRatio,mobileDevice,false))
      renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.setClearColor('#f1f4eb'); renderer.toneMapping = THREE.AgXToneMapping; renderer.toneMappingExposure = realtimeExposureForSunAltitude(sunPosition(latestSettings.current.hour,latestSettings.current.season).altitude,latestSettings.current.exposureEV)
      // Also reclaim a partially initialized renderer if startup throws before
      // the full scene cleanup is installed.
      cleanup = () => {
        renderer.setAnimationLoop(null)
        renderer.dispose()
        renderer.forceContextLoss()
        renderer.domElement.remove()
      }
      host.appendChild(renderer.domElement); renderer.domElement.tabIndex = 0; renderer.domElement.setAttribute('aria-label', 'Interaktives Raummodell')
      const scene = new THREE.Scene(); scene.background = new THREE.Color('#f1f4eb')
      const atmosphere=createDaySky();scene.add(atmosphere.mesh)
      let roomDetail=mode==='walk'?createRoomDetail(renderer,mobileDevice):undefined
      renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true
      const camera = new THREE.PerspectiveCamera(55, 1, .04, 150)
      const walkGesture = createWalkGesture()
      let baseWalkFov = 55
      const cameraView = (): WalkView => ({ yaw: camera.rotation.y, pitch: camera.rotation.x, fov: camera.fov })
      const applyWalkView = (view: WalkView) => {
        camera.rotation.set(view.pitch, view.yaw, 0, 'YXZ')
        if (camera.fov !== view.fov) { camera.fov = view.fov; camera.updateProjectionMatrix() }
        camera.updateMatrixWorld()
        renderRequested = true
      }
      const resetZoom = () => { walkGesture.clear(); applyWalkView({ ...cameraView(), fov: baseWalkFov }) }
      const ambient = new THREE.HemisphereLight('#e5efff', '#7c8179', .12); scene.add(ambient)
      const sky = new THREE.DirectionalLight('#e5efff', .55); sky.position.set(-8, 35, -12); sky.target.position.set(0, 0, 5)
      sky.castShadow = true; sky.shadow.mapSize.set(2048, 2048); sky.shadow.camera.left = -18; sky.shadow.camera.right = 18; sky.shadow.camera.top = 18; sky.shadow.camera.bottom = -18; sky.shadow.camera.far = 70; sky.shadow.normalBias = .015; sky.shadow.bias = -.0001; scene.add(sky, sky.target)
      const sun = new THREE.DirectionalLight('#fff4d9', 3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.camera.left = -24; sun.shadow.camera.right = 24; sun.shadow.camera.top = 24; sun.shadow.camera.bottom = -24; sun.shadow.camera.far = 100; sun.shadow.normalBias = .025; sun.shadow.bias = -.00015; sun.target.position.set(1, 0, 6); scene.add(sun, sun.target)
      sun.shadow.mapSize.set(mobileDevice ? 1536 : 2048,mobileDevice ? 1536 : 2048)
      sky.castShadow = false
      let renderRequested=true,forceLiveReflection=false
      let gi: ReturnType<typeof createRealtimeGi> | undefined
      let atlas: ReturnType<typeof createContactAtlas> | undefined
      let batches: ReturnType<typeof createStaticBatches> | undefined
      const model = buildScene(floorId, mode === 'walk', roof, furnished, cutWalls, true, { east: latestSettings.current.entryCanopy, west: latestSettings.current.west.entryCanopy }, { east: latestSettings.current.windows, west: latestSettings.current.west.windows, bathPlan: latestSettings.current.bathPlan, galleryPlan: latestSettings.current.galleryPlan }, latestSettings.current.westHouseView, latestSettings.current.entryRecess); scene.add(model.group)
      const sceneShadeTargets=shadeTargets(model.group, model.doors)
      if (!cancelled) setSunshadeTargets(sceneShadeTargets)
      model.setMirrorReflections(latestReflections.current)
      atmosphere.glaze(model.group,houseEnvelope())
      const windowReflections=createWindowReflections(model.group,mobileDevice,()=>mode==='walk'&&!!gi&&!!roomDetail?.active(),atmosphere.sunHeight,()=>{const s=latestSettings.current;return JSON.stringify([s.hour,s.season,s.surroundings,s.landscaping,s.gardenStyle,s.westHouseView,s.west,s.terraceShade,s.facade,s.roof,s.frame,s.composition,s.woodTone,s.woodProfile,s.timber])},()=>{const ratio=realtimePixelRatio(host.clientWidth,host.clientHeight,devicePixelRatio,mobileDevice,false);return [host.clientWidth*ratio,host.clientHeight*ratio]})
      model.setSolarVisible(latestSettings.current.showSolar)
      const people = createScalePeople(mode === 'walk' || roof ? floorIds : [floorId], furnished, state => {
        if (cancelled) return
        setFamilyStatus(state)
        if (state === 'ready') {
          renderRequested = true
          renderer.shadowMap.needsUpdate = true
          gi?.invalidate('moving')
        }
      }, latestSettings.current.bathPlan, latestSettings.current.galleryPlan)
      people.setFloor(floorId)
      people.group.position.set(housePlacement.x, 0, housePlacement.z)
      scene.add(people.group)
      const familyGoal=model.group.getObjectByName('family-garden-football-goal')
      const envelopeForPeople=houseEnvelope()
      const pitch=familyGoal?.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0,.82,-2.05))
      const pitchBounds=pitch && new THREE.Sphere(pitch,2.52)
      const pitchView=new THREE.Frustum(),pitchMatrix=new THREE.Matrix4()
      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      const outdoorLighting = createOutdoorLighting(model.group)
      const globalFill = new THREE.Group(); scene.add(globalFill)
      // There is always exactly one renderer, one camera, and one frame loop.
      // Keep the existing clipped-room illumination as a short-lived warm start
      // and contingency. Never build a second scene or pause people/physics.
      const fallbackLighting={ambient,sky,sun,globalFill,setDaylight:(strength:number)=>model.setDaylight(strength,INTERIOR_SKY_GAIN),beginPhotoLamps:model.beginPhotoLamps,setPreviewFill:model.setPreviewFill,
        normalPreviewFill:()=>0, normalDaylight:()=>daylightLevels(sunPosition(latestSettings.current.hour,latestSettings.current.season).altitude,'room').interior}
      const plans=(mode==='walk'||roof ? floorIds : [floorId]).map(id=>makeFloor(id,'east',latestSettings.current.windows,latestSettings.current.entryRecess,latestSettings.current.bathPlan,latestSettings.current.galleryPlan))
      const contacts=furnished ? createBeautyContacts(plans) : undefined
      if(contacts)scene.add(contacts.mesh)
      let fallback: ReturnType<typeof createRealtimeFallback> | undefined=createRealtimeFallback(model,plans,fallbackLighting)
      let lightingFloor = floorId, geometryKey = '', contextLost=false
      const applyRoomLights=(value:SceneSettings)=>model.setLighting(value.lights,lightingFloor)
      const reportEngine=(status:'loading'|'ready'|'fallback')=>{
        if(cancelled)return
        renderer.domElement.dataset.realtimeLighting=status
        setRealtimeStatus(status)
      }
      reportEngine('loading')
      const failRealtime=(reason:unknown)=>{
        console.warn('Echtzeitlicht: kompatibles Raumlicht wird verwendet',reason)
        try{batches?.dispose();batches=undefined}catch(disposeError){console.warn(disposeError)}
        try{atlas?.dispose();atlas=undefined}catch(disposeError){console.warn(disposeError)}
        try{gi?.dispose()}catch(disposeError){console.warn(disposeError)}
        gi=undefined
        fallback ??=createRealtimeFallback(model,plans,fallbackLighting)
        fallback.update(latestSettings.current)
        reportEngine('fallback');renderer.shadowMap.needsUpdate=true;renderRequested=true
      }
      const onPhotoContextLost = (event:Event) => { event.preventDefault(); contextLost=true; renderRequested=true }
      const onPhotoContextRestored = () => { contextLost=false; windowReflections.invalidate(); gi?.invalidate('geometry'); atlas?.invalidate(); renderer.shadowMap.needsUpdate=true; renderRequested=true }
      renderer.domElement.addEventListener('webglcontextlost',onPhotoContextLost)
      renderer.domElement.addEventListener('webglcontextrestored',onPhotoContextRestored)
      const draw=(now:number,forceReflection=false)=>{
        if(contextLost||renderer.getContext().isContextLost())return
        // Painted contact decals are only a contingency for fallback room lighting.
        // The live engine adds one physical, diffuse-only contact solution.
        if(contacts)contacts.mesh.visible=!gi
        if(gi){
          const reflectionState=gi.diagnostics()
          windowReflections.update(renderer,scene,camera,`${reflectionState.stateRevision}:${reflectionState.settled}`,now,forceReflection)
          if(mode==='walk'&&roomDetail)roomDetail.render(scene,camera)
          else renderer.render(scene,camera)
          gi.noteDrawn()
          const info=gi.diagnostics(),status=info.ready?'ready':info.error?'fallback':'loading'
          if(renderer.domElement.dataset.realtimeLighting!==status)reportEngine(status)
        }
        else if(fallback)fallback.draw(camera,()=>{windowReflections.update(renderer,scene,camera,'fallback',now,forceReflection);renderer.render(scene,camera)})
        else renderer.render(scene,camera)
        lastDraw=now
      }
      let lastDraw=0
      let siteLayer: ReturnType<typeof createSiteComparison> | undefined
      const compareSite = (next: SiteComparison | null) => {
        if (next && !siteLayer) siteLayer = createSiteComparison(scene,model.group,people.group,latestSettings.current, status => {
          if (cancelled) return
          renderRequested = true
          setAerialStatus(status)
        })
        controls.maxPolarAngle = next ? Math.PI*.58 : Math.PI*.48
        if (!next && mode === 'orbit') controls.update()
        siteLayer?.apply(next,latestSettings.current)
        renderRequested = true; renderer.shadowMap.needsUpdate = true
      }
      type Walker = ReturnType<typeof import('./walk').createWalker>
      // Park the collision world in orbit mode. Only the active walker can
      // move the camera or block an opening with its capsule.
      let physicsWorld: Walker | null = null, walker: Walker | null = null
      let lastAppliedSettings:SceneSettings|undefined
      let queuedLight:SceneSettings|undefined, paintFirst=false, lightStarted=0, lightUntil=0
      const indicateLight=(active:boolean,immediate=false)=>{
        const node=lightStatus.current
        if(!node||cancelled)return
        const now=performance.now()
        if(active){
          if(!lightStarted)lightStarted=now
          if(node.hidden&&(immediate||now-lightStarted>240)){
            node.hidden=false
            lightUntil=now+320
          }
        }else{
          lightStarted=0
          if(!node.hidden&&now>=lightUntil)node.hidden=true
        }
      }
      const applySettings = (value: SceneSettings) => {
        renderRequested = true
        // The EV slider changes only the final framebuffer tone mapping.
        // Keep the worker, geometry, lamp and shadow state untouched even
        // while it is dragged rapidly; GI remembers the offset for its next
        // real light update. Reflection targets are linear radiance.
        if(lastAppliedSettings&&exposureOnlyChanged(lastAppliedSettings,value)){
          lastAppliedSettings=value
          renderer.toneMappingExposure=realtimeExposureForSunAltitude(sunPosition(value.hour,value.season).altitude,value.exposureEV)
          gi?.update(value,lightingFloor)
          return
        }
        const previous=lastAppliedSettings
        lastAppliedSettings=value
        // Actual geometry/material options invalidate cached visibility; lamp/time
        // changes and blinds use the cheaper dynamic update.
        const key = JSON.stringify({...value,hour:undefined,season:undefined,exposureEV:undefined,lightingMode:undefined,lampMode:undefined,lights:undefined,tvArt:undefined,people:undefined,peopleMoving:undefined,raffstoreExtension:undefined,raffstoreTilt:undefined,raffstoreOverrides:undefined})
        const changedGeometry = geometryKey !== key
        geometryKey = key
        people.set(value.people, value.peopleMoving && !reducedMotion)
        renderer.shadowMap.needsUpdate = true
        const solar = sunPosition(value.hour, value.season)
        renderer.toneMappingExposure = realtimeExposureForSunAltitude(solar.altitude,value.exposureEV)
        const levels = daylightLevels(solar.altitude, 'room')
        applyFrameArt(model.group, value, levels.interior)
        outdoorLighting.update(levels.exterior,value)
        model.setDaylight(levels.interior,INTERIOR_SKY_GAIN)
        globalFill.visible=false; model.setPreviewFill(0)
        const towardsSun=solarVector(solar)
        atmosphere.update(towardsSun)
        const depthRange=fitSiteSunShadow(sun,towardsSun)
        sun.shadow.bias=-.00015*99.5/depthRange
        sun.intensity = levels.sun; sky.intensity = levels.sky
        sun.color.set(solar.altitude < .25 ? '#ffd2a3' : '#fff7e9'); ambient.intensity = levels.ambient
        applyRoomLights(value)
        // A time or circuit change must not rebuild facade finishes, garden,
        // floors or collision geometry. Shading also has a dynamic path.
        if(changedGeometry){
          for (const key of ['facade', 'roof', 'roofTrim', 'entryDoor', 'frame', 'frameInside'] as const) model.setFinish(key, value[key])
          model.setCladding(value.composition, value.woodTone, value.woodProfile, 'east', value.timber)
          model.setPlasterProfile(value.plasterProfile ?? 'smooth')
          for (const key of ['facade', 'roof', 'roofTrim', 'entryDoor', 'frame', 'frameInside'] as const) model.setFinish(key, value.west[key], 'west')
          model.setCladding(value.west.composition, value.west.woodTone, value.west.woodProfile, 'west', value.west.timber)
          model.setPlasterProfile(value.west.plasterProfile ?? 'smooth', 'west')
          for (const side of ['east', 'west'] as const) model.setFinish('interiorDoor', value.interiorDoor, side)
          model.setSolarVisible(value.showSolar)
          if(model.setTerraceShade(value.terraceShade??'none'))physicsWorld?.setTerraceShade()
          model.setDrempel(value.dgDrempel)
          physicsWorld?.setDrempel(value.dgDrempel)
          model.setInteriorCeiling(value.interiorCeiling,value.interiorCeilingOG,value.interiorCeilingDG)
          model.setOakFloor(value.oakFloor??'natural')
          model.setGroundOpacity(value.transparentGround ? .2 : 1)
          const neighborhood = model.group.getObjectByName('neighborhood'), garden = model.group.getObjectByName('landscaping')
          if (neighborhood) neighborhood.visible = value.surroundings
          if (garden) {garden.visible=!comparisonRef.current||comparisonRef.current.mode==='planned';applyGardenStyle(garden,gardenStyleFor(value))}
        }
        const shadesChanged=changedGeometry||previous?.raffstoreExtension!==value.raffstoreExtension||
          previous?.raffstoreTilt!==value.raffstoreTilt||previous?.raffstoreOverrides!==value.raffstoreOverrides
        if(shadesChanged)model.setRaffstores(value.raffstoreExtension,value.raffstoreTilt,value.raffstoreOverrides)
        scene.background = levels.background
        scene.fog = value.surroundings ? new THREE.Fog(levels.background, 48, 115) : null
        // Update only after the actual model has received EVERY setter and
        // after matrices are current (including newly fitted fixtures).
        if(changedGeometry||shadesChanged)model.group.updateMatrixWorld(true)
        if(gi){
          // Retire changed static draw proxies before updating irradiance.
          if((changedGeometry||shadesChanged)&&batches?.sync())renderer.shadowMap.needsUpdate=true
          gi.update(value,lightingFloor)
          if(changedGeometry)gi.invalidate('geometry')
          atlas?.update(value)
        }else fallback?.update(value)
      }
      // Give the browser a paint before changing the GPU light set. While
      // scrubbing, consume only the latest settings once per render frame.
      const scheduleSettings=(s:SceneSettings)=>{
        const old=lastAppliedSettings
        if(queuedLight||old&&(s.hour!==old.hour||s.season!==old.season||s.lampMode!==old.lampMode||
            (s.lights!==old.lights&&JSON.stringify(s.lights)!==JSON.stringify(old.lights)))){
          if(!queuedLight&&lightStatus.current?.hidden)paintFirst=true
          indicateLight(true,true)
          queuedLight=s
        }else applySettings(s)
      }
      applySettings(latestSettings.current)
      const updateOpenings = () => { renderer.shadowMap.needsUpdate=true; renderRequested=true; gi?.invalidate('opening') }
      updateOpenings()
      const controls = new OrbitControls(camera, renderer.domElement); controls.enableDamping = true; controls.enabled = mode === 'orbit'; controls.maxPolarAngle = Math.PI * .48; controls.minDistance = 3; controls.maxDistance = 100
      const neighborhoodGroup = model.group.getObjectByName('neighborhood')
      // The east preset deliberately hides neighbouring buildings. OrbitControls
      // emits "start" for an unmoved tap too, so restoring them there used to
      // put an occluder in front of the precise facade target before pointerup.
      const restoreNeighborhoodForMove = () => {
        if (neighborhoodGroup && neighborhoodGroup.visible !== latestSettings.current.surroundings) {
          neighborhoodGroup.visible = latestSettings.current.surroundings
          gi?.invalidate('geometry')
          renderRequested = true
        }
      }
      const pointer = new PointerLockControls(camera, renderer.domElement); pointer.pointerSpeed = .65
      const spawn = new THREE.Vector3()
      const locateRoom = () => {
        const current = latestSettings.current
        const room = makeFloor(floorId, 'east', current.windows, current.entryRecess, current.bathPlan, current.galleryPlan).rooms.find(room => room.id === selected)
        spawn.set((room?.spawn[0] ?? 3.32) + housePlacement.x, elevations[floorId], (room?.spawn[1] ?? 6.95) + housePlacement.z)
      }
      const activateWalker = () => {
        if (!physicsWorld && physics) {
          physicsWorld = physics.createWalker(model, camera, spawn)
          physicsWorld.setDrempel(latestSettings.current.dgDrempel)
        }
        return physicsWorld
      }
      locateRoom()
      if (mode === 'walk') walker = activateWalker()
      const toggleOpening = (id?: string) => {
        const result = walker ? walker.toggleDoor(id) : id ? model.toggleOpening(id) : false
        updateOpenings(); return result
      }
      const presetView = (preset: 'se' | 'ne' | 'east' | 'site') => {
        renderRequested = true
        if (neighborhoodGroup && neighborhoodGroup.visible !== (preset !== 'east' && latestSettings.current.surroundings)) gi?.invalidate('geometry')
        if (neighborhoodGroup) neighborhoodGroup.visible = preset === 'east' ? false : latestSettings.current.surroundings
        if (preset === 'se') {
          controls.target.set(4, 4.1, 6)
          camera.position.set(14.8, 5.8, 18.2)
        } else if (preset === 'ne') {
          controls.target.set(3.6, 3.4, 3.6)
          camera.position.set(12.4, 4.6, -4.8)
        } else if (preset === 'east') {
          controls.target.set(3.6, 5.3, 5.295)
          camera.position.set(23.4, 5.1, 5.295)
        } else {
          const aspect = host.clientWidth / Math.max(1, host.clientHeight), vertical = (aspect < .75 ? 67 : 55) * Math.PI / 180
          const bounds = new THREE.Box3().setFromPoints(siteBoundary.flatMap(([east, south]) => [new THREE.Vector3(east, -.14, south), new THREE.Vector3(east, 9.7, south)]))
          const center = bounds.getCenter(new THREE.Vector3()), radius = bounds.getSize(new THREE.Vector3()).length() / 2
          const distance = radius / Math.sin(Math.min(vertical, 2 * Math.atan(Math.tan(vertical / 2) * aspect)) / 2)
          controls.target.copy(center); camera.position.copy(center).addScaledVector(new THREE.Vector3(1, 1.1, 1.25).normalize(), distance)
        }
        if (architectStudy && preset !== 'site') {
          const aspect = host.clientWidth / Math.max(1, host.clientHeight)
          const direction = camera.position.clone().sub(controls.target).normalize()
          controls.target.set(3.6,4.55,5.295)
          if (preset === 'ne') direction.y = .21
          camera.position.copy(controls.target).addScaledVector(direction.normalize(), Math.max(16.3, 10.5/aspect))
        }
        const damping = controls.enableDamping
        controls.enableDamping = false
        controls.update()
        controls.enableDamping = damping
        renderer.shadowMap.needsUpdate = true

      }
      const livingView = (name: LivingView) => {
        if (!walker) return
        const [x,z,yaw,pitch] = architectV2 ? feedbackViews[name] : host.clientWidth < host.clientHeight ? portraitViews[name] : livingViews[name]
        walker.teleport(new THREE.Vector3(x+housePlacement.x,0,z+housePlacement.z))
        camera.rotation.set(pitch,yaw,0,'YXZ')
        renderRequested = true
      }
      const home = () => {
        if (walker) resetZoom()
        if (walker && architectStudy && floorId === 'EG' && selected === 'living') livingView('Wohnen')
        else if (walker) { walker.teleport(spawn); camera.rotation.set(0, Math.PI, 0, 'YXZ') }
        else {
          if (roof) {
            presetView(architectStudy ? 'ne' : 'se')
          } else {
            const centerHeight = elevations[floorId] + .5; controls.target.set(3.6, centerHeight, 5.3); camera.position.set(17, centerHeight + 16, 21)
            const aspect = host.clientWidth / Math.max(1, host.clientHeight)
            if (architectStudy) {
              camera.position.copy(controls.target).addScaledVector(new THREE.Vector3(.32,1,.48).normalize(),Math.max(14.8,9/aspect))
            } else if (aspect < .75) { const distance = 11 / Math.sin(Math.atan(Math.tan(67 * Math.PI / 360) * aspect)); camera.position.copy(controls.target).addScaledVector(new THREE.Vector3(1, 1.15, 1.1).normalize(), distance) }
            controls.update()
          }
        }
      }
      home()
      if(mode==='orbit' && roof && pitch && new URLSearchParams(location.search).get('fussball')==='1'){
        const aspect=host.clientWidth/Math.max(1,host.clientHeight)
        const distance=Math.max(4.65,(aspect<.75?3.5:4.2)/aspect+1.25)
        controls.target.copy(pitch)
        camera.position.copy(pitch).addScaledVector(new THREE.Vector3(.48,.44,-1).normalize(),distance)
        controls.update()
      }
      if (savedView.current?.identity === viewIdentity) {
        if(mode==='orbit'){
          camera.position.copy(savedView.current.position); controls.target.copy(savedView.current.target); controls.update()
        }
        const previous = JSON.parse(savedView.current.windows), current = JSON.parse(windowSignature)
        for (const opening of savedView.current.openings) {
          const side = opening.id.startsWith('west-') ? 1 : 0, key = opening.id.replace(/^west-/, '').replace(/-(secondary|tertiary)$/, '')
          if (JSON.stringify(previous[side]?.[key]) === JSON.stringify(current[side]?.[key])) model.setOpening(opening.id, opening.amount)
        }
        if(walker && savedView.current.feet && savedView.current.walkView && walker.tryTeleport(savedView.current.feet)){
          applyWalkView(savedView.current.walkView)
        }
        updateOpenings()
      }
      let viewInset = insetRef.current
      const applyView = () => { if (viewInset > 0 && mode === 'orbit') camera.setViewOffset(host.clientWidth, host.clientHeight, 0, viewInset / 2, host.clientWidth, host.clientHeight); else camera.clearViewOffset() }
      const resize = () => {
        renderRequested = true
        renderer.setPixelRatio(realtimePixelRatio(host.clientWidth,host.clientHeight,devicePixelRatio,mobileDevice,false))
        renderer.setSize(host.clientWidth, host.clientHeight)
        camera.aspect = host.clientWidth / Math.max(1, host.clientHeight)
        if (mode === 'orbit') camera.fov = camera.aspect < .75 ? 67 : 55
        if (mode === 'walk') {
          const magnification = Math.tan(baseWalkFov * Math.PI / 360) / Math.tan(camera.fov * Math.PI / 360)
          baseWalkFov = walkDefaultFov(camera.aspect, architectStudy)
          camera.fov = zoomFov(baseWalkFov, magnification)
        }
        camera.updateProjectionMatrix()
        applyView()
      }
      const observer = new ResizeObserver(resize); observer.observe(host); resize()
      const carried=carryView?.current
      if(carryView)carryView.current=null
      if(carried?.mode===mode){
        if(walker&&carried.feet&&carried.walk&&walker.tryTeleport(new THREE.Vector3().fromArray(carried.feet))){
          applyWalkView(carried.walk)
        }else if(mode==='orbit'){
          camera.position.fromArray(carried.position);controls.target.fromArray(carried.target);controls.update();renderRequested=true
        }
      }
      if(captureView)captureView.current=()=>({mode,floor:lightingFloor,roof,position:camera.position.toArray() as [number,number,number],target:controls.target.toArray() as [number,number,number],
         ...(walker?{feet:[walker.position().x,walker.position().y-.9,walker.position().z] as [number,number,number],walk:cameraView()}: {})})

      if (comparisonRef.current) compareSite(comparisonRef.current)
      compareCommands.current = { apply: compareSite, view(view) {
        const aspect = Math.max(.25,camera.aspect)
        const span = Math.tan(camera.fov*Math.PI/360)
        const distance = Math.max(18.5/span, 17/(span*aspect))
        const enabled = controls.enableDamping
        controls.enableDamping = false; controls.update()
        if (view === 'overhead') {
          const centerZ = aspect < .75 ? 5.2 : 9.5
          controls.target.set(0,0,centerZ)
          camera.position.set(0,distance,centerZ+.01)
        } else if (view === 'street') {
          controls.maxPolarAngle = Math.PI*.58
          controls.target.set(3.2,3.8,10)
          camera.position.set(11.9,1.6,Math.min(28,25+Math.max(0,1-aspect)*6))
        } else {
          controls.target.set(0,2.6,9)
          camera.position.copy(controls.target).addScaledVector(new THREE.Vector3(aspect < .75 ? .08 : .35,.8,1).normalize(),distance*(aspect < .75 ? 1.24 : 1))
        }
        controls.update(); controls.enableDamping = enabled
        renderRequested = true; renderer.shadowMap.needsUpdate = true
      } }
      const houseObject = (house: House) => model.group.getObjectByName(house === 'east' ? 'house-east' : 'house-west')
      const houseProfile = (house: House) => (house === 'east' ? latestSettings.current : latestSettings.current.west).woodProfile
      const rayAt = (x: number, y: number) => {
        const bounds = renderer.domElement.getBoundingClientRect(), ray = new THREE.Raycaster()
        ray.setFromCamera(new THREE.Vector2((x - bounds.left) / bounds.width * 2 - 1, -(y - bounds.top) / bounds.height * 2 + 1), camera)
        return ray
      }
      const screenOf = (world: THREE.Vector3) => {
        const bounds = renderer.domElement.getBoundingClientRect(), point = world.clone().project(camera)
        return { x: bounds.left + (point.x + 1) / 2 * bounds.width, y: bounds.top + (1 - point.y) / 2 * bounds.height }
      }
      const doorOf = (hit: THREE.Intersection) => hit.object.userData.opening ?? model.doors.find(door => { let object: THREE.Object3D | null = hit.object; while (object) { if (object === door.pivot) return true; object = object.parent } return false })
      const windowPick = (hit: THREE.Intersection): WindowTarget | null => {
        let object: THREE.Object3D | null = hit.object, house: House = 'east', id = ''
        while (object) { if (object.userData.windowEdit) id = object.userData.windowEdit; if (object.name === 'house-west') house = 'west'; object = object.parent }
        const door = doorOf(hit)
        if (!id && door?.kind === 'window') id = door.id.replace(/^west-/, '').replace(/-(secondary|tertiary)$/, '')
        const level = floorIds.find(floor => id.startsWith(`${floor}-`))
        if (!id || !level) return null
        const floor = makeFloor(level, house, (house === 'east' ? latestSettings.current : latestSettings.current.west).windows)
        return floor.walls.some(wall => wall.openings.some(opening => `${level}-${opening.id}` === id && editableWindow(floor, wall, opening))) ? { house, floor: level, id } : null
      }
      // Three's raycaster can hit children of hidden groups (for example
      // neighbours temporarily hidden by the east-view preset). Only allow
      // visible scene targets; transparent opening hitboxes remain intentional.
      const visibleSceneHit = ({ object }: THREE.Intersection) => {
        for (let node: THREE.Object3D | null = object; node; node = node.parent) if (!node.visible) return false
        return true
      }
      const facadePick = (hit: THREE.Intersection): FacadePick | null => {
        if (/^(main-|roof-|attic-)/.test(hit.object.name) || doorOf(hit)) return null
        let object: THREE.Object3D | null = hit.object, house: House | undefined
        while (object && !house) { if (object.name === 'house-east') house = 'east'; else if (object.name === 'house-west') house = 'west'; object = object.parent }
        const target = house && houseObject(house)
        if (!house || !target) return null
        const local = target.worldToLocal(hit.point.clone()), envelope = houseEnvelope()
        const sides = ([['east', local.x - envelope.x - envelope.width, local.z], ['north', envelope.z - local.z, local.x], ['south', local.z - envelope.z - envelope.depth, local.x]] as const).filter(([, distance]) => distance > -.2 && distance < .4).sort((left, right) => right[1] - left[1])
        const percent = (value: number, start: number, end: number) => Math.round(THREE.MathUtils.clamp((value - start) / (end - start) * 100, 0, 100) * 10) / 10
        for (const [face, , along] of sides) for (const floor of ['EG', 'OG', 'DG'] as const) {
          const extent = timberAreaExtent(face, floor, houseProfile(house))
          if (local.y < extent.bottom - .02 || local.y > extent.top + .02 || along < extent.left - .2 || along > extent.right + .2) continue
          return { house, face, floor, along: percent(along, extent.left, extent.right), height: percent(local.y, extent.bottom, extent.top) }
        }
        return null
      }
      const editor = new THREE.Group(); editor.name = 'facade-editor'; editor.matrixAutoUpdate = false; editor.visible = false; scene.add(editor)
      const editorMaterial = (color: string, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthTest: false, depthWrite: false, side: THREE.DoubleSide })
      const cellLine = new THREE.LineLoop(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: .9, depthTest: false }))
      const areaLine = new THREE.LineLoop(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: '#173f2a', depthTest: false }))
      const areaFillMaterial = editorMaterial('#3f8a5a', .24), areaFill = new THREE.Mesh(new THREE.BufferGeometry(), areaFillMaterial)
      for (const [order, object] of [cellLine, areaFill, areaLine].entries()) { object.renderOrder = 990 + order; object.frustumCulled = false; editor.add(object) }
      const handleGeometry = new THREE.SphereGeometry(1, 18, 12)
      const handleMaterials = [editorMaterial('#173f2a'), editorMaterial('#ffffff'), editorMaterial('#3f8a5a'), new THREE.MeshBasicMaterial({ visible: false })]
      const handles = (['from', 'to', 'bottom', 'top', 'move'] as const).map(kind => {
        const handle = new THREE.Group(); handle.userData.kind = kind
        const outline = new THREE.Mesh(handleGeometry, handleMaterials[0]); outline.scale.setScalar(1.3); outline.renderOrder = 995
        const inner = new THREE.Mesh(handleGeometry, handleMaterials[kind === 'move' ? 2 : 1]); inner.renderOrder = 996
        const target = new THREE.Mesh(handleGeometry, handleMaterials[3]); target.scale.setScalar(2.4); target.userData.kind = kind
        handle.add(outline, inner, target); editor.add(handle); return handle
      })
      const handleTargets = handles.map(handle => handle.children[2])
      const scaleHandles = () => {
        if (!editor.visible) return
        editor.updateMatrixWorld(true)
        for (const handle of handles) handle.scale.setScalar(Math.max(.03, camera.position.distanceTo(handle.getWorldPosition(new THREE.Vector3())) * .011))
      }
      const setLine = (line: THREE.LineLoop, points: THREE.Vector3[]) => { line.geometry.dispose(); line.geometry = new THREE.BufferGeometry().setFromPoints(points) }
      let frame: FacadeFrame | null = null
      const showFrame = (value: FacadeFrame | null) => {
        frame = value; renderRequested = true
        const target = value && mode === 'orbit' ? houseObject(value.house) : undefined
        editor.visible = !!target
        if (!value || !target) return
        target.updateWorldMatrix(true, false); editor.matrix.copy(target.matrixWorld); editor.matrixWorldNeedsUpdate = true
        const extent = timberAreaExtent(value.face, value.floor, value.profile)
        const point = (along: number, height: number) => facadeLocal(value.face, extent.left + (extent.right - extent.left) * along / 100, extent.bottom + (extent.top - extent.bottom) * height / 100, .12)
        const corners = (from: number, to: number, bottom: number, top: number) => [point(from, bottom), point(to, bottom), point(to, top), point(from, top)]
        setLine(cellLine, corners(0, 100, 0, 100))
        cellLine.visible = !value.window
        const area = value.area
        areaLine.visible = areaFill.visible = !!area
        for (const handle of handles) handle.visible = !!area
        if (area) {
          const box = corners(area.from, area.to, area.bottom, area.top)
          setLine(areaLine, box)
          areaFill.geometry.dispose(); areaFill.geometry = new THREE.BufferGeometry().setFromPoints([box[0], box[1], box[2], box[0], box[2], box[3]])
          areaFillMaterial.color.set(area.material === 'wood' ? '#3f8a5a' : '#c46a4b'); areaFillMaterial.opacity = area.enabled === false ? .08 : .24
          const along = (area.from + area.to) / 2, height = (area.bottom + area.top) / 2
          const positions: Record<FacadeHandle, THREE.Vector3> = { from: point(area.from, height), to: point(area.to, height), bottom: point(along, area.bottom), top: point(along, area.top), move: point(along, height) }
          for (const handle of handles) handle.position.copy(positions[handle.userData.kind as FacadeHandle])
        }
        scaleHandles()
      }
      const facadePercent = (x: number, y: number) => {
        const target = frame && houseObject(frame.house)
        if (!frame || !target) return null
        const envelope = houseEnvelope(), ray = rayAt(x, y).ray.clone().applyMatrix4(target.matrixWorld.clone().invert())
        const plane = frame.face === 'east' ? new THREE.Plane(new THREE.Vector3(1, 0, 0), -(envelope.x + envelope.width + .12)) : new THREE.Plane(new THREE.Vector3(0, 0, 1), -(frame.face === 'north' ? envelope.z - .12 : envelope.z + envelope.depth + .12))
        const hit = ray.intersectPlane(plane, new THREE.Vector3())
        if (!hit) return null
        const extent = timberAreaExtent(frame.face, frame.floor, frame.profile), along = frame.face === 'east' ? hit.z : hit.x
        return { along: (along - extent.left) / (extent.right - extent.left) * 100, height: (hit.y - extent.bottom) / (extent.top - extent.bottom) * 100 }
      }
      const handleAt = (x: number, y: number) => {
        if (mode !== 'orbit' || !editor.visible || !frame?.area || !(frame.window ? windowEditing.current?.active : facadeEditing.current?.active)) return undefined
        editor.updateMatrixWorld(true)
        return rayAt(x, y).intersectObjects(handleTargets, false).find(hit => hit.object.parent?.visible)?.object.userData.kind as FacadeHandle | undefined
      }
      let drag: { kind: FacadeHandle; pointerId: number; start: { along: number; height: number }; area: TimberArea } | null = null
      let pendingDrag: Partial<TimberArea> | null = null, lastCommit = 0, commitTimer = 0
      let pendingKind: FacadeHandle = 'move'
      const commitDrag = () => {
        commitTimer = 0
        if (!pendingDrag || !frame?.area) return
        if (!(frame.window ? windowEditing.current?.active : facadeEditing.current?.active)) { pendingDrag = null; return }
        lastCommit = performance.now()
        if (frame.window) windowEditing.current?.drag(frame.window, { ...frame.area, ...pendingDrag }, pendingKind)
        else facadeEditing.current?.drag(frame.house, frame.area.id, pendingDrag)
        pendingDrag = null
      }
      const dragDown = (event: PointerEvent) => {
        const kind = handleAt(event.clientX, event.clientY), start = kind && facadePercent(event.clientX, event.clientY)
        if (!kind || !start || !frame?.area) return
        event.stopImmediatePropagation(); event.preventDefault()
        drag = { kind, pointerId: event.pointerId, start, area: { ...frame.area } }
        controls.enabled = false; renderer.domElement.setPointerCapture(event.pointerId); renderer.domElement.style.cursor = 'grabbing'
      }
      const dragMove = (event: PointerEvent) => {
        if (!drag) { if (event.buttons === 0 && mode === 'orbit') renderer.domElement.style.cursor = handleAt(event.clientX, event.clientY) ? 'grab' : ''; return }
        if (event.pointerId !== drag.pointerId) return
        event.stopImmediatePropagation()
        const point = facadePercent(event.clientX, event.clientY)
        if (!point || !frame?.area) return
        pendingDrag = dragFacadeArea(drag.kind, drag.area, drag.start, point)
        pendingKind = drag.kind
        if (frame.window && drag.kind === 'move') {
          pendingDrag.to = pendingDrag.from! + drag.area.to - drag.area.from
          pendingDrag.top = pendingDrag.bottom! + drag.area.top - drag.area.bottom
        }
        showFrame({ ...frame, area: { ...frame.area, ...pendingDrag } })
        if (!frame.window && !commitTimer) commitTimer = window.setTimeout(commitDrag, Math.max(0, 90 - (performance.now() - lastCommit)))
      }
      const dragUp = (event: PointerEvent) => {
        if (!drag || event.pointerId !== drag.pointerId) return
        event.stopImmediatePropagation()
        window.clearTimeout(commitTimer); drag = null
        if (event.type === 'pointercancel') { pendingDrag = null; showFrame(frameRef.current) }
        else { commitDrag(); showFrame(frameRef.current) }
        controls.enabled = mode === 'orbit'; renderer.domElement.style.cursor = ''
        if (renderer.domElement.hasPointerCapture(event.pointerId)) renderer.domElement.releasePointerCapture(event.pointerId)
      }
      renderer.domElement.addEventListener('pointerdown', dragDown, { capture: true }); renderer.domElement.addEventListener('pointermove', dragMove, { capture: true })
      renderer.domElement.addEventListener('pointerup', dragUp, { capture: true }); renderer.domElement.addEventListener('pointercancel', dragUp, { capture: true })
      // Explicit long-press targets are chosen once, before the drag, so a
      // moving sash cannot redirect the gesture to another opening.
      const objectHit=(point:{x:number;y:number})=>{
        camera.updateMatrixWorld()
        return rayAt(point.x,point.y).intersectObjects(model.group.children,true).find(visibleSceneHit)
      }
      const shadeForHit=(hit:THREE.Intersection|undefined)=>{
        if(!hit)return undefined
        const leaf=doorOf(hit)
        const id=shadeIdForHit(hit.object,leaf?.kind==='window'?leaf.id:undefined)
        return sceneShadeTargets.find(target=>target.id===id)
      }
      const pickObjectDrag=(points:{x:number;y:number}[]):DragTarget|null=>{
        if(points.length===1){
          const hit=objectHit(points[0]),opening=hit&&doorOf(hit)
          const door=opening&&model.doors.find(door=>door.id===opening.id)
          return door?{id:door.id,kind:'opening',label:door.kind==='door'?'Tür geöffnet':'Fenster geöffnet',value:door.amount}:null
        }
        if(points.length!==2)return null
        const first=shadeForHit(objectHit(points[0])),second=shadeForHit(objectHit(points[1]))
        if(first&&second&&first.id!==second.id)return null
        const midpoint={x:(points[0].x+points[1].x)/2,y:(points[0].y+points[1].y)/2}
        const shade=first??second??shadeForHit(objectHit(midpoint))
        if(!shade)return null
        const s=latestSettings.current
        return {id:shade.id,kind:'shade',label:shade.kind==='raffstore'?'Raffstore ausgefahren':'Rollladen geschlossen',
          value:shadeValues({extension:s.raffstoreExtension,tilt:s.raffstoreTilt},s.raffstoreOverrides,shade.id,shade.kind).extension}
      }
      let pendingObjectDrag:{target:DragTarget;value:number}|undefined
      const flushObjectDrag=()=>{
        if(!pendingObjectDrag)return
        const {target,value}=pendingObjectDrag;pendingObjectDrag=undefined
        let actual=value
        if(target.kind==='opening'){
          const door=model.doors.find(door=>door.id===target.id)
          if(!door)return
          if(Math.abs(door.amount-value)>.0001){
            if(walker?walker.setOpening(target.id,value):model.setOpening(target.id,value))updateOpenings()
          }
          actual=door.amount
        }else{
          const s=latestSettings.current
          const next={...s,raffstoreOverrides:setShadeOverride(s.raffstoreOverrides,target.id,'extension',value)}
          latestSettings.current=next
          onSettings(next)
        }
        setObjectDragHint({label:target.label,value:actual})
      }
      const objectDrag=createObjectDragGesture({
        pick:pickObjectDrag,travel:()=>Math.max(140,Math.min(280,renderer.domElement.clientHeight*.35)),
        activate:target=>{walkGesture.clear();setObjectDragHint({label:target.label,value:target.value})},
        change:(target,value)=>{pendingObjectDrag={target,value}},
        finish:()=>{flushObjectDrag();setObjectDragHint(null)}
      })
      let holdTimer=0
      const clearHold=()=>window.clearTimeout(holdTimer)
      const blockContextMenu=(event:Event)=>event.preventDefault()
      renderer.domElement.addEventListener('contextmenu',blockContextMenu)
      let press: { x: number; y: number } | null = null
      let orbitPointer: number | null = null
      let orbitMoved = false
      const down = (event: PointerEvent) => {
        if (event.pointerType === 'mouse' && event.button !== 0) return
        if (mode === 'walk') {
          renderer.domElement.focus({ preventScroll: true })
          walkGesture.start(event.pointerId, { x: event.clientX, y: event.clientY })
          if(event.pointerType==='touch'&&!pointer.isLocked){
            clearHold()
            objectDrag.start(event.pointerId,{x:event.clientX,y:event.clientY},performance.now())
            holdTimer=window.setTimeout(()=>objectDrag.activate(performance.now()),objectHoldMs+5)
          }
          if (!pointer.isLocked) renderer.domElement.setPointerCapture(event.pointerId)
        } else if (orbitPointer === null) {
          orbitPointer = event.pointerId; press = { x: event.clientX, y: event.clientY }; orbitMoved = false
        } else press = null
      }
      const move = (event: PointerEvent) => {
        if (mode === 'orbit') {
          if (event.pointerId === orbitPointer && press && Math.hypot(event.clientX - press.x, event.clientY - press.y) >= 5) { orbitMoved = true; restoreNeighborhoodForMove() }
          return
        }
        if (pointer.isLocked) return
        if(event.pointerType==='touch'&&objectDrag.move(event.pointerId,{x:event.clientX,y:event.clientY},performance.now()))return
        const view = walkGesture.move(event.pointerId, { x: event.clientX, y: event.clientY }, cameraView(), renderer.domElement.getBoundingClientRect())
        if (view) applyWalkView(view)
      }
      const up = (event: PointerEvent) => {
        const cancelled = event.type === 'pointercancel' || event.type === 'lostpointercapture'
        if(mode==='walk'&&event.pointerType==='touch'){
          clearHold()
          if(objectDrag.end(event.pointerId,cancelled)){
            walkGesture.end(event.pointerId,{x:event.clientX,y:event.clientY},true)
            return
          }
        }
        const tap = mode === 'walk' ? walkGesture.end(event.pointerId, { x: event.clientX, y: event.clientY }, cancelled)
          : !cancelled && !orbitMoved && event.pointerId === orbitPointer && press && Math.hypot(event.clientX - press.x, event.clientY - press.y) < 5
        if (event.pointerId === orbitPointer) { press = null; orbitPointer = null; orbitMoved = false }
        if (tap) {
          camera.updateMatrixWorld()
          const bounds = renderer.domElement.getBoundingClientRect(), ray = new THREE.Raycaster()
          ray.setFromCamera(new THREE.Vector2((event.clientX - bounds.left) / bounds.width * 2 - 1, -(event.clientY - bounds.top) / bounds.height * 2 + 1), camera)
          if (comparisonRef.current && siteLayer) {
            const id = siteLayer.pick(ray)
            setComparison(previous => previous && { ...previous, selected: id ?? '' })
            return
          }
          const hits = ray.intersectObjects(model.group.children, true).filter(visibleSceneHit)
          if (mode === 'walk' || (!windowEditing.current?.active && !facadeEditing.current?.active)) {
            const tvKey=visibleFrameTV(hits)
            if(tvKey){
              const value=latestSettings.current
              const next={...value,tvArt:{...value.tvArt,[tvKey]:!frameArtEnabled(value,tvKey)}}
              latestSettings.current=next
              applyFrameArt(model.group,next,daylightLevels(sunPosition(next.hour,next.season).altitude,'room').interior)
              renderRequested=true
              onSettings(next)
              return
            }
            const circuit=visibleElectricalSwitch(hits)
            if(circuit){
              const value=latestSettings.current
              const level=floorIds.find(id=>circuit.startsWith(id+'-'))
              if(level){
                const floor=makeFloor(level,'east',value.windows,value.entryRecess,value.bathPlan,value.galleryPlan)
                const next={...value,lights:toggleWallCircuit(value,circuit,model.group,[floor],housePlacement.x,housePlacement.z)}
                latestSettings.current=next
                onSettings(next)
                return
              }
            }
            const lamp=visibleLamp(hits)
            if(lamp){
              const value=latestSettings.current
              const local=lamp.shade.getWorldPosition(new THREE.Vector3())
              local.x-=housePlacement.x;local.z-=housePlacement.z
              const floor=makeFloor(lamp.spec.floor as FloorId,'east',value.windows,value.entryRecess,value.bathPlan,value.galleryPlan)
              const circuit=`${floor.id}-${fixtureRoom(floor,lamp.spec,local.x,local.z)}`
              const key=fixtureSwitchKey(circuit,lamp.spec.id)
              const enabled=fixtureLightFactor(value,circuit,lamp.spec.id,lamp.spec.evening)>.001
              const next={...value,lights:{...value.lights,[key]:!enabled}}
              latestSettings.current=next
              onSettings(next)
              return
            }
          }
          const hit = hits[0]
          if (mode === 'orbit' && windowEditing.current?.active) {
            const window = hit && windowPick(hit)
            if (window) windowEditing.current.pick(window)
            return
          }
          if (mode === 'orbit' && facadeEditing.current?.active) {
            const pick = hit && facadePick(hit)
            if (pick) facadeEditing.current.pick(pick)
            return
          }
          if (hit && model.activateVehicle(hit.object)) renderRequested = true
          else if (hit) {
            const door = doorOf(hit)
            if (door) toggleOpening(door.id)
          }
        }
      }
      const clear = () => { clearHold(); objectDrag.clear(); if (walker) { walker.keys.clear(); walker.moveVector.x = 0; walker.moveVector.y = 0 }; walkGesture.clear(); press = null; orbitPointer = null; orbitMoved = false }
      const wheel = (event: WheelEvent) => {
        if (!walker) { if (mode === 'orbit') restoreNeighborhoodForMove(); return }
        event.preventDefault()
        // Trackpads deliver pinch as a Ctrl+wheel event; plain wheel keeps the
        // previous door/window operation, never changes the collision capsule.
        if (event.ctrlKey || event.metaKey) {
          const bounds = renderer.domElement.getBoundingClientRect()
          const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? bounds.height : 1)
          const point = { x: event.clientX, y: event.clientY }
          applyWalkView(anchorWalkZoom(cameraView(), point, point, Math.exp(-delta * .007), bounds))
          return
        }
        const ray = new THREE.Raycaster(); ray.far = 3
        ray.setFromCamera(new THREE.Vector2(0, 0), camera)
        const hit = ray.intersectObjects(model.group.children, true)[0]
        if (!hit) return
        const opening = hit.object.userData.opening ?? model.doors.find(door => { let object: THREE.Object3D | null = hit.object; while (object) { if (object === door.pivot) return true; object = object.parent } return false })
        if (!opening) return
        const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? host.clientHeight : 1)
        const result = walker.setOpening(opening.id, THREE.MathUtils.clamp(opening.amount - delta * .001, 0, 1))
        updateOpenings(); return result
      }
      const keydown = (event: KeyboardEvent) => { if (!walker || (event.target instanceof HTMLElement && (event.target.closest('button,input,select,textarea,[contenteditable=true],[role=slider],.scene-settings,.window-editor')!==null))) return; if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) { event.preventDefault(); walker.keys.add(event.code) } if (event.code === 'KeyE' && !event.repeat) toggleOpening(); if (event.code === 'Escape') clear() }
      const keyup = (event: KeyboardEvent) => walker?.keys.delete(event.code)
      window.addEventListener('keydown', keydown); window.addEventListener('keyup', keyup); window.addEventListener('blur', clear); document.addEventListener('visibilitychange', clear)
      renderer.domElement.addEventListener('pointerdown', down); renderer.domElement.addEventListener('pointermove', move); renderer.domElement.addEventListener('pointerup', up); renderer.domElement.addEventListener('pointercancel', up); renderer.domElement.addEventListener('lostpointercapture', up)
      pointer.addEventListener('unlock', clear)
      renderer.domElement.addEventListener('wheel', wheel, { passive: false })
      const facadeView = () => {
        renderRequested = true
        const aspect = host.clientWidth / Math.max(1, host.clientHeight), vertical = camera.fov * Math.PI / 180
        const distance = 11 / Math.sin(Math.min(vertical, 2 * Math.atan(Math.tan(vertical / 2) * aspect)) / 2)
        controls.target.set(0, 4.5, 5.6); camera.position.copy(controls.target).addScaledVector(new THREE.Vector3(1, .55, 1.1).normalize(), distance); controls.update()
      }
      focusWindow.current = target => {
        const house = houseObject(target.house)
        if (!house || mode !== 'orbit') return
        const floor = makeFloor(target.floor, target.house, (target.house === 'east' ? latestSettings.current : latestSettings.current.west).windows)
        const wall = floor.walls.find(wall => wall.openings.some(opening => `${target.floor}-${opening.id}` === target.id))
        const opening = wall?.openings.find(opening => `${target.floor}-${opening.id}` === target.id)
        if (!wall || !opening) return
        const face = wall.id as TimberArea['face'], along = (wall.axis === 'x' ? wall.x : wall.z) + opening.start + opening.width / 2
        controls.target.copy(house.localToWorld(facadeLocal(face, along, floor.elevation + opening.sill + opening.height / 2)))
        const direction = (face === 'east' ? new THREE.Vector3(1, .18, .2) : new THREE.Vector3(.2, .18, face === 'north' ? -1 : 1)).transformDirection(house.matrixWorld)
        const distance = Math.max(5, (opening.width + 2) / (2 * Math.tan(camera.fov * Math.PI / 360) * camera.aspect))
        camera.position.copy(controls.target).addScaledVector(direction, distance); controls.update(); renderRequested = true
      }
      commands.current = { async captureImage() {
        // Keep the requested camera even if the user continues walking while
        // the light worker finishes. The live camera is restored immediately.
        const requestedCamera=camera.clone()
        const complete=await awaitExportLight(()=>{
          if(cancelled)return 'obsolete'
          if(queuedLight)return 'pending'
          if(contextLost||renderer.getContext().isContextLost())return 'pending'
          if(!gi)return renderer.domElement.dataset.realtimeLighting==='fallback' ? 'fallback' : 'pending'
          const info=gi.diagnostics() as ReturnType<typeof gi.diagnostics>&{settled?:boolean}
          const contact=atlas?.stats().status
          if(info.error)return 'fallback'
          return (info.settled??(info.ready&&!info.pending))&&(!contact||contact==='ready'||contact==='fallback') ? 'settled' : 'pending'
        })
        const visible=editor.visible,liveCamera=camera.clone();editor.visible=false
        let image:Promise<Blob>
        try{
          if(contextLost||renderer.getContext().isContextLost())throw new Error('Grafik wird gerade wiederhergestellt.')
          renderer.setPixelRatio(realtimePixelRatio(host.clientWidth,host.clientHeight,devicePixelRatio,mobileDevice,false))
          camera.copy(requestedCamera,false);camera.updateMatrixWorld(true)
          const now=performance.now();gi?.beforeRender(now);atlas?.beforeRender(now);draw(now,true)
          image=canvasPng(renderer.domElement)
        }finally{camera.copy(liveCamera,false);camera.updateMatrixWorld(true);editor.visible=visible;renderRequested=true;forceLiveReflection=true}
        return {blob:await image,preview:!complete}
      }, key(key, pressed) { if (pressed) walker?.keys.add(key); else walker?.keys.delete(key) }, move(x, y) { if (walker) { walker.moveVector.x = x; walker.moveVector.y = y } }, door: toggleOpening, opening(id, amount) { const result = walker ? walker.setOpening(id, amount) : model.setOpening(id, amount); updateOpenings(); return result }, lock() { if (pointer.isLocked) pointer.unlock(); else pointer.lock() }, resetZoom, home, livingView, facade: facadeView, presetView, settings: scheduleSettings, reflections(enabled) { model.setMirrorReflections(enabled); renderRequested = true }, park(id) { if (model.activateVehicleId(id)) { if(mode==='orbit')presetView('site'); renderRequested = true } }, facadeFrame(value) { if (!drag) showFrame(value) }, viewInset(pixels) { viewInset = pixels; applyView(); scaleHandles(); renderRequested = true } }
      showFrame(frameRef.current)
      // Load the new lighting engine without ever replacing the live canvas,
      // camera, model or its input listeners. Geometry changes cancel pending
      // work by disposing this lifecycle; late imports cannot revive it.
      import('./gi/realtime').then(({createRealtimeGi})=>{
        if(cancelled)return
        try {
          fallback?.dispose(); fallback=undefined
          gi=createRealtimeGi({renderer,scene,camera,model,people,sun,sky,ambient,outdoorLighting,settings:latestSettings.current,floors:plans,mobile:mobileDevice,furnished})
          gi.update(latestSettings.current,lightingFloor)
          renderer.shadowMap.needsUpdate=true;renderRequested=true
          // The high-frequency contact atlas and static draw batching are
          // optional refinements. They never delay the first lit frame.
          const installed=gi
          import('./gi/referenceAtlas').then(({createContactAtlas})=>{
            if(cancelled||gi!==installed)return
            try{atlas=createContactAtlas({model,settings:latestSettings.current,renderer,mobile:mobileDevice,onReady:()=>{if(cancelled)return;if(batches?.sync())renderer.shadowMap.needsUpdate=true;renderRequested=true}})}
            catch(reason){console.warn('Kontaktlicht nicht verfügbar',reason)}
          }).catch(reason=>console.warn('Kontaktlicht nicht verfügbar',reason))
          import('./gi/staticBatch').then(({createStaticBatches})=>{
            if(cancelled||gi!==installed)return
            try{batches=createStaticBatches(model.group,{progressive:true,onChange:()=>{if(cancelled)return;renderRequested=true;renderer.shadowMap.needsUpdate=true}});renderer.shadowMap.needsUpdate=true;renderRequested=true}
            catch(reason){console.warn('Statische Zeichenoptimierung nicht verfügbar',reason)}
          }).catch(reason=>console.warn('Statische Zeichenoptimierung nicht verfügbar',reason))
        } catch(reason){failRealtime(reason)}
      }).catch(reason=>{if(!cancelled)failRealtime(reason)})
      // The GI layout already covers every floor of the complete house.
      const syncFloor = (found: FloorId) => {
        if (found === lightingFloor) return
        lightingFloor = found
        if (people.setFloor(found) && people.group.visible) {
          gi?.invalidate('moving')
          renderer.shadowMap.needsUpdate = true
        }
        if (!gi) applyRoomLights(latestSettings.current)
        setCurrentFloor(found)
        renderRequested = true
      }
      let last = performance.now(), accumulator=0
      const drawnView=new THREE.Matrix4().makeScale(0,0,0), drawnProjection=new THREE.Matrix4()
      let lastMotion=0
      renderer.setAnimationLoop(()=>{
        if(contextLost){indicateLight(false);return}
        flushObjectDrag()
        if(paintFirst)paintFirst=false
        else if(queuedLight){
          const next=queuedLight;queuedLight=undefined
          applySettings(next)
        }
        const now=performance.now(),delta=Math.min((now-last)/1000,.1);accumulator+=delta;last=now
        while(accumulator>=1/60){walker?.tick(true);accumulator-=1/60}
        if(walker){
          const elevation=walker.position().y-.9
          const found=elevation>5.75?'DG':elevation>2.8?'OG':'EG'
          syncFloor(found)
        }
        const moved=mode==='orbit'&&controls.update()
        const viewMoved=changedCamera(camera,drawnView,drawnProjection)
        if(viewMoved || moved)lastMotion=now
        if(editor.visible&&(moved||renderRequested))scaleHandles()
        const animated=model.updateAnimations(reducedMotion?0:now/1000)&&!reducedMotion&&(floorId==='KG'||mode==='walk')
        const showNew=!comparisonRef.current||comparisonRef.current.mode==='planned'
        const indoors=mode==='walk' && camera.position.x>=housePlacement.x && camera.position.x<=housePlacement.x+envelopeForPeople.width
          && camera.position.z>=housePlacement.z && camera.position.z<=housePlacement.z+envelopeForPeople.depth
        const playing=showNew && !indoors && familyGoal?.parent?.visible && latestSettings.current.people
        const inView=playing && pitchBounds && pitchView.setFromProjectionMatrix(
          pitchMatrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)).intersectsSphere(pitchBounds)
        const gameChanged=people.garden(scene,playing?familyGoal:undefined,inView?delta:0)
        const peopleAnimated=gameChanged || (showNew&&people.update(now/1000))
        if(peopleAnimated||animated){renderer.shadowMap.needsUpdate=true;gi?.invalidate('moving')}
        let vehicleAnimated=false
        if(!comparisonRef.current&&model.updateVehicle(delta,reducedMotion)){
          vehicleAnimated=true;gi?.invalidate('moving');renderer.shadowMap.needsUpdate=true
          const car=Object.values(parkingVehicleNames).map(name=>model.group.getObjectByName(name)).find(vehicle=>vehicle?.userData.parkingMoving)
          if(car&&mode==='orbit'){
            for(let adjustment=0;adjustment<(reducedMotion?24:1);adjustment++){
              const corners=[-1,1].flatMap(east=>[0,1.45].flatMap(height=>[-2.33,2.33].map(south=>car.localToWorld(new THREE.Vector3(east,height,south)).project(camera))))
              if(corners.every(point=>Math.max(Math.abs(point.x),Math.abs(point.y))<=.86))break
              camera.position.sub(controls.target).multiplyScalar(1.04).add(controls.target);controls.update()
            }
          }
        }
        // No per-frame work for stationary views other than bounded refinement.
        const moving=now-lastMotion<160||orbitPointer!==null||walkGesture.active()||objectDrag.active()||!!walker?.keys.size||!!walker?.moveVector.x||!!walker?.moveVector.y
        if(windowReflections.setMoving(moving)||windowReflections.pending(now))renderRequested=true
        const ratio=realtimePixelRatio(host.clientWidth,host.clientHeight,devicePixelRatio,mobileDevice,moving)
        if(Math.abs(renderer.getPixelRatio()-ratio)>.001){renderer.setPixelRatio(ratio);renderRequested=true}
        let refined=false
        try{refined=!!gi?.beforeRender(now)}catch(reason){failRealtime(reason)}
        try{refined=!!atlas?.beforeRender(now)||refined}catch(reason){console.warn(reason);atlas?.dispose();atlas=undefined}

        if(viewMoved||moved||animated||peopleAnimated||vehicleAnimated||renderRequested||refined||renderer.shadowMap.needsUpdate){
          try{draw(now,forceLiveReflection)}
          catch(reason){
            if(gi){failRealtime(reason);draw(now,forceLiveReflection)}
            else throw reason
          }
          drawnView.copy(camera.matrixWorld);drawnProjection.copy(camera.projectionMatrix);renderRequested=false;forceLiveReflection=false
        }
        indicateLight(!!queuedLight||!!gi?.isCalculating())
      })
      if (import.meta.env.DEV) { let meshes = 0; model.group.traverse(object => { if (object instanceof THREE.Mesh) meshes++ }); window.__house = { position: () => walker?.position() ?? camera.position, cameraView, teleport: (x, y, z) => {walker?.teleport(new THREE.Vector3(x,y,z));renderRequested=true}, look: yaw => { camera.rotation.set(0,yaw,0,'YXZ');renderRequested=true },
        lookAt:(x,y,z)=>{camera.lookAt(x,y,z);renderRequested=true},
        setOpening:(id,amount)=>{const ok=walker?walker.setOpening(id,amount):model.setOpening(id,amount);updateOpenings();return ok?(model.doors.find(d=>d.id===id)?.amount??false):false},
        lightStats:()=>({engine:renderer.domElement.dataset.realtimeLighting,ratio:renderer.getPixelRatio(),drawAt:lastDraw,shadowNeedsUpdate:renderer.shadowMap.needsUpdate,
          renderCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles,textures:renderer.info.memory.textures,geometries:renderer.info.memory.geometries,actualLampMode:latestSettings.current.lampMode??'auto',exposure:renderer.toneMappingExposure,exposureEV:clampExposureEV(latestSettings.current.exposureEV),gi:gi?.diagnostics(),contactAtlas:atlas?.stats(),staticBatches:batches?.stats(),windowReflections:windowReflections.stats(),refined:!!gi?.diagnostics().ready}),
        door: toggleOpening, get mode() { return mode }, meshes, snapshot: () => ({ openings: model.doors.map(door => ({ id: door.id, open: door.open, amount:door.amount, rotation: door.pivot.quaternion.toArray(), tip: door.center.clone().multiplyScalar(2).applyMatrix4(door.pivot.matrixWorld).toArray() })), sun: sun.position.toArray(), slabs: model.group.children.filter(object => object.name.endsWith('-slab')).map(object => { const mesh = object as THREE.Mesh; const materials = mesh.material as THREE.MeshStandardMaterial[]; return { name: mesh.name, colors: materials.map(material => material.color.getHexString()), maps: materials.map(material => !!material.map) } }), site: !!model.group.getObjectByName('site-ground') }) } }
      setLoading(false)
      if (import.meta.env.DEV && window.__house) {
        window.__house.frameTV = () => {
          const panel=model.group.getObjectByName('The Frame Bildschirm')
          if(!(panel instanceof THREE.Mesh)||!Array.isArray(panel.material))return null
          const art=panel.material[5]
          if(!(art instanceof THREE.MeshStandardMaterial))return null
          const point=panel.getWorldPosition(new THREE.Vector3())
          const front=new THREE.Vector3(0,0,-1).transformDirection(panel.matrixWorld)
          return {point:point.toArray(),front:front.toArray(),screen:screenOf(point),emissive:art.emissiveIntensity}
        }
        window.__house.lamp = id => {
          const shade=model.group.getObjectByName(id+'-diffuser')
          if(!(shade instanceof THREE.Mesh) || !(shade.material instanceof THREE.MeshStandardMaterial))return null
          const point=shade.getWorldPosition(new THREE.Vector3())
          return {point:point.toArray(),screen:screenOf(point),emissive:shade.material.emissiveIntensity}
        }
        window.__house.drempel = () => ({
          north: houseObject('east')?.getObjectByName('DG-wall-knee-north')?.visible ?? false,
          south: houseObject('east')?.getObjectByName('DG-wall-knee-south')?.visible ?? false,
        })
        window.__house.facadePoint = (house, face, floor, along, height, offset = 0) => {
          const target = houseObject(house)
          if (!target) return null
          const extent = timberAreaExtent(face, floor, houseProfile(house))
          const screen = screenOf(target.localToWorld(facadeLocal(face, extent.left + (extent.right - extent.left) * along / 100, extent.bottom + (extent.top - extent.bottom) * height / 100, offset)))
          const hit = rayAt(screen.x, screen.y).intersectObjects(model.group.children, true).find(visibleSceneHit)
          return { ...screen, pick: hit ? facadePick(hit) : null }
        }
        window.__house.facadeHandles = () => editor.visible ? handles.filter(handle => handle.visible).map(handle => ({ kind: handle.userData.kind as FacadeHandle, ...screenOf(handle.getWorldPosition(new THREE.Vector3())) })) : []
      }
      if (import.meta.env.DEV && window.__house) window.__house.people = () => ({ visible: people.group.visible, positions: people.group.children.map(person => person.position.toArray()), loaded: people.group.children.filter(person => person.visible && person.children.length > 0).length, turns: people.group.children.filter(person => person.visible).map(person => person.rotation.y), floor: people.group.children.find(person => person.visible)?.userData.person.floor })
      if (import.meta.env.DEV && window.__house) window.__house.vehicle = (id = 'carport') => {
        const car = model.group.getObjectByName(parkingVehicleNames[id])
        if (!car) return null
        const rear = car.localToWorld(new THREE.Vector3(0, .58, -2.322)).project(camera)
        return { position: car.position.toArray(), screen: [rear.x, rear.y] }
      }
      let walkPose: { feet: THREE.Vector3; view: WalkView } | undefined
      let orbitPose: { position: THREE.Vector3; target: THREE.Vector3 } | undefined
      const switchView = async (next: ViewRequest) => {
        if (next.mode === 'walk' && !physics) {
          setPreparingWalk(true)
          const loaded = await loadPhysics()
          // A newer tab/room choice or a new model supersedes this request.
          if (cancelled || requestedView.current !== next) return
          physics = loaded
        }
        setPreparingWalk(false)
        setError('')
        if (next.viewIdentity === viewIdentity) return
        const changedMode = mode !== next.mode, restart = reset !== next.reset
        const changedRoom = floorId !== next.floorId || selected !== next.selected
        clear()
        if (pointer.isLocked) pointer.unlock()
        if (changedMode && walker) {
          const {x,y,z} = walker.position()
          walkPose = { feet: new THREE.Vector3(x,y-.9,z), view: cameraView() }
        } else if (changedMode) {
          orbitPose = { position: camera.position.clone(), target: controls.target.clone() }
          // Consume residual orbit inertia before the next view starts.
          controls.enableDamping = false
          controls.update()
          controls.enableDamping = true
        }
        if (changedRoom || restart) walkPose = undefined
        ;({ floorId, mode, selected, reset, roof, viewIdentity } = next)
        locateRoom()
        controls.enabled = mode === 'orbit'
        if (mode === 'walk') {
          restoreNeighborhoodForMove()
          roomDetail ??= createRoomDetail(renderer,mobileDevice)
          walker = activateWalker()
          baseWalkFov = walkDefaultFov(camera.aspect, architectStudy)
          if (walkPose && walker?.tryTeleport(walkPose.feet)) applyWalkView(walkPose.view)
          else home()
          walkPose = undefined
        } else {
          walker = null
          camera.fov = camera.aspect < .75 ? 67 : 55
          if (changedMode && orbitPose && !restart) {
            camera.position.copy(orbitPose.position)
            controls.target.copy(orbitPose.target)
            controls.update()
          } else if (changedMode || restart) home()
        }
        syncFloor(floorId)
        camera.updateProjectionMatrix()
        applyView()
        camera.updateMatrixWorld()
        forceLiveReflection = true
        renderRequested = true
      }
      navigate.current = next => {
        switchView(next).catch(reason => {
          if (cancelled || requestedView.current !== next) return
          setPreparingWalk(false)
          setError(reason instanceof Error ? reason.message : 'Ansicht konnte nicht gewechselt werden.')
        })
      }
      cleanup = () => {
        navigate.current = null
        compareCommands.current = null
        if(captureView)captureView.current=null
        siteLayer?.dispose()
        savedView.current = { identity: viewIdentity, position: camera.position.clone(), target: controls.target.clone(), ...(walker?{walkView:cameraView(),feet:new THREE.Vector3(walker.position().x,walker.position().y-.9,walker.position().z)}:{}), windows: windowSignature, openings: model.doors.map(door => ({ id: door.id, amount: door.amount })) }; focusWindow.current = null; window.clearTimeout(commitTimer); commands.current = null; delete window.__house; renderer.setAnimationLoop(null); clearHold(); pendingObjectDrag=undefined; renderer.domElement.removeEventListener('contextmenu',blockContextMenu); batches?.dispose(); atlas?.dispose(); gi?.dispose(); fallback?.dispose(); contacts?.dispose(); observer.disconnect(); pointer.unlock(); pointer.dispose(); controls.dispose(); physicsWorld?.dispose(); people.dispose(); windowReflections.dispose(); model.dispose(); for (const object of [cellLine, areaLine, areaFill]) object.geometry.dispose(); for (const material of [cellLine.material, areaLine.material, areaFillMaterial, ...handleMaterials]) material.dispose(); handleGeometry.dispose(); roomDetail?.dispose(); atmosphere.dispose(); sun.dispose(); sky.dispose(); renderer.domElement.removeEventListener('webglcontextlost',onPhotoContextLost); renderer.domElement.removeEventListener('webglcontextrestored',onPhotoContextRestored); renderer.dispose(); renderer.forceContextLoss(); renderer.domElement.removeEventListener('lostpointercapture', up); walkGesture.clear(); renderer.domElement.remove(); window.removeEventListener('keydown', keydown); window.removeEventListener('keyup', keyup); window.removeEventListener('blur', clear); document.removeEventListener('visibilitychange', clear) }
    }
    start().catch(reason => { if (!cancelled) { setError(reason instanceof Error ? reason.message : '3D konnte nicht gestartet werden.'); setLoading(false) } })
    return () => { cancelled = true; cleanup?.() }
  // The key in App separates full geometry from each cutaway floor.
  }, [sceneGeneration, stairFinish, furnished, settings.entryCanopy, settings.west.entryCanopy, settings.entryRecess, settings.bathPlan, settings.galleryPlan, windowSignature, settings.westHouseView, cutWalls, carryView, captureView, mobileDevice, onSettings])
  const update = (patch: Partial<SceneSettings>) => onSettings({ ...settings, ...patch })
  const selectedFacadeStudy = facadeStudyById(facadeStudyId(settings))
  const canEntryRecess = Boolean(makeFloor('EG', 'east', settings.windows, true).entryRecess)
  const hasEntryRecess = canEntryRecess && Boolean(settings.entryRecess)
  const chooseFacadeStudy = (id: string) => {
    if (!selectedFacadeStudy) priorFacadeStudy.current = { designId: designs.selectedId, appearance: facadeStudyAppearance(settings) }
    setMaterialHouse('east')
    setFacadeTarget(null)
    onSettings(applyFacadeStudy(settings, id))
  }
  const restoreFacade = () => {
    const original = designs.library.designs.find(design => design.id === designs.selectedId)?.settings ?? initialSettings
    const previous = priorFacadeStudy.current
    update(previous?.designId === designs.selectedId ? previous.appearance : facadeStudyAppearance(original))
    priorFacadeStudy.current = null
  }
  const appearance = materialHouse === 'east' ? settings : settings.west
  const updateAppearance = (patch: Partial<HouseAppearance>) => update(materialHouse === 'east' ? patch : { west: { ...settings.west, ...patch } })
  const houseSettings = (house: House) => house === 'east' ? settings : settings.west
  const selectWindow = (target: WindowTarget) => {
    setWindowTarget(target); setWindowError(''); setFacadeTarget(null)
    if (target.id) focusWindow.current?.(target)
    closeSettingsMenu()
  }
  const changeWindow = (target: WindowTarget, edit?: WindowEdit) => {
    const appearance = houseSettings(target.house), windows = { ...appearance.windows }
    if (edit) windows[target.id] = edit
    else delete windows[target.id]
    try {
      makeFloor(target.floor, target.house, windows, false, settings.bathPlan, settings.galleryPlan)
      update(target.house === 'east' ? { windows } : { west: { ...settings.west, windows } })
      setWindowError('')
    } catch (reason) { setWindowError(reason instanceof Error ? reason.message : 'Ungültige Fenstermaße.') }
  }
  useEffect(() => {
    windowEditing.current = {
      active: editingWindows,
      pick: selectWindow,
      drag(target, area, kind) {
        const appearance = houseSettings(target.house), floor = makeFloor(target.floor, target.house, appearance.windows)
        const wall = floor.walls.find(wall => wall.openings.some(opening => `${target.floor}-${opening.id}` === target.id))!
        const opening = wall.openings.find(opening => `${target.floor}-${opening.id}` === target.id)!
        const extent = timberAreaExtent(area.face, area.floor, appearance.woodProfile)
        const along = extent.left + (extent.right - extent.left) * (kind === 'to' ? area.to : area.from) / 100 - (wall.axis === 'x' ? wall.x : wall.z) - opening.start - (kind === 'to' ? opening.width : 0)
        const height = extent.bottom + (extent.top - extent.bottom) * (kind === 'top' ? area.top : area.bottom) / 100 - floor.elevation - opening.sill - (kind === 'top' ? opening.height : 0)
        changeWindow(target, dragWindow(opening, kind, along, height))
      },
    }
  })
  const editableAreas = (house: House) => { const value = houseSettings(house); return value.composition === 'custom' ? value.timber?.areas ?? [] : timberPresetAreas(value.composition, value.woodProfile, value.windows, house) }
  const setHouseAreas = (house: House, areas: TimberArea[]) => {
    const value=houseSettings(house)
    const patch = { composition: 'custom' as const, timber: { ...value.timber, areas, recessLining: value.composition==='terrace-wrap' || value.composition==='custom' && value.timber?.recessLining===true } }
    update(house === 'east' ? patch : { west: { ...settings.west, ...patch } })
  }
  const focusArea = (house: House, area?: TimberArea) => {
    setSelectedAreas(previous => ({ ...previous, [house]: area?.id ?? '' }))
    if (area) setFacadeTarget(previous => ({ house, face: area.face, floor: area.floor, along: (area.from + area.to) / 2, height: (area.bottom + area.top) / 2, overlay: previous?.overlay ?? false }))
  }
  useEffect(() => {
    facadeEditing.current = {
      active: editingFacade,
      pick(pick) {
        const hit = editableAreas(pick.house).filter(area => area.face === pick.face && area.floor === pick.floor && area.enabled !== false && pick.along >= area.from && pick.along <= area.to && pick.height >= area.bottom && pick.height <= area.top).sort((left, right) => (left.to - left.from) * (left.top - left.bottom) - (right.to - right.from) * (right.top - right.bottom))[0]
        setMaterialHouse(pick.house)
        setSelectedAreas(previous => ({ ...previous, [pick.house]: hit?.id ?? '' }))
        setFacadeTarget({ ...pick, overlay: true })
      },
      drag(house, id, patch) { setHouseAreas(house, editableAreas(house).map(area => area.id === id ? { ...area, ...patch } : area)) },
    }
  })
  const frameTarget = editingFacade && facadeTarget && mode === 'orbit' ? facadeTarget : null
  let frameKey = frameTarget ? JSON.stringify({ house: frameTarget.house, face: frameTarget.face, floor: frameTarget.floor, profile: houseSettings(frameTarget.house).woodProfile, area: editableAreas(frameTarget.house).find(area => area.id === selectedAreas[frameTarget.house] && area.face === frameTarget.face && area.floor === frameTarget.floor) }) : ''
  if (editingWindows && windowTarget?.id && mode === 'orbit' && (roof || floorId === windowTarget.floor)) {
    const appearance = houseSettings(windowTarget.house), floor = makeFloor(windowTarget.floor, windowTarget.house, appearance.windows)
    const wall = floor.walls.find(wall => wall.openings.some(opening => `${floor.id}-${opening.id}` === windowTarget.id))
    const opening = wall?.openings.find(opening => `${floor.id}-${opening.id}` === windowTarget.id)
    if (wall && opening && floor.id !== 'KG') {
      const face = wall.id as TimberArea['face'], extent = timberAreaExtent(face, floor.id, appearance.woodProfile)
      const along = (wall.axis === 'x' ? wall.x : wall.z) + opening.start
      const area: TimberArea = { id: windowTarget.id, face, floor: floor.id, material: 'wood', from: (along - extent.left) / (extent.right - extent.left) * 100, to: (along + opening.width - extent.left) / (extent.right - extent.left) * 100, bottom: (floor.elevation + opening.sill - extent.bottom) / (extent.top - extent.bottom) * 100, top: (floor.elevation + opening.sill + opening.height - extent.bottom) / (extent.top - extent.bottom) * 100 }
      frameKey = JSON.stringify({ house: windowTarget.house, face, floor: floor.id, profile: appearance.woodProfile, area, window: windowTarget })
    }
  }
  useEffect(() => {
    const value = frameKey ? JSON.parse(frameKey) as FacadeFrame : null
    frameRef.current = value; commands.current?.facadeFrame(value)
  }, [frameKey])
  const overlayKey = editingWindows && mode === 'orbit' ? `window-${windowTarget?.house}-${windowTarget?.id}` : editingFacade && facadeTarget?.overlay && mode === 'orbit' ? `${facadeTarget.house}-${facadeTarget.face}-${facadeTarget.floor}` : ''
  useEffect(() => {
    const measure = () => {
      const overlay = overlayRef.current, host = container.current
      insetRef.current = overlay && host && overlay.offsetWidth > host.clientWidth * .6 ? Math.max(0, host.getBoundingClientRect().bottom - overlay.getBoundingClientRect().top) : 0
      commands.current?.viewInset(insetRef.current)
    }
    measure()
    const observer = new ResizeObserver(measure)
    for (const element of [overlayRef.current, container.current]) if (element) observer.observe(element)
    return () => { observer.disconnect(); insetRef.current = 0; commands.current?.viewInset(0) }
  }, [overlayKey])
  const solar = sunPosition(settings.hour, settings.season)
  const grazing=lowSunHours(settings.season)
  const compass=['Nord','Nordost','Ost','Südost','Süd','Südwest','West','Nordwest'][Math.round((solar.azimuth+Math.PI)*4/Math.PI)%8]
  const clock = `${String(Math.floor(settings.hour)).padStart(2, '0')}:${String(Math.round(settings.hour % 1 * 60)).padStart(2, '0')}`
  const interiorSettings = (
      <SceneSettingsGroup id="interior" title="Innenmaterialien" description="Eichendielen, Decken, Türen" active={activeSettingsSection} onChange={setActiveSettingsSection}>
      <fieldset className="finish-settings"><legend>Eichendielen · Haus Ost</legend>
        <div className="oak-floor-options" role="group" aria-label="Eichendielen Oberfläche">
          {oakFloorFinishes.map(finish=><button type="button" className="oak-floor-option" key={finish.id} aria-pressed={(settings.oakFloor??'natural')===finish.id} aria-label={finish.label} onClick={()=>update({oakFloor:finish.id})}>
            <img src={oakFloorPreview(finish.id)} alt="" loading="lazy" decoding="async" />
            <strong>{finish.label}</strong><small>{finish.note}</small>
          </button>)}
        </div>
        <output>Nur Dielenboden; Treppe, Möbel und Fliesen bleiben unverändert.</output>
      </fieldset>
      <fieldset className="finish-settings"><legend>Eichentreppe</legend><label>Oberfläche <select value={stairFinish} onChange={event=>{const value=event.target.value==='white'?'white':'oak';try{localStorage.setItem('stairFinish',value)}catch{return}setStairFinish(value)}}><option value="oak">Eiche komplett</option><option value="white">Eiche / weiße Setzstufen</option></select></label></fieldset>
      <fieldset className="finish-settings"><legend>Innendecken · Haus Ost</legend>
        <label htmlFor="interior-ceiling">Deckenoberfläche · EG</label>
        <select id="interior-ceiling" value={settings.interiorCeiling} onChange={event => update({ interiorCeiling: event.target.value as SceneSettings['interiorCeiling'], interiorCeilingOG: settings.interiorCeilingOG ?? settings.interiorCeiling })}>
          {ceilingFinishes.map(finish => <option key={finish.id} value={finish.id}>{finish.label}</option>)}
        </select>
        <label htmlFor="interior-ceiling-og">Deckenoberfläche · OG</label>
        <select id="interior-ceiling-og" value={settings.interiorCeilingOG ?? settings.interiorCeiling} onChange={event => update({ interiorCeilingOG: event.target.value as SceneSettings['interiorCeiling'] })}>
          {ceilingFinishes.map(finish => <option key={finish.id} value={finish.id}>{finish.label}</option>)}
        </select>
        <label htmlFor="interior-ceiling-dg">Dachschrägen · DG</label>
        <select id="interior-ceiling-dg" value={settings.interiorCeilingDG ?? 'plaster'} onChange={event => update({ interiorCeilingDG: event.target.value as SceneSettings['interiorCeiling'] })}>
          {ceilingFinishes.map(finish => <option key={finish.id} value={finish.id}>{finish.label}</option>)}
        </select>
        <output>Alle Geschosse unabhängig einstellen. DG: sichtbare Sparren und Schalung, Kinderzimmer und Treppenhaus; Dachfenster bleiben frei (Modellannahme).</output>
      </fieldset>
      <fieldset className="finish-settings"><legend>Innentüren · alle Geschosse</legend><div className="finish-row"><span>Türen & Zargen</span><div>{finishes.interiorDoor.map(finish => <button key={finish.color} className="color-swatch" style={{ backgroundColor: finish.color }} title={finish.name} aria-label={`Innentüren ${finish.name}`} aria-pressed={settings.interiorDoor === finish.color} onClick={() => update({ interiorDoor: finish.color })} />)}</div></div></fieldset>
      </SceneSettingsGroup>
  )
  const facadeSettings = (
      <SceneSettingsGroup id="facade" title="Fassade & Farben" description="Favoriten, Putz, Fenster, Dach" active={activeSettingsSection} onChange={setActiveSettingsSection}>
      <fieldset className="finish-settings"><legend>Fassadenfavoriten · Haus Ost</legend>
        <label htmlFor="facade-study">Fassadenstudie</label>
        <select id="facade-study" value={selectedFacadeStudy?.id ?? ''} onChange={event => chooseFacadeStudy(event.target.value)}>
          <option value="" disabled>Individuelle Fassade</option>
          {facadeStudies.map(study => <option key={study.id} value={study.id}>{study.label}</option>)}
        </select>
        {selectedFacadeStudy && <output>{selectedFacadeStudy.note} <a href={selectedFacadeStudy.source} target="_blank" rel="noreferrer">{selectedFacadeStudy.id === 'danish' ? 'Farbmuster ↗' : 'Originalreferenz ↗'}</a></output>}
        <output>Die Fassadenwahl ändert nur Materialien und Farben des Hauses Ost. Fenstermaße und Satteldach bleiben unverändert.</output>
        <button className="timber-compare-button" onClick={restoreFacade}><RotateCcw size={15} />Vorherige / gespeicherte Fassade</button>
      </fieldset>
      <fieldset className="finish-settings"><legend>Oberflächen</legend>
        <label htmlFor="material-house">Haushälfte</label><select id="material-house" value={materialHouse} onChange={event => setMaterialHouse(event.target.value as 'east' | 'west')}><option value="east">Haus Ost</option><option value="west">Haus West</option></select>
        <div className="facade-label"><label htmlFor="facade-composition">Fassadenentwurf</label>{mode === 'orbit' && roof && <button className="icon-button" title="Gebäude heranzoomen" aria-label="Fassadenansicht" onClick={() => commands.current?.facade()}><House size={18} /></button>}</div><select id="facade-composition" value={appearance.composition} onChange={event => {
          const composition = event.target.value as FacadeComposition
          updateAppearance({ composition, ...(composition === 'custom' ? { timber: { ...appearance.timber, areas: appearance.composition==='terrace-wrap' ? timberPresetAreas(appearance.composition, appearance.woodProfile,appearance.windows,materialHouse) : appearance.timber?.areas ?? timberPresetAreas(appearance.composition, appearance.woodProfile,appearance.windows,materialHouse), recessLining: appearance.composition==='terrace-wrap'||appearance.timber?.recessLining===true } } : {}) })
        }}>{facadeCompositions.map(option => <option key={option.id} value={option.id}>{option.name}</option>)}</select>
        {appearance.composition==='terrace-wrap' && <output>Süd bis zum seitlichen Terrassenfenster (EG); übrige Ost- und Nordfassade in Putz. Holz nur in der zurückgesetzten Eingangsnische.</output>}
        {appearance.composition !== 'plaster' && <div className="finish-row wood-tone"><span>Holzton</span><div>{woodTones.map((tone, index) => <button key={tone.name} className="color-swatch" style={{ backgroundColor: tone.color }} title={tone.name} aria-label={`Holz ${tone.name}`} aria-pressed={appearance.woodTone === index} onClick={() => updateAppearance({ woodTone: index })} />)}</div></div>}
        {(['facade', 'roof', 'roofTrim', 'entryDoor', 'frame', 'frameInside'] as const).map(key => <div className="finish-row" key={key}><span>{{ facade: 'Putzfarbe', roof: 'Dach', roofTrim: 'Dachunterbau', entryDoor: 'Haustür', frame: 'Fenster außen', frameInside: 'Fenster innen' }[key]}</span><div>{finishes[key === 'frameInside' ? 'frame' : key].map(finish => <button key={finish.color} className="color-swatch" style={{ backgroundColor: finish.color }} title={finish.name} aria-label={`${{ facade: 'Fassade', roof: 'Dach', roofTrim: 'Dachunterbau', entryDoor: 'Haustür', frame: 'Fenster außen', frameInside: 'Fenster innen' }[key]} ${finish.name}`} aria-pressed={appearance[key] === finish.color} onClick={() => updateAppearance({ [key]: finish.color })} />)}</div></div>)}
      </fieldset>
      </SceneSettingsGroup>
  )
  const exposureEV=clampExposureEV(settings.exposureEV)
  const exposureText=exposureEV===0?'0 EV · automatisch':`${exposureEV>0?'+':''}${exposureEV.toFixed(1).replace('.',',')} EV`
  const lightSettings = (
      <SceneSettingsGroup id="light" title="Licht & Sonnenschutz" description="Datum, Belichtung und Raffstores" active={activeSettingsSection} onChange={setActiveSettingsSection}>
        <fieldset className="sun-settings"><legend>Sonnenlicht</legend><label htmlFor="sun-season">Datum</label><select id="sun-season" value={settings.season} onChange={event => update({ season: event.target.value as SceneSettings['season'] })}><option value="march">4. März · MEZ</option><option value="spring">20. März · MEZ</option><option value="summer">21. Juni · MESZ</option><option value="winter">21. Dezember · MEZ</option></select><output className="sun-altitude">{solar.altitude > 0 ? `Sonnenhöhe ${Math.round(solar.altitude * 180 / Math.PI)}° · ${compass}` : 'Sonne unter dem Horizont'}</output>
          <div className="scene-time-presets low-sun-times">
            <button type="button" aria-pressed={settings.hour===grazing.morning} onClick={()=>update({hour:grazing.morning})}>Morgensonne</button>
            <button type="button" aria-pressed={settings.hour===grazing.evening} onClick={()=>update({hour:grazing.evening})}>Abendsonne</button>
          </div>
        </fieldset>
        <fieldset className="sun-settings exposure-settings"><legend>Belichtung</legend>
          <div className="exposure-heading"><label htmlFor="exposure-ev">Bildhelligkeit</label><output htmlFor="exposure-ev">{exposureText}</output></div>
          <input id="exposure-ev" aria-label="Belichtung" aria-valuetext={exposureText} type="range" min={EXPOSURE_EV_MIN} max={EXPOSURE_EV_MAX} step={EXPOSURE_EV_STEP} value={exposureEV} onChange={event=>update({exposureEV:clampExposureEV(Number(event.target.value))})}/>
          <div className="exposure-footer"><span>Nur Darstellung, kein zusätzliches Licht.</span><button type="button" className="exposure-reset" aria-label="Belichtung zurücksetzen" onClick={()=>update({exposureEV:0})} disabled={exposureEV===0}>Zurücksetzen</button></div>
        </fieldset>
      <SunshadeControls settings={settings} targets={sunshadeTargets} onChange={update}/>
      </SceneSettingsGroup>
  )
  const gardenStyleControl=(<>
      <label htmlFor="garden-style">Gartengestaltung</label><select id="garden-style" value={gardenStyleFor(settings)} onChange={event=>update(gardenStylePatch(event.target.value as GardenStyle))}>{gardenStyleOptions.map(option=><option key={option.id} value={option.id}>{option.name}</option>)}</select>
      {gardenStyleFor(settings)==='family'&&<output>Offene Spielwiese, lockere, gemischte Sichtschutzgruppen zur Straße, Naturgarten, Beeren und Kräuter. Maßstäbliche Gestaltungsstudie; bestehende Wege, Terrasse und Carport bleiben unverändert.</output>}
      {gardenStyleFor(settings)==='none'&&<output>Ohne Pflanzung, Hecke und Zaun; Wege und Carport bleiben sichtbar.</output>}
  </>)
  const groundsSettings = (
      <SceneSettingsGroup id="grounds" title="Garten & Umgebung" description="Terrassenbeschattung, Nachbarn, PV" active={activeSettingsSection} onChange={setActiveSettingsSection}>
      {supportsTerraceShade && <fieldset className="finish-settings"><legend>Terrassenbeschattung · Haus Ost</legend>
        <label htmlFor="terrace-shade">Beschattung</label><select id="terrace-shade" value={settings.terraceShade??'none'} onChange={event=>update({terraceShade:event.target.value as TerraceShade})}>{terraceShadeOptions.map(option=><option key={option.id} value={option.id}>{option.name}</option>)}</select>
        <output>{terraceShadeOptions.find(option=>option.id===(settings.terraceShade??'none'))?.description}</output>
        <output>Optionale, maßstäbliche Studie. Im Rundgang und in der Außenansicht sichtbar. Keine zusätzliche Fläche in der Modell-GRZ berechnet; Befestigung, Statik und mögliche GRZ-Anrechnung vor Ausführung prüfen.</output>
      </fieldset>}
      <label htmlFor="west-house-view">Nachbar-DHH West</label><select id="west-house-view" value={settings.westHouseView} onChange={event => update({ westHouseView: event.target.value as WestHouseView })}><option value="shell">Weiße Hülle</option><option value="detailed">E3 gespiegelt (Vergleich)</option><option value="hidden">Ausgeblendet</option></select>
      <label className="check-setting"><input type="checkbox" checked={settings.surroundings} onChange={event => update({ surroundings: event.target.checked })} />Nachbarschaft</label>
      {gardenStyleControl}
      <fieldset className="finish-settings"><legend>Dach</legend><label className="check-setting"><input type="checkbox" checked={settings.showSolar} onChange={event => update({ showSolar: event.target.checked })} />PV-Belegung anzeigen</label><output>{`${solarKwFor(settings.bathPlan).toLocaleString('de-DE')} kWp · ${solarCount('south',settings.bathPlan)} Module Süd, ${solarCount('north',settings.bathPlan)} Nord · ${architectStudy ? 'Aussparungen für vier Dachfenster' : settings.bathPlan ? 'Hochkantmodule mit Aussparungen für die Dachfenster' : 'Entwurf nach EG-Musterangebot'}.`}</output></fieldset>
      </SceneSettingsGroup>
  )
  const viewSettings = (
      <SceneSettingsGroup id="view" title="Ansicht & Planung" description="Personen, Spiegel, Drempel, Eingang" active={activeSettingsSection} onChange={setActiveSettingsSection}>
      {mode==='walk'&&<fieldset className="finish-settings"><legend>Garten</legend>{gardenStyleControl}</fieldset>}
      <fieldset className="finish-settings"><legend>Familie</legend><label className="check-setting"><input type="checkbox" checked={settings.people} onChange={event => update({ people: event.target.checked })} />Personen</label><label className="check-setting"><input type="checkbox" checked={settings.peopleMoving} disabled={!settings.people} onChange={event => update({ peopleMoving: event.target.checked })} />Dezente Bewegung</label><output>{familySizes.map(height => Math.round(height * 100)).join(' · ')} cm<br />Die Kindergrößen sind Schätzwerte.{gardenStyleFor(settings)==='family'&&<> <br />Draußen spielt die Familie Fußball. „Dezente Bewegung“ pausiert das Spiel oder setzt es fort.</>}</output>{settings.people && familyStatus === 'loading' && <p role="status">Figuren werden geladen …</p>}{settings.people && familyStatus === 'error' && <p role="alert">Figuren konnten nicht geladen werden. Personen aus- und wieder einschalten.</p>}</fieldset>
        {canEntryRecess && <fieldset className="finish-settings"><legend>Eingang · Haus Ost</legend><label className="check-setting"><input type="checkbox" checked={hasEntryRecess} onChange={event => update({ entryRecess: event.target.checked })} />Eingang · Rücksprung 65 cm mit Sitzbank</label><output>Optionale E3.1-Studie: 2,20 m breit, nach Norden offen unter dem OG; Truhenbank an der Südlaibung, Tür nach innen, ca. 7,9 m² Diele. Tragwerk, Wärmeschutz und Entwässerung noch prüfen.</output>
        </fieldset>}
      <fieldset className="finish-settings"><legend>Drempelwände · DG</legend>
        <label className="check-setting"><input type="checkbox" checked={settings.dgDrempel.north} onChange={event => update({ dgDrempel: { ...settings.dgDrempel, north: event.target.checked } })} />Drempelwand Nord</label>
        <label className="check-setting"><input type="checkbox" checked={settings.dgDrempel.south} onChange={event => update({ dgDrempel: { ...settings.dgDrempel, south: event.target.checked } })} />Drempelwand Süd</label>
      </fieldset>
      <fieldset className="finish-settings"><legend>Spiegel</legend><label className="check-setting"><input type="checkbox" checked={mirrorReflections} onChange={event => changeReflections(event.target.checked)} />Echtzeit-Spiegelungen</label><output>Auf Mobilgeräten standardmäßig aus. Spiegel bleiben sichtbar.</output></fieldset>
      </SceneSettingsGroup>
  )
  const designSettings = (
      <SceneSettingsGroup id="designs" title="Meine Entwürfe" description="Speichern, laden, sichern" active={activeSettingsSection} onChange={setActiveSettingsSection}>
      <SceneDesignControls {...designs} settings={settings} onSettings={onSettings} />
      </SceneSettingsGroup>
  )
  const facadeDetails = (
      <SceneSettingsGroup id="technical" title="Fassadendetails" description="Holzflächen, Profile und Anschlüsse" active={activeSettingsSection} onChange={setActiveSettingsSection}>
        <label htmlFor="detail-material-house">Haushälfte · Detailplanung</label><select id="detail-material-house" value={materialHouse} onChange={event => setMaterialHouse(event.target.value as 'east' | 'west')}><option value="east">Haus Ost</option><option value="west">Haus West</option></select>
        {appearance.composition === 'custom' ? <TimberCoverageEditor key={materialHouse} house={materialHouse} areas={appearance.timber?.areas ?? []} selectedId={selectedAreas[materialHouse]} onSelect={area => focusArea(materialHouse, area)} onChange={areas => updateAppearance({ timber: { ...appearance.timber, areas } })} /> : <button className="timber-area-preset" onClick={() => updateAppearance({ composition: 'custom', timber: { ...appearance.timber, areas: timberPresetAreas(appearance.composition, appearance.woodProfile,appearance.windows,materialHouse), recessLining: appearance.composition==='terrace-wrap' } })}><Copy size={15} />Vorlage als Holzflächen</button>}
      {appearance.composition==='custom'&&materialHouse==='east'&&settings.entryRecess&&<label className="check-setting"><input type="checkbox" checked={appearance.timber?.recessLining===true} onChange={event=>updateAppearance({timber:{...appearance.timber,recessLining:event.target.checked}})} />Holz in der Eingangsnische</label>}
      <fieldset className="finish-settings"><legend>Holzfassade · 3D</legend>
        <label htmlFor="plaster-profile">Putzstruktur</label><select id="plaster-profile" value={appearance.plasterProfile ?? 'smooth'} onChange={event => updateAppearance({ plasterProfile: event.target.value as HouseAppearance['plasterProfile'] })}><option value="smooth">Glatt</option><option value="fine">Feine Mineralstruktur</option><option value="comb-vertical">Kammstrich · senkrecht</option></select>
        <label htmlFor="wood-profile">Holzprofil</label><select id="wood-profile" value={appearance.woodProfile} onChange={event => updateAppearance({ woodProfile: event.target.value as WoodProfile })}>{woodProfiles.map(profile => <option key={profile.id} value={profile.id}>{profile.name}</option>)}</select>
        <label htmlFor="wood-species">Holzart / Farbton</label><select id="wood-species" value={appearance.woodTone} onChange={event => updateAppearance({ woodTone: Number(event.target.value) })}>{woodTones.map((tone, index) => <option key={tone.name} value={index}>{tone.name}</option>)}</select>
        <label htmlFor="wood-surface">Oberfläche</label><select id="wood-surface" value={appearance.timber?.surface ?? 'fresh'} onChange={event => updateAppearance({ timber: { ...appearance.timber, surface: event.target.value as WoodSurface } })}><option value="fresh">Naturbelassen</option><option value="oiled">Leicht geölt</option><option value="weathered">Silbergrau bewittert</option></select>
        <label htmlFor="wood-windows">Fensteranschluss</label><select id="wood-windows" value={appearance.timber?.windows ?? 'none'} onChange={event => updateAppearance({ timber: { ...appearance.timber, windows: event.target.value as WindowTimber } })}><option value="none">Metallanschluss</option><option value="reveals">Holzlaibung</option><option value="screen">Partieller Fensterschirm</option></select>
        <button className="timber-compare-button" onClick={() => setCompareTimber(true)}><Columns3 size={17} />Fassadenvergleich</button>
      </fieldset>
      </SceneSettingsGroup>
  )
  return <><div ref={container} className="scene-container" />
    {mode === 'orbit' && roof && !loading && !error && editMode === 'none' &&
      <SiteComparisonPanel value={comparison} west={settings.westHouseView} aerialStatus={aerialStatus} onChange={next => {
        chooseEditMode('none')
        setComparison(next)
      }} onView={view => compareCommands.current?.view(view)} />}
    <div className="scene-light-progress" ref={lightStatus} hidden role="status" aria-live="polite">
      <span aria-hidden="true"/>Licht wird berechnet…
    </div>
    {realtimeStatus==='fallback' && !loading && !error && <div className="scene-light-fallback" role="status">Echtzeitlicht · kompatible Beleuchtung</div>}
    {!comparison && mode === 'orbit' && !loading && !error && <div ref={editMenuRef} className="scene-edit-control" data-edit-mode={editMode}>
      <button type="button" className="window-edit-toggle" aria-label="Bearbeitungsmodus" aria-expanded={editMenuOpen} aria-pressed={editMode !== 'none'} title={editingWindows ? 'Fensterbearbeitung aktiv' : editingFacade ? 'Fassadenbearbeitung aktiv' : 'Fenster oder Fassade bearbeiten'} onClick={() => { setEditMenuOpen(open => !open); closeSettingsMenu() }}>
        {editingFacade ? <BrickWall size={18} /> : <PanelsTopLeft size={18} />}<span>{editingWindows ? 'Fenster' : editingFacade ? 'Fassade' : 'Bearbeiten'}</span>
      </button>
      {editMenuOpen && <div className="scene-edit-popover" role="group" aria-label="Bearbeitungsmodus wählen">
        <button type="button" aria-pressed={editingWindows} onClick={() => chooseEditMode('windows')}><PanelsTopLeft size={17} />Fenster bearbeiten</button>
        <button type="button" aria-pressed={editingFacade} onClick={() => chooseEditMode('facade')}><BrickWall size={17} />Fassade bearbeiten</button>
        <button type="button" aria-pressed={editMode === 'none'} onClick={() => chooseEditMode('none')}><X size={17} />Bearbeitung beenden</button>
      </div>}
      {editingFacade && !facadeTarget && !editMenuOpen && <div className="scene-edit-hint" role="status">Fassade antippen</div>}
    </div>}
    {architectStudy && mode === 'walk' && currentFloor === 'EG' && !loading && !error &&
      <LivingViewPresets views={Object.keys(livingViews) as LivingView[]} onView={name=>commands.current?.livingView(name)}/>}
    {!comparison && mode === 'orbit' && roof && !loading && !error &&
      <ExteriorViewPresets onView={view=>commands.current?.presetView(view)}/>}
    {!comparison && !loading && !error && <details ref={settingsMenu} className="scene-settings" onToggle={event => {
      const menu = event.currentTarget
      if (!menu.open) setFacadeTarget(previous => previous?.overlay ? previous : null)
      else {
        const scroll = settingsScroll.current[settingsContext]
        requestAnimationFrame(() => { if (menu.open) { const body = menu.querySelector<HTMLElement>('.settings-body'); if (body) body.scrollTop = scroll } })
      }
    }}><summary title="Szeneneinstellungen" aria-label="Szeneneinstellungen"><Settings2 size={18} /><span>Szene</span></summary>
    <div className="settings-body" onScroll={event => { if (settingsMenu.current?.open) settingsScroll.current[settingsContext] = event.currentTarget.scrollTop }}>
      <header className="scene-menu-header"><strong>Szene</strong><span>{editingFacade ? 'Fassadenbearbeitung' : editingWindows ? 'Fensterbearbeitung' : mode === 'walk' ? 'Rundgang' : roof ? 'Außenansicht' : `3D · ${floorId}`}</span><button type="button" className="icon-button" aria-label="Szeneneinstellungen schließen" onClick={() => closeSettingsMenu(true)}><X size={18}/></button></header>
      <section className="scene-quick-settings" aria-label="Schnelleinstellungen">
        <div className="scene-quick-time"><label htmlFor="sun-hour"><Sun size={16} aria-hidden="true" />Tageszeit</label><output htmlFor="sun-hour">{clock}</output></div>
        <input id="sun-hour" type="range" min="0" max="23.75" step=".25" value={settings.hour} aria-valuetext={clock + ' Uhr'} onChange={event => update({ hour: Number(event.target.value) })} />
        <div className="scene-time-presets" role="group" aria-label="Tageszeit auswählen">
          <button type="button" title="Sonnenstand der Lichtstudie · 4. März, 11:15 Uhr" aria-pressed={settings.season===studySun.season && settings.hour===studySun.hour} onClick={() => update(studySun)}>Studie</button>
          <button type="button" aria-pressed={settings.hour === 13.5} onClick={() => update({ hour: 13.5, season:settings.season==='march'?'summer':settings.season })}>Tag</button>
          <button type="button" aria-pressed={settings.hour === 19} onClick={() => update({ hour: 19 })}>Abend</button>
          <button type="button" aria-pressed={settings.hour === 23} onClick={() => update({ hour: 23 })}>Nacht</button>
        </div>
        <div className="scene-quick-row">
          <label htmlFor="lamp-mode">Licht · Haus Ost</label>
          <select id="lamp-mode" value={settings.lampMode??'auto'} onChange={event=>update({lampMode:event.target.value as SceneSettings['lampMode'], lights:{}})}>
            <option value="auto">Automatisch</option><option value="on">Alle an</option><option value="off">Alle aus</option>
          </select>
        </div>
      </section>
      <div className="scene-settings-groups">
      {editingFacade && facadeDetails}
      {mode === 'walk' || !roof
        ? <>{interiorSettings}{lightSettings}{viewSettings}{editingFacade && facadeSettings}</>
        : <>{facadeSettings}{groundsSettings}{lightSettings}{viewSettings}</>}
      {designSettings}
      </div>
    </div></details>}
    {editingFacade && facadeTarget?.overlay && mode === 'orbit' && !loading && !error && <FacadeOverlay panelRef={overlayRef} target={facadeTarget} areas={editableAreas(facadeTarget.house)} template={houseSettings(facadeTarget.house).composition === 'custom' ? undefined : facadeCompositions.find(option => option.id === houseSettings(facadeTarget.house).composition)?.name} selectedId={selectedAreas[facadeTarget.house]} onSelect={area => focusArea(facadeTarget.house, area)} onAreas={areas => setHouseAreas(facadeTarget.house, areas)} onClose={() => chooseEditMode('none')} />}
    {editingWindows && mode === 'orbit' && !loading && !error && <WindowEditor key={`${windowTarget?.house}-${windowTarget?.id}`} panelRef={overlayRef} target={windowTarget} settings={settings} floors={roof ? floorIds : [floorId]} error={windowError} onSelect={selectWindow} onChange={changeWindow} onReset={target => changeWindow(target)} onToggle={id => { commands.current?.door(id) }} onFocus={target => focusWindow.current?.(target)} onClose={() => chooseEditMode('none')} />}
    {compareTimber && <Suspense fallback={null}><TimberComparison onClose={() => setCompareTimber(false)} /></Suspense>}
    {objectDragHint && mode==='walk' && !loading && <div className="object-drag-hint" role="status">{objectDragHint.label} · {Math.round(objectDragHint.value*100)} %</div>}
    {preparingWalk && <div className="scene-light-progress" role="status"><span aria-hidden="true"/>Rundgang wird vorbereitet…</div>}
    {loading && <div className="loading" role="status">{sceneGeneration ? 'Raummodell und Licht werden neu aufgebaut…' : 'Raummodell wird aufgebaut…'}</div>}
    {error && <div className="scene-error"><strong>3D ist hier nicht verfügbar.</strong><p>{error}</p><p>Der 2D-Grundriss bleibt verfügbar.</p></div>}
    {!loading && !comparison && <div className={mode === 'walk' ? 'walk-actions' : 'orbit-refresh-actions'}>
      {mode === 'walk' && !error && <button className="icon-button" title="Mausblick aktivieren; Escape zum Freigeben" aria-label="Mausblick" onClick={() => commands.current?.lock()}><MousePointer2 size={19} /></button>}
      <button type="button" className="icon-button scene-refresh" title="Raummodell und Licht neu berechnen (Einstellungen bleiben erhalten)" aria-label="Raummodell und Licht neu berechnen" onClick={refreshScene}><RotateCcw size={19} /></button>
    </div>}
    {mode === 'walk' && !loading && !error && <><div className="crosshair" /><Joystick onMove={(x, y) => commands.current?.move(x, y)} /><div className="walk-floor">{currentFloor}</div></>}</>
}

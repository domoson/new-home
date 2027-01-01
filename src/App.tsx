import { seatNicheStudy, seatNicheVariantId, framelessSeatNicheStudy } from './seatNicheStudy'
import { familyStudies } from './familyWindows'
import type { FamilyStudy } from './familyWindows'
import { architectStudy, architectV2 } from './architectStair'
import {doubleStudy,doubleCarport,doubleBikes} from './doubleStudy'
import {doubleStudyBalance} from './gardenAreas'
import { guestWcClearances, guestWcGuidance } from './guestWcPlanning'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { ArrowDownToLine, ArrowUpRight, Box, BrickWall, ChevronDown, Footprints, ImageDown, Info, Layers2, Maximize, Minus, Plus, Ruler, Scissors, Sofa, Trees, X } from 'lucide-react'
import { dgSectionLevels, showDrempelWall, area, atticLivingArea, atticRidgeHeight, basementEnvelope, floorIds, format, houseEnvelope, makeFloor, roomArea, stairOpeningPartsFor } from './model'
import type { FloorId } from './model'
import FloorPlan from './FloorPlan'
import SectionView from './SectionView'
import SitePlan from './SitePlan'
import SetbackDetails from './SetbackDetails'
import ProviderDetails from './ProviderDetails'
import { siteItems } from './sitePlanModel'
import type { SiteItem } from './sitePlanModel'
import { applyFamilyStudy, danishStandard, deedParcelArea, siteArea, siteHalfArea } from './context'
import type { SceneSettings } from './context'
import { readStartupDesignStorage, startupScene, readTerraceShadePreference, writeTerraceShadePreference } from './sceneDesigns'
import { applyFacadeStudy, facadeStudyById } from './facadeStudies'
import type { FacadeStudyAppearance } from './facadeStudies'
import { downloadBlob, planPng } from './exportImage'
import { ceilingForFloor, isTimberCeiling, timberCeilingLevels } from './interiorCeiling'
import { utilityEquipment, equipmentStatus } from './utilityPlan'
import './App.css'

import { readVariantView, clearVariantView, storeVariantView, type RealtimeViewPose } from './variantView'
const HouseScene = lazy(() => import('./HouseScene'))
export default function App() {
  const designName = framelessSeatNicheStudy ? 'E3.1 · Sitznische 2' : seatNicheStudy ? 'E3.1 · Sitznische' : architectV2 ? 'Architekt 2 · Offen' : architectStudy ? 'Architekt 1 · Original' : 'Entwurf E3.1'
  const carportHref=(parking:boolean|null)=>{
    const params=new URLSearchParams(location.search)
    params.set('ansicht','aussen')
    if(parking===null) {params.set('carport','einzeln');if(doubleStudy)params.delete('variante')}
    else {params.delete('carport');if(parking)params.set('belegung','pkw');else params.delete('belegung')}
    return '?'+params.toString()
  }
  const cellar = basementEnvelope()
  const currentVariant=seatNicheVariantId??(architectV2?'architekt2':architectStudy?'architekt':'latest')
  const [carryView]=useState(()=>{try{return readVariantView(window.sessionStorage,currentVariant)}catch{return null}})
  useEffect(()=>{try{clearVariantView(window.sessionStorage)}catch{/* optional restore */}},[])
  const carryViewRef = useRef(carryView)
  const captureView=useRef<(()=>RealtimeViewPose)|null>(null)
  const [floorId, setFloorId] = useState<FloorId>(() => {
    if(carryView&&floorIds.includes(carryView.floor))return carryView.floor
    const requested = (architectStudy || seatNicheStudy) && new URLSearchParams(location.search).get('geschoss')
    return requested === 'OG' || requested === 'DG' ? requested : 'EG'
  })
  const house = houseEnvelope(floorId)
  const [exterior, setExterior] = useState(()=>doubleStudy || new URLSearchParams(location.search).get('ansicht')==='aussen')
  const [siteItem, setSiteItem] = useState<SiteItem>(siteItems.find(item => item.id === 'carport-east')!)
  const [designStartup] = useState(() => readStartupDesignStorage({ getItem: key => window.localStorage.getItem(key), setItem:(key,value)=>window.localStorage.setItem(key,value) }))
  const [designLibrary, setDesignLibrary] = useState(designStartup.library)
  const requestedStudy = new URLSearchParams(location.search).get('entwurf') as FamilyStudy
  const [designId, setDesignId] = useState(danishStandard && Object.hasOwn(familyStudies,requestedStudy) ? '' : designStartup.library.lastSavedId ?? '')
  const [bathError,setBathError] = useState('')
  const requestedFacadeStudy = facadeStudyById(new URLSearchParams(location.search).get('fassade'))
  const [settings, setSettings] = useState<SceneSettings>(() => {
    const study = requestedStudy
    const saved = startupScene(designStartup.library)
    const chosen = Object.hasOwn(familyStudies, study) ? applyFamilyStudy(saved,study) : saved
    const facade = applyFacadeStudy(chosen, requestedFacadeStudy?.id)
    const value = {...facade, terraceShade:readTerraceShadePreference({getItem:key=>window.localStorage.getItem(key)}, facade.terraceShade??'none')}
    return new URLSearchParams(location.search).get('eingang') === 'ruecksprung' ? { ...value, entryRecess: true } : value
  })
  useEffect(()=>writeTerraceShadePreference({setItem:(key,value)=>window.localStorage.setItem(key,value)},settings.terraceShade??'none'),[settings.terraceShade])
  const priorFacadeStudy = useRef<{ designId: string; appearance: FacadeStudyAppearance } | null>(null)
  const [mode, setMode] = useState<'plan' | 'orbit' | 'walk'>(() => {
    if(carryView)return carryView.mode
    const view = (architectStudy || seatNicheStudy) && new URLSearchParams(location.search).get('ansicht')
    return requestedFacadeStudy || view === '3d' ? 'orbit' : view === 'rundgang' ? 'walk' : 'plan'
  })
  const [selected, setSelected] = useState(floorId === 'DG' ? 'child-north' : floorId === 'OG' ? 'bath' : 'living')
  const [dimensions, setDimensions] = useState(!architectStudy)
  const [section, setSection] = useState(false)
  const [furnished, setFurnished] = useState(true)
  const [roof, setRoof] = useState(carryView?.roof??true)
  const [cutWalls, setCutWalls] = useState(false)
  const [zoom, setZoom] = useState(1)
  const [reset, setReset] = useState(0)
  const [info, setInfo] = useState(false)
  const [roomsOpen, setRoomsOpen] = useState(false)
  const [versions, setVersions] = useState<Array<{ id: string; name: string }>>([])
  const [currentVersion, setCurrentVersion] = useState('latest')
  const canvasArea = useRef<HTMLDivElement>(null)
  const captureImage = useRef<(() => Promise<Blob>) | null>(null)
  const [exporting, setExporting] = useState(false)
  const [exportError, setExportError] = useState('')

  useEffect(() => {
    // Detect current version from URL path
    const pathParts = window.location.pathname.replace(/\/+$/, '').split('/')
    const lastPart = pathParts[pathParts.length - 1]
    
    fetch('./versions.json')
      .then(res => res.json())
      .then((data: Array<{ id: string; name: string }>) => {
        if (Array.isArray(data)) {
          setVersions(data)
          const matched = data.find(v => v.id === lastPart)
          if (matched) {
            setCurrentVersion(matched.id)
          } else if (lastPart === 'latest' || lastPart === '') {
            setCurrentVersion('latest')
          }
        }
      })
      .catch(() => {})
  }, [])

  const switchVersion = (targetVersionId: string) => {
    const isVariant = targetVersionId==='latest'||['architekt','architekt2','sitznische','sitznische2'].includes(targetVersionId)
    if(isVariant&&targetVersionId!==currentVariant&&mode!=='plan'){
      const pose=captureView.current?.()
      if(pose)try{storeVariantView(window.sessionStorage,targetVersionId,pose)}catch{/* variant still opens */}
    }
    if (targetVersionId === 'architekt' || targetVersionId === 'architekt2' || targetVersionId === 'sitznische' || targetVersionId === 'sitznische2') {
      window.location.search = '?variante='+targetVersionId
      return
    }
    if ((architectStudy || seatNicheStudy) && targetVersionId === 'latest') {
      window.location.search = ''
      return
    }
    if (targetVersionId === currentVersion) return
    const isRootOrLatest = currentVersion === 'latest' && !window.location.pathname.includes('/latest')
    let targetPath = ''
    if (isRootOrLatest) {
      targetPath = targetVersionId === 'latest' ? './' : `./${targetVersionId}/`
    } else {
      targetPath = targetVersionId === 'latest' ? '../latest/' : `../${targetVersionId}/`
    }
    window.location.href = targetPath
  }

  useEffect(() => {
    if (mode !== 'plan') return
    const host = canvasArea.current!
    const wheel = (event: WheelEvent) => {
      if (!(event.target instanceof Element) || !event.target.closest('.floor-plan')) return
      event.preventDefault()
      const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? host.clientHeight : 1)
      setZoom(value => Math.max(.7, Math.min(2.6, value * Math.exp(-delta * .0015))))
    }
    host.addEventListener('wheel', wheel, { passive: false })
    return () => host.removeEventListener('wheel', wheel)
  }, [mode])
  const floor = makeFloor(floorId, 'east', settings.windows, settings.entryRecess, settings.bathPlan, settings.galleryPlan)
  const ceilingLevels = isTimberCeiling(ceilingForFloor(floorId,settings.interiorCeiling,settings.interiorCeilingOG)) ? timberCeilingLevels(floorId) : undefined
  const activeRoom = floor.rooms.find(room => room.id === selected) ?? floor.rooms[0]
  const wcClearances = activeRoom?.id === 'wc' ? guestWcClearances(floor) : undefined
  const cm = (metres: number) => Math.round(metres * 100)
  const total = floor.rooms.reduce((sum, room) => sum + roomArea(room, floorId).floor, 0)
  const living = floor.rooms.reduce((sum, room) => sum + roomArea(room, floorId).living, 0)
  const changeFloor = (next: FloorId) => { setExterior(false); setFloorId(next); setSelected(next === 'EG' ? 'living' : next === 'DG' ? 'child-north' : 'bath'); setZoom(1); setSettings(value => ({ ...value, transparentGround: next === 'KG' })) }
  const inspect = (id: string) => { setSelected(id); setRoomsOpen(false) }
  const download = () => {
    const svg = document.querySelector('.floor-plan')
    if (!svg) return
    const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' }))
    const link = document.createElement('a'); link.href = url; link.download = `Hausentwurf-${exterior ? 'Aussenanlagen' : section ? 'Schnitt' : floorId}.svg`; link.click(); URL.revokeObjectURL(url)
  }
  const downloadPng = async () => {
    setExporting(true)
    setExportError('')
    const name = mode === 'plan' ? exterior ? 'Aussenanlagen' : section ? 'Schnitt' : floorId : `${exterior ? 'Aussenanlagen' : floorId}-${mode === 'orbit' ? '3D' : 'Rundgang'}`
    try {
      const svg = canvasArea.current?.querySelector<SVGSVGElement>('.floor-plan')
      const image = mode === 'plan' && svg ? planPng(svg) : captureImage.current?.()
      if (!image) throw new Error('Die Ansicht ist noch nicht bereit. Bitte erneut versuchen.')
      downloadBlob(await image, `Hausentwurf-${name}.png`)
    } catch (reason) {
      setExportError(reason instanceof Error ? reason.message : 'PNG-Export fehlgeschlagen.')
    } finally {
      setExporting(false)
    }
  }
  const hasEntryRecess = Boolean(settings.entryRecess && makeFloor('EG', 'east', settings.windows, true).entryRecess)
  const doubleBalance = doubleCarport ? doubleStudyBalance(hasEntryRecess) : undefined
  return <div className="app" data-view-mode={mode}>
    <header className="header">
      <div className="brand-mark"><Layers2 size={24} strokeWidth={1.6} /></div>
      <div className="brand">
        <h1>Doppelhausentwurf <span>Ost</span></h1>
        <p>{architectStudy || seatNicheStudy ? designName.toUpperCase() : 'EG HOLZHAUS · ENTWURF E3.1'} · OHNE KELLER</p>
      </div>
      <div className="project-state">
        {versions.length > 0 ? (
          <div className="version-selector-wrap">
            <span className="status-dot" />
            <span className="version-label">Stand:</span>
            <div className="version-select-box">
              <select
                className="version-select"
                value={seatNicheVariantId ?? (architectV2 ? 'architekt2' : architectStudy ? 'architekt' : currentVersion)}
                onChange={e => switchVersion(e.target.value)}
                aria-label="Entwurfsstand auswählen"
              >
                <option value="sitznische">E3.1 · Sitznische</option>
                <option value="sitznische2">E3.1 · Sitznische 2</option>
                <option value="architekt">Architekt 1 · Original</option>
                <option value="architekt2">Architekt 2 · Offen</option>
                {versions.map(v => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </select>
              <ChevronDown size={14} className="version-select-arrow" />
            </div>
          </div>
        ) : (
          <><span className="status-dot" /> <span className="revision">{designName}</span></>
        )}
      </div>
      <select className="mobile-design-select" aria-label="Grundrissvariante auswählen" value={seatNicheVariantId ?? (architectV2?'architekt2':architectStudy?'architekt':'latest')} onChange={event=>switchVersion(event.target.value)}>
        <option value="latest">E3.1</option><option value="sitznische">Sitznische</option><option value="sitznische2">Sitznische 2</option><option value="architekt">Architekt 1</option><option value="architekt2">Architekt 2</option>
      </select>
      <button className="icon-button" onClick={() => setInfo(true)} title="Planungsannahmen" aria-label="Planungsannahmen"><Info size={20} /></button>
    </header>
    <div className="workspace">
      <aside id="house-rooms" className={`sidebar ${roomsOpen ? 'is-open' : ''}`}>
        {exterior ? <><div className="sidebar-heading"><span className="eyebrow">GRUNDSTÜCK</span><span className="small-index">OST + WEST</span></div><div className="floor-heading"><h2>Außenanlagen</h2>{doubleCarport ? <a className="variant-label" href={carportHref(null)}>Einzelcarport vergleichen</a> : <a className="variant-label" href={carportHref(false)}>Doppelcarport ansehen</a>}</div><div className="level-metrics"><div><strong>{format(siteArea)}<small> m²</small></strong><span>Grundstück im Modell</span></div><div><strong>{siteHalfArea.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}<small> m²</small></strong><span>Je Hälfte · exakt 50 %</span></div></div>{doubleCarport && <nav className="double-study-menu" aria-label="Carport-Belegung"><a href={carportHref(false)} aria-current={doubleBikes?'page':undefined}>Auto + Räder</a><a href={carportHref(true)} aria-current={!doubleBikes?'page':undefined}>2 Autos</a>{doubleStudy&&<a href="?ansicht=aussen">E3.1</a>}</nav>}<p className="variant-label" data-survey-note>Flurstück 74 · {deedParcelArea} m² laut Grundbuch. Kontur aus Flurkarte und BayernAtlas; Teilung noch nicht vermessen.</p><div className="room-list" aria-label="Außenobjekte">{siteItems.filter(item => !item.id.startsWith('approach') && !item.id.startsWith('access')).map(item => <button key={item.id} className={`room-row ${siteItem.id === item.id ? 'active' : ''}`} aria-pressed={siteItem.id === item.id} onClick={() => setSiteItem(item)}><span className="room-swatch" style={{ background: item.color }} /><span>{item.name}</span></button>)}</div><section className="room-detail" aria-live="polite"><div className="eyebrow">AUSSENMASSE</div><h3>{siteItem.name}</h3><p>{siteItem.details}</p>{doubleBalance && <p data-double-balance>Studie{hasEntryRecess ? ' · Eingangsrücksprung ohne separates Vordach' : ''} · GRZ I {doubleBalance.main.toLocaleString('de-DE',{minimumFractionDigits:2,maximumFractionDigits:2})} m² · GRZ II {doubleBalance.full.toLocaleString('de-DE',{minimumFractionDigits:2,maximumFractionDigits:2})} m² / {doubleBalance.ratio.toLocaleString('de-DE',{minimumFractionDigits:3,maximumFractionDigits:3})}. Mit Trittplatten statt voller Wegfläche rechnerisch {doubleBalance.plateRatio.toLocaleString('de-DE',{minimumFractionDigits:2,maximumFractionDigits:3})}; keine gesicherte GRZ-Erleichterung.</p>}{siteItem.id === 'carport-east' && !doubleCarport && <p>3,00 m Abstand zur Südgrenze im Modell. Pkw-Zufahrt von der Straße und Radzugang von der Hausseite getrennt. Zweiter Stellplatz bleibt unverändert. Entwurfsvariante: Baugrenzen, Abstände und GRZ mit EG prüfen.</p>}{siteItem.id === 'carport-east' && doubleCarport && <p>0,50 m Straßengrenze im Modell; vordere 2,50 m ohne Seitenwände. 5,20 × 5,50 m. Durchgang in der rechten Bucht integriert, rückseitig 1,30 m offen. Rechte Stellfläche vor Pkw-Nutzung freiräumen; bei zwei geparkten Pkw kein gesicherter breiter Fußweg. Stellflächen je 2,40 × 5,00 m, Mindestbreite und unabhängige Nutzung mit Bauamt klären. Ausnahmegenehmigung erforderlich.</p>}{siteItem.id === 'carport-west' && <p>3,00 m Abstand zur Südgrenze im Modell; der Westcarport bleibt unverändert.</p>}{siteItem.id === 'bins-east' && <p>Flaches Dach, belüftete Holzfronten, separates Fach darüber. Zum vollständigen Öffnen kann die große Tonne vorgezogen werden.</p>}{siteItem.id === 'bins-west' && <p>Kompost, Restmüll, Papier: je eine schematische 240-l-Tonne, 60 × 75 cm. Bedienfläche davor 0,90 m tief.</p>}{siteItem.id === 'open-east' && <p>In 3D das rote oder blaue Auto antippen. Beide Stellplätze bleiben im Modell unabhängig nutzbar.</p>}{siteItem.id === 'open-west' && <p>5,00 m Stellplatzlänge.</p>}</section></> : <>
        <div className="sidebar-heading"><span className="eyebrow">ENTWURF</span><span className="small-index">{architectStudy ? 'ARCHITEKT / OST' : framelessSeatNicheStudy ? 'SITZNISCHE 2 / OST' : seatNicheStudy ? 'SITZNISCHE / OST' : 'E3.1 / OST'}</span></div>
        {!doubleStudy && <nav className="design-variants" aria-label="Grundrissvariante">
          <a href="?" onClick={event=>{if(event.button===0&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&!event.altKey){event.preventDefault();switchVersion('latest')}}} aria-current={!architectStudy&&!seatNicheStudy?'page':undefined}>E3.1</a>
          <a href="?variante=sitznische" onClick={event=>{if(event.button===0&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&!event.altKey){event.preventDefault();switchVersion('sitznische')}}} aria-current={seatNicheVariantId==='sitznische'?'page':undefined}>Sitznische</a>
          <a href="?variante=sitznische2" onClick={event=>{if(event.button===0&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&!event.altKey){event.preventDefault();switchVersion('sitznische2')}}} aria-current={framelessSeatNicheStudy?'page':undefined}>Sitznische 2</a>
          <a href="?variante=architekt" onClick={event=>{if(event.button===0&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&!event.altKey){event.preventDefault();switchVersion('architekt')}}} aria-current={architectStudy&&!architectV2?'page':undefined}>Architekt 1</a>
          <a href="?variante=architekt2" onClick={event=>{if(event.button===0&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&!event.altKey){event.preventDefault();switchVersion('architekt2')}}} aria-current={architectV2?'page':undefined}>Architekt 2</a>
        </nav>}
        {danishStandard && <div className="family-study">
          <label>Hausentwurf
            <select value={settings.familyStudy ?? ''} onChange={event => {
              const study = event.target.value as FamilyStudy
              setSettings(previous => applyFamilyStudy(previous,study))
              setDesignId('')
              const url = new URL(location.href)
              setBathError('')
              url.searchParams.delete('entwurf')
              url.searchParams.delete('fassade')
              history.replaceState(null,'',url)
            }}>
              <option value="" disabled>Individueller Entwurf</option>
              {Object.entries(familyStudies).map(([id,name])=><option key={id} value={id}>{name}</option>)}
            </select>
          </label>
          {settings.bathPlan && <label>Familienbad
            <select value={settings.bathPlan} onChange={event => {
              const bathPlan = event.target.value === 'quer' ? 'quer' : 'ost'
              try {
                makeFloor('OG','east',settings.windows,false,bathPlan,settings.galleryPlan)
                setSettings(previous=>({...previous,bathPlan}))
                setBathError('')
              } catch (error) {
                setBathError(error instanceof Error ? error.message : 'Bitte Fensterposition prüfen.')
              }
            }}>
              <option value="ost">A · Ostdusche 180 × 110</option>
              <option value="quer">B · Querdusche 170 × 108</option>
            </select>
          </label>}
          {bathError && <small role="alert">{bathError}</small>}
          <small>Der Hausentwurf setzt Fenster, Bad und Außenfarben neu. Eigene Änderungen vorher in 3D speichern.</small>
        </div>}
        <div className="variant-label">{(floorId === 'KG' ? cellar : house).width.toLocaleString('de-DE', { minimumFractionDigits: 2 })} × {(floorId === 'KG' ? cellar : house).depth.toLocaleString('de-DE', { minimumFractionDigits: 2 })} m · Osthälfte · Ohne Keller</div>
        <div className="floor-heading"><h2>{floor.name}</h2><span>{floorId}</span></div>
        <div className="level-metrics"><div><strong>{format(total)}<small> m²</small></strong><span>Lichte Raumflächen</span></div><div><strong>{floorId === 'DG' ? '35°' : (ceilingLevels ? ceilingLevels.beamBottom-floor.elevation : floor.height).toLocaleString('de-DE', { minimumFractionDigits: 2,maximumFractionDigits: 2 })}<small>{floorId === 'DG' ? '' : ' m'}</small></strong><span>{floorId === 'DG' ? 'Dachneigung' : ceilingLevels ? 'UK Balken*' : 'Lichte Höhe*'}</span></div></div>
        {floorId === 'DG' && <p className="variant-label">Offen bis zum First · max. {atticRidgeHeight.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} m lichte Höhe im Modell. Kniestock ab FFB: {Math.round(dgSectionLevels.rafterKneeFromFinishedFloor * 100)} cm bis UK Sparren.</p>}
        <div className="room-list" aria-label="Räume">{floor.rooms.map((room, index) => {
          const areas = roomArea(room, floorId)
          const showsWoflv = floorId === 'KG' || floorId === 'DG'
          const woflvArea = floorId === 'KG' ? areas.living : atticLivingArea(room)
          return <button key={room.id} className={`room-row ${activeRoom.id === room.id ? 'active' : ''}`} onClick={() => inspect(room.id)} aria-pressed={activeRoom.id === room.id}><span className="room-number">{String(index + 1).padStart(2, '0')}</span><span className="room-swatch" style={{ background: room.color }} /><span>{room.name}</span><strong>{format(areas.floor)}<small> m²</small>{room.id === 'tech' ? <small> (Zubehör)</small> : showsWoflv && <small> ({format(woflvArea)} m² WoFlV*)</small>}</strong></button>
        })}</div>
        <section className="room-detail" aria-live="polite">
          <div className="eyebrow">RAUMDETAIL</div>
          <h3>{activeRoom.name}</h3>
          <p>{activeRoom.note}</p>
          <dl>
            <div><dt>Lichte Grundfläche</dt><dd>{format(roomArea(activeRoom, floorId).floor)} m²</dd></div>
            <div><dt>Wohnfläche, überschlägig</dt><dd>{format(roomArea(activeRoom, floorId).living)} m²</dd></div>
            {floorId === 'KG' && <div><dt>Kelleransatz (WoFlV*)</dt><dd>{format(roomArea(activeRoom, floorId).living)} m²</dd></div>}
            {floorId === 'DG' && <div><dt>Höhengewichtung (WoFlV*)</dt><dd>{format(atticLivingArea(activeRoom))} m²</dd></div>}
            {activeRoom.parts.length === 1 && <div><dt>Lichte Abmessungen</dt><dd>{format(activeRoom.parts[0].width)} × {format(activeRoom.parts[0].depth)} m</dd></div>}
          </dl>
          {wcClearances && <details className="utility-equipment" data-guest-wc-guidance>
            <summary>Bewegungsflächen im Gäste-WC</summary>
            <p>In 2D unter „Bemaßung“ gestrichelt markiert. Maße Breite × Tiefe, ab Vorderkante der Keramik; verfügbare Tiefe jeweils bei geschlossener Tür.</p>
            <dl>
              <div><dt>Vor WC · {cm(guestWcGuidance.wc.width)} × {cm(guestWcGuidance.wc.depth)} cm empfohlen</dt><dd>{cm(wcClearances.wc.availableDepth)} cm tief</dd></div>
              <div><dt>Vor Becken · {cm(guestWcGuidance.basin.width)} × {cm(guestWcGuidance.basin.depth)} cm empfohlen</dt><dd>{cm(wcClearances.basin.availableDepth)} cm tief</dd></div>
              <div><dt>Keramik seitlich · {cm(guestWcGuidance.lateral)} cm empfohlen</dt><dd>WC links {cm(wcClearances.besides.west)} cm · dazwischen {cm(wcClearances.besides.between)} cm · Becken rechts {cm(wcClearances.besides.east)} cm</dd></div>
            </dl>
            {wcClearances.doorOpensOut && <p>Tür öffnet in die Diele; beide Bewegungsflächen bleiben im WC frei. Den Anschlag mit EG Holzbau im Detail abstimmen.</p>}
            {wcClearances.basinDoorDepthGap !== undefined && wcClearances.basinDoorDepthGap >= 0 && <p>Der Türschwenk beginnt im Grundriss etwa {cm(wcClearances.basinDoorDepthGap)} cm hinter der markierten Beckenfläche. Er nutzt dort einen Teil der zusätzlichen freien Tiefe.</p>}
            {wcClearances.basinDoorDepthGap !== undefined && wcClearances.basinDoorDepthGap < 0 && <p>Türschwenk und Beckenfläche reichen in dieselbe Tiefenzone. Vor Ausführung prüfen.</p>}
            {wcClearances.besides.east + .00001 < guestWcGuidance.lateral && <p>Rechts vom Becken ist der modellierte Abstand kleiner als der Planungsrichtwert.</p>}
            <p><a href="https://www.baulinks.de/bkd_file/geberit/Geberit_Kompetenzbroschuere_Sanitaerraumplanung_20250526.pdf#page=21" target="_blank" rel="noreferrer">Geberit-Planungsrichtwerte</a> für Wohnungen; aktuelle Richtlinie: <a href="https://www.vdi.de/mitgliedschaft/vdi-richtlinien/details/vdi-6000-blatt-2-sanitaertechnik-sanitaerraeume-wohnungen-und-hotelzimmer" target="_blank" rel="noreferrer">VDI 6000 Blatt 2</a>. Kein Nachweis der Barrierefreiheit oder der Ausführungsmaße.</p>
          </details>}
          {!architectStudy && activeRoom.id === 'tech' && utilityEquipment(floorId).length > 0 && <details className="utility-equipment">
            <summary>Geräte, Maße und Angebotsstatus</summary>
            {utilityEquipment(floorId).map(item => <article key={item.id}>
              <strong>{item.title}</strong>
              <p>{item.deviceSize} · {equipmentStatus(item)}</p>
              <p>{item.notes} {item.source && <a href={item.source} rel="noreferrer" target="_blank">Herstellerdaten</a>}</p>
            </article>)}
            {floorId === 'EG' && <p>Enthärtung, PV-Speicher und Wechselrichter nicht als gesetzt modelliert.</p>}
            {floorId === 'OG' && <p>Ausgussbecken gemäß eurem Änderungswunsch nicht dargestellt; im Angebot noch enthalten.</p>}
          </details>}
          <button className="text-button" onClick={() => { setMode('walk'); setReset(value => value + 1) }}><Footprints size={17} /> Raum betreten <ArrowUpRight size={16} /></button>
        </section>
        <div className="sidebar-foot"><span className="material-dot" /> Eiche natur · Matte Oberflächen</div>
        </>}
        {exterior && (siteItem.id === 'house-east' || siteItem.id === 'house-west') && <SetbackDetails side={siteItem.id === 'house-east' ? 'east' : 'west'} />}
      </aside>
      <main className="drawing-area">
        <div className="toolbar"><nav className="floor-tabs" aria-label="Geschoss">{floorIds.map(id => <button key={id} aria-pressed={!exterior && floorId === id} onClick={() => changeFloor(id)}>{id}</button>)}<button aria-label="Außenanlagen" title="Außenanlagen" aria-pressed={exterior} onClick={() => { setExterior(true); setMode('plan'); setSection(false); setZoom(1) }}><Trees size={18} /></button></nav><div className="mode-tabs" aria-label="Ansicht"><button aria-pressed={mode === 'plan'} onClick={() => setMode('plan')}><Layers2 size={16} />2D</button><button aria-pressed={mode === 'orbit'} onClick={() => { setMode('orbit'); if (exterior) { setRoof(true); setSettings(value => ({ ...value, transparentGround: false })) } }}><Box size={16} />3D</button><button aria-label="Rundgang" aria-pressed={mode === 'walk'} onClick={() => setMode('walk')}><Footprints size={16} /><span>Rundgang</span></button></div></div>
        <div className="canvas-area" ref={canvasArea}><div className="drawing-title"><span className="eyebrow">{mode === 'plan' ? exterior ? 'AUSSENANLAGEN' : section ? 'GEBÄUDESCHNITT' : 'GRUNDRISS' : mode === 'orbit' ? architectStudy ? '3D-MODELL' : '3D-MODELL · E3.1' : 'AUGENHÖHE · 1,65 M'}</span><span>{exterior ? 'Grundstück Ost + West' : mode === 'plan' && section ? 'Alle Geschosse' : roof && mode === 'orbit' ? architectStudy || seatNicheStudy ? designName : 'EG Holzhaus · Entwurf E3.1' : floor.name} <i>/</i> {roof && mode === 'orbit' ? 'Außenansicht' : designName}</span></div>
          {mode === 'plan' ? exterior ? <SitePlan key={reset} entryRecess={hasEntryRecess} terraceShade={settings.terraceShade} dimensions={dimensions} zoom={zoom} onZoom={setZoom} selected={siteItem.id} onSelect={item => { setSiteItem(item); setRoomsOpen(true) }} /> : section ? <SectionView key={reset} floorId={floorId} furnished={furnished} zoom={zoom} onZoom={setZoom} windows={settings.windows} bathPlan={settings.bathPlan} galleryPlan={settings.galleryPlan} entryRecess={settings.entryRecess} drempel={settings.dgDrempel} ceilingFinish={settings.interiorCeiling} ceilingFinishOG={settings.interiorCeilingOG} onCeilingFinish={(level,finish) => setSettings(previous => level==='EG' ? { ...previous, interiorCeiling:finish, interiorCeilingOG:previous.interiorCeilingOG ?? previous.interiorCeiling } : {...previous,interiorCeilingOG:finish})} /> : <FloorPlan key={`${floorId}-${reset}`} floor={floorId === 'DG' ? { ...floor, walls: floor.walls.filter(wall => showDrempelWall(wall.id, settings.dgDrempel)) } : floor} selected={activeRoom.id} onSelect={inspect} dimensions={dimensions} furnished={furnished} zoom={zoom} onZoom={setZoom} showCanopy={Boolean(settings.entryCanopy) && !floor.entryRecess} terraceShade={settings.terraceShade} /> : <Suspense fallback={<div className="loading">Raummodell wird aufgebaut…</div>}><HouseScene key={`${floorId}-${mode}-${furnished}-${roof}-${cutWalls}-${activeRoom.id}-${reset}`} floorId={floorId} mode={mode} furnished={furnished} roof={roof} cutWalls={cutWalls} selected={activeRoom.id} reset={reset} settings={settings} onSettings={setSettings} priorFacadeStudy={priorFacadeStudy} captureImage={captureImage} captureView={captureView} carryView={carryViewRef} designs={{ library: designLibrary, onLibrary: setDesignLibrary, selectedId: designId, onSelect: id => {
            setDesignId(id)
            setBathError('')
            const url = new URL(location.href)
            if (url.searchParams.has('entwurf')) {
              url.searchParams.delete('entwurf')
              history.replaceState(null,'',url)
            }
          }, storageError: designStartup.error }} /></Suspense>}
          {exportError && <div className="export-error" role="alert">{exportError}<button className="icon-button" aria-label="Exportmeldung schließen" onClick={() => setExportError('')}><X size={16} /></button></div>}
          {mode === 'orbit' && !roof && <button className={`icon-button section-toggle ${cutWalls ? 'on' : ''}`} title={cutWalls ? 'Volle Wandhöhe anzeigen' : 'Wände auf 1,05 m schneiden'} aria-label="Wände schneiden" aria-pressed={cutWalls} onClick={() => setCutWalls(!cutWalls)}><BrickWall size={19} /></button>}
          {mode === 'plan' && !exterior && <button className={`icon-button section-toggle ${section ? 'on' : ''}`} title={section ? 'Zurück zum Grundriss' : 'Gebäudeschnitt öffnen'} aria-label="Querschnitt" aria-pressed={section} onClick={() => { setSection(!section); setZoom(1) }}>{section ? <Layers2 size={19} /> : <Scissors size={19} />}</button>}
          <div className="drawing-controls"><button className="mobile-scene-rooms" aria-label={roomsOpen ? 'Räume & Flächen schließen' : exterior ? 'Objekte & Maße öffnen' : 'Räume & Flächen öffnen'} aria-expanded={roomsOpen} aria-controls="house-rooms" onClick={()=>setRoomsOpen(!roomsOpen)}><Layers2 size={18}/><span>{exterior ? 'Objekte' : 'Räume'}</span></button><button className={`icon-button ${dimensions ? 'on' : ''}`} title="Bemaßung ein-/ausblenden" aria-label="Bemaßung" aria-pressed={dimensions} onClick={() => setDimensions(!dimensions)}><Ruler size={19} /></button><button className={`icon-button ${furnished ? 'on' : ''}`} title="Möblierung ein-/ausblenden" aria-label="Möblierung" aria-pressed={furnished} onClick={() => setFurnished(!furnished)}><Sofa size={19} /></button>{mode === 'orbit' && <button className={`icon-button ${roof ? 'on' : ''}`} title="Dach ein-/ausblenden" aria-label="Dach" aria-pressed={roof} onClick={() => setRoof(!roof)}><Layers2 size={19} /></button>}<span className="control-separator" />{mode === 'plan' && <><button className="icon-button" title="Vergrößern" aria-label="Vergrößern" onClick={() => setZoom(Math.min(zoom + .2, 2.6))}><Plus size={19} /></button><button className="icon-button" title="Verkleinern" aria-label="Verkleinern" onClick={() => setZoom(Math.max(zoom - .2, .7))}><Minus size={19} /></button></>}<button className="icon-button" title="Ansicht zurücksetzen" aria-label="Ansicht zurücksetzen" onClick={() => { setZoom(1); setReset(value => value + 1) }}><Maximize size={18} /></button>{mode === 'plan' && <button className="icon-button" title="Plan als SVG herunterladen" aria-label="Plan herunterladen" onClick={download}><ArrowDownToLine size={18} /></button>}<button className="icon-button" title="Ansicht als PNG herunterladen" aria-label="Ansicht als PNG herunterladen" disabled={exporting} aria-busy={exporting} onClick={downloadPng}><ImageDown size={18} /></button></div>
        </div>
        <footer className="drawing-footer"><span>{exterior ? 'Außenanlagen · Ost + West' : <><b>{(floorId === 'KG' ? cellar : house).width.toLocaleString('de-DE', { minimumFractionDigits: 2 })} × {(floorId === 'KG' ? cellar : house).depth.toLocaleString('de-DE', { minimumFractionDigits: 2 })} m</b> {floorId === 'KG' ? 'Vollkeller' : 'Außenmaß'}</>}</span><span>{exterior ? `${format(siteArea)} m² Grundstück` : floorId === 'KG' ? `Vollkeller · ${format(total)} m² Nutzfläche` : `${format(living)} m² Wohnfläche*`}</span><span className="footer-extra">{exterior ? 'Rekonstruierte Grenzen' : `Treppenöffnung ${format(area(stairOpeningPartsFor(floorId)))} m² separat`}</span><button onClick={() => setInfo(true)}>Vorentwurf · ungeprüft <Info size={14} /></button></footer>
      </main>
    </div>
    <button className="mobile-room-toggle" aria-expanded={roomsOpen} aria-controls="house-rooms" onClick={() => setRoomsOpen(!roomsOpen)}>{roomsOpen ? <X size={18} /> : <Layers2 size={18} />}{roomsOpen ? 'Schließen' : exterior ? 'Objekte & Maße' : 'Räume & Flächen'}</button>
    {info && <div className="modal-backdrop" onClick={() => setInfo(false)}><section className="modal" role="dialog" aria-modal="true" aria-label="Planungsannahmen" onClick={event => event.stopPropagation()}>
      <button className="icon-button modal-close" autoFocus aria-label="Schließen" onClick={() => setInfo(false)}><X size={20} /></button><span className="eyebrow">PLANUNGSANNAHMEN · {architectStudy ? 'ARCHITEKT' : 'E3.1'}</span><h2>Ein Entwurf. Kein Bauplan.</h2>
      {architectStudy ? <>
        <p>Die Skizzen sind in die 7,20 × 10,59 m große Hülle von E3.1 eingepasst. Geschosshöhen, Dach und Wandaufbau stammen aus dem Modell. Fenstermaße und Möblierung sind angenähert.</p>
        <p>Die Treppe hat zwei Viertelwendungen und 18 Steigungen je Geschoss. Kopfhöhe, Anschlüsse, Geländer und die Abtrennungen sind mit dem Treppenbauer zu klären.</p>
        {architectV2 && <p>Variante 2: Diele mit offenem Treppenzugang, Technikfenster statt Nordtür, freie Kochinsel und halbhohe Medienwand. HWR und offene Abstellgalerie liegen im OG. Geräte- und Durchgangsmaße sind Planungsvorschläge.</p>}
        <p>Die Raumflächen sind Modellwerte. Die Nische unter dem Treppenlauf zählt zur Technik. Im Dachgeschoss zählt die App die Flächen zwischen einem und zwei Metern Höhe zur Hälfte. Die Technik zählt nicht zur Wohnfläche.</p>
        <p>Die beiden Kinderzimmer teilen sich den Giebel. Der Nordwestteil bleibt als Spiel- und Lesenische zum Nordzimmer offen.</p>
      </> : <ProviderDetails settings={settings} />}
    </section></div>}
  </div>
}

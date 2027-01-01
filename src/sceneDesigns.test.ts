import { describe, expect, it } from 'vitest'
import { initialSettings } from './context'
import { makeFloor } from './model'
import { southTerraceOpenings } from './egHolzhausE3'
import { windowDraft } from './windowEdits'
import { deleteDesign, emptyDesignLibrary, mergeDesigns, parseDesignLibrary, readDesignStorage, readSceneSettings, savedSnapshot, sceneDesignStorageKey, settingsSignature, startupScene, writeDesignStorage, exposurePreferenceKey, readExposurePreference, writeExposurePreference } from './sceneDesigns'

describe('saved scene designs', () => {
  it('defaults to the west shell and preserves explicit west visibility in existing designs', () => {
    const { westHouseView, ...legacy } = initialSettings
    expect(westHouseView).toBe('shell')
    expect(readSceneSettings(legacy).westHouseView).toBe('shell')
    expect(readSceneSettings({ ...legacy, showWestHouse: true }).westHouseView).toBe('detailed')
    expect(readSceneSettings({ ...legacy, showWestHouse: false }).westHouseView).toBe('hidden')
    for (const view of ['shell', 'detailed', 'hidden'] as const) {
      expect(startupScene(savedSnapshot(emptyDesignLibrary(), 'West', { ...initialSettings, westHouseView: view })).westHouseView).toBe(view)
    }
  })
  it('round trips independent window edits and rejects malformed or overlapping windows', () => {
    const original = makeFloor('OG').walls.find(wall => wall.id === 'south')!.openings.find(opening => opening.id === 'o05-study-south')!
    const settings = { ...initialSettings, windows: { 'OG-o05-study-south': { ...windowDraft(original), width: 1.4 } } }
    const library = savedSnapshot(emptyDesignLibrary(), 'Fenster', settings)
    expect(startupScene(parseDesignLibrary(JSON.stringify(library))).windows).toEqual(settings.windows)
    expect(startupScene(library).west.windows).toBeUndefined()
    expect(Object.keys(readSceneSettings(initialSettings).windows!)).toHaveLength(14)
    settings.windows['OG-o05-study-south'].width = 1.3
    expect(startupScene(library).windows!['OG-o05-study-south'].width).toBe(1.4)
    expect(() => readSceneSettings({ ...settings, windows: { 'OG-unknown': windowDraft(original) } })).toThrow()
    expect(() => readSceneSettings({ ...settings, windows: { 'OG-o05-study-south': { ...windowDraft(original), start: 1.5, sill: 0 } } })).toThrow('überschneidet')
    expect(() => readSceneSettings({ ...settings, windows: { 'OG-o05-study-south': { ...windowDraft(original), windowLayout: { columns: 2, fields: [] } } } })).toThrow('Fensteraufteilung')
  })
  it('preserves E3 terrace edits which would otherwise overlap the new neighbouring field', () => {
    const [oldFixed, oldDoor] = southTerraceOpenings('legacy-E3')
    const fixedKey = 'EG-e06w-living-south', doorKey = 'EG-e06-terrace'
    const wider = { ...windowDraft(oldFixed), width: 1.35 }
    const result = readSceneSettings({ ...initialSettings, windows: { [fixedKey]: wider } })
    expect(result.windows).toEqual({ [fixedKey]: wider, [doorKey]: windowDraft(oldDoor) })
    expect(readSceneSettings(result).windows).toEqual(result.windows)

    const shifted = { ...windowDraft(oldDoor), start: oldDoor.start - .26 }
    expect(readSceneSettings({ ...initialSettings, windows: { [doorKey]: shifted } }).windows).toEqual({ [fixedKey]: windowDraft(oldFixed), [doorKey]: shifted })
    const stillCompatible = { ...windowDraft(oldDoor), start: oldDoor.start - .05, width: 2.8 }
    // With no overlap only the explicit edit stays; the neighbour takes the E3.1 default.
    const compatible = readSceneSettings({ ...initialSettings, windows: { [doorKey]: stillCompatible } })
    expect(compatible.windows).toEqual({ [doorKey]: stillCompatible })
    expect(() => readSceneSettings({ ...initialSettings, windows: { [fixedKey]: { ...wider, width: 1.6 } } })).toThrow('überschneidet')
  })
  it('stores complete independent snapshots and restores only the explicitly saved version', () => {
    const working = readSceneSettings(initialSettings)
    working.composition = 'custom'
    working.timber!.areas = [{ id: 'area', face: 'east', floor: 'OG', from: 12, to: 73, bottom: 20, top: 90, material: 'plaster' }]
    working.west.roof = '#123456'; working.frameInside = '#abcdef'; working.interiorDoor = '#fedcba'; working.lights = { 'OG-hall': false }; working.hour = 21
    let library = savedSnapshot(emptyDesignLibrary(), '  Holz Nord  ', working, 'first')
    working.timber!.areas![0].to = 81
    expect(library.designs[0].settings.timber!.areas![0].to).toBe(73)
    library = savedSnapshot(library, 'Abend', working, 'second')
    const browsed = readSceneSettings(library.designs[0].settings)
    browsed.west.roof = '#000000'
    expect(startupScene(library).timber!.areas![0].to).toBe(81)
    expect(startupScene(library).west.roof).toBe('#123456')
    expect(startupScene(library).frameInside).toBe('#abcdef')
    expect(startupScene(library).interiorDoor).toBe('#fedcba')
    expect(startupScene(library).hour).toBe(21)
    expect(library.designs[0].name).toBe('Holz Nord')
    expect(parseDesignLibrary(JSON.stringify(library))).toEqual(library)
  })
  it('normalizes optional defaults and light key order for dirty detection', () => {
    expect(settingsSignature({ ...initialSettings, west: { ...initialSettings.west, windows: {} } })).toBe(settingsSignature(initialSettings))
    expect(readSceneSettings(initialSettings).timber?.areas).toBeUndefined()
    expect(readSceneSettings({ ...initialSettings, timber: { areas: [] } }).timber?.areas).toEqual([])
    expect(settingsSignature(initialSettings)).toBe(settingsSignature(readSceneSettings(initialSettings)))
    expect(settingsSignature({ ...initialSettings, lights: { north: true, south: false } })).toBe(settingsSignature({ ...initialSettings, lights: { south: false, north: true } }))
  })
  it('does not silently repair malformed or future imports', () => {
    const library = savedSnapshot(emptyDesignLibrary(), 'Test', initialSettings, 'one')
    const invalid = (mutate: (data: typeof library) => void) => { const data = structuredClone(library); mutate(data); expect(() => parseDesignLibrary(JSON.stringify(data))).toThrow() }
    expect(() => parseDesignLibrary('{broken')).toThrow()
    expect(() => parseDesignLibrary(JSON.stringify({ ...library, version: 999 }))).toThrow()
    invalid(data => { data.designs[0].settings.west.roof = 'url(javascript:bad)' })
    invalid(data => { data.designs[0].settings.hour = 40 })
    invalid(data => { data.designs[0].settings.woodTone = .5 })
    invalid(data => { data.lastSavedId = 'missing' })
    invalid(data => { data.designs.push(data.designs[0]) })
    invalid(data => { data.designs[0].settings.timber!.areas = [{ id: 'bad', face: 'east', floor: 'EG', material: 'wood', from: 80, to: 20, bottom: 0, top: 100 }] })
  })
  it('handles unavailable storage without destroying the stored data', () => {
    const library = savedSnapshot(emptyDesignLibrary(), 'Test', initialSettings)
    const storage = { getItem: () => '{corrupted', setItem: () => { throw new Error('quota') } }
    expect(readDesignStorage(storage).error).not.toBe('')
    expect(readDesignStorage(storage).library.designs).toEqual([])
    expect(() => writeDesignStorage(storage, library)).toThrow('quota')
    let stored = ''
    writeDesignStorage({ setItem(key, value) { expect(key).toBe(sceneDesignStorageKey); stored = value } }, library)
    expect(readDesignStorage({ getItem: () => stored }).library).toEqual(library)
  })
  it('preserves earlier designs during import and chooses a valid fallback after deletion', () => {
    const first = savedSnapshot(emptyDesignLibrary(), 'First', initialSettings, 'one')
    const second = savedSnapshot(first, 'Second', { ...initialSettings, hour: 20 }, 'two')
    const merged = mergeDesigns(second, first)
    expect(merged.designs).toHaveLength(3)
    expect(new Set(merged.designs.map(design => design.id)).size).toBe(3)
    expect(merged.lastSavedId).toBe('two')
    expect(deleteDesign(second, 'two').lastSavedId).toBe('one')
    expect(deleteDesign(first, 'one').lastSavedId).toBeNull()
    expect(startupScene(emptyDesignLibrary())).toEqual(readSceneSettings(initialSettings))
  })
})
it('defaults old saved designs to both drempel walls and preserves each choice independently', () => {
  const { dgDrempel, ...legacy } = initialSettings
  expect(readSceneSettings(legacy).dgDrempel).toEqual({ north: true, south: true })
  expect(readSceneSettings({ ...legacy, dgDrempel: { ...dgDrempel, north: false } }).dgDrempel)
    .toEqual({ north: false, south: true })
})


it('persists exposure independently and migrates older designs to automatic 0EV',()=>{
  const {exposureEV:_, ...old}=initialSettings
  expect(readSceneSettings(old).exposureEV).toBe(0)
  expect(settingsSignature(old)).toBe(settingsSignature({...old,exposureEV:0}))
  expect(readSceneSettings({...old,exposureEV:99}).exposureEV).toBe(1.5)
  const stored=savedSnapshot(emptyDesignLibrary(),'Belichtung',{...initialSettings,exposureEV:-1.2})
  expect(startupScene(parseDesignLibrary(JSON.stringify(stored))).exposureEV).toBe(-1.2)
  let value:string|null=null
  const store={getItem:(key:string)=>{expect(key).toBe(exposurePreferenceKey);return value},setItem:(key:string,next:string)=>{expect(key).toBe(exposurePreferenceKey);value=next}}
  expect(readExposurePreference(store,.7)).toBe(.7)
  writeExposurePreference(store,1.3);expect(readExposurePreference(store)).toBe(1.3)
  writeExposurePreference(store,-9);expect(readExposurePreference(store)).toBe(-1.5)
  value='broken';expect(readExposurePreference(store,.3)).toBe(.3)
  expect(readExposurePreference({getItem:()=>{throw new Error('disabled')}},.1)).toBe(.1)
})

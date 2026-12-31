import { describe, expect, it } from 'vitest'
import { initialSettings, finishes, woodTones } from './context'
import { applyFacadeStudy, facadeStudies, facadeStudyAppearance, facadeStudyId } from './facadeStudies'
import { readSceneSettings } from './sceneDesigns'
import { timberPieces } from './timberCladding'
import { makeFloor } from './model'

describe('optional reference facade studies', () => {
  it('only applies east-house finish keys; an absent or unknown link does not change anything', () => {
    expect(applyFacadeStudy(initialSettings, null)).toBe(initialSettings)
    expect(applyFacadeStudy(initialSettings, 'typo')).toBe(initialSettings)
    expect(facadeStudyId(initialSettings)).toBe('danish')
    const baseline = structuredClone(initialSettings)
    for (const study of facadeStudies) {
      const current = applyFacadeStudy(initialSettings, study.id)
      expect(facadeStudyId(current)).toBe(study.id)
      expect({ ...current, ...facadeStudyAppearance(initialSettings) }).toEqual(initialSettings)
      expect(current.west).toBe(initialSettings.west)
      expect(current.windows).toBe(initialSettings.windows)
      expect(current.entryCanopy).toBe(initialSettings.entryCanopy)
      expect(current.roof).toBe(study.id === 'rk-next' ? '#6f6356' : study.id === 'r6' ? '#75685e' : '#b66b52')
      for (const floor of ['EG', 'OG', 'DG'] as const) {
        expect(makeFloor(floor, 'east', current.windows)).toEqual(makeFloor(floor, 'east', baseline.windows))
      }
      expect(facadeStudyId(readSceneSettings(current))).toBe(study.id)
      expect(current.woodTone).toBeGreaterThanOrEqual(0)
      expect(current.woodTone).toBeLessThan(woodTones.length)
      for (const key of ['facade', 'roof', 'roofTrim', 'entryDoor', 'frame'] as const)
        expect(finishes[key].some(finish => finish.color === current[key]), study.id + '/' + key).toBe(true)
      if (current.timber?.areas) current.timber.areas[0].to = 23
      expect(initialSettings).toEqual(baseline)
    }
    expect(facadeStudies).toHaveLength(10)
    expect(new Set(facadeStudies.map(s => s.id)).size).toBe(10)
  })
  it('keeps selective south cladding / white gable and a separate, small entrance panel for Ljubljana', () => {
    const s = applyFacadeStudy(initialSettings, 'ljubljana')
    const pieces = timberPieces(['EG','OG','DG'], s.composition, s.woodProfile, false, 'east', s.timber?.windows, s.timber?.areas)
    expect(pieces.some(piece => piece.face === 'south')).toBe(true)
    expect(pieces.some(piece => piece.face === 'north')).toBe(false)
    expect(pieces.filter(piece=>piece.face==='east').every(piece=>piece.polygon.every(([along,height])=>along<2.5 && height<3.04))).toBe(true)
  })
  it('renders material coverage for every preset except intentionally plain plaster', () => {
    for (const study of facadeStudies) {
      const s = study.appearance
      const pieces = timberPieces(['EG','OG','DG'], s.composition, s.woodProfile, false, 'east', s.timber?.windows, s.timber?.areas)
      expect(pieces.length > 0, study.id).toBe(study.id !== 'abenberg')
    }
  })
})

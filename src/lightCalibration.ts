// Visually calibrated indoor diffuse aperture gain (not a lux prediction).
// Keep current room-local and compatible legacy fallback on the same daylight
// amplitude; never scale physical lamps, direct sun or exterior illumination.
export const INTERIOR_SKY_GAIN = .8

// Fixed visual exposure calibration, not metered illuminance. Bright summer
// daylight retains more material midtone separation; evening/night preserve
// the previous warm appearance. This is a global solar-elevation curve, never
// an auto-exposure based on camera, room, visible surfaces or blind position.
export const NIGHT_EXPOSURE = .98
export const DAY_EXPOSURE = .84
export const EXPOSURE_EV_MIN = -1.5
export const EXPOSURE_EV_MAX = 1.5
export const EXPOSURE_EV_STEP = .1
export function clampExposureEV(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0
  const rounded=Math.round(Math.max(EXPOSURE_EV_MIN,Math.min(EXPOSURE_EV_MAX,value))*10)/10
  return rounded || 0
}
// Rendering-only settings never invalidate physical models or lighting.
export function physicalSceneSettingsKey<T extends {exposureEV?: number} & object>(settings: T) {
  return JSON.stringify({...settings,exposureEV:undefined})
}
export function exposureOnlyChanged<P extends {exposureEV?: number} & object,N extends {exposureEV?: number} & object>(previous: P, next: N) {
  return clampExposureEV(previous.exposureEV)!==clampExposureEV(next.exposureEV)&&physicalSceneSettingsKey(previous)===physicalSceneSettingsKey(next)
}
export function realtimeExposureForSunAltitude(altitude: number,offsetEV:unknown=0) {
  const correction=2**clampExposureEV(offsetEV)
  if (!Number.isFinite(altitude)) return NIGHT_EXPOSURE*correction
  // Smoothstep from horizon to 30° solar altitude, including smooth slope
  // at both ends. Exposure is continuous as time and season sliders move.
  const t = Math.max(0, Math.min(1, Math.sin(altitude) / .5))
  return (NIGHT_EXPOSURE + (DAY_EXPOSURE - NIGHT_EXPOSURE) * (t * t * (3 - 2 * t)))*correction
}

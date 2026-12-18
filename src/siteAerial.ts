import { surveyToSite } from './siteSurvey'
import type { SitePoint } from './existingSiteData'

// WMS BY DOP20, EPSG:25832. Bounds are image edges (not pixel centres).
export const aerialBounds = { west: 648352, south: 5495084, east: 648403, north: 5495135 } as const
export const aerialUrl = new URL('./assets/buckenhof-dop20-20250613.jpg', import.meta.url).href
export type AerialStatus = 'idle' | 'loading' | 'ready' | 'error'

// The DOP20 uses the same metric UTM registration as the parcel geometry.
export const utmToSite: (easting: number, northing: number) => SitePoint = surveyToSite

export function aerialPlacement() {
  const {west,south,east,north} = aerialBounds
  const [x,z] = utmToSite(west,north)
  const [ux,uz] = utmToSite(east,north)
  const [vx,vz] = utmToSite(west,south)
  return [ux-x,uz-z,vx-x,vz-z,x,z] as const
}

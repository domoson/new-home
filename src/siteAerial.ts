import type { SitePoint } from './existingSiteData'

// WMS BY DOP20, EPSG:25832. Bounds are image edges (not pixel centres).
export const aerialBounds = { west: 648352, south: 5495084, east: 648403, north: 5495135 } as const
export const aerialUrl = new URL('./assets/buckenhof-dop20-20250613.jpg', import.meta.url).href
export type AerialStatus = 'idle' | 'loading' | 'ready' | 'error'

// Same least-squares registration as the imported LoD2 buildings and crowns.
// Four ALKIS parcel landmarks fit the reconstructed app parcel to ~0.1 m
// residual at the control points; this is not a site accuracy guarantee.
export function utmToSite(easting: number, northing: number): SitePoint {
  const u = (easting - 648350) * 20
  const v = (5495135 - northing) * 20
  return [.0493401807*u - .00748712479*v - 22.7325210,
    .00811706378*u + .0490732197*v - 23.6822103]
}

export function aerialPlacement() {
  const {west,south,east,north} = aerialBounds
  const [x,z] = utmToSite(west,north)
  const [ux,uz] = utmToSite(east,north)
  const [vx,vz] = utmToSite(west,south)
  return [ux-x,uz-z,vx-x,vz-z,x,z] as const
}

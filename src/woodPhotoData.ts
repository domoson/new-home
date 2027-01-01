// Bundled offline CC0 texture scans. Split text-encoded JPEGs keep repository
// and transport portable; this entire module is lazily loaded in 3D mode.
export const woodPhotoParts = import.meta.glob('./assets/wood-photo/*.b64', { eager: true, query: '?raw', import: 'default' }) as Record<string,string>
export const woodPhotoNames = ['oak-floor-color','oak-floor-normal','oak-floor-rough','oak-solid-color','spruce-lining-color','spruce-beam-color'] as const
export type WoodPhotoName = typeof woodPhotoNames[number]
export function encodedWoodPhoto(name:WoodPhotoName) {
  return Object.entries(woodPhotoParts).filter(([path])=>path.includes('/'+name+'-')).sort(([a],[b])=>a.localeCompare(b)).map(([,part])=>part.trim()).join('')
}

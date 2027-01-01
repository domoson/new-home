import * as THREE from 'three'
import type { SceneSettings } from './context'

type RGB = readonly [number, number, number]
const mix = (a: RGB, b: RGB, t: number): RGB => a.map((v, i) => v + (b[i] - v) * t) as unknown as RGB
const smooth = (lo: number, hi: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - lo) / (hi - lo)))
  return t * t * (3 - 2 * t)
}
const paper: RGB = [230, 219, 201], cream: RGB = [238, 230, 215]
const dune: RGB = [188, 175, 151], sage: RGB = [155, 163, 141]
const clay: RGB = [180, 130, 105], sand: RGB = [202, 180, 149], olive: RGB = [112, 121, 106]
const sun: RGB = [191, 145, 105]
let sharedPixels: Uint8Array | undefined

// Original landscape: gently cut-paper-like coastal contours, soft sand,
// faded sage and a quiet ochre sun. A restrained warm ivory mat frames it.
// Procedural pixels make the artwork deterministic and available without I/O.
export function createFrameArtwork() {
  const width = 768, height = 432, ratio = width * .868 / (height * .79)
  const pixels = sharedPixels ?? new Uint8Array(width * height * 4)
  const edge = 1.5 / height
  let seed = 53924
  const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296 }
  if (!sharedPixels) for (let j = 0; j < height; j++) for (let i = 0; i < width; i++) {
    // DataTexture starts at the lower-left; composition y starts at the top.
    const u = (i + .5) / width, v = 1 - (j + .5) / height
    const px = (u - .066) / .868, py = (v - .105) / .79
    let color = paper
    if (px >= 0 && px <= 1 && py >= 0 && py <= 1) {
      color = cream
      const sunDist = Math.hypot((px - .665) * ratio, py - .275)
      color = mix(color, sun, 1 - smooth(.106 - edge, .106 + edge, sunDist))
      const far = .515 + .082 * Math.cos(px * Math.PI * 1.52) - .047 * Math.sin(px * Math.PI * 3.08)
      const mid = .65 - .097 * Math.exp(-Math.pow((px - .23) / .26, 2)) + .044 * Math.sin(px * Math.PI * 1.6)
      const fore = .745 - .114 * Math.exp(-Math.pow((px - .80) / .32, 2)) + .031 * Math.cos(px * Math.PI * 2.4)
      const low = .885 - .032 * Math.cos(px * Math.PI * 2.2)
      const corner = .97 - .18 * Math.exp(-Math.pow((px - .99) / .26, 2))
      for (const [h, tone] of [[far, dune], [mid, sage], [fore, clay], [low, sand], [corner, olive]] as const) {
        color = mix(color, tone, smooth(h - edge, h + edge, py))
      }
    }
    const grain = (random() - .5) * 4.2 + .75 * Math.sin(i * .83 + j * 1.13) + .4 * Math.cos(i * .19 + j * .44)
    const n = (j * width + i) * 4
    for (let k = 0; k < 3; k++) pixels[n + k] = Math.round(Math.max(0, Math.min(255, color[k] + grain)))
    pixels[n + 3] = 255
  }
  sharedPixels = pixels
  const texture = new THREE.DataTexture(pixels, width, height, THREE.RGBAFormat)
  texture.name = 'The Frame · Dünen, Originalkunst'
  texture.colorSpace = THREE.SRGBColorSpace
  texture.magFilter = THREE.LinearFilter; texture.minFilter = THREE.LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.needsUpdate = true
  return texture
}

export const frameArtEnabled = (settings: Pick<SceneSettings, 'tvArt'>, key: string) => settings.tvArt?.[key] ?? true

function switchKey(object: THREE.Object3D) {
  let id: string | undefined, side = 'east'
  for (let o: THREE.Object3D | null = object; o; o = o.parent) {
    if (typeof o.userData.frameTV === 'string') id = o.userData.frameTV
    if (o.name === 'house-west') side = 'west'
  }
  return id === undefined ? undefined : `${side}:${id}`
}

export function visibleFrameTV(hits: THREE.Intersection[]) {
  // Select only the nearest visible physical object, never through an
  // occluding wall, and ignore invisible interaction-only hit volumes.
  const first = hits.find(({object}) => {
    for (let o: THREE.Object3D | null = object; o; o = o.parent) if (!o.visible) return false
    if (object instanceof THREE.Mesh) {
      const materials = Array.isArray(object.material) ? object.material : [object.material]
      if (!materials.some(m => m.visible && m.colorWrite && (!m.transparent || m.opacity > 0))) return false
    }
    return true
  })
  return first && switchKey(first.object)
}

// The display has a constant dark diffuse albedo; only the panel's own
// emission changes. It is not a lamp and never participates as a GI source.
// Modest auto-brightness keeps artwork plausible even in a dim room at night.
export function applyFrameArt(root: THREE.Object3D, settings: Pick<SceneSettings, 'tvArt'>, exteriorDaylight: number) {
  root.traverse(object => {
    if (!(object instanceof THREE.Mesh) || object.userData.frameArtPanel !== true) return
    const key = switchKey(object)
    if (!key) return
    const screen = Array.isArray(object.material) ? object.material[5] : object.material
    if (!(screen instanceof THREE.MeshStandardMaterial)) return
    screen.emissiveIntensity = frameArtEnabled(settings, key) ? THREE.MathUtils.lerp(.27, .88, THREE.MathUtils.clamp(exteriorDaylight, 0, 1)) : 0
  })
}

import * as THREE from 'three'
import type { Furniture } from './model'
import { createFrameArtwork } from './frameArt'

// Samsung LS03F 55” (2025), without feet: 1237.9 × 708.8 × 24.9 mm.
// https://www.samsung.com/de/lifestyle-tvs/the-frame/ls03f-55-inch-black-gq55ls03fauxzg/
export const samsungFrameChassis = { width: 1.2379, height: .7088, depth: .0249 } as const
// Modern white bezel outer rail lengths, VG-SCFA55WTBXC. Front lip and
// wall mounting clearance are visual allowances, not installation specs.
// https://www.samsung.com/at/tv-accessories/customizable-frame-vg-scfa-vg-scfa55wtbxc/
export const samsungFrameSize = { width: 1.2411, height: .7142, depth: samsungFrameChassis.depth } as const
export const samsungFrameLabel = 'Samsung The Frame · 55″ (2025)'
export const samsungFrameDescription = '1241,1 × 714,2 mm mit weißem Rahmen · 24,9 mm Gehäusetiefe ohne Fuß'
export const isSamsungFrame = (item: Furniture) => item.tvModel === 'samsung-frame-55-2025'

export function buildSamsungFrame(item: Furniture, bottom: number, materials: THREE.Material[]) {
  const { width: w, height: h, depth: d } = samsungFrameSize
  const root = new THREE.Group()
  root.name = 'Samsung-The-Frame-55-2025'
  root.userData.frameTV = item.id
  if (item.angle === Math.PI / 2) {
    root.position.set(item.x + d, bottom, item.z + w / 2); root.rotation.y = Math.PI / 2
  } else root.position.set(item.x + w / 2, bottom, item.z + d)
  const material = (name: string, color: string, roughness: number) => {
    const m = new THREE.MeshStandardMaterial({name, color, roughness})
    materials.push(m)
    return m
  }
  const body = material('The Frame · Graphitgehäuse', '#202120', .76)
  const glass = material('The Frame · matter, ausgeschalteter Bildschirm', '#111315', .63)
  const image = createFrameArtwork()
  const art = new THREE.MeshStandardMaterial({
    name: 'The Frame · matte Kunstansicht', color: '#111315', roughness: .88,
    emissive: '#ffffff', emissiveMap: image, emissiveIntensity: .88,
  })
  materials.push(art)
  art.addEventListener('dispose', () => image.dispose())
  const bezel = material('The Frame · Dekorrahmen Modern Weiß', '#f0efea', .66)
  const mesh = (geometry: THREE.BufferGeometry, finish: THREE.Material | THREE.Material[], name: string) => {
    const m = new THREE.Mesh(geometry, finish)
    m.name = name
    m.castShadow = true
    m.receiveShadow = true
    m.userData.furniture = item.id
    root.add(m)
    return m
  }
  const b = samsungFrameChassis
  const chassis = mesh(new THREE.BoxGeometry(b.width, b.height, .0225), body, 'The Frame Gehäuse')
  chassis.position.set(0, h / 2, -.0225 / 2)
  const f = .013, l = -w / 2, r = w / 2
  // Four mitred rails, covering the factory trim but not the active panel.
  const rails: [number, number][][] = [
    [[l, 0], [r, 0], [r - f, f], [l + f, f]],
    [[r, 0], [r, h], [r - f, h - f], [r - f, f]],
    [[r, h], [l, h], [l + f, h - f], [r - f, h - f]],
    [[l, h], [l, 0], [l + f, f], [l + f, h - f]],
  ]
  rails.forEach((points, index) => {
    const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)))
    const rail = mesh(new THREE.ExtrudeGeometry(shape, { steps: 1, depth: .018, bevelEnabled: false }), bezel, 'The Frame Gehrungsleiste ' + index)
    rail.position.z = -d
  })
  const panel = mesh(new THREE.BoxGeometry(w - 2 * f, h - 2 * f, .001), [glass, glass, glass, glass, glass, art], 'The Frame Bildschirm')
  panel.position.set(0, h / 2, -d + .0013)
  panel.userData.frameArtPanel = true
  return root
}

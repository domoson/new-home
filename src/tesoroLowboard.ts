import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import type { Furniture } from './model'

// Grüne Erde, Tesoro in solid oiled oak, article 12161. The dimensioned
// drawing gives 178.6 cm (rounded to 178 cm in the product title).
// https://www.grueneerde.com/de-at/p/lowboard-tesoro-mit-6-laden-b-178-x-t-45-x-h-59-cm/ge-p-12161
export const tesoroSize = { width: 1.786, depth: .45, height: .59 } as const
export const tesoroLegHeight = .15
export const tesoroClearance = .105
export const tesoroCenterX = 1.655
export const tesoroLabel = 'Grüne Erde · Lowboard Tesoro'
export const tesoroDescription = '178,6 × 45 × 59 cm (B × T × H) · Eiche Vollholz, naturgeölt · 6 Schubladen'
export const isTesoroLowboard = (item: Furniture) => item.cabinetModel === 'tesoro-6-oak'

function oakGrain() {
  const width = 512, height = 128
  const pixels = new Uint8Array(width * height * 4)
  for (let j = 0; j < height; j++) for (let i = 0; i < width; i++) {
    const x = i / width, y = j / height
    const warp = y + .021 * Math.sin(x * 8 + y * 7) + .008 * Math.cos(x * 17 - y * 10)
    const rings = Math.sin(warp * 135 + Math.sin(warp * 43)) * 3.2 + Math.sin(warp * 354) * 1.6
    const pore = Math.pow(Math.max(0, Math.sin(warp * 791 + Math.sin(x * 22 + y * 11))), 5) * -4
    const tone = rings + pore + Math.cos(y * 22 + x * 2) * 4 + Math.sin(x * 23 + y * 31) * 1.1
    const k = (j * width + i) * 4
    pixels.set([182 + tone, 140 + tone, 95 + tone * .87, 255], k)
  }
  const map = new THREE.DataTexture(pixels, width, height)
  map.colorSpace = THREE.SRGBColorSpace
  map.magFilter = THREE.LinearFilter; map.minFilter = THREE.LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.needsUpdate = true
  return map
}

export function buildTesoroLowboard(item: Furniture, y: number, materials: THREE.Material[], textures: THREE.Texture[]) {
  const { width: w, depth: d, height: h } = tesoroSize
  const root = new THREE.Group()
  root.name = 'Tesoro-Lowboard-Eiche'
  if (item.angle === Math.PI / 2) {
    root.position.set(item.x, y, item.z + w / 2); root.rotation.y = Math.PI / 2
  } else root.position.set(item.x + w / 2, y, item.z)
  const texture = oakGrain(); textures.push(texture)
  const mat = (name: string, color: string, map?: THREE.Texture) => {
    const m = new THREE.MeshStandardMaterial({name, color, map: map ?? null, roughness: .66})
    materials.push(m)
    return m
  }
  const top = mat('Tesoro · Vollholz Eiche naturgeölt', '#fffaf1', texture)
  const frame = mat('Tesoro · Holzkorpus Eiche', '#f4e3cd', texture)
  const endgrain = mat('Tesoro · sichtbare Fingerzinken', '#ad8155')
  const reveal = mat('Tesoro · Schattenfugen / Griffmulden', '#382a1e')
  const drawer = ['#fff8ed','#f6e8d6','#fff9ed','#f8edde','#fff7e9','#f7e9d8'].map((color, i) => mat('Tesoro · Eichenfront ' + i, color, texture))

  const add = (name: string, geometry: THREE.BufferGeometry, finish: THREE.Material, x: number, y: number, z: number) => {
    const mesh = new THREE.Mesh(geometry, finish)
    mesh.position.set(x, y, z)
    mesh.name = name; mesh.userData.furniture = item.id
    mesh.castShadow = true; mesh.receiveShadow = true
    root.add(mesh)
    return mesh
  }
  const box = (name: string, x: number, y0: number, z0: number, w: number, h: number, d: number, finish: THREE.Material, edge = 0) => {
    const geometry = edge ? new RoundedBoxGeometry(w, h, d, 2, edge) : new THREE.BoxGeometry(w, h, d)
    return add(name, geometry, finish, x, y0 + h / 2, z0 + d / 2)
  }

  const side = .024, lid = .023, base = .022
  box('Tesoro Deckplatte', 0, h - lid, 0, w, lid, d, top, .007)
  box('Tesoro Bodenplatte', 0, tesoroLegHeight, 0, w, base, d, frame, .007)
  for (const sign of [-1, 1]) {
    const x = sign * (w - side) / 2
    box('Tesoro Seitenwange', x, tesoroLegHeight + base, 0, side, h - lid - tesoroLegHeight - base, d, frame, .006)
    // Thin end-grain inserts read as the exposed finger joints in the photo.
    for (let tooth = 0; tooth < 7; tooth++) {
      box('Tesoro Fingerzinken', sign * (w / 2 - .013), h - .0006,
        .014 + tooth * .061, .016, .0006, .024, endgrain)
    }
  }
  box('Tesoro Rückwand', 0, tesoroLegHeight + base, d - .015, w - 2 * side, h - lid - tesoroLegHeight - base, .015, frame)
  box('Tesoro vertiefte Frontfugen', 0, tesoroLegHeight + base, .018, w - 2 * side, h - lid - tesoroLegHeight - base, .012, reveal)

  const verticalGap = .010, horizontalGrip = .013, frontPad = .005
  const usableWidth = w - 2 * side - 2 * frontPad
  const drawerWidth = (usableWidth - 2 * verticalGap) / 3
  const drawerHeight = (h - lid - tesoroLegHeight - base - 2 * frontPad - horizontalGrip) / 2
  for (let row = 0; row < 2; row++) for (let col = 0; col < 3; col++) {
    const center = -usableWidth / 2 + drawerWidth / 2 + col * (drawerWidth + verticalGap)
    const bottom = tesoroLegHeight + base + frontPad + row * (drawerHeight + horizontalGrip)
    const z = .004
    box('Tesoro Schubladenfront ' + (row * 3 + col + 1), center, bottom, z, drawerWidth, drawerHeight, .021, drawer[row * 3 + col], .003)
    // A recessed wooden lip under the upper edge, not an external handle.
    box('Tesoro verdeckte Griffmulde', center, bottom + drawerHeight - .009, .021, drawerWidth - .09, .009, .005, reveal, .001)
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const leg = new THREE.BoxGeometry(.030, tesoroLegHeight, .034)
    const p = leg.attributes.position
    for (let i = 0; i < p.count; i++) {
      const t = (p.getY(i) + tesoroLegHeight / 2) / tesoroLegHeight
      const taper = .76 + .24 * t
      p.setX(i, p.getX(i) * taper)
      p.setZ(i, p.getZ(i) * taper + sz * (1 - t) * .028)
    }
    leg.computeVertexNormals()
    add('Tesoro ausgestellter Eichenfuß', leg, frame, sx * .677, tesoroLegHeight / 2, d / 2 + sz * .143)
  }
  for (const sz of [-1, 1]) box('Tesoro Fußzarge', 0, tesoroClearance, d / 2 + sz * .143 - .014, 1.354, .045, .028, frame, .002)
  return root
}

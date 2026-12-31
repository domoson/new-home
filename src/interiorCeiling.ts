import * as THREE from 'three'
import { elevations, floorSlabs, house, rect, slabThickness } from './model'
import type { FloorId, Rect } from './model'

export const ceilingFinishes = [
  { id: 'plaster', label: 'Glatt verputzt', beam: '#f5f2eb', bay: '#f5f2eb' },
  { id: 'beams', label: 'Holz natur · Balken und Felder', beam: '#b89263', bay: '#d8b789' },
  { id: 'beams-whitewashed', label: 'Holz weiß lasiert · Maserung sichtbar', beam: '#e8d8c3', bay: '#f0e2d0' },
  { id: 'beams-white', label: 'Holz deckend weiß · ohne Maserung', beam: '#f7f6f2', bay: '#fbfaf7' },
] as const
// Retain the original "beams" ID: previously saved timber designs open in natural timber.
export type CeilingFinish = typeof ceilingFinishes[number]['id']
type TimberFinish = Exclude<CeilingFinish, 'plaster'>
export const isTimberCeiling = (finish: CeilingFinish): finish is TimberFinish => finish !== 'plaster'
// A missing OG override is the legacy shared setting. DG and KG remain as built.
export const ceilingForFloor = (floor: FloorId, ground: CeilingFinish, upper: CeilingFinish = ground): CeilingFinish => floor === 'EG' ? ground : floor === 'OG' ? upper : 'plaster'
export const exposedBeam = { width: .12, plasterBuildUp: .04, height: .25, pitch: .63, chamfer: .0035 } as const
export type CeilingBeam = Rect & { row: number; top: number; bottom: number; floor: 'EG' | 'OG' }

export function timberCeilingLevels(floor: FloorId) {
  if (floor !== 'EG' && floor !== 'OG') return undefined
  const upper: 'OG' | 'DG' = floor === 'EG' ? 'OG' : 'DG'
  const plaster = elevations[upper] - slabThickness(upper)
  const beamBottom = plaster + exposedBeam.plasterBuildUp
  return { plaster, beamBottom, bay: beamBottom + exposedBeam.height, upper }
}

export function clipCeilingRect(a: Rect, b: Rect): Rect[] {
  const x = Math.max(a.x, b.x), z = Math.max(a.z, b.z)
  const width = Math.min(a.x + a.width, b.x + b.width) - x
  const depth = Math.min(a.z + a.depth, b.z + b.depth) - z
  return width > 1e-6 && depth > 1e-6 ? [rect(x, z, width, depth)] : []
}

export function ceilingPerimeter(slab: Rect) {
  return [
    rect(0, 0, house.width, house.north),
    rect(0, house.south, house.width, house.depth - house.south),
    rect(0, house.north, house.west, house.south - house.north),
    rect(house.east, house.north, house.width - house.east, house.south - house.north),
  ].flatMap(edge => clipCeilingRect(edge, slab))
}

// Close the vertical slab reveal at the actual stairwell edge. The upper
// floor is tiled with rectangular solids, so shared edges must not get a trim.
// Each return is entirely on the slab side of the opening.
export function stairCeilingReturns(upper: 'OG' | 'DG'): Rect[] {
  const slabs = floorSlabs(upper)
  const snap = (n: number) => Math.round(n * 1e6) / 1e6
  const cuts = (axis: 'x' | 'z', size: 'width' | 'depth') =>
    [...new Set(slabs.flatMap(slab => [snap(slab[axis]), snap(slab[axis] + slab[size])]))].sort((a, b) => a - b)
  const xs = cuts('x', 'width'), zs = cuts('z', 'depth')
  const inside = (x: number, z: number) => slabs.some(slab =>
    x > slab.x && x < slab.x + slab.width && z > slab.z && z < slab.z + slab.depth)
  const thickness = .012, epsilon = .00001
  const returns: Rect[] = []
  for (const x of xs.slice(1, -1)) for (let i = 1; i < zs.length; i++) {
    const start = zs[i - 1], end = zs[i], mid = (start + end) / 2
    const left = inside(x - epsilon, mid), right = inside(x + epsilon, mid)
    if (left !== right) returns.push(rect(left ? x - thickness : x, start, thickness, end - start))
  }
  for (const z of zs.slice(1, -1)) for (let i = 1; i < xs.length; i++) {
    const start = xs[i - 1], end = xs[i], mid = (start + end) / 2
    const north = inside(mid, z - epsilon), south = inside(mid, z + epsilon)
    if (north !== south) returns.push(rect(start, north ? z - thickness : z, end - start, thickness))
  }
  return returns
}

// Beams occupy the original floor assembly, above the removable lining.
// Clip every row to the upper floor so nothing crosses the stair opening.
export function ceilingBeams(floor: FloorId): CeilingBeam[] {
  if (floor !== 'EG' && floor !== 'OG') return []
  const { upper, beamBottom, bay } = timberCeilingLevels(floor)!
  const slabs = floorSlabs(upper)
  const interiorDepth = house.south - house.north
  const rows = Math.round(interiorDepth / exposedBeam.pitch)
  const spacing = interiorDepth / rows
  return Array.from({ length: rows }, (_, row) => {
    const center = house.north + (row + .5) * spacing
    const north = center - exposedBeam.width / 2, south = center + exposedBeam.width / 2
    return slabs.flatMap(slab => {
      const left = Math.max(slab.x, house.west), right = Math.min(slab.x + slab.width, house.east)
      const upperEdge = Math.max(north, slab.z), lowerEdge = Math.min(south, slab.z + slab.depth)
      return right - left > .02 && lowerEdge - upperEdge > .002
        ? [{ x: left, z: upperEdge, width: right - left, depth: lowerEdge - upperEdge, row, floor, top: bay, bottom: beamBottom }]
        : []
    })
  }).flat()
}

// Use the lowest mount if a fitting overlaps a joist; otherwise mount it
// directly to the recessed ceiling. Off-slab fittings must not float upward.
export function exposedMountRise(floor: FloorId, beams: readonly CeilingBeam[], x: number, z: number, halfWidth: number, halfDepth: number) {
  const levels = timberCeilingLevels(floor)
  if (!levels || !floorSlabs(levels.upper).some(slab => x >= slab.x && x <= slab.x + slab.width && z >= slab.z && z <= slab.z + slab.depth)) return 0
  const hitsBeam = beams.some(beam => x + halfWidth >= beam.x && x - halfWidth <= beam.x + beam.width
    && z + halfDepth >= beam.z && z - halfDepth <= beam.z + beam.depth)
  return (hitsBeam ? levels.beamBottom : levels.bay) - levels.plaster
}

function beamTexture(): THREE.CanvasTexture {
  const size = 768, canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const context = canvas.getContext('2d')!
  let seed = 14427
  const random = () => { seed = seed * 16807 % 2147483647; return seed / 2147483647 }
  context.fillStyle = '#d9bb8f'; context.fillRect(0, 0, size, size)
  // Subdued, continuous fibre detail: no board joints on a single timber beam.
  for (let index = 0; index < 630; index++) {
    const y = random() * size, wave = random() * Math.PI * 2, amplitude = 1 + random() * 5
    context.strokeStyle = random() > .29 ? `rgba(97,54,30,${.03 + random() * .085})` : `rgba(255,242,207,${.05 + random() * .15})`
    context.lineWidth = .3 + random() * 1.15
    context.beginPath()
    for (let x = 0; x <= size; x += 16) {
      const z = y + Math.sin(x / size * Math.PI * 2 + wave) * amplitude
      if (x === 0) context.moveTo(x, z); else context.lineTo(x, z)
    }
    context.stroke()
  }
  for (let knot = 0; knot < 14; knot++) {
    const x = 65 + random() * 630, y = 18 + random() * 730
    const rx = 2.3 + random() * 3.6, ry = 1.3 + random() * 2.5
    for (let ring = 6; ring > 0; ring--) {
      context.strokeStyle = `rgba(107,67,36,${.025 + (7 - ring) * .023})`
      context.lineWidth = .65 + random() * .4
      context.beginPath(); context.ellipse(x, y, rx * (ring + .1), ry * (ring + .4), -.13, 0, Math.PI * 2); context.stroke()
    }
    context.fillStyle = 'rgba(86,55,31,.31)'
    context.beginPath(); context.ellipse(x, y, rx, ry, -.13, 0, Math.PI * 2); context.fill()
  }
  return ceilingTexture(canvas)
}

function beamGeometry(beam: CeilingBeam): THREE.BufferGeometry {
  const { depth, width, row } = beam
  const height = exposedBeam.height, c = Math.min(exposedBeam.chamfer, depth / 5)
  // Octagonal cross-section with lightly eased lower edges; dimensions remain exact.
  const profile = new THREE.Shape()
  const corners = [[c, 0], [depth - c, 0], [depth, c], [depth, height - c], [depth - c, height], [c, height], [0, height - c], [0, c]]
  corners.forEach(([z, y], i) => { if (!i) profile.moveTo(-z, y); else profile.lineTo(-z, y) })
  profile.closePath()
  const geometry = new THREE.ExtrudeGeometry(profile, { depth: width, bevelEnabled: false, steps: 1, curveSegments: 1 })
  geometry.rotateY(Math.PI / 2)
  const positions = geometry.getAttribute('position'), normals = geometry.getAttribute('normal'), uv = geometry.getAttribute('uv')
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i), y = positions.getY(i), z = positions.getZ(i)
    const end = Math.abs(normals.getX(i)) > .7
    uv.setXY(i, (end ? z / .65 : x / 3.12) + row * .183,
      ((Math.abs(normals.getY(i)) > .7 || end) ? z : y) / .64 + row * .267 + (end ? y / .37 : 0))
  }
  geometry.clearGroups()
  return geometry
}

function washableGrain(source: THREE.CanvasTexture): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = source.image.width; canvas.height = source.image.height
  const context = canvas.getContext('2d')!
  context.drawImage(source.image, 0, 0)
  context.fillStyle = 'rgba(255,251,244,.68)'
  context.fillRect(0, 0, canvas.width, canvas.height)
  return ceilingTexture(canvas)
}

function ceilingTexture(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvas)
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

function liningTexture(grain: THREE.CanvasTexture | null): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 768; canvas.height = 512
  const context = canvas.getContext('2d')!
  const rows = 4, height = canvas.height / rows
  for (let row = 0; row < rows; row++) {
    const y = row * height
    if (grain) {
      // Adjacent boards use different strips of the long-grain texture.
      context.drawImage(grain.image, 0, 52 + row * 159, grain.image.width, 138, 0, y, canvas.width, height)
      context.fillStyle = row % 2 ? 'rgba(91,61,36,.038)' : 'rgba(255,252,238,.057)'
    } else {
      context.fillStyle = row % 2 ? '#f5f3ed' : '#f7f5ef'
    }
    context.fillRect(0, y, canvas.width, height)
    // Paint obscures grain, not the joinery between individual boards.
    context.fillStyle = grain ? 'rgba(88,65,41,.19)' : 'rgba(119,109,91,.12)'
    context.fillRect(0, y, canvas.width, 1)
    context.fillStyle = 'rgba(255,255,255,.19)'
    context.fillRect(0, y + 1, canvas.width, 1)
  }
  return ceilingTexture(canvas)
}

export function createInteriorCeiling(floors: FloorId[], materials: THREE.Material[], textures: THREE.Texture[]) {
  const group = new THREE.Group()
  group.name = 'east-exposed-timber-ceilings'
  group.visible = false
  const beams = floors.flatMap(ceilingBeams)
  const choices = beams.length ? (() => {
    const natural = beamTexture(), washed = washableGrain(natural)
    const liningNatural = liningTexture(natural), liningWashed = liningTexture(washed), liningWhite = liningTexture(null)
    textures.push(natural, washed, liningNatural, liningWashed, liningWhite)
    const material = (color: string, map: THREE.CanvasTexture | null, roughness: number, bumpScale: number) => {
      const owned = new THREE.MeshStandardMaterial({ color, map, roughness, bumpMap: map, bumpScale })
      materials.push(owned)
      return owned
    }
    return {
      beams: { joist: material('#f4e3cd', natural, .64, .0018), bay: material('#fff2dc', liningNatural, .72, .0011) },
      'beams-whitewashed': { joist: material('#f8f6f0', washed, .68, .0013), bay: material('#fffdf7', liningWashed, .75, .0008) },
      'beams-white': { joist: material('#f6f4ee', null, .68, 0), bay: material('#ffffff', liningWhite, .73, .00055) },
    } satisfies Record<TimberFinish, { joist: THREE.MeshStandardMaterial; bay: THREE.MeshStandardMaterial }>
  })() : undefined
  const joists: THREE.Mesh[] = [], bays: THREE.Mesh[] = []
  if (choices) {
    for (const beam of beams) {
      const mesh = new THREE.Mesh(beamGeometry(beam), choices.beams.joist)
      mesh.name = `${beam.floor}-exposed-joist-${beam.row}`
      mesh.userData.ceilingFloor = beam.floor
      mesh.position.set(beam.x, beam.bottom, beam.z)
      mesh.castShadow = mesh.receiveShadow = true
      mesh.layers.disable(0)
      group.add(mesh)
      joists.push(mesh)
    }
  }
  return {
    group,
    addBay(floor: FloorId, bounds: Rect, underside: number) {
      if (!choices) return
      const geometry = new THREE.PlaneGeometry(bounds.width, bounds.depth)
      geometry.rotateX(Math.PI / 2)
      const position = geometry.getAttribute('position'), uv = geometry.getAttribute('uv')
      const x = bounds.x + bounds.width / 2, z = bounds.z + bounds.depth / 2
      // World-anchored grain and board joints stay aligned at slab clip boundaries.
      for (let i = 0; i < uv.count; i++) uv.setXY(i, (x + position.getX(i)) / 3.12, (z + position.getZ(i)) / .60)
      const mesh = new THREE.Mesh(geometry, choices.beams.bay)
      mesh.name = `${floor}-exposed-bay-lining`
      mesh.userData.ceilingFloor = floor
      mesh.position.set(x, underside, z)
      mesh.receiveShadow = true
      mesh.userData.mirrorOccluder = true
      mesh.layers.disable(0)
      group.add(mesh)
      bays.push(mesh)
    },
    set(ground: CeilingFinish, upper: CeilingFinish = ground) {
      group.visible = isTimberCeiling(ground) || isTimberCeiling(upper)
      if (choices) {
        for (const mesh of joists) {
          const finish=ceilingForFloor(mesh.userData.ceilingFloor,ground,upper)
          if (isTimberCeiling(finish)) mesh.material=choices[finish].joist
        }
        for (const mesh of bays) {
          const finish=ceilingForFloor(mesh.userData.ceilingFloor,ground,upper)
          if (isTimberCeiling(finish)) mesh.material=choices[finish].bay
        }
      }
      for (const mesh of group.children) {
        mesh.visible=isTimberCeiling(ceilingForFloor(mesh.userData.ceilingFloor,ground,upper))
        mesh.visible ? mesh.layers.enable(0) : mesh.layers.disable(0)
      }
    },
  }
}

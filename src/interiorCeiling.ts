import * as THREE from 'three'
import { elevations, floorSlabs, house, rect, slabThickness } from './model'
import type { FloorId, Rect } from './model'

export type CeilingFinish = 'plaster' | 'beams'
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
  const texture = new THREE.CanvasTexture(canvas)
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  return texture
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

export function createInteriorCeiling(floors: FloorId[], materials: THREE.Material[], textures: THREE.Texture[]) {
  const group = new THREE.Group()
  group.name = 'east-exposed-timber-ceilings'
  group.visible = false
  const beams = floors.flatMap(ceilingBeams)
  if (beams.length) {
    const map = beamTexture()
    textures.push(map)
    const material = new THREE.MeshStandardMaterial({ color: '#f4e3cd', map, roughness: .64, bumpMap: map, bumpScale: .0018 })
    materials.push(material)
    for (const beam of beams) {
      const mesh = new THREE.Mesh(beamGeometry(beam), material)
      mesh.name = `${beam.floor}-exposed-joist-${beam.row}`
      mesh.position.set(beam.x, beam.bottom, beam.z)
      mesh.castShadow = mesh.receiveShadow = true
      mesh.layers.disable(0)
      group.add(mesh)
    }
  }
  return { group, set(finish: CeilingFinish) {
    group.visible = finish === 'beams'
    for (const mesh of group.children) group.visible ? mesh.layers.enable(0) : mesh.layers.disable(0)
  } }
}

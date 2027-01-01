import * as THREE from 'three'
import { woodPhoto, woodPhotoTexture } from './woodPhotos'
import { wallSolids } from './model'
import { disjointRectangles } from './geometry'
import type { Floor, Rect, Wall } from './model'

export const oakPlankWidth = .195
const oakSpan = { x: oakPlankWidth * 16, z: 6.4 }
const stoneSpan = { x: 1.8, z: 1.2 }

type Pixels = { width: number; height: number; color: Uint8Array; normal: Uint8Array; roughness: Uint8Array }
type Surface = { material: THREE.MeshStandardMaterial; span: typeof oakSpan }
type Plank = { length: number; tone: number; grain: number; sweep: number; cut: number; pith: number; apex: number; knotX: number; knotY: number; knotSize: number; rays: number[] }

const fract = (x: number) => x - Math.floor(x)
const mix = (a: number, b: number, f: number) => a + (b - a) * f
const smooth = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
const rng = (seed: number) => () => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
  return seed / 4294967296
}

function buildPixels(width: number, height: number, span: typeof oakSpan, grooveStrength: number, shade: (u: number, v: number, dust: number) => [number, number, number, number, number]): Pixels {
  const color = new Uint8Array(width * height * 4), normal = new Uint8Array(color.length), roughness = new Uint8Array(color.length)
  const relief = new Float32Array(width * height), random = rng(8345)
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const index = y * width + x, at = index * 4
    const [r, g, b, depth, rough] = shade((x + .5) / width, (y + .5) / height, random() - .5)
    color[at] = Math.min(255, Math.max(0, r)); color[at + 1] = Math.min(255, Math.max(0, g)); color[at + 2] = Math.min(255, Math.max(0, b)); color[at + 3] = 255
    relief[index] = depth
    roughness[at] = roughness[at + 1] = roughness[at + 2] = rough; roughness[at + 3] = 255
  }
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    // Surface offsets are in metres; normals are tangent-space, with correctly
    // scaled derivatives even though a board is much longer than it is wide.
    const dx = (relief[y * width + (x + 1) % width] - relief[y * width + (x + width - 1) % width]) * width * grooveStrength / (2 * span.x)
    const dy = (relief[((y + 1) % height) * width + x] - relief[((y + height - 1) % height) * width + x]) * height * grooveStrength / (2 * span.z)
    const n = Math.hypot(dx, dy, 1), at = (y * width + x) * 4
    normal[at] = 127.5 - 127.5 * dx / n; normal[at + 1] = 127.5 - 127.5 * dy / n; normal[at + 2] = 127.5 + 127.5 / n; normal[at + 3] = 255
  }
  return { width, height, color, normal, roughness }
}

// A matte natural-oak palette in sRGB, rather than a saturated amber tint.
// Each board uses one of several real sawing directions (rift/quarter/plain):
// subtly irregular long grain or the growth-ring "cathedral" of a board cut
// tangential to the tree. Knots and rays are individual board characteristics,
// never a uniform noise overlay over the entire room.
function oakBoard(random: () => number, length: number): Plank {
  return {
    length, tone: 21 * (random() - .5), grain: random() * 18, sweep: 2 * random() - 1,
    cut: random(), pith: -.3 + 1.6 * random(), apex: -.55 + 2.1 * random(),
    knotX: .18 + .64 * random(), knotY: .16 + .68 * random(), knotSize: random() > .52 ? .027 + random() * .047 : 0,
    rays: [random(), random(), random()],
  }
}
function oakShade(plank: Plank, x: number, along: number, dust: number, width: number, joint = true): [number, number, number, number, number] {
  const y = along / plank.length
  const kx = x - plank.knotX, ky = (y - plank.knotY) * .44
  const radius = Math.sqrt(kx * kx + ky * ky)
  const knot = plank.knotSize > 0 ? Math.exp(-radius * radius / (plank.knotSize * plank.knotSize)) : 0
  const knotWarp = plank.knotSize > 0 ? Math.exp(-radius * radius / (.13 * .13)) : 0
  const bend = .022 * Math.sin(y * 6 + plank.grain) + .008 * Math.sin(y * 19 + x * 4) + plank.sweep * .065 * (y - .45) * (y - .45) + kx * knotWarp * .7
  const cross = x + bend
  // Slightly off-centre ring arcs on plain-sawn boards; straighter lines on
  // rift and quartersawn pieces. Two superposed scales break periodic stripes.
  const plain = Math.sqrt((cross - plank.pith) ** 2 + ((y - plank.apex) * .46) ** 2 + .002)
  const fibre = mix(cross, plain, smooth(.42, .88, plank.cut) * .85)
  const phase = fibre * 55 + Math.sin(fibre * 14 + plank.grain) * 1.5 + Math.sin(y * 7 + plank.grain) * .55 + plank.grain
  const rings = Math.pow(.5 + .5 * Math.sin(phase), 7)
  const pores = Math.pow(.5 + .5 * Math.sin(fibre * 151 + plank.grain * 3 + Math.sin(y * 113 + x * 77) * .45), 10)
    * (.40 + .60 * Math.pow(.5 + .5 * Math.sin(y * 201 + fibre * 61), 2))
  const ribbon = Math.sin(fibre * 15 + plank.grain * .8 + Math.sin(y * 4)) * 3.8
  let flecks = 0
  for (let i = 0; i < plank.rays.length; i++) {
    const dash = fract(y * (15 + i * 7) + plank.rays[i])
    const ray = plank.rays[i] + Math.sin(y * 4 + i) * .05
    flecks += Math.max(0, 1 - Math.abs(x - ray) * 70) * smooth(.05, .25, dash) * (1 - smooth(.28, .42, dash))
  }
  const edgeDistance = Math.min(x * width, (1 - x) * width, along, plank.length - along)
  const bevel = joint ? 1 - smooth(.0002, .0016, edgeDistance) : 0
  const heart = knot * (8 + 5 * Math.cos(radius * 155 - plank.grain)) + knot * knot * 27
  const light = plank.tone + ribbon + 1.9 * Math.sin(x * 13 + y * 4 + plank.grain) - 7.4 * rings - 5.5 * pores + dust * 2.0 + 5 * flecks - heart - bevel * 23
  // Pale brown heartwood, less orange than the old R193/G162/B122 recipe.
  // Pores remain shallow; a lightly oiled surface is satin, not a mirrored floor.
  return [195 + light, 173 + light * .99, 140 + light * .91, -.00032 * bevel - .00005 * pores - .00003 * knot, 159 + 13 * pores + 7 * rings + 18 * bevel]
}

export function oakFinishPixels(width = 1024, height = 1536) {
  const random = rng(278423)
  const rows = Array.from({ length: 16 }, () => {
    const offset = random() * oakSpan.z, a = 1.70 + .52 * random(), b = 1.75 + .52 * random()
    return { offset, boards: [a, b, oakSpan.z - a - b].map(length => oakBoard(random, length)) }
  })
  return buildPixels(width, height, oakSpan, 1, (u, v, dust) => {
    const row = rows[Math.floor(u * rows.length)], x = fract(u * rows.length)
    let along = fract(v - row.offset / oakSpan.z) * oakSpan.z
    let plank = row.boards[0]
    for (const board of row.boards) {
      plank = board
      if (along < board.length) break
      along -= board.length
    }
    return oakShade(plank, x, along, dust, oakPlankWidth)
  })
}

// A real tread/solid furniture board has its own continuous grain, not the
// staggered plank joints of a parquet atlas. Keep this extra map very small.
export const solidOakSpan = { x: .36, z: 2.0 }
let solidOakPixels: Pixels | undefined
export function solidOakTexture(textures: THREE.Texture[]) {
  const photograph=woodPhotoTexture('oak-solid-color', textures)
  if(photograph)return photograph
  if (!solidOakPixels) {
    const board = oakBoard(rng(9106), solidOakSpan.z)
    board.cut = .65; board.knotSize = .032; board.tone = 0
    solidOakPixels = buildPixels(256, 512, solidOakSpan, 1, (u, v, dust) => oakShade(board, u, v * solidOakSpan.z, dust, solidOakSpan.x, false))
  }
  const map = new THREE.DataTexture(solidOakPixels.color, solidOakPixels.width, solidOakPixels.height, THREE.RGBAFormat)
  map.name = 'Eiche massiv · natur matt · durchgängige Maserung'
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.generateMipmaps = true
  map.minFilter = THREE.LinearMipmapLinearFilter; map.magFilter = THREE.LinearFilter
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8; map.needsUpdate = true
  textures.push(map)
  return map
}

// Selective calmer solid oak for dining and staircase: keep photographic
// texture detail, compress its colour variation without changing the floor.
let calmOakPixels: Uint8Array | undefined
export function calmOakTexture(textures:THREE.Texture[]) {
  const width=256,height=512, photo=woodPhoto('oak-solid-color')
  let source:Uint8Array|Uint8ClampedArray|undefined
  if(photo&&typeof document!=='undefined') {
    const c=document.createElement('canvas');c.width=width;c.height=height
    const ctx=c.getContext('2d');if(ctx){ctx.drawImage(photo,0,0,width,height);const pixels=ctx.getImageData(0,0,width,height).data;if(pixels.length===width*height*4)source=pixels}
  }
  if(!source) {
    if(!solidOakPixels){const maps:THREE.Texture[]=[];solidOakTexture(maps);maps.forEach(m=>m.dispose())}
    if(solidOakPixels)source=solidOakPixels.color
  }
  if(source) {
    const means=[0,0,0];for(let i=0;i<source.length;i+=4)for(let k=0;k<3;k++)means[k]+=source[i+k]/(width*height)
    calmOakPixels=new Uint8Array(source.length);const base=[191,170,141]
    for(let i=0;i<source.length;i+=4){for(let k=0;k<3;k++)calmOakPixels[i+k]=Math.round(THREE.MathUtils.clamp(base[k]+.34*(source[i+k]-means[k]),0,255));calmOakPixels[i+3]=255}
  }
  const map=new THREE.DataTexture(calmOakPixels??new Uint8Array(width*height*4).fill(192),width,height,THREE.RGBAFormat)
  map.name='Eiche massiv · ruhige matte Maserung';map.wrapS=map.wrapT=THREE.RepeatWrapping;map.colorSpace=THREE.SRGBColorSpace
  map.generateMipmaps=true;map.minFilter=THREE.LinearMipmapLinearFilter;map.magFilter=THREE.LinearFilter;map.anisotropy=8;map.needsUpdate=true;textures.push(map);return map
}

// Non-indexed stair prisms previously had no UV attribute at all. Project in
// the individual tread's own outer–inner direction so winding steps, their
// risers and upper/lower runs share the correct solid-oak grain direction.
export function layStairOak(geometry: THREE.BufferGeometry, footprint: readonly (readonly number[])[], phase = 0) {
  const outer = footprint[0], inner = footprint[footprint.length - 1]
  const axis = new THREE.Vector2(inner[0] - outer[0], inner[1] - outer[1]).normalize()
  const perpendicular = new THREE.Vector2(-axis.y, axis.x)
  const pos = geometry.getAttribute('position'), normal = geometry.getAttribute('normal')
  const uv = new THREE.BufferAttribute(new Float32Array(pos.count * 2), 2)
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) - outer[0], z = pos.getZ(i) - outer[1]
    const along = x * axis.x + z * axis.y
    const across = x * perpendicular.x + z * perpendicular.y
    const horizontal = Math.abs(normal.getY(i)) > .7
    uv.setXY(i, (horizontal ? across : pos.getY(i)) / solidOakSpan.x + phase * .173,
      along / solidOakSpan.z + phase * .247)
  }
  geometry.setAttribute('uv', uv)
}

export function limestonePixels(width = 512, height = 384) {
  return buildPixels(width, height, stoneSpan, 1, (u, v, dust) => {
    const x = u * 3, z = v * 2, tx = fract(x), tz = fract(z)
    const seam = .6 * Math.min(tx, 1 - tx, tz, 1 - tz)
    const grout = 1 - smooth(.0007, .0031, seam)
    const slab = 4 * Math.sin(Math.floor(x) * 12.1 + Math.floor(z) * 3.7)
    const cloud = Math.sin((u * 9 + v * 8) * Math.PI * 2 + Math.sin(v * 12 * Math.PI)) * 1.7 + 1.6 * Math.cos((u * 4 - v * 5) * Math.PI * 2)
    const grain = .9 * Math.sin((u * 73 + v * 107) * Math.PI * 2) + dust * 5.2
    const value = slab + cloud + grain
    return [mix(195 + value, 151, grout), mix(188 + value, 145, grout), mix(174 + value, 134, grout), -.0011 * grout, 170 + 25 * grout + grain]
  })
}

let oakPixels: Pixels | undefined, tilePixels: Pixels | undefined
export function interiorSurfaces(materials: THREE.Material[], textures: THREE.Texture[]) {
  const make = (name: string, pixels: Pixels, span: typeof oakSpan) => {
    const texture = (bytes: Uint8Array, srgb: boolean) => {
      const map = new THREE.DataTexture(bytes, pixels.width, pixels.height, THREE.RGBAFormat)
      map.name = name + (srgb ? ' · Farbe' : ' · Oberfläche')
      map.wrapS = map.wrapT = THREE.RepeatWrapping
      map.generateMipmaps = true
      map.minFilter = THREE.LinearMipmapLinearFilter; map.magFilter = THREE.LinearFilter
      map.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace
      map.anisotropy = 8; map.needsUpdate = true
      textures.push(map)
      return map
    }
    const material = new THREE.MeshStandardMaterial({
      name, color: '#ffffff', roughness: 1, metalness: 0,
      map: texture(pixels.color, true), normalMap: texture(pixels.normal, false), roughnessMap: texture(pixels.roughness, false),
    })
    materials.push(material)
    return { material, span } satisfies Surface
  }
  const oakPhoto=woodPhoto('oak-floor-color') && woodPhoto('oak-floor-normal') && woodPhoto('oak-floor-rough')
  const oak = oakPhoto ? (()=>{
    const material=new THREE.MeshStandardMaterial({name:'Eiche natur · fotografische Landhausdiele matt geölt',color:'#ffffff',roughness:1,metalness:0,map:woodPhotoTexture('oak-floor-color',textures),normalMap:woodPhotoTexture('oak-floor-normal',textures,false),roughnessMap:woodPhotoTexture('oak-floor-rough',textures,false)})
    material.normalScale.set(.85,.85); materials.push(material); return {material,span:oakSpan}
  })() : make('Eiche natur · Landhausdiele matt geölt', oakPixels ??= oakFinishPixels(), oakSpan)
  return {
    oak,
    tile: make('Kalksteinoptik · Feinsteinzeug 60 × 60', tilePixels ??= limestonePixels(), stoneSpan),
  }
}

// The direction and phase are continuous through the stair cutout, rooms and
// doorways. A box's default 0..1 UVs would stretch or restart at every slab.
export function laySurface(geometry: THREE.BufferGeometry, surface: Surface, centreX: number, centreZ: number, level = 0) {
  const pos = geometry.getAttribute('position'), uv = geometry.getAttribute('uv') ?? new THREE.BufferAttribute(new Float32Array(pos.count * 2), 2)
  const floorShiftX = level * .271
  for (let i = 0; i < pos.count; i++) uv.setXY(i,
    (pos.getX(i) + centreX + floorShiftX) / surface.span.x,
    -(pos.getZ(i) + centreZ + level * .719) / surface.span.z,
  )
  geometry.setAttribute('uv', uv)
}

export const tiledRooms = new Set(['wc', 'bath', 'entry', 'pantry', 'tech', 'hwr'])
export function tileThresholds(floor: Floor): { tile: Rect; seam?: Rect }[] {
  return floor.walls.flatMap(wall => wall.openings.flatMap(opening => {
    if (opening.kind !== 'door' || opening.sill > .02 || outerWalls.has(wall.id)) return []
    const xAxis = wall.axis === 'x', pad = .002
    const x = wall.x + (xAxis ? opening.start + pad : 0), z = wall.z + (xAxis ? 0 : opening.start + pad)
    const width = xAxis ? opening.width - 2 * pad : wall.width, depth = xAxis ? wall.depth : opening.width - 2 * pad
    const sides = xAxis ? [[x + width / 2, z - .012], [x + width / 2, z + depth + .012]] : [[x - .012, z + depth / 2], [x + width + .012, z + depth / 2]]
    const neighbours = sides.map(([px, pz]) => floor.rooms.find(room => room.parts.some(part => px >= part.x && px <= part.x + part.width && pz >= part.z && pz <= part.z + part.depth)))
    if (!neighbours[0] || !neighbours[1] || neighbours[0] === neighbours[1]) return []
    const [before, after] = neighbours.map(room => tiledRooms.has(room!.id))
    if (before && after) return [{ tile: { x, z, width, depth } }]
    if (!before && !after) return []
    const joint = .006
    return xAxis
      ? [{ tile: { x, z: before ? z : z + depth / 2, width, depth: depth / 2 }, seam: { x, z: z + depth / 2 - joint / 2, width, depth: joint } }]
      : [{ tile: { x: before ? x : x + width / 2, z, width: width / 2, depth }, seam: { x: x + width / 2 - joint / 2, z, width: joint, depth } }]
  }))
}

const outerWalls = new Set(['north', 'south', 'west', 'east'])
const onSides = (wall: Wall) => outerWalls.has(wall.id) ? [wall.id === 'north' || wall.id === 'west' ? 1 : -1] : [-1, 1]
export function skirtingRuns(floor: Floor): Rect[] {
  const trim = .012, setback = .008
  const runs = floor.walls.filter(wall => !wall.footprint && wall.height !== 1 && !wall.id.startsWith('knee-')).flatMap(wall => {
    return wallSolids(wall, .06).filter(solid => solid.bottom === 0).flatMap(solid => onSides(wall).flatMap(side => {
      const xAxis = wall.axis === 'x', long = xAxis ? solid.width : solid.depth
      if (long < 2 * setback + .035) return []
      const x = xAxis ? solid.x + setback : solid.x + (side < 0 ? -trim : solid.width)
      const z = xAxis ? solid.z + (side < 0 ? -trim : solid.depth) : solid.z + setback
      const adjacent = floor.rooms.find(room => room.parts.some(part => {
        const px = xAxis ? x + long / 2 : x + trim / 2, pz = xAxis ? z + trim / 2 : z + long / 2
        return px >= part.x - .006 && px <= part.x + part.width + .006 && pz >= part.z - .006 && pz <= part.z + part.depth + .006
      }))
      // Cream-oak skirting on parquet only. The wet-room and stair sides stay clear.
      return adjacent && !tiledRooms.has(adjacent.id) ? [{ x, z, width: xAxis ? long - 2 * setback : trim, depth: xAxis ? trim : long - 2 * setback }] : []
    }))
  })
  return disjointRectangles(runs)
}

// A small periodic mineral pattern for the worktops, not a second floor texture.
// Use neutral warm quartz with low-contrast grains, so it remains quiet at room scale.
export function worktopTexture() {
  const size = 128, bytes = new Uint8Array(size * size * 4)
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x * Math.PI * 2 / size, v = y * Math.PI * 2 / size
    const noise = Math.imul(x + 411, 0x45d9f3b) ^ Math.imul(y + 97, 0x27d4eb2d)
    const fleck = ((noise ^ (noise >>> 13)) >>> 0) % 97
    const grain = Math.sin(7 * u - 5 * v + .9 * Math.sin(3 * v + 2 * u)) + .7 * Math.cos(5 * v + 4 * u)
    const value = Math.round(grain * 1.65 + (fleck < 4 ? -7 : fleck > 91 ? 4 : 0))
    bytes.set([217 + value, 209 + value, 193 + value, 255], 4 * (y * size + x))
  }
  const map = new THREE.DataTexture(bytes, size, size)
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.repeat.set(3, 2)
  map.colorSpace = THREE.SRGBColorSpace
  map.magFilter = THREE.LinearFilter; map.minFilter = THREE.LinearMipmapLinearFilter
  map.generateMipmaps = true; map.needsUpdate = true
  return map
}

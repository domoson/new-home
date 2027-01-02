import * as THREE from 'three'
import { woodPhoto } from './woodPhotos'
import { disjointRectangles, flatGeometry } from './geometry'
import { pairedRoofOpenings } from './skylightRafter'
import { elevations, floorSlabs, house, rect, roofInnerElevation, roofEdgeDetail, roofVerticalThickness, roofWindowsFor, slabThickness } from './model'
import type { FloorId, Rect } from './model'

export const ceilingFinishes = [
  { id: 'plaster', label: 'Glatt verputzt', beam: '#f5f2eb', bay: '#f5f2eb' },
  { id: 'beams', label: 'Holz natur · Balken und Felder', beam: '#d6c6a9', bay: '#e1d3b8' },
  { id: 'beams-whitewashed', label: 'Holz weiß lasiert · Maserung sichtbar', beam: '#e8d8c3', bay: '#f0e2d0' },
  { id: 'beams-white', label: 'Holz deckend weiß · ohne Maserung', beam: '#f7f6f2', bay: '#fbfaf7' },
] as const
// Retain the original "beams" ID: previously saved timber designs open in natural timber.
export type CeilingFinish = typeof ceilingFinishes[number]['id']
type TimberFinish = Exclude<CeilingFinish, 'plaster'>
export const isTimberCeiling = (finish: CeilingFinish): finish is TimberFinish => finish !== 'plaster'
// Legacy EG/OG selection remains shared; DG is independently plastered unless explicitly selected.
export const ceilingForFloor = (floor: FloorId, ground: CeilingFinish, upper: CeilingFinish = ground, attic: CeilingFinish = 'plaster'): CeilingFinish => floor === 'EG' ? ground : floor === 'OG' ? upper : floor === 'DG' ? attic : 'plaster'
export const exposedBeam = { width: .12, plasterBuildUp: .04, height: .25, pitch: .63, chamfer: .0035 } as const

// Visible portion of roof rafters, not a structural calculation. Keep the
// existing roof skin and insulated core, reveal a modest 10 cm of timber
// normal to the slope. The section shows the resulting lower edge exactly.
export const atticRafter = { width:.12, pitch:.63, normalDepth:.10, openingClearance:.10 } as const
export const atticRafterVertical = atticRafter.normalDepth / Math.cos(house.pitch*Math.PI/180)
export type AtticRafter = Rect & { row:number; slope:'north'|'south' }
export function atticRafters(windows:ReturnType<typeof roofWindowsFor>):AtticRafter[] {
  const ridge=house.depth/2, paired=pairedRoofOpenings(windows)
  const pairedIds=new Set(paired.flatMap(p=>[p.left.id,p.right.id]))
  const openings=[...windows.filter(w=>!pairedIds.has(w.id)),...paired.map(p=>p.bounds)]
  const splay=(roofVerticalThickness-roofEdgeDetail.thickness)/Math.tan(house.pitch*Math.PI/180)
  const count=Math.round((house.east-house.west)/atticRafter.pitch)
  const pitch=(house.east-house.west)/count
  const out:AtticRafter[]=[]
  for(let row=0;row<count;row++){
    const x=house.west+(row+.5)*pitch-atticRafter.width/2
    for(const slope of ['north','south'] as const){
      const lo=slope==='north'?house.north:ridge, hi=slope==='north'?ridge:house.south
      let spans:[number,number][]=[[lo,hi]]
      for(const w of openings){
        const margin=atticRafter.openingClearance
        if(x+atticRafter.width<=w.x-margin||x>=w.x+w.width+margin)continue
        // The ridge-facing inside reveal is splayed; extra clearance also
        // protects the swing envelope and the shared two-window opening.
        const a=w.z-(slope==='south'?splay:0)-margin,b=w.z+w.depth+(slope==='north'?splay:0)+margin
        if(w.z>=ridge&&slope==='north'||w.z+w.depth<=ridge&&slope==='south')continue
        spans=spans.flatMap(([l,r])=>a>=r||b<=l?[[l,r]]:([[l,Math.min(r,a)],[Math.max(l,b),r]] as [number,number][]).filter(([u,v])=>v-u>.10))
      }
      for(const [z,end] of spans)if(end-z>.10)out.push({...rect(x,z,atticRafter.width,end-z),row,slope})
    }
  }
  return out
}

// Vertical-sided prism following the true roof pitch; mapped grain runs along
// the length. Upper face overlaps the existing lining by 1 mm (not a gap).
function atticRafterGeometry(beam:AtticRafter) {
  const {x,z,width,depth,row}=beam,r=x+width,s=z+depth,a=roofInnerElevation(z),b=roofInnerElevation(s)
  const vertices=new Float32Array([x,a-atticRafterVertical,z,r,a-atticRafterVertical,z,r,b-atticRafterVertical,s,x,b-atticRafterVertical,s,x,a+.001,z,r,a+.001,z,r,b+.001,s,x,b+.001,s])
  const geometry=flatGeometry(vertices,new Uint32Array([0,1,2,0,2,3,4,6,5,4,7,6,0,4,5,0,5,1,3,2,6,3,6,7,0,3,7,0,7,4,1,5,6,1,6,2]))
  const position=geometry.getAttribute('position'),normal=geometry.getAttribute('normal'),uv=new Float32Array(position.count*2)
  const cos=Math.cos(house.pitch*Math.PI/180)
  for(let i=0;i<position.count;i++){
    const end=Math.abs(normal.getZ(i))>.85,px=position.getX(i)-x,pz=position.getZ(i),height=roofInnerElevation(pz)-position.getY(i)
    uv[i*2]=(end?px/.65:pz/cos/3.12)+row*.183
    uv[i*2+1]=(end||Math.abs(normal.getX(i))>.7?height:px)/.32+row*.267
  }
  geometry.setAttribute('uv',new THREE.BufferAttribute(uv,2));return geometry
}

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
  return disjointRectangles(returns)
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

function photographicCeilingTexture(name: 'spruce-beam-color'|'spruce-lining-color') {
  const photo=woodPhoto(name)
  if(!photo)return undefined
  const canvas=document.createElement('canvas');canvas.width=photo.naturalWidth;canvas.height=photo.naturalHeight
  canvas.getContext('2d')!.drawImage(photo,0,0)
  const texture=ceilingTexture(canvas);texture.name='CC0 conifer scan · '+name;return texture
}

function beamTexture(): THREE.CanvasTexture {
  const size = 768, canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const context = canvas.getContext('2d')!
  let seed = 14427
  const random = () => { seed = seed * 16807 % 2147483647; return seed / 2147483647 }
  // Raw Nordic spruce: pale straw/ivory, a little grey in the latewood,
  // not honey-orange varnish. Grain follows continuous fibres deflecting
  // gently around occasional elongated knots rather than isolated stickers.
  context.fillStyle = '#ddcaab'; context.fillRect(0, 0, size, size)
  const knots = Array.from({length: 9}, () => ({ x: 65 + random() * 630, y: 28 + random() * 700, rx: 2.1 + random() * 5, ry: 2.1 + random() * 4 }))
  const grainPosition = (x: number, y: number, wave: number, amplitude: number) => {
    let z = y + Math.sin(x / size * Math.PI * 2 + wave) * amplitude + Math.sin(x / size * Math.PI * 4 + wave * 2) * amplitude * .38
    for (const k of knots) {
      const dx = (x-k.x)/(k.rx*10), dy = (y-k.y)/(k.ry*5)
      z += Math.sign(dy) * (k.ry * 2.5) * Math.exp(-dx*dx-dy*dy) * Math.min(1,Math.abs(dy)*3)
    }
    return z
  }
  // Irregular faint early/late wood growth bands and fine detail. The broad
  // bands are irregular, not a printed repeating pinstripe pattern.
  for (let index = 0; index < 390; index++) {
    const y = random() * size, wave = random() * Math.PI * 2, amplitude = .8 + random() * 4.5
    const dark = random() > .33
    context.strokeStyle = dark ? `rgba(111,88,60,${.018 + random() * .105})` : `rgba(255,253,237,${.05 + random() * .17})`
    context.lineWidth = .4 + random() * (index < 50 ? 3.5 : 1.2)
    context.beginPath()
    for (let x = 0; x <= size; x += 16) {
      const z = grainPosition(x, y, wave, amplitude)
      if (x === 0) context.moveTo(x, z); else context.lineTo(x, z)
    }
    context.stroke()
  }
  for (const {x,y,rx,ry} of knots) {
    for (let ring = 4; ring > 0; ring--) {
      context.strokeStyle = `rgba(107,83,56,${.028 + (5 - ring) * .035})`
      context.lineWidth = .7 + random() * .4
      context.beginPath(); context.ellipse(x,y,rx*(ring+1),ry*(ring+.3),-.12,0,Math.PI*2); context.stroke()
    }
    context.fillStyle = 'rgba(86,68,49,.31)'
    context.beginPath(); context.ellipse(x,y,rx,ry,-.13,0,Math.PI*2); context.fill()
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
      ((Math.abs(normals.getY(i)) > .7 || end) ? z : y) / .32 + row * .267 + (end ? y / .37 : 0))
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
      context.fillStyle = row % 2 ? 'rgba(101,90,68,.030)' : 'rgba(255,253,242,.063)'
    } else {
      context.fillStyle = row % 2 ? '#f5f3ed' : '#f7f5ef'
    }
    context.fillRect(0, y, canvas.width, height)
    // Paint obscures grain, not the joinery between individual boards.
    context.fillStyle = grain ? 'rgba(101,88,67,.16)' : 'rgba(119,109,91,.12)'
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
  const choices = beams.length || floors.includes('DG') ? (() => {
    const natural = photographicCeilingTexture('spruce-beam-color') ?? beamTexture(), washed = washableGrain(natural)
    const photoLining=photographicCeilingTexture('spruce-lining-color')
    const liningNatural = photoLining ?? liningTexture(natural), liningWashed = photoLining ? washableGrain(photoLining) : liningTexture(washed), liningWhite = liningTexture(null)
    textures.push(natural, washed, liningNatural, liningWashed, liningWhite)
    const reliefMaps = new Map<THREE.CanvasTexture, THREE.CanvasTexture>()
    const material = (color: string, map: THREE.CanvasTexture | null, roughness: number, bumpScale: number) => {
      // The decoded colour scan remains sRGB. Use an independently owned
      // linear view of the matching grain for tiny relief only. No deep
      // softwood gouges; the original board grooves are actual geometry.
      let relief:THREE.CanvasTexture|undefined
      if(map&&bumpScale){
        relief=reliefMaps.get(map)
        if(!relief){
          relief=map.clone() as THREE.CanvasTexture;relief.colorSpace=THREE.NoColorSpace;relief.needsUpdate=true
          relief.name=(map.name||'Fichte')+' · passende lineare Mikrostruktur'
          reliefMaps.set(map,relief);textures.push(relief)
        }
      }
      const owned = new THREE.MeshStandardMaterial({ color, map, roughness, bumpMap: relief??null, bumpScale })
      materials.push(owned)
      return owned
    }
    return {
      beams: { joist: material('#fffdf8', natural, .74, .00025), bay: material('#ffffff', liningNatural, .80, .00022) },
      'beams-whitewashed': { joist: material('#f8f6f0', washed, .77, .00020), bay: material('#fffdf7', liningWashed, .82, .00018) },
      'beams-white': { joist: material('#f6f4ee', null, .68, 0), bay: material('#ffffff', liningWhite, .80, .00025) },
    } satisfies Record<TimberFinish, { joist: THREE.MeshStandardMaterial; bay: THREE.MeshStandardMaterial }>
  })() : undefined
  const joists: THREE.Mesh[] = [], bays: THREE.Mesh[] = []
  const atticGroup = new THREE.Group(); atticGroup.name='east-exposed-timber-roof';atticGroup.visible=false
  const roofLinings:{mesh:THREE.Mesh; plaster:THREE.Material[]}[]=[]
  const rafters:THREE.Mesh[]=[]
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
    group, atticGroup,
    addAtticRafters(windows:ReturnType<typeof roofWindowsFor>) {
      if(!choices)return
      for(const beam of atticRafters(windows)){
        const mesh=new THREE.Mesh(atticRafterGeometry(beam),choices.beams.joist)
        mesh.name=`DG-exposed-joist-${beam.slope}-${beam.row}`; mesh.userData.ceilingFloor='DG'; mesh.userData.mirrorOccluder=true
        mesh.castShadow=mesh.receiveShadow=true;mesh.layers.disable(0);atticGroup.add(mesh);rafters.push(mesh)
      }
    },
    addRoofLining(mesh:THREE.Mesh) {
      if(!choices||!Array.isArray(mesh.material))return
      const pos=mesh.geometry.getAttribute('position'),uv=new Float32Array(pos.count*2),cos=Math.cos(house.pitch*Math.PI/180)
      for(let i=0;i<pos.count;i++){
        // Existing core face order: the first six vertices are the room-facing roof.
        // Keep all exterior material slots unmodified; no duplicate overlay face.
        if(i<6){uv[i*2]=pos.getX(i)/3.12;uv[i*2+1]=pos.getZ(i)/cos/.60}
      }
      mesh.geometry.setAttribute('uv',new THREE.BufferAttribute(uv,2));roofLinings.push({mesh,plaster:mesh.material.slice()})
    },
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
      // The structural slab omits its underside because this lining
      // supplies that surface at the selected finish height. Cast the
      // directional shadow from above as well, or sunlight through an
      // upstairs window can pass the slab and illuminate lower joists.
      mesh.castShadow = mesh.receiveShadow = true
      mesh.userData.mirrorOccluder = true
      mesh.layers.disable(0)
      group.add(mesh)
      bays.push(mesh)
    },
    set(ground: CeilingFinish, upper: CeilingFinish = ground, attic: CeilingFinish = 'plaster') {
      atticGroup.visible=isTimberCeiling(attic)
      if(choices){
        for(const mesh of rafters){mesh.visible=atticGroup.visible;mesh.visible?mesh.layers.enable(0):mesh.layers.disable(0);if(isTimberCeiling(attic))mesh.material=choices[attic].joist}
        for(const {mesh,plaster} of roofLinings){const selected=isTimberCeiling(attic)?choices[attic].bay:plaster[0];if(Array.isArray(mesh.material)&&mesh.material[0]!==selected)mesh.material=[selected,...plaster.slice(1)]}
      }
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

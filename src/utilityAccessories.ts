import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import type { Furniture } from './model'

const palette = new WeakMap<THREE.Material[], Record<string, THREE.MeshStandardMaterial>>()
function fittings(materials: THREE.Material[]) {
  const prior = palette.get(materials)
  if (prior) return prior
  const p = Object.fromEntries(Object.entries({
    white: ['#f0efea', .04, .36], seal: ['#6b7576', .13, .66], insulated: ['#353b40', .01, .79],
    blue: ['#255e91', .09, .36], red: ['#9b3b39', .08, .53], brass: ['#b19b69', .56, .42],
    steel: ['#afb9bb', .62, .35], dial: ['#f6f7f5', .04, .35], cotton: ['#b7b7a7', 0, .87],
    clear: ['#9baea6', .09, .27],
  } as Record<string, [string, number, number]>).map(([name, [color, metalness, roughness]]) => {
    const m = new THREE.MeshStandardMaterial({ color, metalness, roughness,
      ...(name === 'clear' ? { transparent: true, opacity: .48, depthWrite: false } : {}) })
    materials.push(m)
    return [name, m]
  }))
  palette.set(materials, p)
  return p
}

export function utilityAccessory(item: Furniture, floorY: number, materials: THREE.Material[]) {
  if (!['meter-cabinet', 'water-meter', 'expansion-vessel', 'ironing-board-folded'].includes(item.id)) return
  const root = new THREE.Group()
  root.name = item.id
  root.position.set(item.x + item.width / 2, floorY + (item.bottom ?? 0), item.z + item.depth / 2)
  const p = fittings(materials), h = item.height, w = item.width, d = item.depth
  const part = (geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number, label: string) => {
    const mesh = new THREE.Mesh(geometry, material)
    mesh.position.set(x,y,z); mesh.name = `${item.id}-${label}`; mesh.castShadow = !material.transparent; mesh.receiveShadow = true; root.add(mesh)
    return mesh
  }
  const box = (x: number, y: number, z: number, width: number, height: number, depth: number, material: THREE.Material, label: string, radius = .008) =>
    part(new RoundedBoxGeometry(width, height, depth, 1, Math.min(radius, width / 3, height / 3, depth / 3)), material, x, y, z, label)
  const cyl = (x: number, y: number, z: number, radius: number, height: number, material: THREE.Material, label: string, axis = 'Y', radial = 24) => {
    const mesh = part(new THREE.CylinderGeometry(radius, radius, height, radial), material, x, y, z, label)
    if (axis === 'X') mesh.rotation.z = Math.PI / 2
    if (axis === 'Z') mesh.rotation.x = Math.PI / 2
    return mesh
  }
  if (item.id === 'meter-cabinet') {
    box(0, h/2, -.012, w, h, d-.024, p.white, 'powder-coated-body')
    box(0, h/2, d/2-.012, w-.012, h-.012, .012, p.seal, 'door-reveal')
    for (const [left, wide] of [[-w/2+.011, w * .336], [-w/2+w*.336+.015, w*.664-.027]]) {
      const centre = left + wide/2
      box(centre, h/2, d/2-.004, wide, h-.019, .008, p.white, 'sheet-metal-door')
      box(left + wide - .033, h*.525, d/2, .024, .077, .006, p.seal, 'flush-latch')
      box(left + wide - .033, h*.525, d/2+.003, .010, .037, .002, p.steel, 'latch-detail')
    }
    for (let i=0;i<5;i++) box(.26, h*.11+i*.011, d/2-.003, .09, .0025, .005, p.seal, 'vent-slot')
  } else if (item.id === 'water-meter') {
    // Bolero: brass horizontal body, transparent bowl, blue backwash control and gauge.
    const x = .012, valveY = .225
    // Mounting saddle reaches the partition; the body/union dimensions remain separate.
    box(-w/2 + .019, valveY, 0, .038, .074, .13, p.seal, 'wall-mount')
    cyl(x, valveY, 0, .028, d-.032, p.brass, 'horizontal-brass-body', 'Z')
    for (const side of [-1,1]) cyl(x, valveY, side*(d/2-.012), .030, .024, p.brass, 'union', 'Z', 6)
    cyl(x, .123, 0, .036, .153, p.clear, 'filter-bowl')
    cyl(x, .126, 0, .023, .128, p.dial, 'filter-element')
    cyl(x, .041, 0, .041, .033, p.blue, 'backwash-control')
    cyl(x, .012, 0, .024, .024, p.blue, 'drain-nozzle')
    cyl(x, .283, 0, .034, .086, p.insulated, 'pressure-reducer')
    cyl(x, .337, 0, .036, .026, p.blue, 'adjuster-knob')
    cyl(.052, .285, .044, .029, .020, p.steel, 'gauge-bezel', 'X')
    cyl(.064, .285, .044, .024, .005, p.dial, 'gauge-face', 'X')
    box(.068, .286, .043, .002, .023, .003, p.seal, 'gauge-needle').rotation.x = .55
  } else if (item.id === 'expansion-vessel') {
    const radius = w / 2
    const points = [new THREE.Vector2(0,.034), new THREE.Vector2(radius*.55,.034), new THREE.Vector2(radius*.84,.064),
      new THREE.Vector2(radius*.96,.133), new THREE.Vector2(radius,.198), new THREE.Vector2(radius,.288),
      new THREE.Vector2(radius*.95,.362), new THREE.Vector2(radius*.80,.410),
      new THREE.Vector2(radius*.47,h-.026), new THREE.Vector2(0,h-.026)]
    part(new THREE.LatheGeometry(points, 40), p.white, 0, 0, 0, 'enameled-vessel')
    cyl(0,.233,0,radius+.001,.008,p.seal,'weld-band')
    cyl(0,h-.012,0,.017,.024,p.seal,'cap')
    for(let i=0;i<3;i++){ const a=i*Math.PI*2/3; box(Math.cos(a)*.105,.019,Math.sin(a)*.105,.037,.038,.045,p.steel,'support-foot') }
    cyl(.136,.130,0,.019,.082,p.brass,'connection','X',12)
  } else {
    box(.026, h*.51, 0, .039, h*.94, d*.91, p.cotton, 'folded-cotton-board', .021)
    for (const sign of [-1,1]) {
      const leg = box(-.019, h*.48, 0, .019, h*.74, .015, p.steel, 'tubular-leg')
      leg.rotation.x = sign*.22
    }
    box(.025, h*.375, 0, .055, .019, d*.90, p.seal, 'wall-strap')
  }
  return root
}

// Visible service accents, not a hydraulic schematic: the distribution group,
// insulation, elbows and valves show the installation volume, not exact routing.
export function heatingServiceDetails(materials: THREE.Material[]) {
  const root = new THREE.Group()
  root.name = 'EG-haustechnik-montagebeispiel'
  const p = fittings(materials)
  const tube = (a: [number,number,number], b: [number,number,number], r: number, mat: THREE.Material) => {
    const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b), axis = end.clone().sub(start)
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r,r,axis.length(),12), mat)
    mesh.position.copy(start).addScaledVector(axis,.5); mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),axis.normalize())
    mesh.castShadow = mesh.receiveShadow = true; root.add(mesh)
  }
  const y = 2.03
  for (const [index, port] of [2.4,2.52,2.64].entries()) {
    const x = .40 + .065 * index, top = y + .075 * index, tankPort = 2.97 + index*.17
    tube([x,.69,port],[x,.13,port],.017,p.insulated)
    tube([x,top,2.77],[x,top,3.54],.017,p.insulated)
    tube([x,top,3.54],[.347,top,3.54],.017,p.insulated)
    tube([x,top,tankPort],[x,1.43,tankPort],.017,p.insulated)
    tube([x,1.43,tankPort],[.65,1.43,tankPort],.017,p.insulated)
    tube([x,top-.084,tankPort],[x,top-.032,tankPort],.026,p.brass)
    const handle = new THREE.Mesh(new THREE.BoxGeometry(.07,.012,.02), index === 0 ? p.red : p.blue)
    handle.position.set(x+.021,top-.058,tankPort); root.add(handle)
  }
  // Schematic supply and outlet segments immediately at the Bolero.
  for(const z of [3.587, 3.771]) {
    const tail = z < 3.7 ? z-.037 : z+.037
    tube([.446,1.100,z],[.446,1.100,tail],.013,p.steel)
    tube([.446,1.100,tail],[.446,.22,tail],.013,p.steel)
    tube([.446,.58,tail],[.35,.58,tail],.009,p.steel)
  }
  const manifold = new THREE.Mesh(new RoundedBoxGeometry(.17,.32,.27,2,.021),p.insulated)
  manifold.position.set(.451,1.91,3.53); manifold.castShadow = true; root.add(manifold)
  for(const z of [3.475,3.585]) {
    const dial = new THREE.Mesh(new THREE.CylinderGeometry(.032,.032,.019,20),p.dial)
    dial.rotation.z=Math.PI/2; dial.position.set(.544,1.973,z); root.add(dial)
  }
  return root
}

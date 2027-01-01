import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import type { Furniture } from './model'

export type InteriorFinishes = ReturnType<typeof createInteriorFinishes>
export function createInteriorFinishes(oak: THREE.Material, weave: THREE.Texture, registry: THREE.Material[]) {
  const material = (color: string, roughness: number, woven = false, metalness = 0) => {
    const result = new THREE.MeshStandardMaterial({ color, roughness, metalness, bumpMap: woven ? weave : null, bumpScale: woven ? .00065 : 0 })
    registry.push(result)
    return result
  }
  return {
    oak,
    chalk: material('#e0d9cb', .54),
    clay: material('#bd917c', .59),
    haze: material('#b7c4c7', .58),
    olive: material('#a6ae98', .55),
    pewter: material('#655a4d', .38, false, .62),
    shadow: material('#534a40', .82),
    foot: material('#3e3a34', .76),
    mattress: material('#e7decf', .97, true),
    linen: material('#f4e9d8', .97, true),
    beige: material('#baa38a', .94, true),
    moss: material('#8d9b7a', .95, true),
    mist: material('#839ca3', .95, true),
    rust: material('#ad7255', .93, true),
  }
}

function furnitureKit(item: Furniture, elevation: number, turn: number) {
  const root = new THREE.Group()
  root.name = `interior-${item.id}`
  root.position.set(item.x + item.width / 2, elevation, item.z + item.depth / 2)
  root.rotation.y = turn
  const side = Math.abs(Math.sin(turn)) > .5
  const w = side ? item.depth : item.width, d = side ? item.width : item.depth
  const mesh = (geometry: THREE.BufferGeometry, finish: THREE.Material, x: number, y: number, z: number, name: string) => {
    const part = new THREE.Mesh(geometry, finish)
    part.position.set(x, y, z)
    part.name = name
    part.userData.furniture = item.id
    part.castShadow = true
    part.receiveShadow = true
    root.add(part)
    return part
  }
  const box = (x: number, y: number, z: number, width: number, height: number, depth: number, radius: number, finish: THREE.Material, name: string) =>
    mesh(radius ? new RoundedBoxGeometry(width, height, depth, 1, Math.min(radius, width / 2, height / 2, depth / 2)) : new THREE.BoxGeometry(width, height, depth), finish, x, y, z, name)
  const post = (x: number, y: number, z: number, height: number, bottom: number, top: number, finish: THREE.Material, name: string) =>
    mesh(new THREE.CylinderGeometry(top, bottom, height, 12), finish, x, y, z, name)
  return { root, mesh, box, post, w, d }
}

// A scaled superellipse fills like a real linen cushion rather than a hard box.
// Low-amplitude broad waves are geometry, not painted shadows.
function clothGeometry(width: number, height: number, depth: number, folds: number, phase = 0, drop = 0) {
  const geometry = new THREE.SphereGeometry(1, 32, 20)
  const position = geometry.getAttribute('position')
  const power = (value: number, exponent: number) => Math.sign(value) * Math.abs(value) ** exponent
  for (let i = 0; i < position.count; i++) {
    const x = power(position.getX(i), .28), y = power(position.getY(i), .36), z = power(position.getZ(i), .28)
    const pleat = (Math.sin((x * 4 + z) * Math.PI + phase) + .4 * Math.sin((x + z * 3) * Math.PI)) / 1.4
    const displacement = folds * pleat * Math.max(0, y) * (1 - .35 * Math.abs(z))
    const drape = drop * THREE.MathUtils.smoothstep(Math.abs(x), .86, 1) * (1 - .34 * Math.abs(z))
    position.setXYZ(i, x * width / 2, y * (height / 2 - folds) + displacement - drape, z * depth / 2)
  }
  geometry.computeVertexNormals()
  // SphereGeometry duplicates its longitude seam. Weld seam normals without
  // changing UVs so the fabric has no hard line in directional sunlight.
  const normals = geometry.getAttribute('normal'), a = new THREE.Vector3(), b = new THREE.Vector3()
  for (let row = 1; row < 20; row++) {
    const left = row * 33, right = left + 32
    a.fromBufferAttribute(normals, left).add(b.fromBufferAttribute(normals, right)).normalize()
    normals.setXYZ(left, a.x, a.y, a.z)
    normals.setXYZ(right, a.x, a.y, a.z)
  }
  return geometry
}

export function tailoredBed(item: Furniture, elevation: number, f: InteriorFinishes) {
  const angle = item.angle ?? 0
  // Local head is north. The bed's rectangle stays axis-aligned in the plan.
  const { root, mesh, box, post, w, d } = furnitureKit(item, elevation, -angle)
  const h = item.height, single = w < 1.25, rail = h * .32, mattress = h * .27
  const headDepth = .066, footInset = .105, mattWidth = w - .045, mattDepth = d - headDepth - .034
  const bedBottom = h * .14, railTop = bedBottom + rail, mattressTop = railTop + mattress
  const mattZ = headDepth / 2
  const childNorth = item.id.startsWith('child1'), childSouth = item.id.startsWith('child2')
  const quilt = childNorth ? f.moss : childSouth ? f.mist : f.beige
  const runner = childNorth ? f.beige : childSouth ? f.rust : f.moss
  for (const x of [-w / 2 + footInset, w / 2 - footInset]) for (const z of [-d / 2 + footInset, d / 2 - footInset]) {
    post(x, bedBottom / 2, z, bedBottom, .019, .027, f.oak, `bed-leg-${item.id}`)
  }
  box(0, bedBottom + rail / 2, mattZ, w - .008, rail, d - headDepth, .026, f.oak, `bed-base-${item.id}`)
  box(0, railTop + mattress / 2, mattZ, mattWidth, mattress, mattDepth, .026, f.mattress, `bed-mattress-${item.id}`)
  const border = box(0, railTop + .021, mattZ, mattWidth + .002, .008, mattDepth + .002, .004, f.linen, `bed-mattress-piping-${item.id}`)
  border.castShadow = false
  const head = box(0, (h + bedBottom) / 2, -d / 2 + headDepth / 2, w - .004, h - bedBottom, headDepth, .021, f.oak, `bed-head-${item.id}`)
  head.userData.bedHead = angle === Math.PI / 2 ? 'east' : angle === -Math.PI / 2 ? 'west' : Math.abs(angle) === Math.PI ? 'south' : 'north'
  box(0, railTop + (h - railTop) * .52, -d / 2 + headDepth - .004, w - .057, (h - railTop) * .84, .04, .018, single ? quilt : f.beige, `bed-head-pad-${item.id}`)
  const count = single ? 1 : 2, pillowPitch = mattWidth / count
  for (let i = 0; i < count; i++) {
    const pillowX = -mattWidth / 2 + (i + .5) * pillowPitch
    const long = Math.min(.38, d * .245)
    mesh(clothGeometry(pillowPitch - .105, h * .24, long, .004, i * .8), f.linen, pillowX, mattressTop + h * .095, -d / 2 + headDepth + long * .62, `bed-pillow-${item.id}-${i}`)
  }
  const duvetLength = d * .67
  const duvetZ = d / 2 - duvetLength / 2 - .025
  const duvetHeight = h * .12
  mesh(clothGeometry(mattWidth + .033, duvetHeight, duvetLength, .009, childSouth ? 2 : 0, .034), quilt, 0, mattressTop + duvetHeight * .28, duvetZ, `bed-duvet-${item.id}`)
  const runnerLength = d * .18
  mesh(clothGeometry(mattWidth + .036, Math.min(.027, h * .05), runnerLength, .003, 1.4), runner, 0, mattressTop + duvetHeight * .75, d / 2 - runnerLength * .73, `bed-throw-${item.id}`)
  // A soft turned-back sheet edge with low folds, instead of a hard straight bar.
  mesh(clothGeometry(mattWidth - .021, .023, .11, .004, childSouth ? 1.8 : .7),
    f.linen, 0, mattressTop + duvetHeight * .64, duvetZ - duvetLength * .435, `bed-sheet-fold-${item.id}`)
  return root
}

const cabinetTurn = { north: 0, south: Math.PI, east: -Math.PI / 2, west: Math.PI / 2 } as const
export function fittedCabinet(item: Furniture, elevation: number, f: InteriorFinishes) {
  const { root, box, post, w, d } = furnitureKit(item, elevation, cabinetTurn[item.front!])
  const windowSeat = item.id === 'gallery-window-seat'
  const h = item.height - (windowSeat ? .055 : 0), legs = item.legHeight, low = h < .85, overhead = item.id === 'entry-overhead'
  const child = item.id.startsWith('child'), tv = item.id === 'tv-lowboard'
  const face = tv ? f.oak : item.id.startsWith('child1') ? f.olive : item.id.startsWith('child2') ? f.haze : item.id.startsWith('nightstand') ? f.oak : f.chalk
  const base = legs ?? (overhead ? .014 : low ? Math.min(h * .14, .077) : .064)
  const cap = low || legs ? .022 : .016
  const frontZ = -d / 2, doors = .019, frontRelief = .011
  const bodyStart = frontZ + doors + frontRelief + .003, bodyDepth = d / 2 - bodyStart
  if (legs || low && !tv) {
    for (const x of [-w / 2 + .044, w / 2 - .044]) for (const z of [-d / 2 + .045, d / 2 - .045]) {
      post(x, base / 2, z, base, .012, .021, f.oak, `cabinet-foot-${item.id}`)
    }
  } else if (!overhead) box(0, base / 2, .013, w - .048, base, d - .071, .003, f.shadow, `cabinet-plinth-${item.id}`)
  box(0, (base + h - cap) / 2, bodyStart + bodyDepth / 2, w, h - cap - base, bodyDepth, low ? .008 : .003, low || child ? f.oak : face, `furniture-body-${item.id}`)
  box(0, h - cap / 2, 0, w, cap, d, low ? .005 : .002, low || child || overhead ? f.oak : face, `cabinet-cap-${item.id}`)
  if (overhead) box(0, base / 2, 0, w, base, d, .002, f.oak, `cabinet-bottom-${item.id}`)
  const cols = Math.max(1, Math.round(w / (legs ? .45 : low ? .55 : .58)))
  const rows = item.id === 'entry-chest' ? 3 : item.id.includes('nightstand') || tv ? 2 : 1
  const bay = w / cols, usable = h - cap - base - .004, rowH = usable / rows
  for (let col = 0; col < cols; col++) for (let row = 0; row < rows; row++) {
    const x = -w / 2 + (col + .5) * bay, y = base + (row + .5) * rowH
    box(x, y, frontZ + frontRelief + doors / 2, bay - .005, rowH - .005, doors, .002, face, `cabinet-front-${item.id}`)
    if (tv || overhead) continue
    const gripY = low ? y + rowH / 2 - .034 : Math.min(h - .15, base + (legs ? .67 : 1.07))
    const gripX = low ? x : x + (col % 2 === 0 && col + 1 < cols ? 1 : -1) * (bay / 2 - .043)
    const span = low ? Math.min(.116, bay * .42) : .13
    const stem = .012, rail = .007
    box(gripX, gripY, frontZ + rail / 2, low ? span : rail, low ? rail : span, rail, .003, f.pewter, `cabinet-pull-${item.id}`)
    for (const sign of [-1, 1]) box(gripX + (low ? sign * (span / 2 - .012) : 0), gripY + (low ? 0 : sign * (span / 2 - .012)), frontZ + frontRelief * .78, low ? stem : rail, low ? rail : stem, frontRelief + .003, .002, f.pewter, `cabinet-pull-mount-${item.id}`)
  }
  if (windowSeat) box(0, h + .0275, 0, w - .045, .055, d - .045, .019, f.linen, 'gallery-window-seat-cushion')
  return root
}

export function studioChair(item: Furniture, elevation: number, f: InteriorFinishes) {
  const { root, mesh, box, post, w, d } = furnitureKit(item, elevation, -(item.angle ?? 0))
  const adult = item.id === 'study-chair'
  const finish = adult ? f.beige : item.id.startsWith('child1') ? f.moss : f.mist
  const seat = .435
  const strut = (a: THREE.Vector3, b: THREE.Vector3, width: number, thickness: number, material: THREE.Material, name: string) => {
    const center = a.clone().add(b).multiplyScalar(.5)
    const result = box(center.x, center.y, center.z, width, a.distanceTo(b), thickness, .005, material, name)
    result.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize())
    return result
  }
  if (adult) {
    const postY = .265
    post(0, postY, 0, .262, .028, .023, f.pewter, `chair-gas-lift-${item.id}`)
    post(0, .111, 0, .05, .044, .044, f.shadow, `chair-hub-${item.id}`)
    for (let i = 0; i < 5; i++) {
      const turn = i * 2 * Math.PI / 5 + .31, tipX = Math.cos(turn) * (w / 2 - .04), tipZ = Math.sin(turn) * (d / 2 - .04)
      strut(new THREE.Vector3(0, .12, 0), new THREE.Vector3(tipX, .07, tipZ), .029, .028, f.pewter, `chair-base-spoke-${item.id}`)
      const wheel = mesh(new THREE.CylinderGeometry(.025, .025, .037, 16), f.foot, tipX, .025, tipZ, `chair-caster-${item.id}`)
      wheel.rotation.z = Math.PI / 2
      wheel.rotateX(-turn)
      post(tipX, .057, tipZ, .03, .014, .014, f.shadow, `chair-caster-neck-${item.id}`)
    }
    strut(new THREE.Vector3(0, seat - .078, -.073), new THREE.Vector3(0, .66, -d / 2 + .06), .049, .029, f.pewter, `chair-lumbar-support-${item.id}`)
  } else {
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      strut(new THREE.Vector3(x * (w / 2 - .04), .012, z * (d / 2 - .04)), new THREE.Vector3(x * w * .32, seat - .035, z * d * .31), .037, .033, f.oak, `chair-wood-leg-${item.id}`)
    }
    for (const x of [-w * .27, w * .27]) strut(new THREE.Vector3(x, seat - .02, -d * .22), new THREE.Vector3(x, .685, -d / 2 + .07), .027, .026, f.oak, `chair-back-stay-${item.id}`)
  }
  box(0, seat - .024, .012, w - .03, .041, d - .083, .018, f.oak, `chair-shell-${item.id}`)
  mesh(clothGeometry(w - .047, .057, d - .11, .002), finish, 0, seat + .009, .017, `chair-seat-${item.id}`)
  const backHeight = .228
  const back = mesh(clothGeometry(w - .056, .054, backHeight, .002), finish, 0, item.height - backHeight / 2 - .013, -d / 2 + .068, `chair-back-${item.id}`)
  back.rotation.x = Math.PI / 2 - .12
  const shell = box(0, item.height - backHeight / 2 - .013, -d / 2 + .039, w - .053, backHeight, .025, .011, f.oak, `chair-back-shell-${item.id}`)
  shell.rotation.x = -.12
  return root
}

// A small, real work area rather than the same freestanding monitor in every room.
// Positive turn matches the original desk equipment and keeps the child's work side.
export function studioDesk(item: Furniture, elevation: number, f: InteriorFinishes) {
  const { root, mesh, box, post, w, d } = furnitureKit(item, elevation, item.angle ?? 0)
  const h = item.height, child = item.id.startsWith('child')
  const accent = item.id.startsWith('child1') ? f.olive : child ? f.haze : f.beige
  const label = (name: string) => `desk-${name}-${item.id}`
  box(0, h - .014, 0, w, .028, d, .009, f.oak, label('top'))
  box(0, h - .056, -d / 2 + .085, w - .20, .06, .037, .004, f.oak, label('rear-rail'))
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    const support = post(x * (w / 2 - .071), (h - .026) / 2, z * (d / 2 - .073), h - .026, .016, .025, f.oak, label('leg'))
    support.rotation.z = x * .027
    support.rotation.x = -z * .021
    support.position.y += .0008
  }
  box(w * .29, h - .078, .006, w * .28, .096, d - .12, .005, f.oak, label('drawer'))
  box(w * .29, h - .072, d / 2 - .057, w * .12, .008, .016, .003, f.shadow, label('drawer-pull'))
  box(-.07, h + .002, .055, Math.min(.61, w - .15), .004, Math.min(.36, d - .10), .002, accent, label('mat'))
  if (child) {
    // Paper, a visibly rounded booklet spine, and a few individual pencils.
    const notebookX = -.095, notebookZ = .052
    box(notebookX, h + .007, notebookZ, .31, .006, .215, .003, f.rust, label('notebook-cover'))
    for (const sign of [-1, 1]) {
      const page = box(notebookX + sign * .074, h + .013, notebookZ, .147, .007, .204, .003, f.linen, label('notebook-page'))
      page.rotation.z = sign * -.025
    }
    const spine = mesh(new THREE.CylinderGeometry(.004, .004, .202, 8), f.beige, notebookX, h + .017, notebookZ, label('notebook-spine'))
    spine.rotation.x = Math.PI / 2
    for (let i = 0; i < 3; i++) {
      const pencil = mesh(new THREE.CylinderGeometry(.0036, .0036, .133 - i * .013, 6), [f.moss, f.rust, f.mist][i], .14 + i * .018, h + .010, .025 - i * .011, label('pencil'))
      pencil.rotation.set(Math.PI / 2, 0, -.22 + i * .12)
    }
    for (let i = 0; i < 3; i++) {
      const book = box(w * .32, h + .012 + .021 * i, -d * .24, .20 - i * .012, .019, .145, .003, [f.mist, f.rust, f.olive][i], label('book'))
      book.rotation.y = .10 - i * .09
    }
  } else {
    const monitorZ = -d / 2 + .154, screenW = Math.min(item.id==='study-desk'&&item.depth===1.42?.46:.56, w - .22)
    const monitorX=item.id==='study-desk'&&item.depth===1.42?.44:0
    box(monitorX, h + .008, monitorZ, .205, .016, .154, .007, f.pewter, label('monitor-base'))
    box(monitorX, h + .09, monitorZ, .038, .17, .032, .005, f.pewter, label('monitor-stem'))
    const screen = box(monitorX, h + .26, monitorZ + .011, screenW, .314, .022, .007, f.foot, label('monitor'))
    const glazing = new THREE.Mesh(new THREE.PlaneGeometry(screenW - .024, .289), f.shadow)
    glazing.position.z = .0115; screen.add(glazing)
    screen.rotation.x = -.07
    box(-.065, h + .015, .077, .34, .018, .112, .005, f.chalk, label('keyboard'))
    for (let row = 0; row < 4; row++)
      box(-.065, h + .026, .041 + row * .020, .317 - row * .010, .004, .012, .001, f.mattress, label('keyboard-row'))
    box(.212, h + .018, .085, .064, .029, .104, .014, f.chalk, label('mouse'))
  }
  return root
}

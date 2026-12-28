import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import type { Furniture } from './model'

// Modeling references: Viessmann DB 6195458 (Vitocal), DB 6191575
// (Vitocell), Vitoair CT Typ 300S MA and Miele WSA123 / TSC643WP.
// Positions and connectors are a visual model, not installation drawings.
const supported = new Set(['vitocal-indoor', 'vitocell-tank', 'kwl-unit', 'washer', 'dryer', 'vitocal-outdoor', 'pv-reserva', 'pv-symo'])

function palette(materials: THREE.Material[]) {
  const make = (name: string, color: string, metalness = 0, roughness = .48) => {
    const m = new THREE.MeshStandardMaterial({ color, metalness, roughness }); m.name = `Technik · ${name}`; materials.push(m); return m
  }
  return {
    enamel: make('Emaille', '#efefeb', .08, .3),
    nacre: make('Perlweiß', '#e7e7e3', .08, .32),
    body: make('Blech', '#d2d3d0', .12, .43),
    chrome: make('Edelstahl', '#bbc1c5', .72, .29),
    rubber: make('Gummi', '#323435', 0, .8),
    seam: make('Fuge', '#737a79', .03, .7),
    graph: make('Graphit', '#303839', .16, .51),
    vents: make('Lamellen', '#474e50', .2, .56),
    black: make('Schwarz', '#171d22', .09, .7),
    glass: make('Rauchglas', '#293940', .22, .17),
    blue: make('Display', '#7bb8c6', .13, .32),
    amber: make('LED', '#85b463', 0, .54),
    red: make('Plakette', '#a9463b', .05, .6),
  }
}
type Palette = ReturnType<typeof palette>
const palettes = new WeakMap<THREE.Material[], Palette>()

export function createUtilityMesh(item: Furniture, elevation: number, materials: THREE.Material[], _textures: THREE.Texture[]): THREE.Group | undefined {
  if (!supported.has(item.id) || item.width <= 0 || item.depth <= 0 || item.height <= 0) return
  const p = palettes.get(materials) ?? palette(materials)
  palettes.set(materials, p)
  const { id, height: h } = item
  const pv = id === 'pv-reserva' || id === 'pv-symo'
  const pvSideways = pv && Math.abs(Math.sin(item.angle ?? 0)) > .5
  const w = pv && !pvSideways ? item.width : item.depth, d = pv && !pvSideways ? item.depth : item.width, f = d / 2
  const base = item.bottom ?? 0
  const root = new THREE.Group()
  root.name = id
  root.userData.furniture = id
  root.position.set(item.x + item.width / 2, elevation + base, item.z + item.depth / 2)
  root.rotation.y = pv ? (item.angle ?? Math.PI) : id === 'washer' || id === 'dryer' ? -Math.PI / 2 : Math.PI / 2
  const part = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, label: string) => {
    const m = new THREE.Mesh(geo, mat)
    m.position.set(x, y, z); m.name = `${id}-${label}`; m.userData.furniture = id
    m.castShadow = true; m.receiveShadow = true; root.add(m)
    return m
  }
  const box = (x: number, y: number, z: number, a: number, b: number, c: number, mat: THREE.Material, label: string, bevel = 0) => {
    if (a <= 0 || b <= 0 || c <= 0) return null
    return part(bevel ? new RoundedBoxGeometry(a, b, c, 1, Math.min(bevel, a * .48, b * .48, c * .48)) : new THREE.BoxGeometry(a, b, c), mat, x, y, z, label)
  }
  const disk = (x: number, y: number, z: number, r: number, thickness: number, mat: THREE.Material, label: string) => {
    const m = part(new THREE.CylinderGeometry(r, r, thickness, 40), mat, x, y, z, label); m.rotation.x = Math.PI / 2; return m
  }
  const torus = (x: number, y: number, z: number, r: number, wire: number, mat: THREE.Material, label: string) =>
    part(new THREE.TorusGeometry(r, wire, 6, 48), mat, x, y, z, label)
  const cylinder = (x: number, y: number, z: number, r: number, tall: number, mat: THREE.Material, label: string, segments = 32) =>
    part(new THREE.CylinderGeometry(r, r, tall, segments), mat, x, y, z, label)
  const branding = (left: number, y: number, z: number, color: THREE.Material = p.seam) => {
    // Abstract bars remain unobtrusive even close-up; no external logo asset.
    box(left, y, z, .045, .007, .001, color, 'badge')
    box(left + .031, y - .01, z, .024, .003, .001, p.seam, 'rating-line')
  }

  if (id === 'pv-reserva') {
    box(0,.026,0,w,.052,d,p.graph,'base',.009)
    for (let i=0;i<2;i++) {
      box(0,.052+i*.251+.124,0,w,.248,d,p.enamel,'battery-module',.011)
      box(0,.052+(i+1)*.251-.001,-.002,w-.014,.004,d-.013,p.seam,'module-seam')
    }
    const controller = h - .554
    box(0,.554+controller/2,0,w,controller,d,p.enamel,'management-top',.013)
    box(-w*.329,h-.076,f-.0016,.041,.013,.002,p.red,'brand-badge',.001)
    for (const x of [.281,.295,.309]) box(x,h-.070,f-.0012,.004,.004,.002,p.blue,'status-led',.001)
    return root
  }
  if (id === 'pv-symo') {
    box(0,h/2,-.019,w,h,d-.038,p.graph,'case',.025)
    box(0,h*.53,f-.028,w-.012,h*.925,.056,p.enamel,'cover',.020)
    box(0,.045,f-.016,w-.045,.044,.032,p.graph,'connector-strip',.004)
    for (let i=0;i<11;i++) box(.20+i*.0043,.30,.003,.0019,.31,.009,p.seam,'side-vent')
    box(.196,.180,f-.0014,.029,.010,.002,p.red,'badge',.001)
    box(.117,.091,f-.0014,.004,.005,.002,p.blue,'status-led',.001)
    return root
  }

  if (id === 'washer' || id === 'dryer') {
    const dryer = id === 'dryer', bezel = .033, boxFront = f - .035, toe = .041, top = .023
    for (const x of [-w / 2 + .05, w / 2 - .05]) for (const z of [-f + .052, f - .06]) cylinder(x, toe / 2, z, .019, toe, p.rubber, 'level-foot', 12)
    box(0, (h - top + toe) / 2, -.0175, w, h - top - toe, d - .035, p.enamel, 'rolled-shell', .012)
    box(0, h - top / 2, 0, w - .009, top, d, p.enamel, 'lid', .009)
    box(0, .39, boxFront + .005, w - .052, .635, .012, p.nacre, 'pressed-front', .005)
    box(0, .083, boxFront + .003, w - .024, .059, .015, p.body, 'lower-kick', .004)
    box(0, h - top - .052, boxFront + .009, w - .018, .095, .021, p.enamel, 'control-fascia', .006)
    // Local front +z; door protrudes forward within the envelope.
    const doorY = .405, r = Math.min(w * .345, .211)
    disk(0, doorY, f - .016, r, .024, dryer ? p.enamel : p.chrome, 'door-collar')
    disk(0, doorY, f - .008, r - .022, .013, p.rubber, 'door-gasket')
    disk(0, doorY, f - .004, r - bezel, .005, p.glass, 'glass-porthole')
    torus(0, doorY, f - .003, r - (dryer ? .015 : .013), .0025, dryer ? p.chrome : p.body, 'bezel-edge')
    if (!dryer) {
      torus(0, doorY, f - .0018, r - .044, .0014, p.vents, 'drum-inner-ring')
      box(-.028, doorY + .083, f - .0014, .115, .008, .001, p.vents, 'porthole-highlight', .00045)!.rotation.z = .14
    }
    const pull = dryer ? r * .79 : r * .89
    box(pull, doorY, f - .008, .018, .082, .014, dryer ? p.body : p.chrome, 'door-pull', .006)
    const drawerX = -w * .317, dashZ = f - .009
    box(drawerX, h - .074, dashZ, .163, .067, .009, p.body, dryer ? 'condenser-drawer-reveal' : 'detergent-drawer-reveal', .004)
    box(drawerX, h - .074, dashZ + .004, .157, .061, .008, p.enamel, 'drawer-face', .003)
    box(drawerX, h - .09, f - .0011, .088, .007, .0017, p.vents, 'drawer-pull')
    const dialX = w * .335, panelX = w * .025
    box(panelX, h - .071, dashZ + .003, .174, .046, .01, p.glass, 'display-panel', .003)
    for (const [i, width] of [.013, .011, .018, .011].entries()) box(panelX - .066 + i * .023, h - .061, f - .0009, width, .004, .001, p.blue, 'display-segment')
    for (let i = 0; i < 4; i++) box(panelX - .06 + i * .034, h - .081, f - .0009, .019, .003, .001, p.seam, 'touch-control')
    disk(dialX, h - .073, f - .007, .023, .013, p.chrome, 'selector-collar')
    disk(dialX, h - .073, f - .003, .018, .006, p.enamel, 'program-selector')
    box(dialX, h - .059, f - .0005, .003, .006, .001, p.vents, 'selector-index')
    for (let i = 0; i < 10; i++) {
      const t = i / 9 * Math.PI * 1.65 + .52
      box(dialX + Math.sin(t) * .032, h - .073 + Math.cos(t) * .032, f - .0015, .0014, .0035, .001, p.seam, 'program-index')!.rotation.z = -t
    }
    if (dryer) {
      for (let row = 0; row < 3; row++) box(-.144, .07 + row * .012, f - .022, .16, .005, .006, p.vents, 'exchanger-air-slot')
    } else {
      disk(.217, .113, f - .018, .039, .01, p.seam, 'filter-cap-seam')
      disk(.217, .113, f - .014, .037, .008, p.enamel, 'filter-cap')
      box(.217, .102, f - .009, .028, .004, .001, p.body, 'filter-tab')
    }
    return root
  }

  if (id === 'vitocell-tank') {
    const r = Math.min(.334, w / 2, f), cap = .058
    const shellCenter = -f + r
    const profile = [[0, .032], [r * .80, .032], [r * .94, .045], [r * .988, .071], [r, .1], [r, h - cap], [r * .988, h - .034], [r * .95, h - .016], [r * .88, h - .004], [r * .76, h], [0, h]]
    part(new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), 64), p.nacre, 0, 0, shellCenter, 'enamel-cylinder')
    for (let i = 0; i < 3; i++) { const t = i * 2 * Math.PI / 3; cylinder(Math.cos(t) * r * .69, .019, shellCenter + Math.sin(t) * r * .69, .024, .038, p.graph, 'adjustable-foot', 16) }
    const surface = shellCenter + r
    disk(0, .294, surface - .007, .101, .016, p.body, 'service-port-bezel')
    disk(0, .294, surface + .002, .092, .01, p.enamel, 'service-port-cap')
    for (const y of [.53, .77, 1.04].filter(y => y < h - .08)) {
      disk(.121, y, surface - .017, .032, .027, p.body, 'connector-flange')
      disk(.121, y, surface + .004, .019, .027, p.chrome, 'plug')
      disk(.121, y, f - .004, .016, .008, p.black, 'connector-insulator')
    }
    branding(-.034, h - .155, Math.min(f - .002, surface - .004), p.red)
    return root
  }

  if (id === 'vitocal-indoor' || id === 'kwl-unit') {
    const ventilation = id === 'kwl-unit', front = .032
    box(0, h / 2, -front / 2, w, h, d - front, p.body, 'steel-case', .016)
    box(0, h / 2, f - front / 2, w - .012, h - .012, front, p.nacre, 'service-cover', .008)
    for (const x of [-w / 2 + .022, w / 2 - .022]) {
      box(x, .12, f - .0006, .004, .033, .001, p.seam, 'cover-latch')
      disk(x, h - .065, f - .0008, .004, .0012, p.chrome, 'service-screw')
    }
    branding(-w * .28, h - .084, f - .0006, p.red)
    if (ventilation) {
      for (const x of [-w * .24, w * .24]) {
        box(x, h * .71, f - .001, w * .28, .033, .002, p.seam, 'filter-pull-reveal', .0006)
        box(x, h * .71, f - .001, w * .24, .026, .002, p.enamel, 'filter-pull')
      }
      box(w * .28, h - .083, f - .001, .052, .017, .002, p.graph, 'status-indicator')
      box(w * .28, h - .083, f - .0005, .004, .004, .001, p.amber, 'status-led')
      const limit = 2.54 - base, collar = Math.min(.047, Math.max(0, limit - h))
      for (const [index, x] of [-w * .245, w * .245].entries()) for (const [row, z] of [-d * .225, d * .225].entries()) {
        if (collar <= 0) continue
        cylinder(x, h + collar / 2, z, .08, collar, p.graph, 'dn160-collar')
        const insulated = Math.min(limit - h - collar, .22 + (index + row) * .067)
        if (insulated <= 0) continue
        cylinder(x, h + collar + insulated / 2, z, .096, insulated, p.rubber, 'schematic-insulated-riser')
        for (const y of [h + collar + .016, h + collar + insulated - .009]) if (y + .004 <= limit) cylinder(x, y, z, .098, .008, p.body, 'duct-jacket-band')
        cylinder(x, h + collar + insulated - .006, z, .075, .011, p.graph, 'schematic-cut-end')
      }
    } else {
      box(.01, h * .67, f - .002, .155, .094, .004, p.rubber, 'controller-bezel', .0015)
      box(.01, h * .67 + .005, f - .001, .126, .058, .002, p.glass, 'controller-screen')
      for (let i = 0; i < 3; i++) box(-.036, h * .67 + .016 - i * .011, f - .0006, .023 + i * .018, .0025, .001, p.blue, 'controller-readout')
      box(.055, h * .67 - .01, f - .0006, .008, .008, .001, p.amber, 'controller-led')
      const drop = Math.min(.09, base)
      if (drop > 0) for (const x of [-.135, -.078, -.021, .036, .093, .15]) {
        cylinder(x, -drop / 2, -d * .22, .014, drop, p.chrome, 'tail-connector', 16)
        cylinder(x, -.011, -d * .22, .021, .022, p.graph, 'tail-coupling', 12)
      }
    }
    return root
  }

  // Compact 841-mm outdoor unit: dark heat-exchanger bay and a single fan.
  const feetY = .044, frontSetback = .084, fanX = -w * .092, fanY = .447, r = .326
  for (const x of [-.3525, .3525]) box(x, feetY / 2, -.02, .10, feetY, d - .07, p.graph, 'isolating-foot', .008)
  box(0, (h + feetY) / 2, -frontSetback / 2, w, h - feetY, d - frontSetback, p.graph, 'metal-case', .014)
  box(0, h - .018, f - .024, w, .036, .048, p.graph, 'cap-lip', .005)
  box(0, feetY + .046, f - .024, w, .091, .048, p.graph, 'base-apron', .005)
  for (const side of [-1, 1]) box(side * (w / 2 - .026), (h + feetY) / 2, f - .024, .052, h - feetY, .048, p.graph, 'side-return', .005)
  box(w * .341, fanY, f - .019, w * .22, h - .166, .022, p.graph, 'right-service-door', .006)
  box(fanX, fanY, f - .061, 2 * r + .042, 2 * r + .037, .006, p.black, 'fan-recess')
  disk(fanX, fanY, f - .050, r, .026, p.vents, 'fan-shroud')
  disk(fanX, fanY, f - .032, r - .019, .010, p.black, 'fan-opening')
  const blade = new THREE.Shape()
  blade.moveTo(.046, .017); blade.bezierCurveTo(.091, .058, .183, .122, .277, .09)
  blade.bezierCurveTo(.275, .022, .227, -.037, .144, -.051)
  blade.bezierCurveTo(.103, -.058, .075, -.038, .046, -.019); blade.closePath()
  for (let i = 0; i < 5; i++) part(new THREE.ShapeGeometry(blade, 8), p.vents, fanX, fanY, f - .023, 'fan-blade').rotation.z = i * Math.PI * 2 / 5
  disk(fanX, fanY, f - .025, .049, .016, p.graph, 'fan-hub')
  for (let i = 0; i < 34; i++) {
    const y = .112 + i * .0206
    box(-w * .106, y, f - .009, w * .70, .004, .015, p.vents, 'protective-slat')
  }
  for (const x of [-w * .43, -w * .12, w * .225]) box(x, fanY, f - .007, .005, h - .142, .012, p.graph, 'grille-stay')
  for (const y of [.147, h - .061]) disk(w * .365, y, f - .007, .0048, .002, p.chrome, 'cover-fastener')
  branding(w * .31, h - .11, f - .003, p.body)
  return root
}

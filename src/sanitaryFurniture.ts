import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import type { Furniture } from './model'

type Finishes = Record<'ceramic' | 'steel' | 'timber' | 'stone' | 'dark', THREE.Material> & { mirror: (geometry: THREE.BufferGeometry) => THREE.Mesh }
type Ring = [width: number, depth: number, y: number, cx?: number, cz?: number]
type Point = [x: number, y: number, z: number]

// Follow the outside up to the rolled lip, then down the inside to the drain.
// The seat uses a closed profile instead, leaving its centre genuinely open.
function vessel(rings: Ring[], exponent: number, loop = false) {
  const steps = 64, vertices: number[] = [], indices: number[] = []
  for (const [w, d, y, cx = 0, cz = 0] of rings) {
    for (let i = 0; i < steps; i++) {
      const a = i * 2 * Math.PI / steps, x = Math.cos(a), z = Math.sin(a)
      vertices.push(cx + w / 2 * Math.sign(x) * Math.abs(x) ** exponent, y, cz + d / 2 * Math.sign(z) * Math.abs(z) ** exponent)
    }
  }
  for (let row = 0; row < rings.length - (loop ? 0 : 1); row++) {
    const r = row * steps, s = ((row + 1) % rings.length) * steps
    for (let i = 0; i < steps; i++) {
      const j = (i + 1) % steps
      indices.push(r + i, s + i, s + j, r + i, s + j, r + j)
    }
  }
  if (!loop) for (const row of [0, rings.length - 1]) {
    const [, , y, cx = 0, cz = 0] = rings[row], centre = vertices.length / 3
    vertices.push(cx, y, cz)
    for (let i = 0; i < steps; i++) {
      const a = row * steps + i, b = row * steps + (i + 1) % steps
      indices.push(centre, row ? b : a, row ? a : b)
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
  geometry.setIndex(indices); geometry.computeVertexNormals()
  return geometry
}

function roundedRectangle(width: number, height: number, radius: number) {
  const shape = new THREE.Shape(), x = width / 2, y = height / 2
  shape.moveTo(-x + radius, -y)
  shape.absarc(x - radius, -y + radius, radius, -Math.PI / 2, 0, false)
  shape.absarc(x - radius, y - radius, radius, 0, Math.PI / 2, false)
  shape.absarc(-x + radius, y - radius, radius, Math.PI / 2, Math.PI, false)
  shape.absarc(-x + radius, -y + radius, radius, Math.PI, Math.PI * 1.5, false)
  return new THREE.ShapeGeometry(shape, 8)
}

export function sanitaryFurniture(item: Furniture, elevation: number, finish: Finishes) {
  const root = new THREE.Group(), angle = item.angle ?? 0, sideways = Math.abs(Math.sin(angle)) > .5
  const w = sideways ? item.depth : item.width, d = sideways ? item.width : item.depth
  const h = item.height, wall = -d / 2
  root.position.set(item.x + item.width / 2, elevation, item.z + item.depth / 2)
  root.rotation.y = -angle
  const part = (geometry: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0, name = '') => {
    const mesh = new THREE.Mesh(geometry, material)
    mesh.name = name ? `${item.id}-${name}` : ''; mesh.userData.furniture = item.id
    mesh.position.set(x, y, z); mesh.castShadow = true; mesh.receiveShadow = true; root.add(mesh)
    return mesh
  }
  const panel = (x: number, y: number, z: number, width: number, height: number, depth: number, material: THREE.Material, name = '') =>
    part(new RoundedBoxGeometry(width, height, depth, 2, Math.min(.02, height / 3, depth / 3, width / 3)), material, x, y, z, name)
  const disc = (x: number, y: number, z: number, radius: number, thick: number, material: THREE.Material, name = '') =>
    part(new THREE.CylinderGeometry(radius, radius, thick, 32), material, x, y, z, name)
  const pipe = (points: Point[], radius: number, name = '') =>
    part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z))), 24, radius, 10, false), finish.steel, 0, 0, 0, name)
  const knob = (x: number, y: number, radius: number) => {
    disc(x, y, wall + .018, radius + .008, .016, finish.steel).rotation.x = Math.PI / 2
    disc(x, y, wall + .041, radius, .033, finish.steel).rotation.x = Math.PI / 2
    panel(x, y + radius * .55, wall + .061, .003, radius * .6, .002, finish.dark)
  }
  const drain = (x: number, y: number, z: number, radius: number) => {
    disc(x, y + .001, z, radius, .004, finish.dark)
    disc(x, y + .003, z, radius * .82, .004, finish.steel)
  }

  if (item.kind === 'wc') {
    const nose = d * .08
    panel(0, .28, wall + .085, w * .73, .22, .17, finish.ceramic)
    part(vessel([
      [.56*w, .46*d, .115], [.74*w, .64*d, .13], [.92*w, .83*d, .21], [w, d, h-.075],
      [w, d, h-.048], [.97*w, .98*d, h-.039], [.78*w, .68*d, h-.039, 0, nose],
      [.75*w, .64*d, h-.055, 0, nose], [.63*w, .49*d, h-.14, 0, nose],
      [.30*w, .21*d, .19], [.17*w, .13*d, .182],
    ], .76), finish.ceramic, 0, 0, 0, 'bowl')
    part(vessel([
      [.96*w, .8*d, h-.029, 0, nose], [.99*w, .82*d, h-.021, 0, nose], [.96*w, .80*d, h-.004, 0, nose],
      [.92*w, .77*d, h, 0, nose], [.73*w, .58*d, h, 0, nose], [.68*w, .54*d, h-.014, 0, nose],
      [.69*w, .55*d, h-.029, 0, nose],
    ], .85, true), finish.ceramic, 0, 0, 0, 'seat')
    for (const x of [-.085, .085]) panel(x, h-.034, wall+.085, .035, .032, .10, finish.steel)
    if (item.id === 'guest-wc') {
      // A soft radiused lid above the existing separate seat and a slim shadow line.
      part(vessel([
        [.90*w, .75*d, h+.003, 0, nose], [.97*w, .80*d, h+.007, 0, nose],
        [.975*w, .80*d, h+.014, 0, nose], [.94*w, .77*d, h+.023, 0, nose],
        [.82*w, .68*d, h+.026, 0, nose],
      ], .85), finish.ceramic, 0, 0, 0, 'closed-lid')
      // West wall: bracket, return at the back, roll and visible dark core.
      const westWall = -.482, py = .67, pz = .158, rollX = westWall + .070
      disc(westWall+.009, py, pz-.067, .024, .012, finish.steel, 'paper-mount').rotation.z = Math.PI / 2
      pipe([[westWall+.013,py,pz-.067],[rollX-.012,py,pz-.067],[rollX,py,pz-.056],[rollX,py,pz+.053]], .0055, 'paper-holder')
      part(new THREE.LatheGeometry([
        new THREE.Vector2(.023,-.049), new THREE.Vector2(.050,-.049),
        new THREE.Vector2(.055,-.046), new THREE.Vector2(.055,.046),
        new THREE.Vector2(.050,.049), new THREE.Vector2(.023,.049),
        new THREE.Vector2(.022,.047), new THREE.Vector2(.022,-.047),
        new THREE.Vector2(.023,-.049),
      ], 48), finish.ceramic, rollX, py, pz, 'paper-roll').rotation.x = Math.PI / 2
      disc(rollX, py, pz+.045, .021, .002, finish.dark).rotation.x = Math.PI / 2
      disc(rollX, py, pz+.053, .013, .010, finish.steel).rotation.x = Math.PI / 2
      panel(rollX+.053, py-.032, pz+.003, .003, .068, .088, finish.ceramic, 'paper-tail')
      // Opaque ceramic holder tucked tightly into the corner beside the bowl.
      const bx = -.415, bz = -.115
      part(new THREE.CylinderGeometry(.042, .037, .162, 32), finish.ceramic, bx, .084, bz, 'brush-pot')
      disc(bx, .006, bz, .036, .01, finish.dark)
      disc(bx, .168, bz, .040, .012, finish.steel)
      disc(bx, .237, bz, .0045, .127, finish.steel, 'brush-shaft')
      disc(bx, .309, bz, .0075, .057, finish.dark, 'brush-grip')
    }
    if (item.concealedFittings) {
      panel(0, 1.06, wall+.008, .215, .133, .016, finish.steel, 'flush-plate')
      for (const [x, r] of [[-.038, .034], [.04, .023]]) {
        disc(x, 1.06, wall+.017, r, .004, finish.dark).rotation.x = Math.PI / 2
        disc(x, 1.06, wall+.021, r-.0025, .006, finish.steel).rotation.x = Math.PI / 2
      }
    }
  } else if (item.kind === 'sink') {
    const vanity = item.id === 'bath-vanity', basinWidth = Math.min(w-.058, .72)
    const wellZ = d * .055, bottom = h - .146
    if (vanity) {
      panel(0, h-.37, -.012, w-.032, .41, d-.045, finish.timber)
      for (const side of [-1, 1]) for (const y of [h-.465, h-.267]) {
        panel(side*(w-.045)/4, y, d/2-.022, (w-.052)/2, .185, .022, finish.timber)
      }
    }
    part(vessel([
      [w-.05, d-.05, h-.166], [w-.018, d-.024, h-.155], [w, d, h-.05], [w, d, h-.01],
      [w-.012, d-.012, h], [basinWidth, d-.086, h, 0, wellZ],
      [basinWidth-.028, d-.11, h-.014, 0, wellZ], [basinWidth*.83, d*.58, h-.095],
      [basinWidth*.55, d*.32, bottom+.012], [.054, .054, bottom],
    ], .42), finish.ceramic, 0, 0, 0, 'bowl')
    drain(0, bottom, 0, .022)
    if (item.concealedFittings) {
      panel(0, h+.16, wall+.007, .224, .071, .014, finish.steel, 'concealed-control')
      knob(.074, h+.16, .018)
      pipe([[-.046,h+.16,wall+.008],[-.046,h+.16,wall+.11],[-.046,h+.156,wall+.17],[-.046,h+.134,wall+.182]], .012, 'wall-spout')
      const mirrorW = vanity ? 1.05 : w*.84, mirrorH = vanity ? .68 : .52
      panel(0, 1.55, wall+.012, mirrorW, mirrorH, .024, finish.steel)
      const glass = finish.mirror(roundedRectangle(mirrorW-.015, mirrorH-.015, .012))
      glass.position.set(0, 1.55, wall+.025); glass.name = `${item.id}-mirror`; glass.userData.furniture = item.id
      root.add(glass)
    } else {
      const tapZ = wall+.028
      disc(0,h+.006,tapZ,.025,.014,finish.steel)
      pipe([[0,h,tapZ],[0,h+.19,tapZ],[0,h+.235,tapZ+.055],[0,h+.225,tapZ+.132],[0,h+.18,tapZ+.15]],.012)
    }
  } else if (item.kind === 'bath') {
    const outlet = w * .28
    part(vessel([
      [w-.06,d-.06,.012], [w-.018,d-.018,.04], [w,d,h-.035], [w,d,h-.009],
      [w-.018,d-.018,h], [w-.135,d-.105,h], [w-.155,d-.125,h-.012],
      [w-.20,d-.17,h-.075], [w*.80,d*.69,.21,w*.025], [w*.66,d*.54,.135,w*.045],
      [.09,.09,.122,outlet],
    ], .43), finish.ceramic, 0, 0, 0, 'bowl')
    drain(outlet,.122,0,.033)
    panel(w/2-.101,h-.074,0,.009,.023,.10,finish.steel)
    panel(w/2-.007,.78,.065,.016,.096,.20,finish.steel,'control')
    pipe([[w/2-.01,.79,0],[w/2-.11,.79,0],[w/2-.19,.786,0],[w/2-.20,.756,0]],.016,'spout')
    disc(w/2-.029,.78,.123,.025,.032,finish.steel).rotation.z = Math.PI / 2
  } else if (item.kind === 'shower') {
    // Inside the existing masonry screen: no glass across the walk-in opening.
    panel(0, h/2, 0, w, h, d, finish.stone)
    panel(0,h+.001,wall+.10,w*.73,.004,.046,finish.dark)
    panel(0,h+.003,wall+.10,w*.73-.012,.004,.031,finish.steel)
    panel(0,1.08,wall+.009,.205,.09,.018,finish.steel,'concealed-control')
    for (const x of [-.064,.064]) knob(x,1.08,.023)
    pipe([[0,2.13,wall],[0,2.13,wall+.24],[0,2.125,wall+.345],[0,2.09,wall+.36]],.013,'rain-arm')
    disc(0,2.08,wall+.36,.117,.020,finish.steel,'rain-head')
    disc(0,2.068,wall+.36,.111,.005,finish.stone)
    const jets = Array.from({ length: 24 }, (_, i) => {
      const r = i < 8 ? .044 : .088, a = 2 * Math.PI * i / (i < 8 ? 8 : 16)
      const jet = new THREE.Shape()
      jet.absarc(r * Math.cos(a), r * Math.sin(a), .0025, 0, Math.PI * 2, false)
      return jet
    })
    part(new THREE.ShapeGeometry(jets, 4), finish.dark, 0, 2.065, wall + .36).rotation.x = Math.PI / 2
    const hx = w*.27
    pipe([[.064,1.04,wall+.042],[.065,.76,wall+.09],[hx*.65,.62,wall+.11],[hx,.83,wall+.07],[hx,1.21,wall+.065]], .008)
    panel(hx,1.29,wall+.034,.045,.045,.065,finish.steel)
    pipe([[hx,1.20,wall+.065],[hx,1.32,wall+.065],[hx,1.38,wall+.083]],.015)
    disc(hx,1.40,wall+.088,.039,.023,finish.steel).rotation.x = 1.28
  }
  return root
}

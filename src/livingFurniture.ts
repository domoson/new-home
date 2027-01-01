import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { tableLegs, type Furniture } from './model'
import { layStairHandrailOak, solidOakSpan } from './interiorSurfaces'
import { sofaSeating } from './livingSofaLayout'

type Finishes = { oak: THREE.Material; legs: THREE.Material; frame: THREE.Material; linen: THREE.Material; moss: THREE.Material; ochre: THREE.Material; metal: THREE.Material; throw?: THREE.Material }

// A small repeating weave rather than a photograph stretched over each cushion.
export function upholsteryWeave() {
  const size = 32, pixels = new Uint8Array(size * size * 4)
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const warp = ((x >> 2) + (y >> 2)) % 2 === 0
    const thread = 225 + 17 * Math.sin((warp ? x : y) * Math.PI / 4) + 9 * Math.cos((warp ? y : x) * Math.PI / 2)
    pixels.set([thread, thread, thread, 255], (y * size + x) * 4)
  }
  const texture = new THREE.DataTexture(pixels, size, size)
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.repeat.set(28, 16)
  texture.magFilter = THREE.LinearFilter; texture.minFilter = THREE.LinearMipmapLinearFilter
  texture.generateMipmaps = true; texture.needsUpdate = true
  return texture
}

// Round the outline independently of the edge bevel (also for very thin plywood).
function slab(width: number, length: number, thickness: number, radius: number, steps = 1) {
  const bevel = Math.min(.006, thickness / 4), w = width / 2 - bevel, h = length / 2 - bevel
  const r = Math.min(w, h, radius), shape = new THREE.Shape()
  shape.moveTo(-w + r, -h); shape.lineTo(w - r, -h); shape.quadraticCurveTo(w, -h, w, -h + r)
  shape.lineTo(w, h - r); shape.quadraticCurveTo(w, h, w - r, h)
  shape.lineTo(-w + r, h); shape.quadraticCurveTo(-w, h, -w, h - r)
  shape.lineTo(-w, -h + r); shape.quadraticCurveTo(-w, -h, -w + r, -h)
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: thickness - bevel * 2, steps, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 6 })
  return geometry.translate(0, 0, bevel - thickness / 2)
}

function pillowGeometry(pinched = false) {
  const geometry = new THREE.SphereGeometry(1, 32, 24)
  const p = geometry.attributes.position, n = geometry.attributes.normal, v = new THREE.Vector3()
  const power = (x: number, exponent: number) => Math.sign(x) * Math.abs(x) ** exponent
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i)
    // A superellipsoid has broad faces but keeps a soft crown and continuous normals.
    const px = power(x, .38), py = power(y, .38), pz = power(z, .38)
    if (pinched) p.setXYZ(i, px * (.82 + .18 * py ** 2), py * (.82 + .18 * px ** 2), pz * (1 - .38 * (px ** 2 + py ** 2)))
    else p.setXYZ(i, px, py, pz)
    v.set(power(x, 1.62), power(y, 1.62), power(z, 1.62)).normalize()
    n.setXYZ(i, v.x, v.y, v.z)
  }
  if (pinched) geometry.computeVertexNormals()
  return geometry
}

// A flattened tube keeps both sides of the fabric visible as it folds over the hook.
export function drapedScarf() {
  const path = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-.055, -.67, .012), new THREE.Vector3(-.043, -.34, .019),
    new THREE.Vector3(-.026, -.06, .016), new THREE.Vector3(0, .012, 0),
    new THREE.Vector3(.025, -.055, -.012), new THREE.Vector3(.035, -.28, -.006),
    new THREE.Vector3(.062, -.49, -.016),
  ])
  const rows = 36, sides = 16
  const geo = new THREE.TubeGeometry(path, rows, 1, sides, false), pos = geo.getAttribute('position')
  for (let row = 0; row <= rows; row++) {
    const t = row / rows, center = path.getPointAt(t), tangent = path.getTangentAt(t)
    const across = new THREE.Vector3(tangent.y, -tangent.x, 0).normalize()
    const halfWidth = .020 + .026 * Math.min(1, -center.y / .18 + .1)
    for (let j = 0; j <= sides; j++) {
      const angle = j * 2 * Math.PI / sides, u = Math.cos(angle)
      const point = center.clone().addScaledVector(across, u * halfWidth)
      pos.setXYZ(row * (sides + 1) + j, point.x, point.y, point.z + .004 * Math.sin(angle) + .005 * Math.cos(5 * u + 2 * t))
    }
  }
  geo.computeVertexNormals()
  return geo
}

export function livingFurniture(item: Furniture, elevation: number, finish: Finishes, top = finish.oak) {
  const root = new THREE.Group(), angle = item.angle ?? 0
  const sideways = Math.abs(Math.sin(angle)) > .5
  const w = sideways ? item.depth : item.width, d = sideways ? item.width : item.depth
  root.position.set(item.x + item.width / 2, elevation, item.z + item.depth / 2)
  root.rotation.y = -angle
  const part = (geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number, name = '') => {
    const mesh = new THREE.Mesh(geometry, material)
    mesh.name = name; mesh.position.set(x, y, z); mesh.userData.furniture = item.id
    mesh.castShadow = true; mesh.receiveShadow = true; root.add(mesh)
    return mesh
  }
  const leg = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, foot: number, head: number, material = finish.legs, name = '') => {
    const direction = new THREE.Vector3(x1 - x0, y1 - y0, z1 - z0)
    const geometry = new THREE.CylinderGeometry(head, foot, direction.y || direction.length(), 12)
    if(material.userData.oakRod){
      // Wood follows the turned axis or stretcher length, never the default
      // one-whole-board wrap on every leg. The metric phase is stable by part.
      layStairHandrailOak(geometry,(head+foot)/2,direction.length(),Math.abs(x0*7.31+z0*5.2+y0*13.7))
    }
    // Splayed legs are cut level at the floor and seat, not perpendicular to their axis.
    if (direction.y) geometry.applyMatrix4(new THREE.Matrix4().makeShear(0, 0, direction.x / direction.y, direction.z / direction.y, 0, 0))
    const mesh = part(geometry, material, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, name)
    if (!direction.y) mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize())
  }
  const box = (x: number, y: number, z: number, width: number, height: number, depth: number, radius: number, material: THREE.Material, name = '') =>
    part(new RoundedBoxGeometry(width, height, depth, 2, radius), material, x, y, z, name)

  if (item.kind === 'sofa') {
    const pillow = pillowGeometry()
    const cushion = (x: number, y: number, z: number, width: number, height: number, depth: number, material: THREE.Material, geometry = pillow) => {
      const mesh = part(geometry, material, x, y, z)
      mesh.scale.set(width / 2, height / 2, depth / 2)
      return mesh
    }
    const { arm, left, right, seats, pitch } = sofaSeating(item, w)
    // Trace the upper seam along the same superellipse as the seat cushion.
    const seamLevel = .55, rim = (1 - seamLevel ** (2 / .38)) ** (.38 / 2)
    const seamPath = Array.from({ length: 64 }, (_, i) => {
      const a = i * Math.PI / 32, x = Math.cos(a), z = Math.sin(a)
      return new THREE.Vector3(Math.sign(x) * Math.abs(x) ** .38 * rim * (pitch - .009) / 2, 0, Math.sign(z) * Math.abs(z) ** .38 * rim * (d - .18) / 2)
    })
    const welt = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(seamPath, true), 96, .0023, 5, true)
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      leg(sx * (w / 2 - .09), 0, sz * (d / 2 - .09), sx * (w / 2 - .12), .145, sz * (d / 2 - .12), .026, .035)
    }
    box(0, .195, 0, w - .015, .18, d - (item.openArm === 'both' ? .004 : .015), .055, finish.frame)
    box(0, (item.height + .21) / 2, -d / 2 + .088, w - .012, item.height - .21, .17, .062, finish.frame, `sofa-back-${item.id}`)
    for (const side of [-1, 1]) if (side < 0 ? left : right) {
      box(side * (w - arm) / 2, .4, .005, arm, .35, d - .015, .06, finish.frame)
    }
    for (let i = 0; i < seats; i++) {
      const x = -w / 2 + left + (i + .5) * pitch
      cushion(x, .355, .083, pitch - .009, .167, d - .18, finish.linen).name = `sofa-seat-${item.id}-${i + 1}`
      part(welt, finish.frame, x, .355 + seamLevel * .167 / 2, .083)
      const back = cushion(x, .566, -d / 2 + .22, pitch - .018, .415, .18, finish.linen)
      back.name = `sofa-back-cushion-${item.id}-${i + 1}`
      back.rotation.x = -.14
    }
    if (w > 1.5) {
      const loose = pillowGeometry(true)
      const throwPillow = cushion(w / 2 - right - .235, .586, -d / 2 + .352, .39, .38, .16, finish.moss, loose)
      throwPillow.rotation.set(-.21, -.22, -.15)
      if (w > 2.2) cushion(-w / 2 + left + .25, .545, -d / 2 + .355, .44, .29, .17, finish.ochre, loose).rotation.set(-.21, .18, .09)
    }
    if (item.openArm === 'both' && item.sofaLayout && finish.throw) {
      // The armless chaise has a low throw over the cushion, never a fake armrest.
      part(foldedSofaThrow(.10, .30), finish.throw, w / 2 - .09, -.135, d * .28, 'Sofa · lose Wolldecke')
    }
  } else if (item.kind === 'chair') {
    const seat = item.seatHeight ?? .45, stool = item.seatHeight !== undefined
    if (item.id.startsWith('kitchen-stool-') && stool) {
      // A quiet Danish counter stool: dished solid-oak saddle, gently splayed
      // turned legs and discreet solid-oak stretchers. Keep the 65cm seating
      // height and all detail wholly within the existing furniture envelope.
      const halfW = w * .465, halfD = d * .475
      const profile = [[0,-.029],[.48,-.029],[.76,-.028],[.91,-.022],[.98,-.010],[1,.001],[.992,.009],[.960,.014],[.91,.013],[.81,.008],[.60,.002],[.30,0],[0,0]]
      const shell = new THREE.LatheGeometry(profile.map(([r,y])=>new THREE.Vector2(r,y)), 40).scale(halfW,1,halfD)
      const uv = shell.attributes.uv, pos = shell.attributes.position
      for (let i=0;i<uv.count;i++) uv.setXY(i,pos.getX(i)/solidOakSpan.x+.5,pos.getZ(i)/solidOakSpan.z+.5)
      part(shell, top, 0,seat,0,`barstool-seat-${item.id}`)
      const fx=w/2-.034, fz=d/2-.030, hx=w*.30, hz=d*.30, headY=seat-.021
      for (const sx of [-1,1]) for (const sz of [-1,1]) {
        leg(sx*fx,.002,sz*fz,sx*hx,headY,sz*hz,.012,.018,finish.legs,`barstool-leg-${item.id}-${sx}-${sz}`)
      }
      const at = (level:number) => {
        const t=(level-.002)/(headY-.002)
        return [THREE.MathUtils.lerp(fx,hx,t),THREE.MathUtils.lerp(fz,hz,t)]
      }
      const footrestY=.265, braceY=.31, [rx,rz]=at(footrestY), [bx,bz]=at(braceY)
      // The forward rail (toward the kitchen) is the comfortable foot rest;
      // the rear and side braces are slightly higher and visually slimmer.
      leg(-rx,footrestY,-rz,rx,footrestY,-rz,.014,.014,finish.legs,`barstool-footrest-${item.id}`)
      leg(-bx,braceY,bz,bx,braceY,bz,.010,.010,finish.legs,`barstool-rear-brace-${item.id}`)
      for(const sign of [-1,1]) leg(sign*bx,braceY,-bz,sign*bx,braceY,bz,.010,.010,finish.legs,`barstool-side-brace-${item.id}-${sign}`)
      return root
    }
    const footX = w / 2 - .026, footZ = d / 2 - .026, hipX = w * .32, hipZ = d * .31
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      leg(sx * footX, .002, sz * footZ, sx * hipX, seat - .018, sz * hipZ, .015, .023)
    }
    if (stool) {
      // Turned saddle seat: a dished top, rolled edge and thinner underside.
      const profile = [[0, -.03], [.78, -.03], [.96, -.015], [1, .004], [.98, .023], [.91, .03], [.65, .013], [.32, .006], [0, .006]]
      const shell = part(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 40), finish.legs, 0, seat, 0, `barstool-seat-${item.id}`)
      shell.scale.set(w / 2, 1, d / 2)
      const t = .25 / (seat - .018), rx = THREE.MathUtils.lerp(footX, hipX, t), rz = THREE.MathUtils.lerp(footZ, hipZ, t)
      for (const sign of [-1, 1]) {
        leg(-rx, .25, sign * rz, rx, .25, sign * rz, .009, .009, finish.metal)
        leg(sign * rx, .25, -rz, sign * rx, .25, rz, .009, .009, finish.metal)
      }
    } else {
      part(slab(w, d - .035, .031, .09).rotateX(-Math.PI / 2), finish.legs, 0, seat - .035, .016)
      part(slab(w - .022, d - .06, .041, .095).rotateX(-Math.PI / 2), item.id.startsWith('terrace-') ? finish.legs : finish.moss, 0, seat, .017, `chair-seat-${item.id}`)
      const backHeight = (item.height - seat) * .54, backZ = -d / 2 + .015
      for (const sx of [-1, 1]) {
        leg(sx * hipX, seat - .05, -hipZ, sx * w * .32, item.height - .055, backZ + .025, .017, .014)
      }
      const back = slab(.024, backHeight, w, .01, 20).rotateY(Math.PI / 2)
      const p = back.attributes.position, n = back.attributes.normal, normal = new THREE.Vector3()
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), bend = .22 * w * (1 - Math.cos(x * Math.PI / w))
        p.setXYZ(i, x, p.getY(i) * (1 - .26 * (2 * x / w) ** 4), p.getZ(i) + bend)
        normal.fromBufferAttribute(n, i); normal.x -= .22 * Math.PI * Math.sin(x * Math.PI / w) * normal.z; normal.normalize()
        n.setXYZ(i, normal.x, normal.y, normal.z)
      }
      part(back, finish.oak, 0, item.height - backHeight / 2, backZ, `chair-back-${item.id}`)
    }
  } else {
    const coffee = item.height < .5, thickness = coffee ? .029 : .038
    const ellipse = item.shape === 'round' || item.shape === 'oval'
    const topGeometry = ellipse
      ? new THREE.CylinderGeometry(w / 2, w / 2 - .005, thickness, 64)
      : slab(w, d, thickness, Math.min(w, d) * (coffee ? .42 : .12)).rotateX(-Math.PI / 2)
    if (item.shape === 'oval') topGeometry.scale(1, 1, d / w)
    if (!ellipse && item.id==='dining') {
      // Physical mapping: the grain follows the longer dimension, with the
      // same 36cm by 2m repeat as individual solid-oak stair treads.
      const uv=topGeometry.attributes.uv,p=topGeometry.attributes.position
      for(let i=0;i<uv.count;i++) uv.setXY(i,(w>d?p.getZ(i):p.getX(i))/solidOakSpan.x,(w>d?p.getX(i):p.getZ(i))/solidOakSpan.z)
    } else if (w > d && !ellipse) {
      const uv = topGeometry.attributes.uv
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i), uv.getX(i))
    }
    part(topGeometry, top, 0, item.height - thickness / 2, 0, `table-top-${item.id}`)
    // Four upright, inboard supports keep the shared seat under the top
    // clear. The tabletop intentionally overhangs the bank, the supports do not.
    if(item.tableLegInsetWest!=null) {
      const legs=tableLegs(item), cx=item.x+w/2,cz=item.z+d/2
      legs.forEach((l,i)=>box(l.x+l.width/2-cx,l.bottom+l.height/2,l.z+l.depth/2-cz,l.width,l.height,l.depth,.006,finish.legs,`table-leg-${item.id}-${i}`))
      const xs=legs.map(l=>l.x+l.width/2-cx),zs=legs.map(l=>l.z+l.depth/2-cz),x0=Math.min(...xs),x1=Math.max(...xs),z0=Math.min(...zs),z1=Math.max(...zs)
      for(const z of [z0,z1])box((x0+x1)/2,item.height-thickness-.035,z,x1-x0,.07,.027,.005,finish.legs)
      for(const x of [x0,x1])box(x,item.height-thickness-.035,(z0+z1)/2,.027,.07,z1-z0,.005,finish.legs)
      return root
    }
    const inset = ellipse ? .29 : .37, railY = item.height - thickness - .035
    let index = 0
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      leg(sx * w * (inset + .045), .002, sz * d * (inset + .045), sx * w * inset, item.height - thickness, sz * d * inset, coffee ? .019 : .024, coffee ? .032 : .04, finish.legs, `table-leg-${item.id}-${index++}`)
    }
    for (const sign of [-1, 1]) {
      box(0, railY, sign * d * inset, w * inset * 2, .07, .027, .005, finish.legs)
      box(sign * w * inset, railY, 0, .027, .07, d * inset * 2, .005, finish.legs)
    }
  }
  return root
}

// A single curved fabric surface follows the arm rather than looking like a rigid plank.
function foldedSofaThrow(armWidth: number, depth: number) {
  const rows = 18, cols = 20, positions: number[] = [], uv: number[] = [], indices: number[] = []
  for (let row = 0; row <= rows; row++) for (let col = 0; col <= cols; col++) {
    const a = row / rows, b = col / cols
    const eased = THREE.MathUtils.smoothstep(a, .64, .98)
    const x = armWidth * (.48 - a * 1.13) - eased * .074
    const y = .497 + .100 * THREE.MathUtils.smoothstep(a, 0, .28) - .136 * eased
      + .006 * Math.sin(b * 35 + a * 2.4) * (.55 + .45 * eased)
    const z = (b - .5) * depth + Math.sin(a * 2.8 + b * 4) * .012 * a
    positions.push(x, y, z); uv.push(a, b)
    if (row < rows && col < cols) {
      const i = row * (cols + 1) + col
      indices.push(i, i + 1, i + cols + 1, i + 1, i + cols + 2, i + cols + 1)
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  geometry.setIndex(indices); geometry.computeVertexNormals()
  return geometry
}

import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import type { Furniture, Rect } from './model'

export function sinkBowlOpening(item: Rect): Rect {
  return { x: item.x + .028, z: item.z + .052, width: item.width - .131, depth: item.depth - .104 }
}

// Partition the countertop at the basin rim, rather than painting a dark rectangle on it.
export function sinkWorktopParts(counter: Rect, bowl: Rect): Rect[] | undefined {
  const x = counter.x, z = counter.z, right = x + counter.width, end = z + counter.depth
  const bowlRight = bowl.x + bowl.width, bowlEnd = bowl.z + bowl.depth
  if (!(bowl.x > x && bowl.z > z && bowlRight < right && bowlEnd < end)) return
  return [
    { x, z, width: counter.width, depth: bowl.z - z },
    { x, z: bowlEnd, width: counter.width, depth: end - bowlEnd },
    { x, z: bowl.z, width: bowl.x - x, depth: bowl.depth },
    { x: bowlRight, z: bowl.z, width: right - bowlRight, depth: bowl.depth },
  ]
}

export function e3KitchenSink(item: Furniture, level: number, materials: T.Material[]) {
  const root = new T.Group(); root.name = 'E3-Küche · Edelstahlbecken und Armatur'
  root.position.set(item.x, level + item.height, item.z)
  const fixture = (name: string, color: string, metalness: number, roughness: number) => {
    const m = new T.MeshStandardMaterial({ name, color, metalness, roughness })
    materials.push(m); return m
  }
  const steel = fixture('Gebürsteter Edelstahl', '#b9bbb3', .70, .31)
  steel.side = T.DoubleSide
  const drain = fixture('Siebablauf', '#424642', .63, .34)
  const tap = fixture('Armatur · dunkle Bronze', '#655c4d', .56, .28)
  const add = (g: T.BufferGeometry, m: T.Material, x = 0, y = 0, z = 0) => {
    const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true
    o.userData.furniture = item.id; root.add(o); return o
  }
  const opening = sinkBowlOpening(item), minX = opening.x - item.x, minZ = opening.z - item.z
  const midX = minX + opening.width / 2, midZ = minZ + opening.depth / 2
  const shape = (w: number, d: number, r: number) => {
    const s = new T.Shape(), a = w / 2, b = d / 2
    s.moveTo(-a+r,-b); s.lineTo(a-r,-b); s.quadraticCurveTo(a,-b,a,-b+r)
    s.lineTo(a,b-r); s.quadraticCurveTo(a,b,a-r,b); s.lineTo(-a+r,b)
    s.quadraticCurveTo(-a,b,-a,b-r); s.lineTo(-a,-b+r); s.quadraticCurveTo(-a,-b,-a+r,-b); s.closePath()
    return s
  }
  const ring = shape(opening.width + .032, opening.depth + .038, .017)
  ring.holes.push(new T.Path(shape(opening.width - .019, opening.depth - .019, .025).getPoints(8).reverse()))
  const lip = new T.ExtrudeGeometry(ring, { bevelEnabled: false, depth: .004, curveSegments: 8 })
  add(lip.rotateX(-Math.PI / 2), steel, midX, -.0004, midZ)
  const rim = shape(opening.width - .018, opening.depth - .018, .025).getPoints(8)
  const verts: number[] = [], idx: number[] = []
  for (const p of rim) verts.push(p.x, .002, -p.y, p.x * .87, -.153, -p.y * .90)
  for (let i = 0; i < rim.length - 1; i++) idx.push(2*i,2*i+1,2*i+2,2*i+1,2*i+3,2*i+2)
  const bowl = new T.BufferGeometry(); bowl.setAttribute('position', new T.Float32BufferAttribute(verts, 3)); bowl.setIndex(idx); bowl.computeVertexNormals()
  add(bowl, steel, midX, 0, midZ)
  const base = shape((opening.width - .018) * .874, (opening.depth - .018) * .904, .025)
  add(new T.ShapeGeometry(base, 8).rotateX(-Math.PI / 2), steel, midX, -.153, midZ)
  add(new T.CylinderGeometry(.036, .030, .006, 24), drain, midX + .046, -.15, midZ + .025)
  add(new T.TorusGeometry(.031, .0026, 6, 24).rotateX(-Math.PI / 2), steel, midX + .046, -.146, midZ + .025)
  const tapX = item.width - .052, tapZ = midZ
  add(new T.CylinderGeometry(.024, .027, .022, 16), tap, tapX, .011, tapZ)
  const pipe = new T.CurvePath<T.Vector3>()
  const v = (x: number, y: number) => new T.Vector3(x, y, tapZ)
  pipe.add(new T.LineCurve3(v(tapX,.018),v(tapX,.237)))
  pipe.add(new T.QuadraticBezierCurve3(v(tapX,.237),v(tapX,.310),v(tapX-.079,.310)))
  pipe.add(new T.QuadraticBezierCurve3(v(tapX-.079,.310),v(tapX-.175,.310),v(tapX-.184,.249)))
  add(new T.TubeGeometry(pipe, 28, .009, 10), tap)
  add(new T.CylinderGeometry(.010,.010,.018,12), tap, tapX-.184,.243,tapZ)
  add(new RoundedBoxGeometry(.012,.065,.016,1,.004), tap, tapX,.085,tapZ+.024)
  return root
}

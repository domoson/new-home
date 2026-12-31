import * as THREE from 'three'
import type { Furniture } from './model'

// Outer measurements from the order confirmation; internal pitches inferred
// from the assembly drawing. Rows are listed bottom to top, as seen from front.
export const tylkoSize = { width: 2.16, height: 2.13, depth: .40 } as const
export const tylkoRows = ['DDDD', 'OOOC', 'CCCC', 'CCCC', 'OOOC', 'OOOC'] as const
export const tylkoId = 'tylko-living'
export const tylkoShelf: Furniture = {
  id: tylkoId, kind: 'bookcase', x: .365, z: 7.60,
  width: tylkoSize.depth, depth: tylkoSize.width, height: tylkoSize.height,
  front: 'east', color: '#f5f3ed',
}

export function buildTylkoShelf(item: Furniture, elevation: number, materials: THREE.Material[]) {
  const { width: W, height: H, depth: D } = tylkoSize
  const root = new THREE.Group()
  root.name = tylkoId
  if (item.front==='south') { root.position.set(item.x,elevation,item.z); root.rotation.y=-Math.PI/2 }
  else root.position.set(item.x, elevation, item.z + W)
  // The cut edge is warm plywood; the large panel faces are white.
  const mat = (name: string, color: string) => {
    const m = new THREE.MeshStandardMaterial({name, color, roughness: .71})
    materials.push(m)
    return m
  }
  const white = mat('Tylko · weißes Multiplex', '#efede8')
  const front = mat('Tylko · matte Weißfront', '#f0efec')
  const rear = mat('Tylko · Rückwand', '#e4e0d9')
  const core = mat('Tylko · Birkenmultiplex, Schnittkante', '#b69b76')
  const palePly = mat('Tylko · helle Furnierlage', '#ccb598')
  const shadow = mat('Tylko · dunkle Furnierlage', '#927858')
  const page = mat('Buchseiten', '#dfd4ba')
  const coverColors = ['#a3392c','#d2a541','#d8cbb1','#284361','#713830',
    '#376a77','#6f7251','#593f4f','#e3ded2','#343439','#a5bba0','#d38640','#668bb1']
  const covers = coverColors.map((c, i) => mat('Regal · Buch ' + i, c))
  const paper = mat('Papierstern · gebrochenes Weiß', '#fff8e6')
  const paperFold = mat('Papierstern · Faltung', '#e8dbc1')
  const tray = mat('Schale · rosig', '#9d7065')
  const earthenware = mat('Keramik · Elfenbein', '#efeadb')
  const t = .020, edge = .003, back = .011
  const bay = (W - t * 5) / 4
  // a grows left to right when facing the shelf, f grows rear to front.
  const part = (name: string, a: number, f: number, y: number, w: number, d: number, h: number, m: THREE.Material, parent = root) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(d, h, w), m)
    mesh.position.set(f + d / 2, y + h / 2, -a - w / 2)
    mesh.name = name; mesh.userData.furniture = item.id
    mesh.castShadow = true; mesh.receiveShadow = true
    parent.add(mesh)
    return mesh
  }
  const face = (name: string, a: number, y: number, w: number, h: number) => {
    part(name, a, D - edge, y, w, edge, h, core)
    for (let layer = 1; layer < 5; layer++) {
      const veneer = layer % 2 ? palePly : shadow
      if (w > h) part('Multiplexlage', a, D - .0003, y + layer * h / 5, w, .0003, .0008, veneer)
      else part('Multiplexlage', a + layer * w / 5, D - .0003, y, .0008, .0003, h, veneer)
    }
  }
  const book = (a: number, y: number, f: number, w: number, h: number, d: number, color: THREE.Material, lean = 0, boxed = false) => {
    const volume = new THREE.Group()
    volume.position.set(f, y, -a)
    volume.rotation.x = lean
    root.add(volume)
    if (boxed) part('Spielschachtel', 0, 0, 0, w, d, h, color, volume)
    else {
      part('Buchrücken', 0, d - .008, 0, w, .008, h, color, volume)
      part('Buchblock', .002, .003, .003, w - .004, d - .01, h - .007, page, volume)
      part('Buchdeckel', 0, 0, 0, .0025, d - .007, h, color, volume)
      part('Buchdeckel', w - .0025, 0, 0, .0025, d - .007, h, color, volume)
    }
    const ink = color === covers[2] || color === covers[8] ? covers[9] : page
    part('Rückenprägung', w * .33, d, h * .44, w * .34, .0003, h * .19, ink, volume)
    part('Rückenmarke', w * .18, d, h * .12, w * .64, .0003, .005, ink, volume)
  }
  const ceramic = (a: number, f: number, y: number, radius: number, h: number, m: THREE.Material, profile: [number, number][], name: string) => {
    const mesh = new THREE.Mesh(new THREE.LatheGeometry(profile.map(([r, z]) => new THREE.Vector2(r * radius, z * h)), 32), m)
    mesh.position.set(f, y, -a)
    mesh.castShadow = true; mesh.receiveShadow = true; mesh.name = name
    root.add(mesh)
  }
  const style = (row: number, col: number, a: number, y: number) => {
    if (row === 4 && col === 1) {
      ceramic(a + .235, .249, y + .001, .126, .025, tray, [[0,0],[.85,0],[1,.44],[.97,.78],[.85,.61],[0,.58]], 'Flache Schale')
      ceramic(a + .231, .256, y + .015, .068, .089, earthenware, [[0,0],[.67,0],[.85,.18],[1,.87],[.98,1],[.89,1],[.86,.24],[0,.16]], 'Keramikgefäß')
      return
    }
    if (row === 4 && col === 2) {
      const stack = [.19, .145, .162]
      stack.forEach((w, i) => part('Kleine Schachtel', a + .055 + i * .014, .145 + i * .009, y + i * .038 + .001, w, .14 - i * .017, .038, covers[[3,8,9][i]]))
      part('Kleine Ablage', a + .30, .20, y + .001, .133, .116, .027, covers[9])
      return
    }
    if (row === 1 && col === 0) {
      book(a + .018, y + .002, .11, .073, .297, .261, covers[0], 0, true)
      book(a + .123, y + .002, .074, .089, .238, .236, covers[1], 0, true)
      book(a + .216, y + .002, .094, .066, .275, .22, covers[2], 0, true)
      book(a + .285, y + .002, .063, .056, .265, .22, covers[8], 0, true)
      return
    }
    const count = row === 5 ? [5, 12, 12][col] : row === 4 ? 12 : [0, 10, 9][col]
    const palettes = row === 5 ? [[2,8,9,3,3],[9,0,2,3,9,4,8,6],[12,10,1,6,0,5,11,1]] : row === 4 ? [[0,4,2,9,6,9,3,1,9],[],[]] : [[],[3,12,11,6,0,1,8,7],[2,3,8,6,1,9,3]]
    let x = a + (row === 5 && col === 0 ? .144 : .029)
    for (let i = 0; i < count; i++) {
      const wide = row === 5 && col === 0 ? [.057,.042,.026,.037,.039][i] : .021 + ((i * 13 + col * 3 + row) % 18) * .001
      const palette = palettes[col]
      const tall = row === 5 && col === 0 ? [.23,.222,.187,.209,.204][i] : .155 + ((i * 9 + col * 7) % 14) * .006 + (row === 1 ? .025 : 0)
      book(x, y + .001, .085 + (i % 3) * .013, wide, tall, .128 + (i % 5) * .014,
        covers[palette[i % palette.length]], row === 1 && col === 1 ? -.23 + (i % 3) * .018 : 0)
      x += wide + (row === 1 ? .007 : .003)
    }
  }
  // Slim white cord and folded-paper points. The decor stays behind the
  // front plane, so it doesn't change the measured footprint or collision.
  const star = (a: number, y: number) => {
    part('Stern · Faden', a - .0007, .327, y + .03, .0014, .001, .16, paper)
    const group = new THREE.Group()
    group.name = 'Gefalteter Papierstern'
    group.position.set(.325, y, -a)
    root.add(group)
    const center = new THREE.Mesh(new THREE.DodecahedronGeometry(.043, 0), paper)
    center.scale.set(.78, 1, 1); center.castShadow = true; center.receiveShadow = true
    group.add(center)
    const vertices: number[] = [], indices: number[] = []
    const geometry = new THREE.BufferGeometry()
    for (let i = 0; i < 29; i++) {
      const angle = i * Math.PI * 2 / 29
      const n = Math.sin(i * 42.39 + 1.2) * .5 + .5
      const v = (r: number, angle: number, x: number) => [x, Math.sin(angle) * r, Math.cos(angle) * r]
      const tip = v(.103 + .041 * n, angle, -.005 - .020 * n)
      const sides = [v(.038, angle - .34, .002), v(.050, angle, .041 + .011 * n),
        v(.038, angle + .34, .002), v(.040, angle, -.039)]
      const start = vertices.length / 3
      vertices.push(...tip, ...sides.flat())
      for (let j = 0; j < 4; j++) {
        const offset = indices.length
        indices.push(start, start + 1 + j, start + 1 + (j + 1) % 4)
        geometry.addGroup(offset, 3, j < 2 && j % 2 === 0 ? 1 : 0)
      }
    }
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
    geometry.setIndex(indices); geometry.computeVertexNormals()
    const mesh = new THREE.Mesh(geometry, [paper, paperFold])
    mesh.castShadow = true; mesh.receiveShadow = true; group.add(mesh)
  }
  part('Rückwand', 0, 0, 0, W, back, H, rear)
  const short = (H - t * 7 - 3 * .38) / 3
  const sides = [0, W - t]
  let y = 0
  for (let row = 0; row <= tylkoRows.length; row++) {
    // At the outer ends, the horizontal ply layers continue around the sides,
    // instead of hiding behind one uninterrupted tall white side panel.
    part('Durchlaufende Bodenkante', 0, back, y + .001, W, D - back - edge, t - .002, core)
    part('Fachboden · Weißfläche', 0, back, y + t - .001, W, D - back - edge, .001, white)
    part('Fachboden · Untersicht', 0, back, y, W, D - back - edge, .001, white)
    face('Fachbodenkante', 0, y, W, t)
    for (const [i, a] of [0, W - .0003].entries()) for (let layer = 1; layer < 5; layer++) {
      part('Seitliche Multiplexlage ' + i, a, back, y + layer * t / 5, .0003, D - back - edge, .0007, layer % 2 ? palePly : shadow)
    }
    y += t
    if (row === tylkoRows.length) break
    const h = row < 3 ? .38 : short
    for (const a of sides) {
      part('Seitliche Weißfläche', a, back, y, t, D - back - edge, h, white)
      face('Wangenkante', a, y, t, h)
    }
    for (let col = 0; col < 4; col++) {
      const a = t + col * (bay + t)
      if (col < 3) {
        part('Trennwand', a + bay, back, y, t, D - back - edge, h, white)
        face('Trennwandkante', a + bay, y, t, h)
      }
      const cell = tylkoRows[row][col]
      if (cell !== 'O') {
        part('Frontfuge', a + .001, D - .035, y + .001, bay - .002, .006, h - .002, rear)
        part(cell === 'D' ? 'Schublade' : 'Drehtür', a + .003, D - .027, y + .003, bay - .006, .021, h - .006, front)
      } else style(row, col, a, y)
      if (row === 4 && col === 0) star(a + .315, y + .161)
    }
    y += h
  }
  return root
}

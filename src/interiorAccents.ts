import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { elevations, house } from './model'
import type { FloorId, Furniture } from './model'

const prints: Partial<Record<FloorId, { id: string; side: 'east' | 'west'; south: number; height: number; w: number; h: number; warm?: boolean }[]>> = {
  EG: [
    { id: 'Wohnen-Abendlicht', side: 'west', south: 6.95, height: 1.53, w: .60, h: .66, warm: true },
  ],
  OG: [{ id: 'Schlafen-Abendlicht', side: 'west', south: 8.18, height: 1.52, w: .92, h: .57, warm: true }],
  DG: [
    { id: 'Kind-Nord-Huegel', side: 'east', south: 2.85, height: 1.18, w: .40, h: .52 },
    { id: 'Kind-Sued-Abendlicht', side: 'east', south: 7.72, height: 1.18, w: .42, h: .53, warm: true },
  ],
}

export function interiorAccents(weave: THREE.Texture, registry: THREE.Material[]) {
  const make = (name: string, color: string, roughness: number, woven = false) => {
    const m = new THREE.MeshStandardMaterial({ name, color, roughness, bumpMap: woven ? weave : null, bumpScale: woven ? .002 : 0 })
    registry.push(m)
    return m
  }
  const rug = make('Wollgewebe · Hafer', '#bfb29a', .98, true)
  const border = make('Wollteppich · gewebte Kante', '#a89a83', 1, true)
  const pot = make('Übertopf · gerillte Naturkeramik', '#a28f78', .67)
  const soil = make('Topferde', '#44382f', 1)
  const twig = make('Staudenstiel', '#655940', .9)
  const paper = make('Naturweisses Passepartout', '#e3daca', .93)
  const rim = make('Rahmen · dunkel geölte Eiche', '#786454', .61)
  const ink = ['#d3a279', '#b88062', '#698382', '#829176', '#c4b799'].map(color => make('Mattes Pigment', color, 1))
  const greens = ['#486344', '#637952', '#425b42', '#74855b'].map((color, i) => {
    const m = make(`Pflanzenblatt ${i + 1}`, color, .39 + i * .04)
    m.side = THREE.DoubleSide
    return m
  })
  const mesh = (geometry: THREE.BufferGeometry, finish: THREE.Material, name: string) => {
    const m = new THREE.Mesh(geometry, finish)
    m.name = name; m.castShadow = true; m.receiveShadow = true
    return m
  }
  function leaf(length: number, wide: number) {
    const vertices: number[] = [], indices: number[] = []
    for (let i = 0; i <= 8; i++) {
      const t = i / 8, contour = (Math.sin(t * Math.PI) ** .78 * (1.22 - .52 * t) + .008) * wide / 2
      for (let j = -2; j <= 2; j++) {
        const c = j / 2
        vertices.push(c * contour * (c < 0 ? 1 : .9), Math.sin(t * Math.PI) * wide * (.22 - .26 * Math.abs(c)) - t * t * wide * .24, t * length)
      }
    }
    for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) {
      const a = i * 5 + j
      indices.push(a, a + 5, a + 1, a + 5, a + 6, a + 1)
    }
    const geometry = new THREE.BufferGeometry()
    const uv = Array.from({ length: 45 }, (_, i) => [(i % 5) / 4, Math.floor(i / 5) / 8]).flat()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geometry.setIndex(indices); geometry.computeVertexNormals()
    return geometry
  }
  const glaze = make('Steinzeug · Hafer seidenmatt', '#ccc0aa', .43)
  const vaseGlaze = make('Steinzeug · Raucholiv', '#85877b', .47)
  const bookPages = make('Buchseiten · Naturpapier', '#ddd2ba', .94)
  return {
    tabletop(item: Furniture, elevation: number) {
      const root = new THREE.Group()
      root.name = `table-styling-${item.id}`
      root.position.set(item.x + item.width / 2, elevation + item.height, item.z + item.depth / 2)
      const pottery = (profile: [number, number][], m: THREE.Material, x: number, z: number, title: string) => {
        const part = mesh(new THREE.LatheGeometry(profile.map(p => new THREE.Vector2(...p)), 32), m, title)
        part.position.set(x, .001, z); root.add(part)
      }
      if (item.id === 'dining') {
        pottery([[0,0],[.072,0],[.079,.009],[.117,.027],[.145,.052],[.149,.068],[.142,.069],[.137,.057],[.109,.033],[.066,.015],[0,.015]],
          glaze, -.115, .105, 'Essplatz · gedrehte Steinzeugschale')
        pottery([[0,0],[.053,0],[.079,.032],[.068,.117],[.043,.161],[.031,.190],[.034,.200],[.027,.201],[.023,.190],[.032,.165],[.056,.090],[.046,.020],[0,.017]],
          vaseGlaze, .126, -.092, 'Essplatz · schmale Keramikvase')
        // Three slender, matte branch silhouettes as one batch, not extra light sources.
        const branches = []
        for (let i = 0; i < 3; i++) {
          const start = new THREE.Vector3(.126, .177, -.092)
          const end = new THREE.Vector3(.126 + (i - 1) * .083, .353 + i * .027, -.102 + (i % 2 ? .052 : -.015))
          const path = new THREE.QuadraticBezierCurve3(start, start.clone().lerp(end, .55).add(new THREE.Vector3(.015, .015, 0)), end)
          branches.push(new THREE.TubeGeometry(path, 8, .0018, 4))
        }
        const combined = mergeGeometries(branches)
        if (combined) root.add(mesh(combined, twig, 'Essplatz · drei feine Zweige'))
        branches.forEach(g => g.dispose())
      } else {
        const cover = mesh(new RoundedBoxGeometry(.18, .018, .22, 1, .003), rim, 'Couchtisch · Leineneinband')
        const pages = mesh(new THREE.BoxGeometry(.172, .012, .210), bookPages, 'Couchtisch · Buchblock')
        cover.rotation.y = pages.rotation.y = -.22
        cover.position.set(-.084, .009, .021); pages.position.set(-.084, .009, .025)
        root.add(cover, pages)
        pottery([[0,0],[.027,0],[.037,.013],[.041,.051],[.038,.052],[.035,.037],[.026,.009],[0,.009]],
          glaze, .125, -.081, 'Couchtisch · kleine Keramikschale')
      }
      // Keep clicks on any small accessory attached to the existing plan item.
      for (const child of root.children) child.userData.furniture = item.id
      return root
    },
    loungeRug() {
      const group = new THREE.Group()
      group.name = 'EG-Wollteppich-Wohnbereich'
      group.position.set(2.08, .0056, 8.00)
      const binding = mesh(new RoundedBoxGeometry(2.46, .010, 2.38, 2, .0045), border, 'Teppich · eingefasster Rand')
      const field = mesh(new RoundedBoxGeometry(2.41, .004, 2.33, 2, .0019), rug, 'Teppich · Wollstruktur')
      field.position.y = .0052
      field.userData.rugReceiver = true
      group.add(binding, field)
      return group
    },
    gallery(floor: FloorId) {
      return (prints[floor] ?? []).map(print => {
        const { h, w } = print, group = new THREE.Group()
        group.name = 'Wandbild · ' + print.id
        group.position.set(print.side === 'west' ? house.west + .009 : house.east - .009, elevations[floor] + print.height, print.south)
        group.rotation.y = print.side === 'west' ? Math.PI / 2 : -Math.PI / 2
        group.add(mesh(new RoundedBoxGeometry(w, h, .015, 1, .003), rim, 'Bilderrahmen'))
        const mat = mesh(new THREE.PlaneGeometry(w - .023, h - .023), paper, 'Passepartout')
        mat.position.z = .008
        group.add(mat)
        const panelW = w - .10, panelH = h - .115, left = -panelW / 2, right = panelW / 2, bottom = -panelH / 2
        const backdrop = mesh(new THREE.PlaneGeometry(panelW, panelH), ink[4], 'Kunstprint · Grundton')
        backdrop.position.z = .0084; backdrop.castShadow = false; group.add(backdrop)
        const horizon = new THREE.Shape()
        horizon.moveTo(left, bottom); horizon.lineTo(right, bottom); horizon.lineTo(right, panelH * .02)
        horizon.bezierCurveTo(right * .24, panelH * .29, left * .39, bottom * .2, left, panelH * .18); horizon.closePath()
        const field = mesh(new THREE.ShapeGeometry(horizon), ink[print.warm ? 1 : 3], 'Kunstprint · Landschaft')
        field.position.z = .0088; field.castShadow = false; group.add(field)
        const foreground = new THREE.Shape()
        foreground.moveTo(left, bottom); foreground.lineTo(right, bottom); foreground.lineTo(right, -panelH * .16)
        foreground.quadraticCurveTo(right * .36, -panelH * .33, left * .24, -panelH * .20)
        foreground.quadraticCurveTo(left * .65, -panelH * .11, left, -panelH * .24); foreground.closePath()
        const waves = mesh(new THREE.ShapeGeometry(foreground), ink[print.warm ? 0 : 2], 'Kunstprint · Vordergrund')
        waves.position.z = .0091; waves.castShadow = false; group.add(waves)
        const sun = mesh(new THREE.CircleGeometry(Math.min(panelW, panelH) * .15, 24), print.warm ? ink[0] : paper, 'Kunstprint · Sonne')
        sun.position.set(panelW * .16, panelH * .24, .0093); sun.castShadow = false; group.add(sun)
        return group
      })
    },
    pottedPlant(item: Furniture, elevation: number) {
      const root = new THREE.Group()
      root.name = `interior-${item.id}`
      root.position.set(item.x + item.width / 2, elevation, item.z + item.depth / 2)
      const h = item.height, spread = Math.min(item.width, item.depth) / 2, r = spread * .61, ph = Math.min(.25, h * .22)
      const ceramic = new THREE.LatheGeometry([
        new THREE.Vector2(0, .002), new THREE.Vector2(r * .74, .002), new THREE.Vector2(r * .79, ph * .065),
        new THREE.Vector2(r * .96, ph * .84), new THREE.Vector2(r, ph * .91), new THREE.Vector2(r, ph),
        new THREE.Vector2(r * .91, ph), new THREE.Vector2(r * .88, ph * .87), new THREE.Vector2(0, ph * .87),
      ], 96)
      const pos = ceramic.getAttribute('position')
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), z = pos.getZ(i), y = pos.getY(i)
        const rib = 1 - .025 * (.5 + .5 * Math.cos(Math.atan2(z, x) * 32)) * Math.sin(Math.PI * y / ph)
        pos.setXYZ(i, x * rib, y, z * rib)
      }
      ceramic.computeVertexNormals()
      const earth = mesh(new THREE.CylinderGeometry(r * .87, r * .87, .012, 36), soil, 'Keramiktopf · Erde')
      earth.position.y = ph * .92
      root.add(mesh(ceramic, pot, 'Gerippter Keramiktopf'), earth)
      for (let branch = 0; branch < 4; branch++) {
        const angle = branch * 2.40 + .16, reach = spread * (.21 + .042 * branch)
        const turn = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle))
        const at = (u: number) => turn.clone().multiplyScalar(reach * u * u).setY(ph * .94 + (h * (1 - .085 * branch) - ph - .16) * u)
        const curve = new THREE.QuadraticBezierCurve3(at(0), at(.52).lerp(new THREE.Vector3(0, h * .62, 0), .26), at(1))
        root.add(mesh(new THREE.TubeGeometry(curve, 9, .004 + .0013 * (4 - branch), 5, false), twig, 'Pflanze · Zweig'))
        for (let i = 0; i < 6; i++) {
          const t = .33 + i * .12, from = curve.getPoint(t)
          const swing = angle + (i % 2 ? .77 : -.96) + i * .12
          const direction = new THREE.Vector3(Math.cos(swing), .42 - .05 * i, Math.sin(swing)).normalize()
          const petioleEnd = from.clone().addScaledVector(direction, spread * .095)
          const brace = mesh(new THREE.CylinderGeometry(.0018, .0024, from.distanceTo(petioleEnd), 5), twig, 'Pflanze · Blattstiel')
          brace.position.copy(from).lerp(petioleEnd, .5)
          brace.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction)
          root.add(brace)
          const leaflet = mesh(leaf(spread * (.46 + .035 * (i % 3)), spread * (.29 + .03 * (i % 2))), greens[(branch + i) % greens.length], 'Pflanze · gebogenes Blatt')
          leaflet.position.copy(petioleEnd)
          leaflet.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), direction)
          leaflet.rotateZ((i % 2 ? -1 : 1) * .26)
          root.add(leaflet)
        }
      }
      // Batch repeated leaves/branches per material: seven draw calls per plant,
      // not one per leaf. Retain the picked furniture id on the merged parts.
      const plantParts = root.children.filter((child): child is THREE.Mesh => child instanceof THREE.Mesh)
      for (const finish of [twig, ...greens]) {
        const parts = plantParts.filter(child => child.material === finish)
        if (!parts.length) continue
        const batch = parts.map(child => { child.updateMatrix(); return child.geometry.applyMatrix4(child.matrix) })
        const combined = mergeGeometries(batch)
        if (!combined) continue
        root.remove(...parts); batch.forEach(geometry => geometry.dispose())
        const joined = mesh(combined, finish, finish === twig ? 'Pflanze · Stiele und Blattstiele' : 'Pflanze · gebogene Blätter')
        joined.userData.leafCount = finish === twig ? 0 : parts.length
        root.add(joined)
      }
      for (const child of root.children) child.userData.furniture = item.id
      return root
    },
  }
}

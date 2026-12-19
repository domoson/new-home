import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import type { Furniture } from './model'

// METOD 40 + 60 cm and two 20 mm covers; depth, plinth and worktop are assumptions.
export const coffeeStationSize = { width: 1.04, depth: .635, height: .91 } as const
// String Pocket Original: 60 × 50 × 15 cm with three shelves.
export const stringPocketSize = { width: .60, depth: .15, height: .50, bottom: 1.56 } as const
export const rocketSize = { width: .274, depth: .425, height: .360 } as const
export const lagomSize = { width: .130, depth: .210, height: .350 } as const

export const coffeeLabels = {
  'metod-coffee-station': { label: 'Kaffeestation · IKEA METOD / Reform', details: '40 + 60 cm und 2 × ca. 2 cm Seitenblende; Höhe und Tiefe vorläufig. Graublaues Linoleum, hellere Platte.' },
  'string-pocket-coffee': { label: 'String Pocket · dunkelgraublau', details: 'Drei Böden und zwei Drahtleitern · 60 × 15 × 50 cm (B × T × H)' },
  'rocket-appartamento': { label: 'Rocket Appartamento', details: 'Edelstahl, schwarze Kreise · 27,4 × 42,5 × 36 cm (B × T × H) ohne Arbeitsraum' },
  'lagom-p64': { label: 'OPTION-O LAGOM P64', details: 'Schwarz · 13 × 21 × 35 cm (B × T × H)' },
} as const
export function coffeeDetails(id: string) {
  return Object.hasOwn(coffeeLabels, id) ? coffeeLabels[id as keyof typeof coffeeLabels] : undefined
}

export function coffeeStationFurniture(wallFace: number, north: number): Furniture[] {
  const x = wallFace + .005
  const south = north + coffeeStationSize.width
  const appliance = (id: string, kind: Furniture['kind'], along: number, fromWall: number, size: typeof rocketSize | typeof lagomSize): Furniture => ({
    id, kind, x: x + fromWall, z: south - along - size.width, width: size.depth, depth: size.width, height: size.height, bottom: coffeeStationSize.height,
  })
  return [
    { id: 'metod-coffee-station', kind: 'cabinet', front: 'east', x, z: north, width: coffeeStationSize.depth, depth: coffeeStationSize.width, height: coffeeStationSize.height },
    { id: 'string-pocket-coffee', kind: 'bookcase', x: wallFace, z: north + (coffeeStationSize.width - stringPocketSize.width) / 2, width: stringPocketSize.depth, depth: stringPocketSize.width, height: stringPocketSize.height, bottom: stringPocketSize.bottom },
    appliance('rocket-appartamento', 'espresso', .145, .092, rocketSize),
    appliance('lagom-p64', 'machine', .730, .168, lagomSize),
  ]
}

export function buildCoffeeFurniture(item: Furniture, y: number, materials: T.Material[]) {
  const root = new T.Group()
  root.name = item.id
  // Local +Z points into the room (+world X), local +X toward the entry.
  root.position.set(item.x, y, item.z + item.depth)
  root.rotation.y = Math.PI / 2
  const mat = (name: string, color: string, roughness: number, metalness = 0) => {
    const m = new T.MeshStandardMaterial({ name, color, roughness, metalness })
    materials.push(m)
    return m
  }
  const add = (name: string, g: T.BufferGeometry, m: T.Material, x: number, y: number, z: number) => {
    const mesh = new T.Mesh(g, m)
    mesh.position.set(x, y, z); mesh.name = name
    mesh.castShadow = true; mesh.receiveShadow = true
    mesh.userData.furniture = item.id
    root.add(mesh)
    return mesh
  }
  const box = (name: string, m: T.Material, x: number, y: number, z: number, w: number, h: number, d: number, r = 0) =>
    add(name, r ? new RoundedBoxGeometry(w, h, d, 2, r) : new T.BoxGeometry(w, h, d), m, x + w / 2, y + h / 2, z + d / 2)
  const cyl = (name: string, m: T.Material, x: number, y: number, z: number, rad: number, len: number, axis: 'x' | 'y' | 'z' = 'y', upper = rad) => {
    const mesh = add(name, new T.CylinderGeometry(upper, rad, len, 24), m, x, y, z)
    if (axis === 'x') mesh.rotation.z = Math.PI / 2
    if (axis === 'z') mesh.rotation.x = Math.PI / 2
    return mesh
  }
  const rod = (name: string, m: T.Material, start: number[], end: number[], rad: number) => {
    const a = new T.Vector3(...start), b = new T.Vector3(...end), diff = b.clone().sub(a)
    const p = a.addScaledVector(diff, .5)
    const mesh = cyl(name, m, p.x, p.y, p.z, rad, diff.length())
    mesh.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), diff.normalize())
  }
  if (item.id === 'metod-coffee-station') {
    const blue = mat('Reform · Linoleum Graublau (angenähert)', '#657780', .91)
    const light = mat('Kaffeestation · helle Arbeitsplatte', '#b6beba', .79)
    const edge = mat('Reform · Eichenkante', '#b28e63', .67)
    const shadow = mat('METOD · Fugen und Sockel', '#383f42', .87)
    box('Sockel', shadow, .037, 0, .036, .966, .08, .516, .002)
    box('Korpus', shadow, .020, .080, .004, 1, .80, .596)
    for (const x of [0, 1.02]) box('20 mm Seitenblende', blue, x, .080, 0, .020, .80, .611, .0017)
    for (const [x, w] of [[.023,.594],[.623,.394]]) {
      box('Eichenkante', edge, x, .083, .597, w, .794, .021, .002)
      box('Linoleumfront', blue, x + .0013, .0843, .6182, w - .0026, .7914, .003, .001)
      cyl('Runde Griffmulde · Eiche', edge, x + w / 2, .784, .6221, .023, .0016, 'z')
      cyl('Griffschatten', shadow, x + w / 2, .784, .6234, .015, .001, 'z')
    }
    box('Arbeitsplattenkante', edge, 0, .880, 0, 1.04, .025, .635, .0025)
    box('Helle Arbeitsplattenoberfläche', light, 0, .903, 0, 1.04, .007, .635, .0025)
    return root
  }

  if (item.id === 'string-pocket-coffee') {
    const blue = mat('String Pocket · dunkelgraublaue Böden', '#394957', .74)
    const wire = mat('String Pocket · lackierter Stahldraht', '#33414e', .48, .16)
    const paper = mat('Kaffeetüte · Kraftpapier', '#b48f63', .93)
    const cream = mat('Kaffeetüte · Papier creme', '#dbd2bd', .92)
    const terra = mat('Kaffeetüte · Papier Terrakotta', '#a8634b', .89)
    const ceramic = mat('Espressotassen · Keramik', '#ece7d9', .36)
    const glass = mat('Kaffeedose · getöntes Glas', '#5a4237', .33)
    const lid = mat('Kaffeedose · Holzdeckel', '#ad8961', .65)
    const ink = mat('Kaffee-Etikett', '#394849', .86)
    for (const x of [.003, .597]) {
      for (const z of [.004, .147]) rod('String Seitenrahmen',wire,[x,0,z],[x,.5,z],.003)
      for (let i=0;i<11;i++) rod('String Drahtsprosse',wire,[x,.004+i*.0492,.004],[x,.004+i*.0492,.146],.0026)
      for (const y of [.022,.473]) cyl('Wandlasche',wire,x,y,.004,.003,.008,'z')
    }
    const levels = [.056,.2036,.4004]
    levels.forEach((y,i) => box('String Pocket Boden '+(i+1),blue,.006,y,.004,.588,.014,.143,.0015))
    const bag = (x: number, y: number, m: T.Material, h: number, w: number) => {
      box('Kaffeebeutel',m,x,y,.042,w,h-.014,.055,.006)
      box('Falz',m,x+.004,y+h-.018,.060,w-.008,.018,.019,.002)
      box('Kaffeeetikett',cream,x+.010,y+.023,.0972,w-.020,.033,.0015,.001)
      box('Etikett · Textband',ink,x+.016,y+.041,.099,w-.032,.003,.001)
    }
    bag(.045,.2176,paper,.127,.072)
    bag(.132,.2176,terra,.141,.078)
    bag(.231,.2176,cream,.119,.068)
    cyl('Bohnendose',glass,.384,.2676,.073,.035,.100)
    cyl('Dosendeckel',lid,.384,.3216,.073,.037,.009)
    for (const x of [.134,.211,.290]) {
      cyl('Espressotasse',ceramic,x,.094,.084,.022,.048,'y',.028)
      cyl('Tassenöffnung',ink,x,.1182,.084,.022,.001)
      const handle = add('Tassengriff',new T.TorusGeometry(.012,.0027,8,16),ceramic,x+.031,.096,.084)
      handle.rotation.z = .12
    }
    cyl('Kleine Bohnendose',glass,.426,.448,.081,.026,.0672)
    cyl('Kleiner Dosendeckel',lid,.426,.485,.081,.028,.007)
    return root
  }

  const black = mat('Schwarz · seidenmatt', '#1d2022', .67, .10)
  const silver = mat('Edelstahl · gebürstet', '#c4c6c7', .33, .50)
  const chrome = mat('Edelstahl · poliert', '#d2d6d7', .22, .58)
  if (item.id === 'rocket-appartamento') {
    const face = mat('Manometer · cremeweiß', '#e7e4dc', .55)
    for (const x of [.033, .241]) for (const z of [.041,.324]) cyl('Gummifuß', black, x, .013, z, .015, .026)
    box('Chassis', silver, .007, .028, 0, .260, .290, .333, .009)
    box('Tassenablage', chrome, .008, .310, .010, .258, .011, .310, .003)
    for (const x of [.009,.256]) box('Tassenreling seitlich', chrome, x, .312, .012, .009, .048, .299, .004)
    box('Tassenreling hinten', chrome, .013, .312, .012, .248, .048, .008, .003)
    for (const side of [.0014, .2696]) {
      box('Edelstahl-Seitenblech', silver, side, .032, .005, .003, .283, .320, .001)
      for (let row = 0; row < 3; row++) for (let col = 0; col < 5; col++) {
        cyl('Schwarzer Einsatz', black, side < .1 ? .0006 : .2734, .103 + row * .061, .051 + col * .054 + (row === 1 ? .014 : 0), .0175, .0012, 'x')
      }
    }
    box('Tropfschale', silver, 0, .037, .329, .274, .032, .096, .006)
    box('Abtropfgitter', black, .014, .069, .336, .246, .002, .078, .002)
    for (let i=0;i<13;i++) box('Abtropfgitterlamelle', chrome, .018+i*.018, .071, .338, .010, .0015, .074)
    cyl('E61 Brühgruppe', chrome, .137, .218, .354, .036, .052, 'z')
    cyl('E61 Brühkopf', chrome, .137, .198, .373, .033, .062)
    cyl('Siebträger', silver, .137, .163, .374, .034, .012)
    rod('Siebträgerstiel', chrome, [.137,.163,.396],[.137,.158,.438], .007)
    rod('Schwarzer Siebträgergriff', black, [.137,.158,.435],[.137,.152,.509], .014)
    for (const x of [.046, .228]) {
      cyl('Ventilring', chrome, x, .265, .341, .024,.016,'z')
      cyl('Ventilknauf', black, x, .265, .359, .023,.023,'z',.020)
      rod('Lanze oben', chrome, [x,.231,.342],[x,.183,.367], .005)
      rod('Lanze unten', chrome, [x,.183,.367],[x < .1 ? x+.035 : x-.026,.103,.382], .0048)
    }
    cyl('Manometerring', chrome, .064,.102,.336,.020,.008,'z')
    cyl('Manometerzifferblatt', face, .064,.102,.341,.017,.002,'z')
    rod('Manometernadel', black,[.064,.102,.343],[.071,.111,.343],.0011)
    rod('Brühhebel',chrome,[.171,.184,.352],[.204,.18,.373],.0035)
    cyl('Hebelkappe',black,.207,.18,.375,.006,.014,'z')
    return root
  }
  // P64, not P80 / Mini: a single forward-raked cylindrical body, low
  // oval base, open single-dose funnel and fork below the short front chute.
  // Reference photos and dimensions: https://www.option-o.com/lagom-p64
  const body = mat('LAGOM P64 · schwarz eloxiert', '#26282b', .40, .40)
  const trim = mat('LAGOM P64 · schwarz gedrehte Flächen', '#35373b', .36, .44)
  const markings = mat('LAGOM P64 · Gravuren', '#8d9195', .6, .18)
  root.name = 'Option-O-LAGOM-P64-Black'
  const outline = new T.Shape()
  outline.moveTo(0,.065);outline.absarc(.065,.065,.065,Math.PI,2*Math.PI,false)
  outline.lineTo(.130,.145);outline.absarc(.065,.145,.065,0,Math.PI,false);outline.lineTo(0,.065)
  const base = new T.ExtrudeGeometry(outline,{depth:.014,bevelEnabled:false,curveSegments:22})
  const baseMesh = add('P64 ovale Fußplatte',base,trim,0,.014,0)
  baseMesh.rotation.x = Math.PI/2
  // Rotate a lathed cross section about the same axis from toe to funnel.
  const leaned = new T.Group(); root.add(leaned); leaned.name = 'P64 geneigtes Mahlwerk'
  const angle=.215, rimRadius=.040, baseY=.014
  leaned.position.set(.065,baseY,.065)
  leaned.rotation.x=angle
  const top=(lagomSize.height-baseY-rimRadius*Math.sin(angle))/Math.cos(angle)
  const revolve = (name:string, m:T.Material, profile:[number,number][]) => {
    const mesh=add(name,new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),64),m,0,0,0)
    leaned.add(mesh)
    return mesh
  }
  revolve('P64 einteiliges Gehäuse',body,[[0,.003],[.045,.003],[.050,.010],[.053,.022],[.053,top-.090],[.051,top-.086],[0,top-.086]])
  revolve('P64 Mahlgrad-Einstellring',trim,[[0,top-.087],[.052,top-.087],[.054,top-.085],[.054,top-.060],[.051,top-.057],[0,top-.057]])
  revolve('P64 offener Einfülltrichter',body,[[0,top-.061],[.038,top-.061],[.040,top-.056],[.040,top-.002],[.040,top],[.035,top],[.031,top-.010],[.018,top-.030],[.011,top-.036],[0,top-.039]])
  for(let i=0;i<33;i++){
    const a= -.89+i*1.78/32, len=i%4===0?.007:.0036
    const tick=box('P64 gravierte Skala',markings,.0535*Math.sin(a)-.00042,top-.066-len/2,.0535*Math.cos(a)-.0005,.00084,len,.001,.0002)
    tick.rotation.y=a
    leaned.add(tick)
  }
  const chute = add('P64 Auswurfröhrchen',new T.CylinderGeometry(.010,.009,.057,32),trim,.065,.221,.165)
  chute.rotation.x=-.22
  const mouth = cyl('P64 Auswurföffnung',black,.065,.193,.171,.007,.0018);mouth.rotation.x=-.22
  cyl('P64 Drehzahlregler',trim,.013,.046,.069,.015,.017,'x')
  cyl('P64 gerändelter Drehknopf',body,.006,.046,.069,.013,.009,'x')
  cyl('P64 Starttaste',black,.112,.060,.071,.008,.005,'x')
  const fork = new T.Shape()
  const fc=.065,fz=.181,ro=.052,ri=.043
  for(let i=0;i<=24;i++){let a=Math.PI+i*Math.PI/24;const p=[fc+ro*Math.cos(a),fz+ro*Math.sin(a)] as const;if(i===0)fork.moveTo(...p);else fork.lineTo(...p)}
  for(let i=0;i<=24;i++){let a=2*Math.PI-i*Math.PI/24;fork.lineTo(fc+ri*Math.cos(a),fz+ri*Math.sin(a))}
  fork.closePath()
  const forkMesh=add('P64 offene Siebträgergabel',new T.ExtrudeGeometry(fork,{depth:.009,bevelEnabled:false}),trim,0,.121,0)
  forkMesh.rotation.x=Math.PI/2
  box('P64 Gabelhalter',body,.052,.109,.128,.026,.015,.022,.002)
  return root
}

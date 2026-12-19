import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import type { Furniture } from './model'
import type { ColliderShape, DoorModel } from './scene'
import { cleaningDock, cleaningNiche as layout, cleaningRobot } from './cleaningNiche'

export function buildCleaningNiche(item: Furniture, elevation: number, materials: THREE.Material[]) {
  const group = new THREE.Group()
  group.name = item.id
  const doors: DoorModel[] = []
  const colliders: ColliderShape[] = []
  const material = (name: string, color: string, roughness: number, metalness = 0) => {
    const m = new THREE.MeshStandardMaterial({ name, color, roughness, metalness })
    materials.push(m)
    return m
  }
  const front = material('Putzschrank · Greige matt', '#c4bbac', .52)
  const oakEdge = material('Putzschrank · Eichenkante', '#aa7d52', .68)
  const inside = material('Putzschrank · helles Furnier', '#d2bea3', .78)
  const dark = material('Putzschrank · Griffmulde', '#584e3f', .60)
  const dockShell = material('Wischstation · Warmweiß', '#f4f3ed', .42)
  const dockBase = material('Wischstation · Graphit', '#464945', .51)
  const tank = material('Wischstation · zwei entnehmbare Tanks', '#b6c3bd', .33)
  const indicator = material('Wischstation · Status', '#a8dcca', .40)
  const cloth = material('Putzschrank · Mikrofasertücher', '#9caa85', .90)
  const woven = material('Putzschrank · Aufbewahrungsbox', '#b79972', .84)
  const bottle = material('Putzschrank · Flaschen', '#a3a786', .47)

  const mesh = (name: string, geom: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, parent = group) => {
    const part = new THREE.Mesh(geom, mat)
    part.name = name
    part.position.set(x, y, z)
    part.castShadow = true; part.receiveShadow = true
    part.userData.furniture = item.id
    parent.add(part)
    return part
  }
  const localBox = (name: string, x: number, y: number, z: number, w: number, h: number, d: number, mat: THREE.Material, radius = .008) =>
    mesh(name, new RoundedBoxGeometry(w,h,d,2,Math.min(radius,w/3,h/3,d/3)), mat, item.x+x+w/2,elevation+y+h/2,item.z+z+d/2)
  const cyl = (name: string, x: number, y: number, z: number, radius: number, height: number, m: THREE.Material) =>
    mesh(name, new THREE.CylinderGeometry(radius,radius,height,40),m,item.x+x,elevation+y,item.z+z)
  const solid = (x: number,y: number,z: number,w: number,h: number,d: number) =>
    colliders.push({ position: new THREE.Vector3(item.x+x+w/2,elevation+y+h/2,item.z+z+d/2), size: new THREE.Vector3(w,h,d), rotation: new THREE.Quaternion() })

  // No plinth, carcass or door crossing the floor-level exit. The walls form
  // the lower compartment; only the upper storage gets a furniture carcass.
  const shelfTop = layout.shelfBottom + .024
  localBox('Putzschrank · Trennboden',.006,layout.shelfBottom,.008,.588,.024,.565,inside)
  localBox('Putzschrank · sichtbare Eichenkante',.005,layout.shelfBottom,.568,.59,.024,.011,oakEdge)
  for (const x of [.006,.574]) localBox('Putzschrank · Korpusseite',x,shelfTop,.008,.020,item.height-shelfTop-.025,.567,inside)
  for (const y of [1.435,1.79,2.18,item.height-.027]) localBox('Putzschrank · Einlegeboden',.024,y,.013,.552,.020,.536,inside)
  localBox('Putzschrank · oberer Passstreifen',.006,item.height-.028,.570,.588,.026,.027,front)
  solid(.006,layout.shelfBottom,.008,.588,item.height-layout.shelfBottom,.565)

  for (let i=0;i<4;i++) localBox('Putzschrank · gefaltetes Tuch',.055,1.082 + i*.027,.225,.214,.027,.167,i%2 ? cloth : dockShell,.022)
  localBox('Putzschrank · Ersatzpads',.33,1.077,.215,.21,.113,.19,woven,.016)
  localBox('Putzschrank · Vorratsbox',.06,1.465,.12,.43,.20,.31,woven,.022)
  localBox('Putzschrank · Griff der Vorratsbox',.232,1.576,.429,.083,.024,.003,dark,.003)
  for (const [i,x] of [.109,.22,.34,.46].entries()) {
    const y=1.812,z=.24 + .03*(i%2), h=.126+i*.021
    cyl('Putzmittel · Flasche',x,y+h/2,z,.031,h,i%2?bottle:dockShell)
    cyl('Putzmittel · Deckel',x,y+h+.011,z,.016,.026,dark)
    localBox('Putzmittel · Etikett',x-.025,y+.032,z+.027,.050,.055,.006,i%2 ? dockShell : cloth,.006)
  }
  localBox('Putzschrank · Nachfüllpackung',.10,2.207,.13,.38,.20,.235,woven,.014)

  const {x,z,width,depth,height}=cleaningDock
  localBox('Wischstation · Basis und Waschwanne',x,0,z,width,.045,depth,dockBase,.022)
  localBox('Wischstation · Gehäuse',x+.002,.039,z+.008,width-.004,height-.039,.280,dockShell,.025)
  localBox('Wischstation · Ladeöffnung',x+.023,.043,z+.287,width-.046,.119,.019,dockBase,.012)
  localBox('Wischstation · Servicedeckel',x+.011,.251,z+.288,width-.022,.042,.016,dockShell)
  for (const dx of [.014,.197]) {
    localBox('Wischstation · Wassertank',x+dx,.343,z+.022,.172,.151,.244,tank,.018)
    localBox('Wischstation · Tankgriff',x+dx+.046,.485,z+.105,.083,.017,.031,dockBase)
  }
  localBox('Wischstation · Statusleiste',x+.146,.281,z+.305,.092,.008,.004,indicator)
  cyl('Wischroboter · Stoßfänger',cleaningRobot.x,.055,cleaningRobot.z,cleaningRobot.diameter/2,.055,dockBase)
  cyl('Wischroboter · Gehäuse',cleaningRobot.x,.080,cleaningRobot.z,cleaningRobot.diameter/2-.003,.032,dockShell)
  cyl('Wischroboter · Bedientaste',cleaningRobot.x+.032,.096,cleaningRobot.z+.064,.012,.003,indicator)
  localBox('Wischroboter · Frontsensor',cleaningRobot.x-.052,.048,cleaningRobot.z+.167,.104,.022,.010,dockBase,.007)
  localBox('Putzschrank · seitliche Steckdose',.537,.755,.046,.048,.064,.010,dockShell)
  localBox('Putzschrank · Steckdoseneinsatz',.549,.772,.054,.023,.023,.003,dockBase,.008)
  solid(x,0,z,width,height,.292)

  const leaf = (suffix: string, title: string, bottom: number, top: number, handleY: number) => {
    const pivot = new THREE.Group(), width = item.width - .012, height=top-bottom, depth=.021
    const id = `EG-cleaning-${suffix}`
    pivot.name = id + '-hinge'
    pivot.position.set(item.x + item.width - .006, elevation + bottom, item.z + item.depth + .002)
    pivot.rotation.y = Math.PI
    group.add(pivot)
    const center = new THREE.Vector3(width/2,height/2,0)
    const door = mesh(id+'-leaf',new RoundedBoxGeometry(width,height,depth,3,.004),front,...center.toArray(),pivot)
    door.userData.mirrorOccluder = true
    // A recessed pull on the free edge, front is -Z in hinge-local coordinates.
    mesh(id+'-recessed-pull',new RoundedBoxGeometry(.024,.108,.006,2,.002),dark,width-.051,handleY,-.012,pivot)
    mesh(id+'-oak-pull',new RoundedBoxGeometry(.009,.087,.009,2,.003),oakEdge,width-.046,handleY,-.014,pivot)
    doors.push({id,label:`EG · Putzschrank · ${title}`,kind:'door',pivot,closedAngle:Math.PI,direction:1,
      amount:0,open:false,size:new THREE.Vector3(width,height,depth),center,position:pivot.position.clone(),object:door,sliding:false})
  }
  leaf('service','Wassertanks',layout.exitHeight,layout.shelfBottom-.004,.575)
  leaf('upper','Putzmittel',shelfTop+.004,item.height-.030,.206)
  return { group, doors, colliders }
}

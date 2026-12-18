import * as THREE from 'three'
import { existingBuildings } from './existingSiteData'
import { legacyToSurveySite } from './siteSurvey'
import type { SitePoint, Vertex } from './existingSiteData'

export const oldOutlines = existingBuildings.flatMap(b => b.surfaces.filter(s => s.type === 'ground')
  .map(s => s.vertices.map(([x,,z]): SitePoint => legacyToSurveySite(x,z))))

// Project to the dominant plane for triangulation only. Keep the actual 3D vertices:
// some faces are concave and the source is not an orthogonal box.
function faceGeometry(vertices: Vertex[]) {
  const points = vertices.map(v => new THREE.Vector3(...v))
  const normal = new THREE.Vector3()
  points.forEach((v,i) => normal.add(new THREE.Vector3().crossVectors(v,points[(i+1)%points.length])))
  const components = normal.toArray().map(Math.abs)
  const drop = components.indexOf(Math.max(...components))
  const contour = points.map(v => new THREE.Vector2(drop === 0 ? v.z : v.x,drop === 1 ? v.z : v.y))
  const indices = THREE.ShapeUtils.triangulateShape(contour,[]).flat()
  const geometry = new THREE.BufferGeometry().setFromPoints(points)
  geometry.setIndex(indices); geometry.computeVertexNormals()
  return geometry
}

function clip(vertices: Vertex[], upper: boolean) {
  const split = 2.67, out: Vertex[] = []
  vertices.forEach((p,i) => {
    const q = vertices[(i+1)%vertices.length]
    if ((p[1] > split) === upper) out.push(p)
    if ((p[1] > split) !== (q[1] > split)) {
      const t = (split-p[1])/(q[1]-p[1])
      out.push([p[0]+t*(q[0]-p[0]),split,p[2]+t*(q[2]-p[2])])
    }
  })
  return out
}

export function addExistingBuildings(site: THREE.Group) {
  // Re-register the complete stock assembly, including its façade details,
  // rather than moving the existing house with the proposed party wall.
  const target = new THREE.Group()
  const [x,z] = legacyToSurveySite(0,0), [xx,xz] = legacyToSurveySite(1,0), [zx,zz] = legacyToSurveySite(0,1)
  target.matrixAutoUpdate = false
  target.matrix.set(xx-x, 0, zx-x, x, 0, 1, 0, 0, xz-z, 0, zz-z, z, 0, 0, 0, 1)
  site.add(target)
  const surface = (color: string) => new THREE.MeshStandardMaterial({ color, roughness: .86, side: THREE.DoubleSide })
  const plaster = surface('#eee8dd'), timber = surface('#974c3f'), joint = surface('#6b3029')
  const roof = surface('#504d4b'), trim = surface('#373b3c'), frame = surface('#f3f2e9'), red = surface('#843736')
  const glass = surface('#637880'), metal = surface('#81847f')
  const mesh = (parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material) => {
    const obj = new THREE.Mesh(geometry,material)
    obj.castShadow = true; obj.receiveShadow = true; parent.add(obj)
    return obj
  }
  for (const building of existingBuildings) {
    const group = new THREE.Group()
    group.name = 'bestand-' + building.id; group.userData.sourceId = building.sourceId
    target.add(group)
    for (const { type, vertices } of building.surfaces) {
      if (type === 'ground') continue
      if (type === 'roof') {
        mesh(group,faceGeometry(vertices),roof).name = 'lod2-roof'
      } else if (building.id === 'house' && vertices.some(([,y]) => y > 4)) {
        for (const upper of [false,true]) {
          const face = clip(vertices,upper)
          if (face.length >= 3) mesh(group,faceGeometry(face),upper ? timber : plaster).name = 'lod2-wall'
        }
      } else {
        mesh(group,faceGeometry(vertices),plaster).name = 'lod2-wall'
      }
    }
    // LoD2 garage base is 6 cm above house base; close the plinth to the level app terrain.
    if (building.id === 'garage') {
      const outline = building.surfaces.find(s => s.type === 'ground')!.vertices
      outline.forEach((p,i) => {
        const q = outline[(i+1)%outline.length]
        mesh(group,faceGeometry([p,q,[q[0],0,q[2]],[p[0],0,p[2]]]),trim)
      })
    }
  }

  // Street-facing details are approximate, based on the supplied exterior view;
  // no invented rooms, back windows or interior access.
  const along = ([x,z]: SitePoint,[endX,endZ]: SitePoint) => {
    const group = new THREE.Group()
    group.position.set(x,0,z); group.rotation.y = -Math.atan2(endZ-z,endX-x)
    target.add(group)
    return (at: number,y: number,out: number,w: number,h: number,d: number,material: THREE.Material) => {
      const obj = mesh(group,new THREE.BoxGeometry(w,h,d),material)
      obj.position.set(at+w/2,y+h/2,out+d/2)
      return obj
    }
  }
  const front = along([-3.85,13.85],[7.603,12.452])
  const west = along([-5.278,2.992],[-3.85,13.85])
  const east = along([7.603,12.452],[6.174,1.638])
  const window = (add: typeof front, x: number,y: number,w: number,h: number,count: number, dark = false) => {
    const casing = dark ? red : frame
    add(x,y,0,w,h,.067,casing)
    for (let i=0;i<count;i++) add(x+i*w/count+.054,y+.074,.067,w/count-.108,h-.148,.014,glass)
    add(x-.06,y-.05,-.015,w+.12,.06,.19,casing)
  }
  for (let y=2.71;y<5.84;y+=.133) {
    front(0,y,0,11.53,.014,.017,joint)
    east(0,y,-.035,10.9,.014,.065,joint)
    west(2.23,y,-.01,8.7,.014,.028,joint)
  }
  front(-.29,5.63,-.12,12.13,.19,.59,frame)
  front(-.29,5.8,.4,12.13,.115,.115,trim)
  front(11.04,.05,.058,.082,5.64,.082,joint)
  for (const x of [1.01,4.0,7.99]) window(front,x,4.05,2.13,1.41,2)
  for (const [x,w,count] of [[2.3,3.33,4],[7.72,.91,1]]) {
    window(front,x,1.0,w,1.57,count,true)
    for (const edge of [x-.84,x+w+.04]) front(edge,1,.022,.8,1.57,.083,red)
  }
  window(east,.72,.95,1.07,1.48,1,true)
  window(east,2.62,3.72,1.11,1.64,1)
  window(east,5.91,3.8,.85,1.52,1)
  window(east,4.68,7.13,1.44,.81,2)
  window(west,4.62,7.13,1.44,.8,2)
  window(west,4.35,3.84,1.95,1.5,2)
  window(west,5.64,.94,1.72,1.51,2,true)
  for (const x of [4.78,7.39]) west(x,.94,.023,.82,1.51,.06,red)
  for (const x of [7.6,9.78]) {
    front(x,8.17,-5.7,.47,1.16,.52,metal)
    front(x-.047,9.33,-5.747,.564,.09,.614,trim)
  }
  for (let j=0;j<17;j++) {
    const d = .19+j*.31
    front(0,5.91+d*.512,-d,11.53,.036,.048,trim)
  }
  // Two rectangular collector fields are visible on the southern roof in the aerial.
  for (const [x,w,count] of [[2.38,4.75,5],[7.68,1.8,2]]) {
    for (let i=0;i<count;i++) {
      const offset = x+i*w/count
      const panel = front(offset,7.31,-3.78,w/count-.02,.105,2.28,trim)
      panel.rotation.x = .476
      front(offset+.043,7.44,-3.74,w/count-.106,.03,2.18,glass).rotation.x=.476
    }
  }
  const entry = along([7.287,9.781],[8.812,9.631])
  entry(.18,.05,.01,1.05,2.2,.12,red); entry(.27,.65,.13,.87,1.36,.02,glass)
  for (let j=0;j<16;j++) {
    const x = (j+.5)/16
    entry(.27+j*.87/16,2.0,.13,.87/16,.12*Math.sqrt(1-(2*x-1)**2),.02,glass)
  }
  entry(.205,.93,.12,.038,.18,.07,metal)
  const garage = along([8.864,10.067],[12.119,9.73])
  for (const x of [.15,1.65]) {
    garage(x,.05,.01,1.47,2.21,.08,red)
    for (const y of [.22,1.22]) garage(x+.09,y,.09,1.28,.84,.025,joint)
  }
  const fence = along([-14.32,23.47],[13.65,20.79])
  const iron = surface('#636e63')
  for (let i=0;i<26;i++) fence(i*.96,0,0,.048,1.05,.048,iron)
  for (const h of [.07,.44,.84,.99]) fence(0,h,0,24.1,.017,.017,iron)
  for (let i=0;i<2;i++) {
    const start = 24.1+i*1.98
    for (const h of [.08,.95]) fence(start,h,.02,1.97,.055,.05,metal)
    for (let k=0;k<12;k++) fence(start+k*.177,.08,.022,.023,.93,.025,metal)
  }
  garage(1.59,1.04,.12,.17,.047,.05,metal)
  garage(-1.61,2.71,.03,4.99,.11,1.17,roof).rotation.x = .96
  for (let j=0;j<5;j++) garage(-1.61,3.20-j*.184,.33+j*.133,4.99,.035,.083,trim)
}

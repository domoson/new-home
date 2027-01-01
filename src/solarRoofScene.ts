import * as THREE from 'three'
import { roofOuterElevation } from './model'
import { pitchRad, roofZ, solarModule, solarPanelsFor } from './solarRoof'

// Batched frame and glass; the cell pattern is a small texture instead of per-cell meshes.
export function makeSolarRoof(materials: THREE.Material[], textures: THREE.Texture[], bathPlan?: import('./familyWindows').BathPlan) {
  const solarPanels = solarPanelsFor(bathPlan)
  const group = new THREE.Group()
  group.name = 'solar-roof-east'
  const canvas = document.createElement('canvas')
  canvas.width = 288; canvas.height = 448
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.fillStyle = '#292e33'; ctx.fillRect(0,0,288,448)
    const shades = ['#1b2430','#202936','#222a35','#202a37','#1e2631']
    for (let row=0; row<16; row++) for (let col=0; col<6; col++) {
      const x=6+col*46, y=8+row*27+(row>7?3:0)
      ctx.fillStyle = shades[(row*7+col*3+Math.floor(row/5))%shades.length]
      ctx.fillRect(x,y,44,25)
      ctx.fillStyle = '#37404a'
      for (let bus=1; bus<3; bus++) ctx.fillRect(x+bus*14,y,.38,25)
    }
  }
  const portrait = new THREE.CanvasTexture(canvas)
  portrait.colorSpace = THREE.SRGBColorSpace; portrait.anisotropy = 4
  const landscape = portrait.clone(); landscape.center.set(.5,.5); landscape.rotation = Math.PI / 2
  textures.push(portrait, landscape)
  const frame = new THREE.MeshStandardMaterial({ color:'#22272b', metalness:.53, roughness:.49 })
  const glass = [portrait,landscape].map(map=>new THREE.MeshStandardMaterial({ color:'#c4d2e0', map, metalness:.26, roughness:.30 }))
  materials.push(frame,...glass)
  const frameMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1), frame, solarPanels.length)
  frameMesh.name = 'solar-module-black-frames'; frameMesh.castShadow = true; frameMesh.receiveShadow = true
  const offset = .07
  function pose(p: typeof solarPanels[number], h:number, scale:THREE.Vector3) {
    const z = roofZ(p.side,p.t+p.length/2)
    const rotation = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),p.side==='north'?-pitchRad:pitchRad)
    const normal = new THREE.Vector3(0,1,0).applyQuaternion(rotation)
    const point = new THREE.Vector3(p.x+p.width/2, roofOuterElevation(z), z).addScaledVector(normal,h)
    return new THREE.Matrix4().compose(point,rotation,scale)
  }
  solarPanels.forEach((p,i)=>frameMesh.setMatrixAt(i,pose(p,offset+solarModule.thickness/2,new THREE.Vector3(p.width,solarModule.thickness,p.length))))
  group.add(frameMesh)
  for(const side of ['north','south'] as const){
    const panels=solarPanels.filter(p=>p.side===side)
    if (!panels.length) continue
    const index=panels[0].portrait ? 0 : 1
    const geom=new THREE.PlaneGeometry(1,1); geom.rotateX(-Math.PI/2)
    const faces=new THREE.InstancedMesh(geom,glass[index],panels.length)
    faces.name=`solar-glass-${side}`;faces.receiveShadow=true
    panels.forEach((p,i)=>faces.setMatrixAt(i,pose(p,offset+solarModule.thickness+.001,new THREE.Vector3(p.width-.028,1,p.length-.028))))
    group.add(faces)
  }
  return group
}

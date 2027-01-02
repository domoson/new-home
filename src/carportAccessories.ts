import * as THREE from 'three'
import { eastBikeRacks, eastBinContents, eastBinHeight } from './parking'
import type { SiteRect } from './parking'

type Finish = (color: string) => THREE.Material
type V3 = [number, number, number]

function details(parent: THREE.Group, ground: number) {
  const shapes = {
    box: new THREE.BoxGeometry(1,1,1),
    tube: new THREE.CylinderGeometry(1,1,1,8),
    torus: new THREE.TorusGeometry(1,.060,7,30),
  }
  const batches = new Map<string,{ kind: keyof typeof shapes; finish: THREE.Material; matrices: THREE.Matrix4[] }>()
  const put = (kind: keyof typeof shapes, finish: THREE.Material, p: V3, size: V3, rotation = new THREE.Quaternion()) => {
    const key = `${kind}:${finish.uuid}`
    const batch = batches.get(key) ?? { kind, finish, matrices: [] }
    batch.matrices.push(new THREE.Matrix4().compose(new THREE.Vector3(p[0],ground+p[1],p[2]),rotation,new THREE.Vector3(...size)))
    batches.set(key,batch)
  }
  return {
    panel(x:number,y:number,z:number,w:number,h:number,d:number, finish:THREE.Material) { put('box',finish,[x+w/2,y+h/2,z+d/2],[w,h,d]) },
    rod(a:V3,b:V3,r:number,finish:THREE.Material){
      const p=new THREE.Vector3(...a), q=new THREE.Vector3(...b), delta=q.clone().sub(p)
      const dir=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),delta.clone().normalize())
      put('tube',finish,p.lerp(q,.5).toArray(),[r,delta.length(),r],dir)
    },
    tyre(x:number,y:number,z:number,r:number,finish:THREE.Material){
      put('torus',finish,[x,y,z],[r,r,r],new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),Math.PI/2))
    },
    finish(name:string){
      for(const {kind,finish,matrices} of batches.values()) {
        // Scene owns each mesh's geometry; clone the shared templates before disposal.
        const mesh=new THREE.InstancedMesh(shapes[kind].clone(),finish,matrices.length)
        matrices.forEach((value,i)=>mesh.setMatrixAt(i,value));mesh.instanceMatrix.needsUpdate=true
        mesh.castShadow=true;mesh.receiveShadow=true;mesh.name=name;parent.add(mesh)
      }
      for(const shape of Object.values(shapes)) shape.dispose()
    },
  }
}

export function addEastBicycles(parent: THREE.Group, ground: number, material: Finish) {
  const group = new THREE.Group();group.name='carport-east-bicycle-racks';parent.add(group)
  const b = details(group,ground), tire = material('#2e3230'), alloy = material('#9b9e91'), rack = material('#515953'), grip = material('#403c38')
  const headlight = material('#eeece1'), taillight = material('#a44335')
  for(const bike of eastBikeRacks) {
    const {x,z,wheelbase,radius,handleHeight}=bike, rear=z, front=z+wheelbase, axle=radius+.018, body=material(bike.color)
    const crank:V3=[x,axle+.04,z+.39], seat:V3=[x,.748,z+.29], head:V3=[x,.775,z+.89]
    for(const zz of [rear,front]) {
      b.tyre(x,axle,zz,radius,tire)
      const hub:V3=[x,axle,zz];b.rod([x-.056,axle,zz],[x+.056,axle,zz],.018,rack)
      for(let i=0;i<10;i++) {
        const a=i*Math.PI/5
        b.rod(hub,[x,axle+(radius-.023)*Math.cos(a),zz+(radius-.023)*Math.sin(a)],.0024,alloy)
      }
    }
    for(const [a,end] of [[seat,head],[head,crank],[crank,seat],[seat,[x,axle,rear]],[crank,[x,axle,rear]],[head,[x,axle,front]]] as [V3,V3][]) b.rod(a,end,.020,body)
    b.rod(seat,[x,.865,z+.245],.015,alloy)
    b.panel(x-.065,.861,z+.115,.13,.035,.23,grip)
    b.rod(head,[x,handleHeight,front-.10],.019,alloy)
    b.rod([x-.278,handleHeight,front-.1],[x+.278,handleHeight,front-.1],.015,rack)
    for(const s of [-1,1]) {
      b.rod([x+s*.21,handleHeight,front-.1],[x+s*.30,handleHeight,front-.1],.023,grip)
      b.rod([x+s*.11,.018,front],[x+s*.11,.263,front],.014,rack)
    }
    b.rod([x-.11,.263,front],[x+.11,.263,front],.014,rack)
    b.panel(x-.165,.012,front-.16,.33,.016,.32,rack)
    b.rod([x-.092,crank[1],crank[2]],[x+.092,crank[1],crank[2]],.030,rack)
    b.panel(x+.08,crank[1]-.035,crank[2]-.07,.095,.028,.13,grip)
    b.panel(x-.026,.715,front-.097,.052,.045,.02,headlight)
    b.panel(x-.024,.807,rear-.030,.048,.035,.026,taillight)
  }
  b.finish('carport-bicycle-detail')
}

export function addEastBinCabinet(parent: THREE.Group, ground: number, bins: SiteRect, wood: THREE.Material, timberBeam: THREE.Material, metal: THREE.Material, material: Finish) {
  const group=new THREE.Group();group.name='tonnenbox-east-drei-tonnen';parent.add(group)
  const b=details(group,ground), {x,z,width:w,depth:d}=bins
  const limestone=material('#b5b2a7'), shadow=material('#544c43'), black=material('#333632')
  const siding=(X:number,Y:number,Z:number,W:number,H:number,D:number)=>b.panel(X,Y,Z,W,H,D,wood)
  if(eastBinHeight<1.5){
    // Low ventilated enclosure, three independently hinged lids and doors.
    // No shelving above the bins: lids can be opened in place. Flush pavers
    // below avoid lifting a loaded 240-l bin over a raised plinth.
    const h=eastBinHeight
    b.panel(x+w-.045,.025,z+.02,.029,h-.085,d-.04,shadow)
    for(const Z of [z+.014,z+d-.052])for(let dx=.016;dx<w-.04;dx+=.062)siding(x+dx,.025,Z,.044,h-.082,.038)
    for(let dz=.02;dz<d-.045;dz+=.061)siding(x+w-.043,.025,z+dz,.032,h-.085,.044)
    for(const bin of eastBinContents){
      const m=material(bin.color), start=bin.z-.065, end=Math.min(z+d-.012,start+bin.pitch-.008)
      b.panel(bin.x+.018,.062,bin.z+.020,bin.d-.035,bin.h-.12,bin.w-.04,m)
      b.panel(bin.x,bin.h-.040,bin.z,bin.d,.040,bin.w,m)
      for(const Z of [bin.z+.038,bin.z+bin.w-.038])b.rod([bin.x+bin.d-.082,.097,Z-.020],[bin.x+bin.d-.082,.097,Z+.020],.092,black)
      for(let dz=start+.014;dz<end-.019;dz+=.061)siding(x+.013,.033,dz,.028,h-.097,.045)
      for(const H of [.10,h-.15])b.panel(x+.039,H,start+.01,.022,.035,end-start-.02,timberBeam)
      b.panel(x+.006,h-.055,start,w-.012,.038,end-start,metal)
      b.rod([x-.001,.88,end-.085],[x-.001,1.015,end-.085],.007,metal)
      b.rod([x+.065,h-.007,(start+end)/2-.055],[x+.065,h-.007,(start+end)/2+.055],.007,metal)
    }
    b.finish('tonnenbox-low-ventilated');return
  }
  b.panel(x,0,z,w,.045,d,limestone)
  b.panel(x+.014,1.790,z+.014,w-.028,.037,d-.028,timberBeam)
  b.panel(x,1.827,z,w,.058,d,metal)
  b.panel(x+.012,1.497,z+.055,w-.063,.039,d-.11,timberBeam)
  b.panel(x+w-.070,.06,z+.05,.021,1.74,d-.10,shadow)
  for(const X of [x+.015,x+w-.061]) for(const Z of [z+.016,z+d-.062]) siding(X,.06,Z,.046,1.745,.046)
  for(const Z of [z+.015,z+d-.059]) for(let dx=.064;dx<w-.075;dx+=.068) siding(x+dx,.091,Z,.044,1.69,.041)
  for(let dz=.067;dz<d-.07;dz+=.073) siding(x+w-.044,.091,z+dz,.032,1.69,.045)
  for(const bin of eastBinContents) {
    const m=material(bin.color)
    b.panel(bin.x+.018,.062,bin.z+.020,bin.d-.035,bin.h-.12,bin.w-.04,m)
    b.panel(bin.x,bin.h-.040,bin.z,bin.d,.040,bin.w,m)
    for(const Z of [bin.z+.038,bin.z+bin.w-.038]) b.rod([bin.x+bin.d-.082,.097,Z-.020],[bin.x+bin.d-.082,.097,Z+.020],.092,black)
    const doorStart=bin.z-.021, doorEnd=doorStart+bin.pitch-.038
    for(let dz=doorStart+.012;dz<doorEnd-.019;dz+=.063) {
      siding(x+.018,.100,dz,.026,1.346,.045)
      siding(x+.018,1.562,dz,.026,.220,.045)
    }
    for(const H of [.147,1.411,1.564,1.745]) b.panel(x+.037,H,doorStart,.03,.027,doorEnd-doorStart,timberBeam)
    b.rod([x+.006,1.192,doorEnd-.072],[x+.006,1.338,doorEnd-.072],.008,metal)
    b.rod([x+.008,1.676,doorEnd-.139],[x+.008,1.676,doorEnd-.052],.007,metal)
  }
  b.finish('tonnenbox-timber-and-storage-detail')
}

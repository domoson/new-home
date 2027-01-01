import * as T from 'three'
import { initialSettings as s } from '../context'
import { buildScene } from '../scene'
import { preloadPhotographicWood } from '../woodPhotos'
import fixtures from '../photoFixtures.json'

export const width = 2048
// A single low southerly sun. Keep the shadow camera and indirect bake in sync.
export const sunDir = new T.Vector3(.36,.67,1).normalize()
export const sunRGB = new T.Vector3(10,8.5,6.65)

// Shared by the offline tool and viewer. Work in metres relative to the house.
export async function study(exporting = false) {
  await preloadPhotographicWood()
  const model = buildScene('EG',true,true,true,false,true,{east:false},
    {east:s.windows,bathPlan:s.bathPlan,galleryPlan:s.galleryPlan},'shell',s.entryRecess)
  model.setInteriorCeiling('beams','plaster')
  model.setRaffstores(0,0)
  const house = model.group.getObjectByName('house-east')!
  model.group.position.copy(house.position).negate()
  model.group.updateMatrixWorld(true)
  const meshes:T.Mesh[] = [], lamps:number[] = [], faces:number[] = [], patches:number[] = []
  const p = new T.Vector3(), n = new T.Vector3(), a = new T.Vector3(), b = new T.Vector3()
  const points = new Map<string,number>()
  const skyline = new Uint16Array(width)
  let bottom=0
  const samples:number[]=[]
  let fingerprint = 5381
  function hash(x:number) { fingerprint = (Math.imul(fingerprint,33)^Math.round(x*1000)) >>> 0 }
  house.traverseVisible(o=>{
    if (!(o instanceof T.Mesh) || o instanceof T.InstancedMesh || !o.layers.isEnabled(0)) return
    const raw = o.geometry as T.BufferGeometry
    if (!raw.boundingBox) raw.computeBoundingBox()
    const {min,max} = raw.boundingBox!.clone().applyMatrix4(o.matrixWorld)
    // Continue the stairwell up to the next ceiling so it cannot see
    // unobstructed sky at the top of the ground-floor cut.
    const above = /^(OG-wall-|DG-slab|OG-plaster-infill|OG-ceiling-perimeter|stair-)/.test(o.name)
    if (min.y>(above ? 5.94 : 2.91) || max.y<-.01 || min.x>7.23 || max.x<-.02 || min.z>10.62 || max.z<-.02
      || /^(timber-boards|timber-battens|solar-)/.test(o.name)) return
    const mat = o.material as T.MeshStandardMaterial
    // Invisible hit boxes for the editor must neither render nor block rays.
    if (mat.colorWrite===false || mat.visible===false) return
    const glass = mat.name?.startsWith('Clear ')
    if (glass) { meshes.push(o); return }
    const lamp = fixtures.find(f=>o.name===f.id+'-diffuser')
    if (lamp) {
      // The coffee strip and dining pendants move with this plan.
      const centre=min.clone().lerp(max,.5)
      const dir = lamp.type==='uplight' ? new T.Vector3(.15,1,0) :
        lamp.type==='sconce' ? new T.Vector3(1,-.4,0) : new T.Vector3(0,-1,0)
      lamps.push(...centre.toArray(),...dir.normalize().toArray(),max.x-min.x,max.z-min.z,
        lamp.lumens*lamp.evening,lamp.kelvin,+(lamp.beam>200))
      o.userData.litShade = true
    }
    const g=raw.clone().applyMatrix4(o.matrixWorld)
    const {position:pos,normal}=g.attributes
    if (!pos || !normal) return
    const coords = new T.BufferAttribute(new Float32Array(pos.count*2),2)
    const patch = raw.type==='BoxGeometry' && pos.count===24 || raw.type==='PlaneGeometry' && pos.count===4
    for (const x of [...min.toArray(),...max.toArray(),pos.count]) hash(x)
    for (let i=0;i<pos.count;) {
      p.fromBufferAttribute(pos,i)
      n.fromBufferAttribute(normal,i)
      // Three's extrusions and rounded boxes are unindexed. Give long
      // planar quads their own chart too (notably the chamfered joists).
      let corners:number[]|undefined
      if(!g.index && i%6===0 && i+5<pos.count &&
        (raw.type==='RoundedBoxGeometry' || o.name.startsWith('EG-exposed-joist'))) {
        const offsets=Array.from({length:6},(_,j)=>new T.Vector3().fromBufferAttribute(pos,i+j).sub(p))
        const edges=offsets.filter(v=>v.lengthSq()>1e-10).sort((a,b)=>a.lengthSq()-b.lengthSq())
        if(edges.length && edges.at(-1)!.lengthSq()>.0064) {
          a.copy(edges[0])
          const second=edges.find(v=>Math.abs(v.dot(a))<.0001*v.length()*a.length())
          if(second && offsets.every((_,j)=>n.dot(new T.Vector3().fromBufferAttribute(normal,i+j))>.99999)) {
            b.copy(second)
            const quad=[new T.Vector3(),a,b,a.clone().add(b)]
            const ids=offsets.map(v=>quad.findIndex(q=>q.distanceToSquared(v)<1e-10))
            if(!ids.includes(-1) && new Set(ids).size===4) corners=ids
          }
        }
      }
      if (patch || corners) {
        if(patch) {
          a.fromBufferAttribute(pos,i+1).sub(p)
          b.fromBufferAttribute(pos,i+2).sub(p)
        }
        const hidden = o.name==='OG-slab' || (above && min.y>2.91) || (o.name==='EG-slab' && n.y<.8)
        const density = hidden ? 2 : o.name==='EG-slab' && n.y>.9 ? 56 : 30
        const count = (v:T.Vector3)=>Math.max(2,Math.round(v.length()*density+1.00001))
        const w=count(a), h=count(b)
        let cx=0, cy=Infinity
        for(let x=0;x<=width-w;x++){
          let level=0
          for(let k=x;k<x+w;k++){
            level=Math.max(level,skyline[k])
            if(level>=cy){ x=k; break }
          }
          if(level<cy){cx=x;cy=level}
          if(!cy) break
        }
        skyline.fill(cy+h,cx,cx+w)
        bottom=Math.max(bottom,cy+h)
        const ids=corners??[0,1,2,3]
        ids.forEach((v,j)=>coords.setXY(i+j,cx+(v%2)*(w-1),cy+(v>>1)*(h-1)))
        if (exporting) patches.push(cx,cy,w,h,...p.toArray(),...a.toArray(),...b.toArray(),...n.toArray())
        hash(cy); hash(cx)
        i+=ids.length
      } else {
        const key=[...p.toArray().map(x=>Math.round(x*200)), ...n.toArray().map(x=>Math.round(x*8))].join(',')
        let id=points.get(key)
        if (id===undefined) {
          id=points.size
          points.set(key,id)
          if (exporting) samples.push(...p.toArray(),...n.toArray())
        }
        // Negative x identifies vertex samples, fetched before interpolation.
        coords.setXY(i++,-1-id%width,Math.floor(id/width))
      }
    }
    g.setAttribute('irradianceUV',coords)
    o.geometry=g
    meshes.push(o)
    if (!exporting || lamp || mat.transparent) return
    const index=g.index
    for (let i=0;i<(index?.count??pos.count);i+=3) {
      const group=g.groups.find(group=>i>=group.start&&i<group.start+group.count)
      if(Array.isArray(o.material) && !group) continue
      const m = Array.isArray(o.material) ? o.material[group!.materialIndex??0] : mat
      const color = (m.color ?? new T.Color(.55,.55,.55)).clone()
      if (m.map) {
        const wood = m.map.name?.includes('wood')
        color.multiply(wood ? new T.Color(.57,.405,.26) : new T.Color(.76,.735,.68))
      }
      for (let j=i;j<i+3;j++) {
        const k=index?.getX(j)??j
        faces.push(pos.getX(k),pos.getY(k),pos.getZ(k),coords.getX(k),coords.getY(k))
      }
      faces.push(...color.multiplyScalar(.81).toArray())
    }
  })
  const rows=bottom, height=rows+Math.ceil(points.size/width)
  if (lamps.length!==14*11) throw Error('Leuchten im EG prüfen')
  return {model, meshes, rows, height, fingerprint, faces, patches, samples, lamps}
}

import * as THREE from 'three'
import { seededRandom } from './outdoorFoliage'

// Original procedural texture data, not external photographs. The subtle
// variation is relative to each neighbor's existing mapped facade colour.
const N=256
const texture=(name:string, paint:(x:number,y:number,r:()=>number)=>number[],seed:number)=>{
  const canvas=document.createElement('canvas');canvas.width=canvas.height=N
  const ctx=canvas.getContext('2d')!, data=ctx.createImageData(N,N),r=seededRandom(seed)
  for(let y=0;y<N;y++)for(let x=0;x<N;x++) {
    const offset=(y*N+x)*4,c=paint(x,y,r)
    data.data[offset]=c[0];data.data[offset+1]=c[1];data.data[offset+2]=c[2];data.data[offset+3]=255
  }
  ctx.putImageData(data,0,0)
  const map=new THREE.CanvasTexture(canvas);map.name=name;map.colorSpace=THREE.SRGBColorSpace
  map.wrapS=map.wrapT=THREE.RepeatWrapping;map.anisotropy=4
  return map
}

// A repeatable procedural texture for the clipped core of the hedge. It
// represents densely overlapping tiny leaves and soft cavity shadows; the
// modeled leaves still provide the real silhouette and cast real shadows.
export function createHedgeTexture(){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=N
  const ctx=canvas.getContext('2d')!,r=seededRandom(141879)
  ctx.fillStyle='#959f91';ctx.fillRect(0,0,N,N)
  for(let i=0;i<2100;i++){
    const x=r()*N,y=r()*N,rx=2.7+r()*3.8,ry=1.5+r()*2.0,a=r()*Math.PI
    const v=Math.floor(143+r()*108)
    const colors= [Math.min(255,v+3),v,Math.max(0,v-7)]
    const xs=[0],ys=[0];if(x-rx-1<0)xs.push(N);if(x+rx+1>N)xs.push(-N)
    if(y-rx-1<0)ys.push(N);if(y+rx+1>N)ys.push(-N)
    for(const ox of xs)for(const oy of ys){
      ctx.beginPath();ctx.fillStyle='rgba(65,75,58,.28)';ctx.ellipse(x+ox+.65,y+oy+.8,rx+1,ry+1,a,0,Math.PI*2);ctx.fill()
      ctx.beginPath();ctx.fillStyle='rgb('+colors.join(',')+')';ctx.ellipse(x+ox,y+oy,rx,ry,a,0,Math.PI*2);ctx.fill()
      ctx.beginPath();ctx.strokeStyle='rgba(242,246,236,.30)';ctx.lineWidth=.5;ctx.moveTo(x+ox-Math.cos(a)*rx*.72,y+oy-Math.sin(a)*rx*.72);ctx.lineTo(x+ox+Math.cos(a)*rx*.72,y+oy+Math.sin(a)*rx*.72);ctx.stroke()
    }
  }
  const map=new THREE.CanvasTexture(canvas);map.name='context-clipped-leaves';map.colorSpace=THREE.SRGBColorSpace
  map.wrapS=map.wrapT=THREE.RepeatWrapping;map.anisotropy=4;return map
}

export function createOutdoorSurfaceTextures() {
  const plaster=texture('context-mineral-plaster',(x,y,r)=>{
    const wave=2.8*Math.sin(x*2*Math.PI/N)*Math.sin(y*4*Math.PI/N)+1.4*Math.cos(x*6*Math.PI/N+y*8*Math.PI/N)
    const v=239+wave+(r()-.5)*17-(r()>.965?10:0)
    return [v,v,v-1]
  },17)
  // 4 rows x 5 columns on a 1.28 × 1.25m patch: approximately 26 cm
  // tile width and 31 cm course length. The lap line stays subtle, and the
  // random tile tint is deterministic and repeatable at the atlas edge.
  const tileTone=Array.from({length:20},(_,i)=>seededRandom(67+i*3137)() * 18-9)
  const tile=texture('context-clay-roof',(x,y,r)=>{
    const row=Math.min(3,Math.floor(y/64)), shifted=((x+(row%2)*25.6)%N+N)%N,col=Math.min(4,Math.floor(shifted/51.2))
    const u=(shifted/51.2)%1,v=(y/64)%1
    const lap=v<.055?-32:v<.11?-9:v>.93?-12:0
    const rib=8*Math.sin(u*Math.PI)-6*Math.exp(-((u-.92)**2)*130)
    const val=222+tileTone[row*5+col]+rib+lap+(r()-.5)*11
    return [val,val,val*(.99+.015*Math.sin((x+y)*.1))]
  },319)
  const glass=texture('context-opaque-glass',(x,y,r)=>{
    // Nearby houses remain opaque masses; relative reflected sky vs dark
    // interior along the glass. Avoid making a painted sky image on each pane.
    const t=y/N,edge=Math.sin(Math.PI*x/N),fleck=(r()-.5)*2
    const v=130+35*t+11*edge+fleck
    return [v*.94,v,v*1.04]
  },419)
  return {plaster,tile,glass}
}

// World-metric UVs in the building's local axes. All geometry and its world
// placement are unchanged, including roofs previously lacking a UV attribute.
export function metricUV(mesh:THREE.Mesh, spanX:number, spanY:number, roof=false) {
  const g=mesh.geometry,p=g.getAttribute('position'),n=g.getAttribute('normal')
  if(!p||!n)return
  const uv=new THREE.Float32BufferAttribute(new Float32Array(p.count*2),2)
  const pos=new THREE.Vector3()
  mesh.updateMatrix()
  for(let i=0;i<p.count;i++) {
    pos.fromBufferAttribute(p,i).applyMatrix4(mesh.matrix)
    const nx=Math.abs(n.getX(i)),ny=Math.abs(n.getY(i)),nz=Math.abs(n.getZ(i))
    // Roof planes always tile along eaves × ascending slope. Fascia and
    // gable ends use the vertical projection instead, avoiding streaked tiles.
    const horizontal=roof ? ny>.25 : ny>Math.max(nx,nz)
    const u=(horizontal||nz>=nx?pos.x:pos.z)/spanX
    const v=(horizontal?pos.z*(roof?1.18:1):pos.y)/spanY
    uv.setXY(i,u,v)
  }
  g.setAttribute('uv',uv)
}

export function improveNeighborhoodSurfaces(group:THREE.Group,materials:THREE.Material[],textures:THREE.Texture[]) {
  const maps=createOutdoorSurfaceTextures();textures.push(...Object.values(maps))
  type Role=keyof typeof maps
  const clones=new Map<THREE.Material,Partial<Record<Role,THREE.MeshStandardMaterial>>>()
  const finish=(source:THREE.Material, role:Role)=>{
    let roles=clones.get(source);if(!roles){roles={};clones.set(source,roles)}
    if(roles[role])return roles[role]!
    const result=(source as THREE.MeshStandardMaterial).clone()
    result.map=maps[role]; result.name='context-'+role;result.roughness=role==='glass'?.32:role==='tile'?.83:.94
    result.metalness=role==='glass'?.04:0
    if(role==='glass')result.color.multiplyScalar(.72)
    roles[role]=result;materials.push(result);return result
  }
  const sourceWall=(mesh:THREE.Mesh)=>{
    const body=mesh.parent?.children.find(o=>o instanceof THREE.Mesh&&/^(neighbor-body|detailed-body|neighbor-8-body)$/.test(o.name)) as THREE.Mesh|undefined
    return body && !Array.isArray(body.material)?body.material:undefined
  }
  group.traverse(o=>{
    if(!(o instanceof THREE.Mesh)||Array.isArray(o.material)||!(o.material instanceof THREE.MeshStandardMaterial))return
    const name=o.name
    if(/^(neighbor-body|neighbor-8-body|detailed-body|detailed-annex|neighbor-8-gable|detailed-gable|neighbor-8-garage|context-dormer|detailed-chimney)$/.test(name)) {
      o.material=finish(o.material,'plaster'); metricUV(o,1.3,1.3);return
    }
    if(/^(neighbor-roof|neighbor-8-roof|detailed-roof)$/.test(name)) {
      const old=o.material, tiles=finish(old,'tile')
      metricUV(o,1.28,1.25,true)
      if(name==='neighbor-roof' && o.geometry.getAttribute('position').count===24) {
        // The generic gable roof consists of four roof-side triangles, two
        // triangular gable faces and two hidden underside triangles.
        const body=sourceWall(o)
        if(body) {o.geometry.clearGroups();o.geometry.addGroup(0,12,0);o.geometry.addGroup(12,6,1);o.geometry.addGroup(18,6,0);o.material=[tiles,finish(body,'plaster')]}
        else o.material=tiles
      } else o.material=tiles
      return
    }
    if(/(^(neighbor-8-(west-)?window|detailed-window|detailed-skylight|context-skylight))$/.test(name)) {
      o.material=finish(o.material,'glass');return
    }
    // Generic context façades formerly didn't name their glazed panes.
    // Their width/height/depth are unchanged: only shade and tint the panes.
    if(name==='context-window-glass')o.material=finish(o.material,'glass')
  })
}

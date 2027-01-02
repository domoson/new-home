import * as THREE from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {neighbor8,neighbor8RearWall,neighbor8RearWallPoint} from './neighbor8'
import {metricUV} from './outdoorSurfaces'
import {seededRandom} from './outdoorFoliage'

type MaterialFactory=(color:string,map?:THREE.Texture)=>THREE.MeshStandardMaterial

// Original procedural mottled concrete, subtle aggregate and weather streaks;
// no generic sprayed plaster or external texture. The pattern is metric and
// seamless, and each actual block below also has a different neutral tint.
function weatheredSurface(textures:THREE.Texture[]){
  const size=256,data=new Uint8Array(size*size*4),relief=new Uint8Array(data.length)
  const r=seededRandom(69927),tau=Math.PI*2
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const u=x/size*tau,v=y/size*tau
    const patch=Math.sin(u*3+v*2+.9*Math.sin(u*5-v))*Math.cos(v*3-u)+.36*Math.sin(u*9-v*5)+.2*Math.cos(u*14+v*11)
    const mottled=patch*14-Math.max(0,patch-.44)*32
    const pores=(r()-.5)*24,streak=Math.max(0,Math.sin(u*11+Math.sin(v)*2))**5*(7+7*Math.sin(v*.5)**2)
    const shade=THREE.MathUtils.clamp(Math.round(225+mottled+pores-streak),0,255),bump=THREE.MathUtils.clamp(Math.round(128+patch*11+pores*2.7),0,255)
    const i=4*(y*size+x)
    data.set([shade,Math.max(0,shade-1),Math.max(0,shade-4),255],i)
    relief.set([bump,bump,bump,255],i)
  }
  const map=new THREE.DataTexture(data,size,size),bump=new THREE.DataTexture(relief,size,size)
  map.colorSpace=THREE.SRGBColorSpace;bump.colorSpace=THREE.NoColorSpace
  for(const [texture,name] of [[map,'aged-block-aggregate'],[bump,'aged-block-relief']] as const){
    texture.name=name;texture.wrapS=texture.wrapT=THREE.RepeatWrapping
    texture.magFilter=THREE.LinearFilter;texture.minFilter=THREE.LinearMipmapLinearFilter;texture.generateMipmaps=true
    texture.needsUpdate=true;textures.push(texture)
  }
  return {map,bump}
}
function vertexTint(geometry:THREE.BufferGeometry,tint:THREE.Color,shade=()=>1){
  const pos=geometry.getAttribute('position'),colors=new Float32Array(pos.count*3)
  for(let i=0;i<pos.count;i++){
    const c=tint.clone().multiplyScalar(shade());colors.set([c.r,c.g,c.b],i*3)
  }
  geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));return geometry
}
function merged(parts:THREE.BufferGeometry[]){
  const geometry=mergeGeometries(parts)!
  parts.forEach(p=>p.dispose());return geometry
}

// Wavy grey cover tiles (the photo shows the corrugated ends), with real
// crests, troughs, thickness and narrow shadowed joints rather than a flat cap.
function copingTile(z0:number,z1:number,tile:number){
  const {height,thickness,copingOverhang}=neighbor8RearWall
  const r=seededRandom(72418+tile*237),positions:number[]=[],colors:number[]=[]
  const color=new THREE.Color(['#666961','#777873','#646761','#77766d','#696d68'][Math.floor(r()*5)])
  const x=[-copingOverhang,thickness*.5,thickness+copingOverhang],steps=12
  const p=(j:number,k:number,lower=false)=>{
    const t=k/steps,crest=.027*(1-Math.cos(t*Math.PI*2))*.5
    return [x[j],height+.023+crest+(j===1?.012:0)-(lower?.022:0),z0+(z1-z0)*t]
  }
  const tri=(a:number[],b:number[],c:number[])=>{
    for(const point of [a,b,c]){positions.push(...point);const q=color.clone().multiplyScalar(.92+r()*.13);colors.push(q.r,q.g,q.b)}
  }
  const quad=(a:number[],b:number[],c:number[],d:number[])=>{tri(a,b,c);tri(a,c,d)}
  for(let k=0;k<steps;k++){
    for(let j=0;j<2;j++){
      quad(p(j,k),p(j,k+1),p(j+1,k+1),p(j+1,k)) // exposed top
      quad(p(j,k,true),p(j+1,k,true),p(j+1,k+1,true),p(j,k+1,true))
    }
    quad(p(0,k),p(0,k,true),p(0,k+1,true),p(0,k+1))
    quad(p(2,k),p(2,k+1),p(2,k+1,true),p(2,k,true))
  }
  for(let j=0;j<2;j++){
    quad(p(j,0),p(j+1,0),p(j+1,0,true),p(j,0,true))
    quad(p(j,steps),p(j,steps,true),p(j+1,steps,true),p(j+1,steps))
  }
  const g=new THREE.BufferGeometry()
  g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3))
  g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(positions.length/3*2),2));g.computeVertexNormals();return g
}

export function createNeighbor8RearWall(material:MaterialFactory,textures:THREE.Texture[]){
  const spec=neighbor8RearWall,{length,height,thickness}=spec
  const wall=new THREE.Group(),start=neighbor8RearWallPoint(0,0)
  wall.name='neighbor-8-rear-boundary-wall';wall.position.set(start[0],neighbor8.ground,start[1])
  wall.rotation.y=Math.atan2(spec.alongSouth[0],spec.alongSouth[1])
  wall.userData.estimated=true;wall.userData.photoEstimate={length,height:height+spec.copingHeight,thickness}
  const {map,bump}=weatheredSurface(textures)
  const finish=(color:string,vertexColors=false)=>{
    const m=material(color,map);m.roughness=.97;m.vertexColors=vertexColors;m.bumpMap=bump;m.bumpScale=.006
    return m
  }
  // The recessed continuous mortar is a solid, exact light occluder. Its
  // name and mirror-occluder tag also admit it to the room GI BVH.
  const mortar=new THREE.Mesh(new THREE.BoxGeometry(thickness-.012,height-.007,length),finish('#73756e'))
  mortar.name='neighbor-8-boundary-wall-core';mortar.position.set(thickness/2,(height-.007)/2,length/2)
  mortar.userData.mirrorOccluder=true;mortar.castShadow=mortar.receiveShadow=true;wall.add(mortar);metricUV(mortar,.68,.68)
  const blocks:THREE.BufferGeometry[]=[],rows=8,course=height/rows,joint=.009,pitch=.37
  const rand=seededRandom(48219),palette=['#a5a59d','#b7b4ab','#969a94','#a7a59a','#a09f95','#b7b4a9','#8d948c']
  for(let row=0;row<rows;row++){
    const offset=row%2===0?0:-pitch*.5
    for(let z=offset;z<length;z+=pitch){
      const lo=Math.max(0,z),hi=Math.min(length,z+pitch)
      if(hi-lo<joint)continue
      const w=hi-lo-joint,h=course-joint
      const g=new THREE.BoxGeometry(thickness+.001,h,w)
      g.translate(thickness/2+((rand()-.5)*.004),row*course+course/2,(lo+hi)/2)
      const weather=Math.max(0,.3+.35*Math.sin(lo*3.1+row*.43)+.28*Math.cos(lo*1.6-row*.73))
      const damp=Math.max(0,1-row/3.5)*(.12+weather*.25)
      const tint=new THREE.Color(palette[Math.floor(rand()*palette.length)])
        .lerp(new THREE.Color('#666d66'),weather*.24+damp)
        .lerp(new THREE.Color('#82836f'),Math.max(0,1-row/4)*.06)
      blocks.push(vertexTint(g,tint,()=>.92+rand()*.10))
    }
  }
  const masonry=new THREE.Mesh(merged(blocks),finish('#ffffff',true))
  masonry.name='neighbor-8-weathered-masonry';masonry.castShadow=masonry.receiveShadow=true;wall.add(masonry);metricUV(masonry,.68,.68)
  const tiles:THREE.BufferGeometry[]=[],count=Math.ceil(length/.25),step=length/count
  for(let i=0;i<count;i++)tiles.push(copingTile(i*step+.001,(i+1)*step-.001,i))
  const coping=new THREE.Mesh(merged(tiles),finish('#ffffff',true))
  coping.name='neighbor-8-corrugated-wall-coping';coping.castShadow=coping.receiveShadow=true
  coping.material.side=THREE.DoubleSide;wall.add(coping);metricUV(coping,.55,.55)
  return wall
}

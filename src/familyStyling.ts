import * as T from 'three'
import {hairDetail} from './avatarHair'

const smooth=T.MathUtils.smoothstep
const bell=(n:number,width:number)=>Math.exp(-((n/width)**2))
type Part=T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>

// Both exported poses have identical vertex order. Lay out the knit in
// standing rest space once so stripes bend with elbows and stay put in a seat.
function outfit(standing:Part,seated:Part){
  const pos=standing.geometry.attributes.position
  const map=standing.material.map
  if(!map || pos.count!==2314 || seated.geometry.attributes.position.count!==pos.count)return
  const canvas=document.createElement('canvas')
  canvas.width=1024;canvas.height=512
  const ctx=canvas.getContext('2d')
  if(!ctx)return
  ctx.drawImage(map.image as CanvasImageSource,0,0,512,512)
  ctx.fillStyle='rgba(20,25,40,.64)'
  ctx.fillRect(0,0,512,512)
  for(let row=0;row<512;row++){
    ctx.fillStyle=row%18<9?'#925650':'#38232a'
    ctx.fillRect(512,row,512,1)
  }
  const uv=standing.geometry.attributes.uv
  for(let i=0;i<pos.count;i++){
    // The first 950 vertices form the jeans in this GLB (see footballPlayer).
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
    const u=i<950?uv.getX(i)/2:.75+x*.72
    const v=i<950?uv.getY(i):(1.49-y+.008*Math.cos(x*16)*smooth(z,.02,.15))/.704
    for(const part of [standing,seated])part.geometry.attributes.uv.setXY(i,u,v)
  }
  const texture=new T.CanvasTexture(canvas)
  texture.flipY=false;texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4
  standing.material.map=seated.material.map=texture
  map.dispose()
  if(typeof ImageBitmap!=='undefined' && map.image instanceof ImageBitmap)map.image.close()
}

// Neutralise the red cast in the stock eye texture. Use the existing
// paired iris islands and keep the original sclera, pupil and shading.
function styleEyes(material:T.MeshStandardMaterial){
  const map=material.map
  if(!map || !(map.image instanceof HTMLImageElement || (typeof ImageBitmap!=='undefined' && map.image instanceof ImageBitmap)) || map.image.width!==512)return
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=512
  const ctx=canvas.getContext('2d')
  if(!ctx)return
  ctx.drawImage(map.image as CanvasImageSource,0,0)
  const pixels=ctx.getImageData(0,0,512,512)
  const data=pixels.data
  for(let i=0;i<data.length;i+=4){
    const warm=Math.max(0,data[i]-data[i+1])
    data[i]-=.08*warm
    data[i+1]+=.68*warm
    data[i+2]+=.46*warm
  }
  ctx.putImageData(pixels,0,0)
  for(const [x,y] of [[362,152],[149,363]]){
    const glint=ctx.createRadialGradient(x+17,y-15,0,x+17,y-15,10)
    glint.addColorStop(0,'rgba(255,255,255,.92)')
    glint.addColorStop(1,'rgba(255,255,255,0)')
    ctx.fillStyle=glint;ctx.fillRect(x+6,y-26,22,22)
  }
  const texture=new T.CanvasTexture(canvas)
  texture.flipY=false;texture.colorSpace=T.SRGBColorSpace
  material.map=texture
  map.dispose()
}

// Eye level, head yaw and mouth position in the existing GLB's rest poses.
// Seated meshes have a different head orientation from their standing poses.
const heads={
  adult1:[[.013,1.633,.15,.13,.066]],
  adult2:[[-.009,1.567,.15,-.078,.061],[-.009,.819,.124,-.08,.061]],
  child6:[[.012,1.062,.122,.14,.054],[-.010,.557,.117,-.11,.054]],
  child4:[[-.013,.927,.111,-.15,.048],[-.008,.503,.105,-.095,.048]],
} as const
type Role=keyof typeof heads

// The stock stubble map has a hard boundary across the cheek. Lift only
// the dark side of it, retaining the natural skin tone above the beard.
function stubbleMask(mesh:Part){
  const image=mesh.material.map?.image
  if(!image || !(image instanceof HTMLImageElement || (typeof ImageBitmap!=='undefined' && image instanceof ImageBitmap)))return
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=256
  const ctx=canvas.getContext('2d')
  if(!ctx)return
  ctx.drawImage(image,0,0,256,256)
  const pixels=ctx.getImageData(0,0,256,256).data,uv=mesh.geometry.attributes.uv
  return (i:number)=>{
    const x=Math.floor(uv.getX(i)*256),y=Math.floor(uv.getY(i)*256)
    return 1-smooth(pixels[4*(256*y+x)],147,197)
  }
}

function stylePart(mesh:Part,role:Role,seat:boolean){
  const m=mesh.material,part=m.name.split('.').at(-1)
  const dad=role==='adult1',mum=role==='adult2',young=role==='child4'
  const brow=part?.startsWith('eyebrow')
  if(brow||part==='eyelashes01'){
    m.alphaTest=.2;m.transparent=true;m.depthWrite=false
    m.opacity=brow ? (young ? .34 : dad ? .94 : .74) : .46
    m.emissive.set(young?'#805330':'#422a21')
  }
  if(part==='low-poly'){
    if(!seat)styleEyes(m)
    m.roughness=.21;m.emissive.set('#161716')
  }
  if(part==='short02' && dad)m.color.set('#d6c6bf')
  if(part==='ponytail01'){m.color.set('#b5b3b0');m.roughness=.82}
  if(part==='warm charcoal acetate'){m.color.set('#392723');m.roughness=.31}
  if(mum && part==='shoes01'){m.color.set('#c6c1be');return}
  if(part==='male_casualsuit02')return

  // Work relative to the eye line. These are small, local adjustments to
  // the existing anonymous figure. No photo or face texture is loaded.
  const p=mesh.geometry.attributes.position
  const [cx,eyes,front,yaw,mouth]=heads[role][seat?1:0]!
  const stubble=dad && part==='body' ? stubbleMask(mesh) : undefined
  const tint=part==='body'?new Float32Array(p.count*3).fill(1):undefined
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    const h=y-eyes,d=z-front,lateral=x-cx-Math.sin(yaw)*d,side=Math.abs(lateral)
    if(h<-.14)continue
    let dx=0,dy=0,dz=0
    if(tint){
      const face=smooth(d,-.058,-.014)
      const jaw=bell(h+.073,.039)*smooth(d,-.112,-.042)
      dx=(mum ? -.075 : dad ? .085 : .054)*lateral*jaw
      const lip=h+mouth
      const cheek=bell(side-.036,.022)*bell(h+.026,.025)*face
      const smile=bell(side-(dad||mum ? .032 : .027),.017)*bell(lip,.016)*face
      dy=(young ? .006 : mum ? .009 : .0075)*smile+.003*cheek
      dx+=Math.sign(lateral)*(.004*smile+.003*cheek)
      dz=.004*cheek-.002*smile
      const beard=stubble ? stubble(i)*bell(lip-.019,.034)*smooth(side,.02,.036)*smooth(d,-.143,-.081) : 0
      const moustache=dad ? bell(lip-.013,.006)*bell(side-.013,.011)*face : 0
      const chin=dad ? bell(lip+.026,.013)*bell(side,.016)*face:0
      tint.set([1+.78*beard-.28*chin-.33*moustache,1+.71*beard-.12*cheek-.27*chin-.27*moustache,1+.67*beard-.08*cheek-.26*chin-.24*moustache],3*i)
    }else if(brow){
      dy=(mum ? .009 : dad ? .005 : .003)-.004*smooth(side,.012,.05)-.15*(h-.012)
      dz=.0022
    }else if(part==='short02' && dad){
      dx=lateral*.09*bell(h-.033,.054)
      dy=.011*bell(h-.043,.03)*smooth(d,-.06,-.01)
    }else if(part==='short03'){
      dy=.009*bell(h-.016,.028)*smooth(d,-.054,-.012)
    }else if(part==='warm charcoal acetate'){
      const rim=smooth(d,-.08,-.01)
      dz=-.008*rim
      dy=(-.002-.10*h+.0025*smooth(side,.035,.064))*rim
      // Bow the temple arms out to the ears before the tips tuck in.
      const temple=bell(d+.072,.045)*(1-smooth(d,-.014,.003))
      dx=.04*lateral*rim+Math.sign(lateral)*.017*temple
    }else if(part==='ponytail01'){
      const sweep=smooth(d,-.084,-.014)*bell(h-.061,.036)
      const parting=bell(lateral+.025,.016)
      dy=-sweep*(.009+.011*smooth(lateral,-.022,.052)-.008*parting)
      dz=sweep*(.015-.004*parting)
      dx=.005*sweep+.078*lateral*bell(h-.054,.05)
    }else continue
    p.setXYZ(i,x+dx,y+dy,z+dz)
  }
  if(tint){
    m.vertexColors=true
    mesh.geometry.setAttribute('color',new T.BufferAttribute(tint,3))
  }
  mesh.geometry.computeBoundingSphere()
}

export function styleFamily(assets:T.Object3D){
  const outfits:Part[]=[]
  for(const role of Object.keys(heads) as Role[]){
    heads[role].forEach(([x,y,z,yaw],index)=>{
      const root=assets.getObjectByName(role+(index?'_sitting':'_standing'))
      if(!root)return
      root.traverse(node=>{
        if(!('isMesh' in node))return
        const mesh=node as Part
        if(role==='adult2'&&mesh.material.name.endsWith('casualsuit02'))outfits.push(mesh)
        stylePart(mesh,role,index===1)
      })
      root.add(hairDetail(role,new T.Vector3(x,y,z),yaw))
    })
  }
  if(outfits.length===2)outfit(outfits[0],outfits[1])
}

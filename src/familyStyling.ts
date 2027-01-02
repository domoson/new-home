import * as T from 'three'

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
  if(!map || !(map.image instanceof ImageBitmap || map.image instanceof HTMLImageElement) || map.image.width!==512)return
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

function stylePart(mesh:Part,seat:boolean){
  const m=mesh.material,part=m.name.split('.').at(-1)
  if(part==='eyebrow002'||part==='eyelashes01'){
    m.alphaTest=.20;m.transparent=true;m.depthWrite=false
    m.opacity=part==='eyebrow002' ? .68 : .55
    m.emissive.set('#462f24')
  }
  if(part==='low-poly'){
    if(!seat)styleEyes(m)
    m.roughness=.21;m.emissive.set('#161716')
  }
  if(part==='ponytail01'){m.color.set('#b5b3b0');m.roughness=.82}
  if(part==='warm charcoal acetate'){m.color.set('#392723');m.roughness=.31}
  if(part==='shoes01'){m.color.set('#c6c1be');return}
  if(part==='male_casualsuit02')return

  // Work relative to the eye line. These are small, local adjustments to
  // the existing anonymous figure. No photo or face texture is loaded.
  const p=mesh.geometry.attributes.position
  const eyes=seat ? .819 : 1.567,front=seat ? .124 : .15
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    const h=y-eyes,d=z-front,lateral=x+.009+.078*d,side=Math.abs(lateral)
    if(h<-.14)continue
    let dx=0,dy=0,dz=0
    if(part==='body'){
      const jaw=bell(h+.073,.039)*smooth(d,-.112,-.042)
      dx=-.096*lateral*jaw
      const smile=bell(side-.026,.012)*bell(h+.061,.016)*smooth(d,-.022,-.003)
      dy=.0029*smile
      dx+=.0017*Math.sign(lateral)*smile
      dz=.002*bell(side-.035,.018)*bell(h+.023,.022)*smooth(d,-.035,-.01)
    }else if(part==='eyebrow002'){
      dy=.009-.005*smooth(side,.012,.05)-.18*(h-.012)
      dz=.0022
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
  mesh.geometry.computeBoundingSphere()
}

export function styleFamily(assets:T.Object3D){
  const outfits:Part[]=[]
  for(const pose of ['standing','sitting']){
    assets.getObjectByName('adult2_'+pose)?.traverse(node=>{
      if(!('isMesh' in node))return
      const mesh=node as Part
      if(mesh.material.name.endsWith('casualsuit02'))outfits.push(mesh)
      stylePart(mesh,pose==='sitting')
    })
  }
  if(outfits.length===2)outfit(outfits[0],outfits[1])
}

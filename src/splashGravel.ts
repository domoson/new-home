import * as THREE from 'three'

// One tile depicts 64 × 64 cm of naturally mixed 16–32 mm aggregate.
// Seamless jittered cells give angular chips, small rounded edges and dark
// spaces between stones. Height derivatives supply real directional relief,
// rather than painting a fixed highlight or thousands of separate pebbles.
export const gravelTileMetres = .64
export const gravelAtlasSize = 512
const cells = 28
const clamp = (n: number) => Math.max(0, Math.min(1, n))
const smooth = (n: number) => {const t=clamp(n);return t*t*(3-2*t)}
type Cell = { x:number; z:number; tone:number; warmth:number; height:number; bevel:number; slopeX:number; slopeZ:number }

let cached: ReturnType<typeof makeMaps> | undefined
function makeMaps() {
  const size=gravelAtlasSize
  let seed=250926
  const rand=()=>{seed=seed*16807%2147483647;return seed/2147483647}
  const colors = [134,145,151,154,161,167,174,181,190]
  const points:Cell[]=Array.from({length:cells*cells},()=>({
    x:.12 + .76*rand(), z:.12 + .76*rand(),
    tone:colors[Math.floor(rand()*colors.length)], warmth:3+rand()*12,
    height:.003 + rand()*.003, bevel:.055+rand()*.05, slopeX:(rand()-.5)*.8,slopeZ:(rand()-.5)*.8
  }))
  const pos=(n:number)=>((n%cells)+cells)%cells
  const cell=(x:number,z:number)=>points[pos(z)*cells+pos(x)]
  const color=new Uint8ClampedArray(size*size*4), normal=new Uint8ClampedArray(color.length)
  const roughness=new Uint8ClampedArray(color.length), h=new Float32Array(size*size)
  for(let z=0;z<size;z++)for(let x=0;x<size;x++){
    const u=(x+.5)/size*cells,v=(z+.5)/size*cells,ix=Math.floor(u),iz=Math.floor(v)
    let nearest=Infinity, nearestX=ix,nearestZ=iz,nx=0,nz=0
    // Nearby cells are sufficient because sites stay within their jittered grid.
    for(let dz=-2;dz<=2;dz++)for(let dx=-2;dx<=2;dx++){
      const cx=ix+dx,cz=iz+dz,p=cell(cx,cz), px=cx+p.x, pz=cz+p.z, ds=(px-u)**2+(pz-v)**2
      if(ds<nearest){nearest=ds;nearestX=cx;nearestZ=cz;nx=px;nz=pz}
    }
    const p=cell(nearestX,nearestZ)
    let edge=Infinity
    for(let dz=-2;dz<=2;dz++)for(let dx=-2;dx<=2;dx++){
      const cx=ix+dx,cz=iz+dz
      if(cx===nearestX&&cz===nearestZ)continue
      const other=cell(cx,cz),px=cx+other.x,pz=cz+other.z
      // True distance to cell bisector (not F2-F1), regular fine joints.
      const distance=((px-u)**2+(pz-v)**2-nearest)/(2*Math.hypot(px-nx,pz-nz))
      edge=Math.min(edge,distance)
    }
    const solid=smooth((edge-.018)/p.bevel), interior=smooth(edge/.21)
    const grain=(rand()-.5)*9, rock=p.tone+grain+3*Math.sin((u+v)*35)
    // Only occlusion deep in the crevices is baked into the albedo; the main
    // surface lighting follows sunlight normally.
    const blend=(a:number,b:number)=>a+(b-a)*solid
    const off=(z*size+x)*4
    color.set([blend(103+grain,rock+p.warmth),blend(98+grain,rock+2),blend(89+grain,rock-p.warmth*.6),255],off)
    const r=blend(251,235+interior*6+grain*.5)
    roughness.set([r,r,r,255],off)
    h[z*size+x]=solid*p.height*(.66+.34*interior+(u-nx)*p.slopeX+(v-nz)*p.slopeZ)
  }
  const pitch=gravelTileMetres/size
  const sample=(x:number,z:number)=>h[((z+size)%size)*size+(x+size)%size]
  for(let z=0;z<size;z++)for(let x=0;x<size;x++){
    const dx=(sample(x+1,z)-sample(x-1,z))/(2*pitch)
    const dy=(sample(x,z-1)-sample(x,z+1))/(2*pitch)
    const len=Math.hypot(dx,dy,1)
    normal.set([127.5*(1-dx/len),127.5*(1-dy/len),127.5*(1+1/len),255],(z*size+x)*4)
  }
  return {color,normal,roughness}
}
export function createSplashGravelMaterial() {
  // Cache only CPU data, not GPU textures (the scene disposes its own textures).
  const maps=cached??=makeMaps()
  const texture=(data:Uint8ClampedArray,name:string,colorSpace:THREE.ColorSpace=THREE.NoColorSpace)=>{
    const canvas=document.createElement('canvas');canvas.width=canvas.height=gravelAtlasSize
    const ctx=canvas.getContext('2d')!,pixels=ctx.createImageData(gravelAtlasSize,gravelAtlasSize)
    pixels.data.set(data);ctx.putImageData(pixels,0,0)
    const map=new THREE.CanvasTexture(canvas)
    map.name=name;map.colorSpace=colorSpace;map.wrapS=map.wrapT=THREE.RepeatWrapping
    map.anisotropy=8
    return map
  }
  const color=texture(maps.color,'splash-strip-gravel',THREE.SRGBColorSpace)
  const normal=texture(maps.normal,'splash-strip-gravel-normal')
  const roughness=texture(maps.roughness,'splash-strip-gravel-roughness')
  const material=new THREE.MeshStandardMaterial({name:'warm-grey-natural-aggregate',color:'#ffffff',
    map:color,normalMap:normal,normalScale:new THREE.Vector2(.80,.80),roughnessMap:roughness,roughness:1})
  return {material,textures:[color,normal,roughness]}
}

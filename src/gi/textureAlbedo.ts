import * as T from 'three'
import type {XYZ} from './probes'

const srgbLinear=Float64Array.from({length:256},(_,i)=>{const s=i/255;return s<=.04045?s/12.92:Math.pow((s+.055)/1.055,2.4)})
/** Average the actual texels in linear light (not sRGB bytes). For opaque
 * PBR receivers alpha is not a second diffuse multiplier. Keep the existing
 * fallback for unknown formats, unreadable canvases or untagged color spaces. */
export function meanTexturePixels(pixels:Uint8Array|Uint8ClampedArray,width:number,height:number,srgb:boolean):XYZ|undefined{
  const n=width*height,channels=pixels.length/n
  if(!Number.isInteger(n)||n<=0||(channels!==3&&channels!==4))return
  let r=0,g=0,b=0,alpha=channels===4?0:1
  if(srgb){for(let i=0;i<pixels.length;i+=channels){r+=srgbLinear[pixels[i]];g+=srgbLinear[pixels[i+1]];b+=srgbLinear[pixels[i+2]];if(channels===4)alpha+=pixels[i+3]}}
  else for(let i=0;i<pixels.length;i+=channels){r+=pixels[i];g+=pixels[i+1];b+=pixels[i+2];if(channels===4)alpha+=pixels[i+3]}
  if(alpha===0)return // empty/unreadable canvas, not an actual opaque map
  const scale=1/(n*(srgb?1:255));return [r*scale,g*scale,b*scale]
}
type Cache={version:number;space:string;mean:XYZ|undefined}
const cache=new WeakMap<object,Cache>()
/** Source/version scope handles repeated mesh groups and cloned textures,
 * and recomputes when the user changes a graded oak finish (needsUpdate).
 * All native bundled wood scans are under 2M pixels; no per-frame readback. */
export function measuredTextureAlbedo(texture:T.Texture):XYZ|undefined{
  if(texture.colorSpace!==T.SRGBColorSpace&&texture.colorSpace!==T.LinearSRGBColorSpace)return
  const key=texture.source,version=key.version,space=texture.colorSpace,old=cache.get(key)
  if(old&&old.version===version&&old.space===space)return old.mean
  let mean:XYZ|undefined
  try{
    const image=texture.image as {data?:unknown;width?:number;height?:number;naturalWidth?:number;naturalHeight?:number;getContext?:HTMLCanvasElement['getContext']}|undefined
    const width=image?.naturalWidth||image?.width||0,height=image?.naturalHeight||image?.height||0
    if(width>0&&height>0&&width*height<=4_194_304){
      if(image?.data instanceof Uint8Array||image?.data instanceof Uint8ClampedArray)mean=meanTexturePixels(image.data,width,height,space===T.SRGBColorSpace)
      else if(image?.getContext){
        const ctx=image.getContext('2d') as CanvasRenderingContext2D|null
        if(ctx){const pixels=ctx.getImageData(0,0,width,height).data;mean=meanTexturePixels(pixels,width,height,space===T.SRGBColorSpace)}
      }else if(image&&typeof document!=='undefined'){
        const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height
        const ctx=canvas.getContext('2d',{willReadFrequently:true})
        if(ctx){ctx.drawImage(image as unknown as CanvasImageSource,0,0);const pixels=ctx.getImageData(0,0,width,height).data;mean=meanTexturePixels(pixels,width,height,space===T.SRGBColorSpace)}
      }
    }
  }catch{ /* lack of image access must never stop rendering the house */ }
  cache.set(key,{version,space,mean});return mean
}
/** Material color is already linear in Three. Multiply the measured map
 * once, replacing (not multiplying with) previous calibrated floor/wood
 * reflectance heuristics. The legacy branch remains an explicit A/B/fallback. */
export function materialReflectance(material:T.Material,role:string,measured=true):XYZ{
  const m=material as T.MeshStandardMaterial,c=m.color?.clone()??new T.Color(.70,.67,.62)
  const actual=measured&&m.map?measuredTextureAlbedo(m.map):undefined
  const oakFloorAlbedo=m.userData.giOakFloorAlbedo as XYZ|undefined
  if(actual)c.multiply(new T.Color(...actual))
  else if(oakFloorAlbedo)c.multiply(new T.Color(...oakFloorAlbedo))
  else if(/slab|stair|joist|ceiling|wood|oak|timber|floor/i.test(role+' '+(m.map?.name??''))&&m.map)c.multiply(new T.Color(.60,.46,.32))
  else if(m.map)c.multiplyScalar(.80)
  return [T.MathUtils.clamp(c.r,.04,.90),T.MathUtils.clamp(c.g,.035,.90),T.MathUtils.clamp(c.b,.025,.90)]
}

// Floor-only finishes, graded from the same natural CC0 oak photograph.
// The RGB targets describe midtones rather than painting the material a single colour.
export const oakFloorFinishes = [
  {id:'natural',label:'Eiche natur',note:'Warm · matt geölt',rgb:[173,149,115],contrast:1,chroma:1},
  {id:'white-oiled',label:'Eiche weiß geölt',note:'Hell · cremig',rgb:[202,188,166],contrast:.83,chroma:.57},
  {id:'sand-oiled',label:'Eiche sand geölt',note:'Ruhig · warmbeige',rgb:[177,164,143],contrast:.94,chroma:.64},
  {id:'smoked',label:'Eiche geräuchert',note:'Mittelbraun · matt',rgb:[137,113,89],contrast:1.04,chroma:.83},
] as const
export type OakFloorFinish = typeof oakFloorFinishes[number]['id']
export const oakFloorIds=oakFloorFinishes.map(f=>f.id)
export function isOakFloorFinish(value:unknown):value is OakFloorFinish {
  return typeof value==='string' && oakFloorIds.includes(value as OakFloorFinish)
}
export const oakFloorPreview=(id:OakFloorFinish)=>new URL(`./assets/oak-floor-swatches/${id}.jpg`,import.meta.url).href
const linear=(srgb:number)=>{const s=srgb/255;return s<=.04045?s/12.92:((s+.055)/1.055)**2.4}
const linearTable=Array.from({length:256},(_,i)=>linear(i))
const clamp=(v:number)=>Math.round(Math.max(0,Math.min(255,v)))
const luminance=(r:number,g:number,b:number)=>.2126*r+.7152*g+.0722*b
/** Preserve photographed pores, board seams, growth rings and knots while
 * adjusting luminance and chroma separately. Alpha and spatial phase are fixed. */
export function gradeOakFloor(source:Uint8Array|Uint8ClampedArray,finish:OakFloorFinish){
  const n=source.length/4, means=[0,0,0], old=[0,0,0], next=[0,0,0]
  for(let i=0;i<source.length;i+=4)for(let k=0;k<3;k++)means[k]+=source[i+k]/n
  const spec=oakFloorFinishes.find(f=>f.id===finish)??oakFloorFinishes[0]
  const pixels=new Uint8Array(source.length)
  for(let i=0;i<source.length;i+=4){
    const l=luminance(source[i]-means[0],source[i+1]-means[1],source[i+2]-means[2])
    // White pigment is less effective inside pores and at dark joints.
    const pore=finish==='white-oiled'?Math.min(0,l+16)*.12:0
    for(let k=0;k<3;k++){
      pixels[i+k]=finish==='natural'?source[i+k]:clamp(spec.rgb[k]+l*spec.contrast+(source[i+k]-means[k]-l)*spec.chroma+pore)
      old[k]+=linearTable[source[i+k]];next[k]+=linearTable[pixels[i+k]]
    }
    pixels[i+3]=source[i+3]
  }
  // Existing renderer calibrates natural wood to this reference reflectance.
  // Grade each finish by measured average linear texture reflectance ratios,
  // preserving that exact baseline and getting corresponding bounce colours.
  const albedo=[.60,.46,.32].map((v,k)=>Math.min(.9,v*next[k]/Math.max(.001,old[k])))
  return {pixels,albedo}
}

// Floor trim is the only accompanying accessory allowed to change.
export const oakFloorSkirting:Record<OakFloorFinish,string>={natural:'#c8b596','white-oiled':'#e5dcc9','sand-oiled':'#ccc4b2',smoked:'#a4917c'}
